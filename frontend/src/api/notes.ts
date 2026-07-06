import api from './axios';

export interface RecruiterNotesResponse {
  resume_id: string;
  rating: number;
  comments: string;
  coding_score?: number;
  design_score?: number;
  comm_score?: number;
  logic_score?: number;
  recommendation?: string;
}

export interface OutreachGenerateResponse {
  subject: string;
  body: string;
  candidate_name: string;
  email: string;
  template_type: string;
}

export const getRecruiterNotes = async (resumeId: string): Promise<RecruiterNotesResponse> => {
  const response = await api.get<RecruiterNotesResponse>(`/notes/${resumeId}`);
  return response.data;
};

export const saveRecruiterNotes = async (
  resumeId: string,
  payload: {
    rating: number;
    comments: string;
    coding_score: number;
    design_score: number;
    comm_score: number;
    logic_score: number;
    recommendation: string;
  }
): Promise<any> => {
  const response = await api.post(`/notes/${resumeId}`, payload);
  return response.data;
};

export const generateOutreachEmail = async (payload: {
  candidate_name: string;
  email: string;
  job_title: string;
  match_score: number;
  template_type: 'interview' | 'screening' | 'rejection';
  matched_skills: string[];
}): Promise<OutreachGenerateResponse> => {
  const response = await api.post<OutreachGenerateResponse>('/outreach/generate', payload);
  return response.data;
};
