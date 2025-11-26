import React from 'react';
import { Candidate, CandidateStatus } from '../types';
import { FileText, Phone, Mail, Award, XCircle, CheckCircle, Mic } from 'lucide-react';

interface CandidateListProps {
  candidates: Candidate[];
  onStartInterview: (candidate: Candidate) => void;
  onReject: (id: string) => void;
  onShortlist: (id: string) => void;
}

const CandidateList: React.FC<CandidateListProps> = ({ candidates, onStartInterview, onReject, onShortlist }) => {
  const getStatusColor = (status: CandidateStatus) => {
    switch (status) {
      case CandidateStatus.PASSED: return 'bg-emerald-100 text-emerald-700 border-emerald-200';
      case CandidateStatus.FAILED: return 'bg-red-100 text-red-700 border-red-200';
      case CandidateStatus.REJECTED: return 'bg-slate-100 text-slate-500 border-slate-200';
      case CandidateStatus.SHORTLISTED: return 'bg-blue-100 text-blue-700 border-blue-200';
      case CandidateStatus.INTERVIEWING: return 'bg-purple-100 text-purple-700 border-purple-200';
      default: return 'bg-gray-100 text-gray-600 border-gray-200';
    }
  };

  return (
    <div className="bg-white rounded-xl shadow-sm border border-slate-100 overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-100">
              <th className="p-4 text-xs font-semibold text-slate-500 uppercase tracking-wider">Candidate</th>
              <th className="p-4 text-xs font-semibold text-slate-500 uppercase tracking-wider">Experience</th>
              <th className="p-4 text-xs font-semibold text-slate-500 uppercase tracking-wider">Score</th>
              <th className="p-4 text-xs font-semibold text-slate-500 uppercase tracking-wider">Status</th>
              <th className="p-4 text-xs font-semibold text-slate-500 uppercase tracking-wider">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {candidates.map((candidate) => (
              <tr key={candidate.id} className="hover:bg-slate-50 transition-colors">
                <td className="p-4">
                  <div className="flex items-center space-x-3">
                    <div className="w-10 h-10 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-600 font-bold">
                      {candidate.name.charAt(0)}
                    </div>
                    <div>
                      <p className="font-medium text-slate-900">{candidate.name}</p>
                      <p className="text-xs text-slate-500 flex items-center space-x-1">
                        <Mail size={12} /> <span>{candidate.email}</span>
                      </p>
                    </div>
                  </div>
                </td>
                <td className="p-4 text-sm text-slate-600">
                  {candidate.experienceYears} Years
                </td>
                <td className="p-4">
                  <div className="flex items-center space-x-2">
                    <span className={`font-bold ${candidate.score >= 80 ? 'text-emerald-600' : candidate.score >= 60 ? 'text-amber-600' : 'text-slate-400'}`}>
                      {candidate.score}%
                    </span>
                    <div className="w-16 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                      <div 
                        className={`h-full rounded-full ${candidate.score >= 80 ? 'bg-emerald-500' : candidate.score >= 60 ? 'bg-amber-500' : 'bg-slate-300'}`}
                        style={{ width: `${candidate.score}%` }}
                      ></div>
                    </div>
                  </div>
                </td>
                <td className="p-4">
                  <span className={`px-2 py-1 text-xs font-medium rounded-full border ${getStatusColor(candidate.status)}`}>
                    {candidate.status}
                  </span>
                </td>
                <td className="p-4">
                  <div className="flex items-center space-x-2">
                    {candidate.status === CandidateStatus.APPLIED && (
                       <>
                         <button 
                            onClick={() => onShortlist(candidate.id)}
                            className="p-2 text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors"
                            title="Shortlist"
                         >
                           <CheckCircle size={18} />
                         </button>
                         <button 
                            onClick={() => onReject(candidate.id)}
                            className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                            title="Reject"
                         >
                           <XCircle size={18} />
                         </button>
                       </>
                    )}
                    {candidate.status === CandidateStatus.SHORTLISTED && (
                      <button 
                        onClick={() => onStartInterview(candidate.id)}
                        className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium rounded-lg flex items-center space-x-1 transition-colors shadow-sm"
                      >
                        <Mic size={14} />
                        <span>Interview</span>
                      </button>
                    )}
                    {candidate.status === CandidateStatus.PASSED && (
                       <span className="text-xs text-emerald-600 font-medium">Ready to Hire</span>
                    )}
                     {candidate.status === CandidateStatus.FAILED && (
                       <span className="text-xs text-slate-400 font-medium">Feedback Sent</span>
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {candidates.length === 0 && (
              <tr>
                <td colSpan={5} className="p-8 text-center text-slate-400">
                  <FileText size={48} className="mx-auto mb-3 opacity-20" />
                  <p>No candidates found. Upload a CV to get started.</p>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default CandidateList;
