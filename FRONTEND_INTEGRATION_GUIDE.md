# Frontend Integration Architecture & Implementation Guide

## System Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────┐
│                         FRONTEND LAYER                          │
│                    (React + TypeScript + Vite)                  │
└─────────────────────────────────────────────────────────────────┘
                              ↓
                    ┌─────────────────────┐
                    │   Local Storage     │
                    │  (JWT Token, Auth)  │
                    └─────────────────────┘
                              ↓
        ┌─────────────────────────────────────────────┐
        │          Context Providers (Global State)   │
        ├─────────────────────────────────────────────┤
        │  AuthContext | JobsContext | ResumesContext │
        │  MatchingContext | RankingContext | ATSCtx  │
        └─────────────────────────────────────────────┘
                              ↓
        ┌─────────────────────────────────────────────┐
        │      Page Components (Tab Views)            │
        ├─────────────────────────────────────────────┤
        │ JobsPage | ResumesPage | MatchingPage etc   │
        └─────────────────────────────────────────────┘
                              ↓
        ┌─────────────────────────────────────────────┐
        │      UI Components (Reusable)               │
        ├─────────────────────────────────────────────┤
        │ Forms | Cards | Modals | Badges | Bars etc  │
        └─────────────────────────────────────────────┘
                              ↓
        ┌─────────────────────────────────────────────┐
        │         Axios HTTP Client                   │
        ├─────────────────────────────────────────────┤
        │ • Request Interceptor (Add JWT)             │
        │ • Response Interceptor (Handle 401)         │
        │ • Error Handler                             │
        └─────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│                       BACKEND API LAYER                         │
│                    (FastAPI on localhost:8000)                  │
│                                                                 │
│  ┌──────────────┬──────────────┬──────────────────────────┐   │
│  │  Auth Routes │  Job Routes  │  Resume Routes           │   │
│  ├──────────────┴──────────────┴──────────────────────────┤   │
│  │  Matching Routes │ Ranking Routes │ ATS Routes          │   │
│  └────────────────────────────────────────────────────────┘   │
│                              ↓                                  │
│  ┌──────────────────────────────────────────────────────┐     │
│  │           Business Logic Layer (Services)            │     │
│  │   auth_service | job_service | resume_service etc   │     │
│  └──────────────────────────────────────────────────────┘     │
│                              ↓                                  │
│  ┌──────────────────────────────────────────────────────┐     │
│  │      AI/ML Layer (Extraction & Matching)             │     │
│  │   parser | extractor | matcher | ranker              │     │
│  └──────────────────────────────────────────────────────┘     │
│                              ↓                                  │
└─────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│                    DATABASE LAYER                               │
│                   (Supabase/PostgreSQL)                         │
│                                                                 │
│  Tables: users | jobs | resumes | candidate_scores | etc       │
└─────────────────────────────────────────────────────────────────┘
```

---

## Authentication Integration Flow

### Step 1: Setup AuthContext

```typescript
// frontend/src/context/AuthContext.tsx

import React, { createContext, useContext, useEffect, useState } from 'react';
import api from '../api/axios';

export interface User {
  id: string;
  name: string;
  email: string;
  created_at: string;
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  loading: boolean;
  error: string | null;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(
    () => localStorage.getItem('access_token')
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // On app load, verify token and get user info
  useEffect(() => {
    if (token) {
      verifyToken();
    }
  }, []);

  const verifyToken = async () => {
    try {
      const response = await api.get('/auth/me');
      setUser(response.data.user);
    } catch (err) {
      localStorage.removeItem('access_token');
      setToken(null);
    }
  };

  const login = async (email: string, password: string) => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.post('/auth/login', { email, password });
      const { access_token } = response.data;
      setToken(access_token);
      localStorage.setItem('access_token', access_token);
      await verifyToken();
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Login failed');
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const register = async (name: string, email: string, password: string) => {
    setLoading(true);
    setError(null);
    try {
      await api.post('/auth/register', { name, email, password });
      // After registration, redirect to login (handled in component)
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Registration failed');
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const logout = () => {
    setUser(null);
    setToken(null);
    localStorage.removeItem('access_token');
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: !!token,
        loading,
        error,
        login,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
}
```

### Step 2: Setup Axios Interceptor

```typescript
// frontend/src/api/axios.ts

import axios from 'axios';

const api = axios.create({
  baseURL: 'http://localhost:8000',
  timeout: 10000,
});

// Request interceptor - add JWT token to headers
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('access_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Response interceptor - handle 401 errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // Token expired or invalid
      localStorage.removeItem('access_token');
      window.location.href = '/login'; // Redirect to login
    }
    return Promise.reject(error);
  }
);

export default api;
```

### Step 3: Setup App.tsx with Routes

```typescript
// frontend/src/App.tsx

import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';

// Auth Pages
import LoginPage from './pages/Login';
import RegisterPage from './pages/Register';

// Main Pages
import Dashboard from './pages/Dashboard';

function App() {
  return (
    <Router>
      <AuthProvider>
        <Routes>
          {/* Public Routes */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          
          {/* Protected Routes */}
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <Dashboard />
              </ProtectedRoute>
            }
          />
          
          {/* Redirect root to dashboard */}
          <Route path="/" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
        </Routes>
      </AuthProvider>
    </Router>
  );
}

export default App;
```

---

## Feature Implementation Guides

### Feature 1: Jobs Management Implementation

#### Step 1: Create JobsContext

```typescript
// frontend/src/context/JobsContext.tsx

import React, { createContext, useContext, useState } from 'react';
import api from '../api/axios';

export interface Job {
  id: string;
  title: string;
  description: string;
  required_skills: string[];
  experience_required: number;
  location: string;
  created_at: string;
}

export interface JobCreate {
  title: string;
  description: string;
  required_skills: string[];
  experience_required: number;
  location: string;
}

interface JobsContextType {
  jobs: Job[];
  loading: boolean;
  error: string | null;
  fetchJobs: () => Promise<void>;
  createJob: (job: JobCreate) => Promise<Job>;
  updateJob: (id: string, job: Partial<JobCreate>) => Promise<Job>;
  deleteJob: (id: string) => Promise<void>;
}

const JobsContext = createContext<JobsContextType | undefined>(undefined);

export function JobsProvider({ children }: { children: React.ReactNode }) {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchJobs = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.get('/jobs/');
      setJobs(response.data);
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to fetch jobs');
    } finally {
      setLoading(false);
    }
  };

  const createJob = async (job: JobCreate) => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.post('/jobs/', job);
      const newJob = response.data[0]; // Backend returns array
      setJobs([...jobs, newJob]);
      return newJob;
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to create job');
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const updateJob = async (id: string, job: Partial<JobCreate>) => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.put(`/jobs/${id}`, job);
      const updated = response.data[0];
      setJobs(jobs.map(j => j.id === id ? updated : j));
      return updated;
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to update job');
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const deleteJob = async (id: string) => {
    setLoading(true);
    setError(null);
    try {
      await api.delete(`/jobs/${id}`);
      setJobs(jobs.filter(j => j.id !== id));
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to delete job');
      throw err;
    } finally {
      setLoading(false);
    }
  };

  return (
    <JobsContext.Provider value={{ jobs, loading, error, fetchJobs, createJob, updateJob, deleteJob }}>
      {children}
    </JobsContext.Provider>
  );
}

export function useJobs() {
  const context = useContext(JobsContext);
  if (context === undefined) {
    throw new Error('useJobs must be used within JobsProvider');
  }
  return context;
}
```

#### Step 2: Create JobsList Component

```typescript
// frontend/src/components/jobs/JobsList.tsx

import { useEffect } from 'react';
import { useJobs } from '../../context/JobsContext';
import JobCard from './JobCard';
import Loading from '../shared/Loading';
import ErrorMessage from '../shared/ErrorMessage';

export default function JobsList() {
  const { jobs, loading, error, fetchJobs } = useJobs();

  useEffect(() => {
    fetchJobs();
  }, []);

  if (loading) return <Loading />;
  if (error) return <ErrorMessage message={error} onRetry={fetchJobs} />;
  if (jobs.length === 0) return <div>No jobs found</div>;

  return (
    <div className="jobs-grid">
      {jobs.map(job => (
        <JobCard key={job.id} job={job} />
      ))}
    </div>
  );
}
```

#### Step 3: Create JobCard Component

```typescript
// frontend/src/components/jobs/JobCard.tsx

import { Job } from '../../context/JobsContext';
import { useState } from 'react';
import EditJobModal from '../shared/Modals/EditJobModal';
import ConfirmDialog from '../shared/ConfirmDialog';

interface JobCardProps {
  job: Job;
}

export default function JobCard({ job }: JobCardProps) {
  const [showEdit, setShowEdit] = useState(false);
  const [showDelete, setShowDelete] = useState(false);

  return (
    <>
      <div className="job-card">
        <h3>{job.title}</h3>
        <p className="location">{job.location}</p>
        <p className="description">{job.description.substring(0, 100)}...</p>
        
        <div className="skills">
          {job.required_skills.map(skill => (
            <span key={skill} className="skill-badge">{skill}</span>
          ))}
        </div>
        
        <div className="meta">
          <span>Experience: {job.experience_required} years</span>
          <span>{new Date(job.created_at).toLocaleDateString()}</span>
        </div>
        
        <div className="actions">
          <button onClick={() => setShowEdit(true)}>Edit</button>
          <button onClick={() => setShowDelete(true)}>Delete</button>
          <button>View Details</button>
        </div>
      </div>

      {showEdit && <EditJobModal job={job} onClose={() => setShowEdit(false)} />}
      {showDelete && <ConfirmDialog message="Delete this job?" onConfirm={() => {}} onCancel={() => setShowDelete(false)} />}
    </>
  );
}
```

---

### Feature 2: Resume Upload Implementation

#### Step 1: Create ResumesContext

```typescript
// frontend/src/context/ResumesContext.tsx

import React, { createContext, useContext, useState } from 'react';
import api from '../api/axios';

export interface Resume {
  id: string;
  file_url: string;
  extracted_text: string;
  candidate_name: string;
  email: string;
  phone: string;
  skills: string[];
  status: 'Applied' | 'Screening' | 'Shortlisted' | 'Interview' | 'Selected' | 'Rejected';
  created_at: string;
}

interface ResumesContextType {
  resumes: Resume[];
  loading: boolean;
  error: string | null;
  uploadProgress: number;
  uploadResume: (file: File) => Promise<any>;
  generateSummary: (text: string) => Promise<any>;
}

const ResumesContext = createContext<ResumesContextType | undefined>(undefined);

export function ResumesProvider({ children }: { children: React.ReactNode }) {
  const [resumes, setResumes] = useState<Resume[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);

  const uploadResume = async (file: File) => {
    // Validate file
    if (!['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'].includes(file.type)) {
      setError('Only PDF and DOCX files allowed');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError('File size must be less than 10MB');
      return;
    }

    setLoading(true);
    setError(null);
    setUploadProgress(0);

    try {
      const formData = new FormData();
      formData.append('file', file);

      const response = await api.post('/resumes/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (progressEvent) => {
          const progress = Math.round((progressEvent.loaded * 100) / progressEvent.total);
          setUploadProgress(progress);
        },
      });

      return response.data;
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to upload resume');
      throw err;
    } finally {
      setLoading(false);
      setUploadProgress(0);
    }
  };

  const generateSummary = async (text: string) => {
    try {
      const response = await api.post('/resumes/resume-summary', { text });
      return response.data;
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to generate summary');
      throw err;
    }
  };

  return (
    <ResumesContext.Provider
      value={{ resumes, loading, error, uploadProgress, uploadResume, generateSummary }}
    >
      {children}
    </ResumesContext.Provider>
  );
}

export function useResumes() {
  const context = useContext(ResumesContext);
  if (context === undefined) {
    throw new Error('useResumes must be used within ResumesProvider');
  }
  return context;
}
```

#### Step 2: Create ResumeUpload Component

```typescript
// frontend/src/components/resumes/ResumeUpload.tsx

import { useState } from 'react';
import { useResumes } from '../../context/ResumesContext';
import ProgressBar from '../shared/ProgressBar';

export default function ResumeUpload() {
  const { uploadResume, loading, error, uploadProgress } = useResumes();
  const [uploadedData, setUploadedData] = useState<any>(null);
  const [dragActive, setDragActive] = useState(false);

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    const files = e.dataTransfer.files;
    if (files.length > 0) {
      await handleFile(files[0]);
    }
  };

  const handleFile = async (file: File) => {
    try {
      const data = await uploadResume(file);
      setUploadedData(data);
    } catch (err) {
      // Error already handled in context
    }
  };

  return (
    <div className="resume-upload">
      <div
        className={`drag-drop-zone ${dragActive ? 'active' : ''}`}
        onDragEnter={handleDrag}
        onDragLeave={handleDrag}
        onDragOver={handleDrag}
        onDrop={handleDrop}
      >
        <p>Drag & drop your resume here</p>
        <input
          type="file"
          accept=".pdf,.docx"
          onChange={(e) => e.target.files && handleFile(e.target.files[0])}
        />
        <button onClick={() => document.querySelector('input[type="file"]')?.click()}>
          Select File
        </button>
      </div>

      {loading && (
        <>
          <p>Uploading... {uploadProgress}%</p>
          <ProgressBar progress={uploadProgress} />
        </>
      )}

      {error && <div className="error">{error}</div>}

      {uploadedData && (
        <div className="extracted-data">
          <h3>Extracted Information</h3>
          <p><strong>Name:</strong> {uploadedData.candidate_name}</p>
          <p><strong>Email:</strong> {uploadedData.email}</p>
          <p><strong>Phone:</strong> {uploadedData.phone}</p>
          <div className="skills">
            {uploadedData.skills.map((skill: string) => (
              <span key={skill} className="skill-badge">{skill}</span>
            ))}
          </div>
          <button onClick={() => setUploadedData(null)}>Upload Another</button>
        </div>
      )}
    </div>
  );
}
```

---

### Feature 3: Matching Implementation

#### Step 1: Create MatchingContext

```typescript
// frontend/src/context/MatchingContext.tsx

import React, { createContext, useContext, useState } from 'react';
import api from '../api/axios';

export interface MatchResult {
  candidate_name: string;
  job_title: string;
  match_score: number;
  matched_skills: string[];
  missing_skills: string[];
}

interface MatchingContextType {
  matchResults: MatchResult[];
  loading: boolean;
  error: string | null;
  matchCandidates: (jobId: string, resumeIds: string[]) => Promise<void>;
}

const MatchingContext = createContext<MatchingContextType | undefined>(undefined);

export function MatchingProvider({ children }: { children: React.ReactNode }) {
  const [matchResults, setMatchResults] = useState<MatchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const matchCandidates = async (jobId: string, resumeIds: string[]) => {
    setLoading(true);
    setError(null);

    try {
      const results: MatchResult[] = [];

      for (const resumeId of resumeIds) {
        const response = await api.post(`/matching/${jobId}/${resumeId}`);
        results.push(response.data);
      }

      // Sort by match_score descending
      results.sort((a, b) => b.match_score - a.match_score);
      setMatchResults(results);
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to match candidates');
    } finally {
      setLoading(false);
    }
  };

  return (
    <MatchingContext.Provider value={{ matchResults, loading, error, matchCandidates }}>
      {children}
    </MatchingContext.Provider>
  );
}

export function useMatching() {
  const context = useContext(MatchingContext);
  if (context === undefined) {
    throw new Error('useMatching must be used within MatchingProvider');
  }
  return context;
}
```

#### Step 2: Create MatchingPage

```typescript
// frontend/src/components/matching/MatchingPage.tsx

import { useState } from 'react';
import { useJobs } from '../../context/JobsContext';
import { useMatching } from '../../context/MatchingContext';
import MatchResults from './MatchResults';
import Loading from '../shared/Loading';

export default function MatchingPage() {
  const { jobs } = useJobs();
  const { matchCandidates, matchResults, loading } = useMatching();
  const [selectedJob, setSelectedJob] = useState<string>('');
  const [selectedResumes, setSelectedResumes] = useState<string[]>([]);

  const handleMatch = async () => {
    if (!selectedJob || selectedResumes.length === 0) {
      alert('Select job and resumes');
      return;
    }
    await matchCandidates(selectedJob, selectedResumes);
  };

  return (
    <div className="matching-page">
      <div className="selection-panel">
        <select value={selectedJob} onChange={(e) => setSelectedJob(e.target.value)}>
          <option value="">Select Job</option>
          {jobs.map(job => (
            <option key={job.id} value={job.id}>{job.title}</option>
          ))}
        </select>

        {/* Resume multi-select would go here */}

        <button onClick={handleMatch} disabled={loading}>
          {loading ? 'Matching...' : 'Run Matching'}
        </button>
      </div>

      {loading && <Loading />}
      {matchResults.length > 0 && <MatchResults results={matchResults} />}
    </div>
  );
}
```

---

### Feature 4: Ranking Implementation

#### Step 1: Create RankingContext

```typescript
// frontend/src/context/RankingContext.tsx

import React, { createContext, useContext, useState } from 'react';
import api from '../api/axios';

export interface RankedCandidate {
  candidate_name: string;
  match_score: number;
}

interface RankingContextType {
  rankedCandidates: RankedCandidate[];
  loading: boolean;
  error: string | null;
  fetchRanking: (jobId: string) => Promise<void>;
}

const RankingContext = createContext<RankingContextType | undefined>(undefined);

export function RankingProvider({ children }: { children: React.ReactNode }) {
  const [rankedCandidates, setRankedCandidates] = useState<RankedCandidate[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchRanking = async (jobId: string) => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.get(`/ranking/${jobId}`);
      setRankedCandidates(response.data);
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to fetch ranking');
    } finally {
      setLoading(false);
    }
  };

  return (
    <RankingContext.Provider value={{ rankedCandidates, loading, error, fetchRanking }}>
      {children}
    </RankingContext.Provider>
  );
}

export function useRanking() {
  const context = useContext(RankingContext);
  if (context === undefined) {
    throw new Error('useRanking must be used within RankingProvider');
  }
  return context;
}
```

---

### Feature 5: ATS Pipeline Implementation

#### Step 1: Create ATSContext

```typescript
// frontend/src/context/ATSContext.tsx

import React, { createContext, useContext, useState } from 'react';
import api from '../api/axios';

type CandidateStatus = 'Applied' | 'Screening' | 'Shortlisted' | 'Interview' | 'Selected' | 'Rejected';

interface ATSContextType {
  candidatesByStatus: { [key in CandidateStatus]: any[] };
  loading: boolean;
  error: string | null;
  updateStatus: (resumeId: string, newStatus: CandidateStatus) => Promise<void>;
}

const ATSContext = createContext<ATSContextType | undefined>(undefined);

export function ATSProvider({ children }: { children: React.ReactNode }) {
  const [candidatesByStatus, setCandidatesByStatus] = useState({
    Applied: [],
    Screening: [],
    Shortlisted: [],
    Interview: [],
    Selected: [],
    Rejected: [],
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const updateStatus = async (resumeId: string, newStatus: CandidateStatus) => {
    setLoading(true);
    setError(null);
    try {
      await api.patch(`/ats/status/${resumeId}`, { status: newStatus });
      // Update local state - move candidate to new status column
      // This is simplified; in real app, fetch updated data
      console.log(`Updated ${resumeId} to ${newStatus}`);
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to update status');
      throw err;
    } finally {
      setLoading(false);
    }
  };

  return (
    <ATSContext.Provider value={{ candidatesByStatus, loading, error, updateStatus }}>
      {children}
    </ATSContext.Provider>
  );
}

export function useATS() {
  const context = useContext(ATSContext);
  if (context === undefined) {
    throw new Error('useATS must be used within ATSProvider');
  }
  return context;
}
```

---

## Common UI Components

### ScoreBar Component

```typescript
// frontend/src/components/shared/ScoreBar.tsx

interface ScoreBarProps {
  score: number; // 0-100
  showPercentage?: boolean;
}

export default function ScoreBar({ score, showPercentage = true }: ScoreBarProps) {
  const getColor = () => {
    if (score >= 80) return 'green';
    if (score >= 50) return 'yellow';
    return 'red';
  };

  return (
    <div className="score-bar">
      <div className="bar-background">
        <div
          className={`bar-fill ${getColor()}`}
          style={{ width: `${score}%` }}
        />
      </div>
      {showPercentage && <span>{score.toFixed(1)}%</span>}
    </div>
  );
}
```

### SkillBadge Component

```typescript
// frontend/src/components/shared/SkillBadge.tsx

interface SkillBadgeProps {
  skill: string;
  type?: 'matched' | 'missing' | 'default';
}

export default function SkillBadge({ skill, type = 'default' }: SkillBadgeProps) {
  return <span className={`skill-badge skill-badge-${type}`}>{skill}</span>;
}
```

### ConfirmDialog Component

```typescript
// frontend/src/components/shared/ConfirmDialog.tsx

interface ConfirmDialogProps {
  message: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export default function ConfirmDialog({ message, onConfirm, onCancel }: ConfirmDialogProps) {
  return (
    <div className="modal-overlay">
      <div className="confirm-dialog">
        <p>{message}</p>
        <div className="actions">
          <button onClick={onConfirm} className="btn-danger">Confirm</button>
          <button onClick={onCancel} className="btn-secondary">Cancel</button>
        </div>
      </div>
    </div>
  );
}
```

---

## CSS Styling Strategy

### Use Tailwind CSS or Custom CSS?

**Option 1: Tailwind CSS (Recommended)**
```bash
npm install -D tailwindcss postcss autoprefixer
npx tailwindcss init -p
```

Then use in components:
```tsx
<div className="p-4 bg-white rounded-lg shadow-md hover:shadow-lg">
  <h3 className="text-lg font-bold text-gray-900">Job Title</h3>
  <p className="text-gray-600">Location</p>
  <button className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700">
    Edit
  </button>
</div>
```

**Option 2: Custom CSS**
```css
/* frontend/src/styles/components.css */

.job-card {
  padding: 1.5rem;
  background: white;
  border-radius: 8px;
  box-shadow: 0 2px 8px rgba(0,0,0,0.1);
  transition: box-shadow 0.2s;
}

.job-card:hover {
  box-shadow: 0 4px 16px rgba(0,0,0,0.15);
}

.skill-badge {
  display: inline-block;
  padding: 0.25rem 0.75rem;
  background: #e8f4f8;
  color: #0369a1;
  border-radius: 16px;
  font-size: 0.85rem;
  margin-right: 0.5rem;
}

.score-bar {
  display: flex;
  align-items: center;
  gap: 1rem;
}

.score-bar .bar-background {
  flex: 1;
  height: 8px;
  background: #e5e7eb;
  border-radius: 4px;
  overflow: hidden;
}

.score-bar .bar-fill {
  height: 100%;
  transition: width 0.3s;
}

.score-bar .bar-fill.green {
  background: #10b981;
}

.score-bar .bar-fill.yellow {
  background: #f59e0b;
}

.score-bar .bar-fill.red {
  background: #ef4444;
}
```

---

## Testing Integration

### Unit Test Example (Using Vitest)

```typescript
// frontend/src/components/jobs/JobCard.test.tsx

import { render, screen } from '@testing-library/react';
import JobCard from './JobCard';

describe('JobCard', () => {
  const mockJob = {
    id: '1',
    title: 'React Developer',
    description: 'We need a React developer',
    required_skills: ['React', 'TypeScript'],
    experience_required: 3,
    location: 'New York',
    created_at: '2024-01-01T00:00:00Z',
  };

  it('renders job title', () => {
    render(<JobCard job={mockJob} />);
    expect(screen.getByText('React Developer')).toBeInTheDocument();
  });

  it('displays skills as badges', () => {
    render(<JobCard job={mockJob} />);
    expect(screen.getByText('React')).toBeInTheDocument();
    expect(screen.getByText('TypeScript')).toBeInTheDocument();
  });
});
```

---

## Performance Optimization Tips

### 1. Lazy Loading Routes
```typescript
const JobsPage = lazy(() => import('./pages/JobsPage'));
const ResumesPage = lazy(() => import('./pages/ResumesPage'));

<Suspense fallback={<Loading />}>
  <Routes>
    <Route path="/jobs" element={<JobsPage />} />
  </Routes>
</Suspense>
```

### 2. Memoize Components
```typescript
import { memo } from 'react';

const JobCard = memo(function JobCard({ job }: JobCardProps) {
  return (/* ... */);
});
```

### 3. Use useMemo for Expensive Calculations
```typescript
const sortedCandidates = useMemo(
  () => candidates.sort((a, b) => b.match_score - a.match_score),
  [candidates]
);
```

### 4. API Call Optimization
```typescript
// Cache API responses
const getJobs = async () => {
  const cached = sessionStorage.getItem('jobs_cache');
  if (cached) return JSON.parse(cached);

  const response = await api.get('/jobs/');
  sessionStorage.setItem('jobs_cache', JSON.stringify(response.data));
  return response.data;
};
```

---

## Deployment Checklist

Before deploying to production:

```
□ Environment variables configured (.env.production)
□ API URL points to production backend
□ Remove console.log statements
□ All error boundaries added
□ Loading states for all async operations
□ Form validation on all inputs
□ Mobile responsiveness tested
□ Browser compatibility tested
□ Security: No sensitive data in frontend
□ Performance: Lighthouse score > 80
□ Build: npm run build completes without errors
□ Bundle size: Analyze and optimize if needed
□ Git: No secrets in repository
□ Tests: All passing
□ E2E Tests: Complete user journeys working
```

---

## Summary

This integration guide provides:
- ✅ Complete authentication setup
- ✅ Context providers for all features
- ✅ Component templates ready to implement
- ✅ API integration patterns
- ✅ Error handling strategies
- ✅ Performance optimizations
- ✅ Testing approaches
- ✅ Deployment checklist

Follow the implementation order from the main documentation and use these templates as starting points for building each feature.

