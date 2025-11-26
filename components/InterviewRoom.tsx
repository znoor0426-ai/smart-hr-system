import React, { useEffect, useRef, useState } from 'react';
import { Candidate, CandidateStatus, JobDescription } from '../types';
import { getGeminiClient, evaluateInterview } from '../services/geminiService';
import { LiveServerMessage, Modality } from '@google/genai';
import { createPcmBlob, decodeAudioData, base64ToUint8Array } from '../services/audioUtils';
import { Mic, MicOff, PhoneOff, User, Bot, Loader2 } from 'lucide-react';

interface InterviewRoomProps {
  candidate: Candidate;
  job: JobDescription;
  onClose: () => void;
  onComplete: (result: { pass: boolean; feedback: string; score: number }) => void;
}

const InterviewRoom: React.FC<InterviewRoomProps> = ({ candidate, job, onClose, onComplete }) => {
  const [isActive, setIsActive] = useState(false);
  const [isMicOn, setIsMicOn] = useState(true);
  const [transcripts, setTranscripts] = useState<{ source: 'user' | 'model'; text: string }[]>([]);
  const [status, setStatus] = useState<string>("Initializing...");
  const [error, setError] = useState<string | null>(null);

  // Refs for audio handling
  const inputAudioContextRef = useRef<AudioContext | null>(null);
  const outputAudioContextRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const sourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const sessionPromiseRef = useRef<Promise<any> | null>(null);

  const accumulatedUserTranscript = useRef("");
  const accumulatedModelTranscript = useRef("");

  const startSession = async () => {
    try {
      setStatus("Connecting to AI Interviewer...");
      const ai = getGeminiClient();

      // Audio Contexts
      inputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      outputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const inputNode = inputAudioContextRef.current.createGain();
      const outputNode = outputAudioContextRef.current.createGain();
      outputNode.connect(outputAudioContextRef.current.destination);

      // System Instructions
      const systemInstruction = `
        You are an expert HR Interviewer named "Sarah". You are interviewing ${candidate.name} for the role of ${job.title}.
        
        Job Requirements: ${job.requirements}
        
        Your Goal: Assess the candidate's skills, communication, and fit for the role.
        
        Protocol:
        1. Start by welcoming the candidate politely and introducing yourself.
        2. Ask them to introduce themselves.
        3. Ask 3 distinct technical or situational questions relevant to the job.
        4. Be professional but conversational.
        5. After about 3-4 minutes or 4 questions, thank them and end the interview.
        
        IMPORTANT: Keep your responses concise (under 2 sentences usually) to allow for natural back-and-forth.
      `;

      sessionPromiseRef.current = ai.live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-09-2025',
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } },
          },
          systemInstruction: systemInstruction,
          inputAudioTranscription: { model: "gemini-2.5-flash" },
          outputAudioTranscription: { model: "gemini-2.5-flash" }
        },
        callbacks: {
            onopen: () => {
              setStatus("Interview in Progress");
              setIsActive(true);
              
              const source = inputAudioContextRef.current!.createMediaStreamSource(stream);
              // Use ScriptProcessor for raw PCM access (standard for this API usage)
              const scriptProcessor = inputAudioContextRef.current!.createScriptProcessor(4096, 1, 1);
              processorRef.current = scriptProcessor;

              scriptProcessor.onaudioprocess = (e) => {
                if (!isMicOn) return;
                const inputData = e.inputBuffer.getChannelData(0);
                const pcmBlob = createPcmBlob(inputData);
                sessionPromiseRef.current?.then((session) => {
                  session.sendRealtimeInput({ media: pcmBlob });
                });
              };

              source.connect(scriptProcessor);
              scriptProcessor.connect(inputAudioContextRef.current!.destination);
            },
            onmessage: async (message: LiveServerMessage) => {
               // Handle Audio
               const audioData = message.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
               if (audioData && outputAudioContextRef.current) {
                 const ctx = outputAudioContextRef.current;
                 nextStartTimeRef.current = Math.max(nextStartTimeRef.current, ctx.currentTime);
                 
                 const audioBuffer = await decodeAudioData(
                   base64ToUint8Array(audioData),
                   ctx,
                   24000,
                   1
                 );
                 
                 const source = ctx.createBufferSource();
                 source.buffer = audioBuffer;
                 source.connect(outputNode); // connect to gain node -> destination
                 source.addEventListener('ended', () => {
                   sourcesRef.current.delete(source);
                 });
                 source.start(nextStartTimeRef.current);
                 nextStartTimeRef.current += audioBuffer.duration;
                 sourcesRef.current.add(source);
               }

               // Handle Transcripts
               if (message.serverContent?.outputTranscription?.text) {
                 accumulatedModelTranscript.current += message.serverContent.outputTranscription.text;
               }
               if (message.serverContent?.inputTranscription?.text) {
                 accumulatedUserTranscript.current += message.serverContent.inputTranscription.text;
               }

               if (message.serverContent?.turnComplete) {
                 if (accumulatedUserTranscript.current) {
                   setTranscripts(prev => [...prev, { source: 'user', text: accumulatedUserTranscript.current }]);
                   accumulatedUserTranscript.current = "";
                 }
                 if (accumulatedModelTranscript.current) {
                   setTranscripts(prev => [...prev, { source: 'model', text: accumulatedModelTranscript.current }]);
                   accumulatedModelTranscript.current = "";
                 }
               }
            },
            onclose: () => {
              setStatus("Connection closed.");
              setIsActive(false);
            },
            onerror: (err) => {
              console.error(err);
              setError("Connection error. Please try again.");
              setIsActive(false);
            }
        }
      });

    } catch (err: any) {
      console.error(err);
      setError(err.message || "Failed to start interview.");
    }
  };

  const endInterview = async () => {
    // Cleanup
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
    }
    if (processorRef.current) {
      processorRef.current.disconnect();
    }
    if (inputAudioContextRef.current) {
      inputAudioContextRef.current.close();
    }
    if (outputAudioContextRef.current) {
      outputAudioContextRef.current.close();
    }
    
    // Close live session if possible (wrapper doesn't expose clean close easily but stopping stream helps)
    // There isn't a direct .close() on the session object in the simple example, 
    // but stopping media and context is sufficient for the client side.

    setIsActive(false);
    setStatus("Evaluating Interview...");

    // Compile full transcript
    const fullTranscript = transcripts.map(t => `${t.source.toUpperCase()}: ${t.text}`).join('\n');
    
    // Evaluate
    const result = await evaluateInterview(fullTranscript, job.requirements);
    onComplete(result);
  };

  useEffect(() => {
    startSession();
    return () => {
      // Cleanup on unmount
      streamRef.current?.getTracks().forEach(t => t.stop());
      inputAudioContextRef.current?.close();
      outputAudioContextRef.current?.close();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggleMic = () => {
    setIsMicOn(!isMicOn);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/90 backdrop-blur-sm animate-in fade-in duration-300">
      <div className="bg-white w-full max-w-4xl h-[80vh] rounded-2xl shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="bg-slate-50 border-b border-slate-100 p-6 flex justify-between items-center">
          <div>
            <h2 className="text-xl font-bold text-slate-800">Interview Room</h2>
            <p className="text-sm text-slate-500">Candidate: {candidate.name} • Role: {job.title}</p>
          </div>
          <div className="flex items-center space-x-3">
             <div className={`flex items-center space-x-2 px-3 py-1 rounded-full text-xs font-medium ${isActive ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
               <span className={`w-2 h-2 rounded-full ${isActive ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'}`}></span>
               <span>{status}</span>
             </div>
          </div>
        </div>

        {/* Main Content */}
        <div className="flex-1 overflow-hidden flex">
           {/* Visualizer / Avatar */}
           <div className="w-1/3 bg-slate-900 flex flex-col items-center justify-center p-8 border-r border-slate-800 relative">
              <div className="relative">
                 <div className={`w-32 h-32 rounded-full flex items-center justify-center mb-6 transition-all duration-500 ${isActive ? 'bg-indigo-600 shadow-[0_0_40px_rgba(79,70,229,0.5)]' : 'bg-slate-700'}`}>
                    <Bot size={48} className="text-white" />
                 </div>
                 {isActive && (
                   <>
                    <div className="absolute inset-0 rounded-full border-4 border-indigo-500 opacity-20 animate-ping"></div>
                    <div className="absolute inset-0 rounded-full border border-indigo-400 opacity-40 animate-pulse delay-75"></div>
                   </>
                 )}
              </div>
              
              <h3 className="text-white font-medium text-lg mb-1">AI Recruiter</h3>
              <p className="text-slate-400 text-sm text-center">Listening & Analyzing...</p>

              {error && (
                <div className="mt-8 p-4 bg-red-900/50 border border-red-500/50 rounded-lg text-red-200 text-sm">
                  {error}
                </div>
              )}
           </div>

           {/* Transcript / Chat View */}
           <div className="w-2/3 bg-white flex flex-col">
              <div className="flex-1 overflow-y-auto p-6 space-y-4">
                 {transcripts.length === 0 && (
                   <div className="h-full flex items-center justify-center text-slate-400 text-sm italic">
                     Conversation will appear here...
                   </div>
                 )}
                 {transcripts.map((t, idx) => (
                   <div key={idx} className={`flex ${t.source === 'user' ? 'justify-end' : 'justify-start'}`}>
                      <div className={`max-w-[80%] p-4 rounded-2xl text-sm ${t.source === 'user' ? 'bg-indigo-600 text-white rounded-br-none' : 'bg-slate-100 text-slate-800 rounded-bl-none'}`}>
                        <p className="font-semibold text-xs opacity-70 mb-1">{t.source === 'user' ? 'Candidate' : 'Recruiter'}</p>
                        {t.text}
                      </div>
                   </div>
                 ))}
                 <div className="h-4"></div>
              </div>
           </div>
        </div>

        {/* Controls */}
        <div className="bg-white border-t border-slate-100 p-6 flex justify-center space-x-6 relative z-10">
           <button 
             onClick={toggleMic}
             className={`w-14 h-14 rounded-full flex items-center justify-center transition-all ${isMicOn ? 'bg-slate-100 text-slate-700 hover:bg-slate-200' : 'bg-red-100 text-red-600'}`}
             title={isMicOn ? "Mute Microphone" : "Unmute Microphone"}
           >
             {isMicOn ? <Mic size={24} /> : <MicOff size={24} />}
           </button>
           
           <button 
             onClick={endInterview}
             className="px-8 h-14 bg-red-600 hover:bg-red-700 text-white font-semibold rounded-full flex items-center space-x-2 transition-all shadow-lg shadow-red-200"
           >
             <PhoneOff size={20} />
             <span>End Interview</span>
           </button>
        </div>
      </div>
    </div>
  );
};

export default InterviewRoom;
