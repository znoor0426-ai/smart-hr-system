import { GoogleGenAI, Type, Schema } from "@google/genai";
import { Candidate } from "../types";

// Initialize Gemini Client
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

// Schema for CV Parsing
const cvParsingSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    name: { type: Type.STRING },
    email: { type: Type.STRING },
    phone: { type: Type.STRING },
    skills: { type: Type.ARRAY, items: { type: Type.STRING } },
    experienceYears: { type: Type.NUMBER },
    summary: { type: Type.STRING },
    relevanceScore: { type: Type.NUMBER, description: "Score from 0 to 100 based on fit for the job" },
    reasoning: { type: Type.STRING, description: "Why this candidate was scored this way" },
    isRejected: { type: Type.BOOLEAN }
  },
  required: ["name", "email", "skills", "experienceYears", "summary", "relevanceScore", "reasoning", "isRejected"]
};

export const parseAndScreenCV = async (
  fileBase64: string, 
  mimeType: string, 
  jobDescription: string
): Promise<any> => {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: mimeType,
              data: fileBase64
            }
          },
          {
            text: `You are an expert HR AI. Analyze this CV against the following Job Description: 
            
            ${jobDescription}

            Extract the candidate's details and evaluate them.
            If the candidate clearly does not meet the requirements, mark isRejected as true.
            Provide a relevance score (0-100) based on skills match, experience, and role fit.`
          }
        ]
      },
      config: {
        responseMimeType: "application/json",
        responseSchema: cvParsingSchema
      }
    });

    return JSON.parse(response.text || "{}");
  } catch (error) {
    console.error("Error parsing CV:", error);
    throw error;
  }
};

export const evaluateInterview = async (
  transcript: string,
  jobDescription: string
): Promise<{ pass: boolean; feedback: string; score: number }> => {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: `You are a Senior Hiring Manager. Review the following interview transcript for a position described below.
      
      Job Description: ${jobDescription}

      Transcript:
      ${transcript}

      Decide if the candidate PASSES or FAILS. 
      Provide a score (0-100) on confidence, clarity, and technical correctness.
      Provide constructive feedback to the candidate.
      
      Output JSON: { "pass": boolean, "score": number, "feedback": string }`,
      config: {
        responseMimeType: "application/json"
      }
    });
    
    return JSON.parse(response.text || "{}");
  } catch (error) {
    console.error("Error evaluating interview:", error);
    return { pass: false, feedback: "Error processing interview.", score: 0 };
  }
};

export const getGeminiClient = () => ai;
