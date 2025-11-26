export enum CandidateStatus {
  APPLIED = 'APPLIED',
  SCREENING = 'SCREENING',
  REJECTED = 'REJECTED',
  SHORTLISTED = 'SHORTLISTED',
  INTERVIEWING = 'INTERVIEWING',
  PASSED = 'PASSED',
  FAILED = 'FAILED'
}

export interface Candidate {
  id: string;
  name: string;
  email: string;
  phone?: string;
  roleApplied: string;
  skills: string[];
  experienceYears: number;
  score: number;
  status: CandidateStatus;
  summary: string;
  fileName: string;
  fileData: string; // Base64
  mimeType: string;
  interviewFeedback?: string;
  interviewTranscript?: string;
}

export interface JobDescription {
  id: string;
  title: string;
  department: string;
  requirements: string;
}

export interface DashboardStats {
  total: number;
  shortlisted: number;
  rejected: number;
  hired: number;
}