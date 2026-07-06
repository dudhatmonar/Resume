// Authentication Types
export interface User {
  id: string;
  name: string;
  email: string;
  created_at: string;
}

export interface AuthToken {
  access_token: string;
  token_type: string;
}

// Job Types
export interface Job {
  id: string;
  title: string;
  description: string;
  required_skills: string[];
  experience_required: number;
  location: string;
  created_at: string;
  created_by?: string;
  department?: string;
  education?: string;
  salary?: string;
  status?: 'Open' | 'Closed';
}

export interface JobCreate {
  title: string;
  description: string;
  required_skills: string[];
  experience_required: number;
  location: string;
  department?: string;
  education?: string;
  salary?: string;
  status?: 'Open' | 'Closed';
}

// Resume Types
export type ResumeStatus = 'Not Applied' | 'Applied' | 'Screening' | 'Shortlisted' | 'Interview' | 'Selected' | 'Rejected';

export interface Resume {
  id: string;
  file_url: string;
  extracted_text: string;
  candidate_name: string;
  email: string;
  phone: string;
  skills: string[];
  status: ResumeStatus;
  created_at: string;
}

export interface ExtractedData {
  resume_id?: string;
  candidate_name: string;
  email: string;
  phone: string;
  skills: string[];
  education?: string;
  experience?: string;
  message: string;
  characters: number;
  extracted_text?: string;
  ai_summary?: string;
  file_url?: string;
  rating?: number;
  status?: string;
  uploaded_by?: string;
}

// Matching Types
export interface MatchResult {
  candidate_name: string;
  resume_id: string;
  job_title: string;
  match_score: number;
  matched_skills: string[];
  missing_skills: string[];
  file_url?: string;
}

// Ranking Types
export interface CandidateScore {
  criteria?: string;
  score: number;
}

export interface RankedCandidate {
  candidate_name: string;
  email?: string;
  rank: number;
  resume_id?: string;
  match_score?: number;
  overall_score: number;
  scores?: CandidateScore[];
}

// ATS Types
export interface CandidateATS {
  id: string;
  resume_id: string;
  job_id: string;
  status: ResumeStatus;
  score: number;
  created_at: string;
}

// API Error
export interface ApiError {
  detail: string;
  status_code?: number;
}
