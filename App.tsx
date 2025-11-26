import React, { useState, useEffect } from 'react';
import { Candidate, CandidateStatus, JobDescription, DashboardStats } from './types';
import { parseAndScreenCV } from './services/geminiService';
import Dashboard from './components/Dashboard';
import CandidateList from './components/CandidateList';
import InterviewRoom from './components/InterviewRoom';
import { Layout, Plus, Search, UploadCloud, Briefcase, Menu, Loader2 } from 'lucide-react';

const MOCK_JOB: JobDescription = {
  id: 'job-1',
  title: 'Senior Frontend Engineer',
  department: 'Engineering',
  requirements: '5+ years of React experience. Strong TypeScript skills. Experience with Tailwind CSS. Knowledge of AI integration is a plus. Good communication skills.'
};

const App: React.FC = () => {
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [currentView, setCurrentView] = useState<'dashboard' | 'candidates' | 'jobs'>('dashboard');
  const [activeInterview, setActiveInterview] = useState<Candidate | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [jobDescription, setJobDescription] = useState(MOCK_JOB.requirements);

  const stats: DashboardStats = {
    total: candidates.length,
    shortlisted: candidates.filter(c => c.status === CandidateStatus.SHORTLISTED).length,
    rejected: candidates.filter(c => c.status === CandidateStatus.REJECTED).length,
    hired: candidates.filter(c => c.status === CandidateStatus.PASSED).length,
  };

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    try {
      const reader = new FileReader();
      reader.onload = async (e) => {
        const base64Data = (e.target?.result as string).split(',')[1];
        
        // Call Gemini to parse and screen
        const result = await parseAndScreenCV(base64Data, file.type, jobDescription);
        
        const newCandidate: Candidate = {
          id: Math.random().toString(36).substring(7),
          name: result.name || "Unknown Candidate",
          email: result.email || "No Email",
          roleApplied: MOCK_JOB.title,
          skills: result.skills || [],
          experienceYears: result.experienceYears || 0,
          score: result.relevanceScore || 0,
          status: result.isRejected ? CandidateStatus.REJECTED : CandidateStatus.APPLIED,
          summary: result.reasoning || "No analysis provided.",
          fileName: file.name,
          fileData: base64Data,
          mimeType: file.type
        };

        setCandidates(prev => [newCandidate, ...prev]);
        setIsUploading(false);
      };
      reader.readAsDataURL(file);
    } catch (error) {
      console.error("Upload failed", error);
      setIsUploading(false);
      alert("Failed to process CV. Please try again.");
    }
  };

  const updateCandidateStatus = (id: string, status: CandidateStatus, extra?: Partial<Candidate>) => {
    setCandidates(prev => prev.map(c => c.id === id ? { ...c, status, ...extra } : c));
  };

  return (
    <div className="min-h-screen bg-slate-50 flex font-sans">
      {/* Sidebar */}
      <aside className="w-64 bg-white border-r border-slate-200 hidden md:flex flex-col fixed h-full z-10">
        <div className="p-6 border-b border-slate-100 flex items-center space-x-2">
          <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center">
            <Layout className="text-white" size={18} />
          </div>
          <span className="text-xl font-bold text-slate-800">TalentAI</span>
        </div>
        
        <nav className="flex-1 p-4 space-y-2">
          <button 
            onClick={() => setCurrentView('dashboard')}
            className={`w-full flex items-center space-x-3 px-4 py-3 rounded-lg transition-colors ${currentView === 'dashboard' ? 'bg-indigo-50 text-indigo-600' : 'text-slate-600 hover:bg-slate-50'}`}
          >
            <Layout size={20} />
            <span className="font-medium">Dashboard</span>
          </button>
          <button 
            onClick={() => setCurrentView('candidates')}
            className={`w-full flex items-center space-x-3 px-4 py-3 rounded-lg transition-colors ${currentView === 'candidates' ? 'bg-indigo-50 text-indigo-600' : 'text-slate-600 hover:bg-slate-50'}`}
          >
            <Search size={20} />
            <span className="font-medium">Candidates</span>
          </button>
          <button 
            onClick={() => setCurrentView('jobs')}
            className={`w-full flex items-center space-x-3 px-4 py-3 rounded-lg transition-colors ${currentView === 'jobs' ? 'bg-indigo-50 text-indigo-600' : 'text-slate-600 hover:bg-slate-50'}`}
          >
            <Briefcase size={20} />
            <span className="font-medium">Jobs</span>
          </button>
        </nav>

        <div className="p-6 border-t border-slate-100">
           <div className="bg-slate-900 rounded-xl p-4 text-white">
             <p className="text-xs text-slate-400 mb-1">Active Job</p>
             <p className="font-semibold text-sm truncate">{MOCK_JOB.title}</p>
           </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 md:ml-64 p-8">
        {/* Top Header */}
        <header className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              {currentView === 'dashboard' && 'Overview'}
              {currentView === 'candidates' && 'Candidate Pool'}
              {currentView === 'jobs' && 'Job Settings'}
            </h1>
            <p className="text-slate-500 text-sm mt-1">Manage your recruitment pipeline efficiently.</p>
          </div>
          
          <div className="flex items-center space-x-4">
             <label className={`flex items-center space-x-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg cursor-pointer transition-all shadow-md shadow-indigo-200 ${isUploading ? 'opacity-75 cursor-wait' : ''}`}>
               {isUploading ? <Loader2 size={18} className="animate-spin" /> : <UploadCloud size={18} />}
               <span className="font-medium text-sm">{isUploading ? 'Analyzing CV...' : 'Upload CV'}</span>
               <input type="file" className="hidden" accept=".pdf,.png,.jpg,.jpeg,.txt" onChange={handleFileUpload} disabled={isUploading} />
             </label>
          </div>
        </header>

        {/* Views */}
        {currentView === 'dashboard' && <Dashboard stats={stats} />}
        
        {currentView === 'candidates' && (
          <CandidateList 
            candidates={candidates}
            onStartInterview={(id) => {
              const c = candidates.find(can => can.id === id);
              if(c) setActiveInterview(c);
            }}
            onShortlist={(id) => updateCandidateStatus(id, CandidateStatus.SHORTLISTED)}
            onReject={(id) => updateCandidateStatus(id, CandidateStatus.REJECTED)}
          />
        )}

        {currentView === 'jobs' && (
          <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-100 max-w-2xl">
             <h3 className="text-lg font-semibold text-slate-800 mb-4">Job Description</h3>
             <label className="block text-sm font-medium text-slate-700 mb-2">Requirements</label>
             <textarea 
               className="w-full h-48 p-4 border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none text-slate-600 text-sm leading-relaxed"
               value={jobDescription}
               onChange={(e) => setJobDescription(e.target.value)}
             />
             <div className="mt-4 flex justify-end">
               <button className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700">Save Changes</button>
             </div>
          </div>
        )}
      </main>

      {/* Interview Modal */}
      {activeInterview && (
        <InterviewRoom 
          candidate={activeInterview}
          job={MOCK_JOB}
          onClose={() => setActiveInterview(null)}
          onComplete={(result) => {
            updateCandidateStatus(activeInterview.id, result.pass ? CandidateStatus.PASSED : CandidateStatus.FAILED, { interviewFeedback: result.feedback });
            setActiveInterview(null);
          }}
        />
      )}
    </div>
  );
};

export default App;
