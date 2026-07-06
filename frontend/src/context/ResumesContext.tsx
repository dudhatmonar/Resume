import React, { createContext, useContext, useState } from 'react';
import api from '../api/axios';
import type { Resume, ExtractedData } from '../types';

interface ResumesContextType {
  resumes: Resume[];
  loading: boolean;
  error: string | null;
  uploadProgress: number;
  uploadResume: (file: File, overwrite?: boolean, createNew?: boolean) => Promise<ExtractedData>;
  uploadResumeUrl: (url: string, overwrite?: boolean, createNew?: boolean) => Promise<ExtractedData>;
  fetchResumes: () => Promise<ExtractedData[]>;
  generateSummary: (text: string) => Promise<any>;
  setUploadProgress: (progress: number) => void;
  clearError: () => void;
}

const ResumesContext = createContext<ResumesContextType | undefined>(undefined);

export function ResumesProvider({ children }: { children: React.ReactNode }) {
  const [resumes] = useState<Resume[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [uploadProgress, setUploadProgressState] = useState(0);

  const validateFile = (file: File) => {
    const allowedTypes = [
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/octet-stream'
    ];
    const extension = file.name.split('.').pop()?.toLowerCase();
    const isAllowedExt = extension === 'pdf' || extension === 'docx';
    const isAllowedMime = allowedTypes.includes(file.type) || file.type === '';

    if (!isAllowedMime && !isAllowedExt) {
      throw new Error('Only PDF and DOCX files allowed');
    }
    if (file.size > 10 * 1024 * 1024) {
      throw new Error('File size must be less than 10MB');
    }
  };

  const uploadResume = async (file: File, overwrite = false, createNew = false): Promise<ExtractedData> => {
    try {
      validateFile(file);
    } catch (err: any) {
      setError(err.message);
      throw err;
    }

    setLoading(true);
    setError(null);
    setUploadProgressState(0);

    try {
      const formData = new FormData();
      formData.append('file', file);

      const response = await api.post('/resumes/upload', formData, {
        params: {
          overwrite,
          create_new: createNew
        },
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (progressEvent) => {
          if (progressEvent.total) {
            const progress = Math.round((progressEvent.loaded * 100) / progressEvent.total);
            setUploadProgressState(progress);
          }
        },
      });

      return response.data;
    } catch (err: any) {
      const errorMsg = err.response?.data?.detail || 'Failed to upload resume';
      setError(errorMsg);
      throw err;
    } finally {
      setLoading(false);
      setUploadProgressState(0);
    }
  };

  const uploadResumeUrl = async (resumeUrl: string, overwrite = false, createNew = false): Promise<ExtractedData> => {
    setLoading(true);
    setError(null);
    setUploadProgressState(25); // Set static progress log since downloading happens on server side

    try {
      const formData = new FormData();
      formData.append('resume_url', resumeUrl);

      const response = await api.post('/resumes/upload', formData, {
        params: {
          overwrite,
          create_new: createNew
        },
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      setUploadProgressState(100);
      return response.data;
    } catch (err: any) {
      const errorMsg = err.response?.data?.detail || 'Failed to upload resume link';
      setError(errorMsg);
      throw err;
    } finally {
      setLoading(false);
      setUploadProgressState(0);
    }
  };

  const fetchResumes = async (): Promise<ExtractedData[]> => {
    setLoading(true);
    setError(null);
    try {
      const [resumesRes, notesRes] = await Promise.all([
        api.get('/resumes'),
        api.get('/notes').catch(() => ({ data: {} })) // fallback in case of notes load error
      ]);
      const notesMap = notesRes.data || {};
      const list = (resumesRes.data || []).map((r: any) => {
        const note = notesMap[r.id] || {};
        return {
          resume_id: r.id,
          candidate_name: r.candidate_name,
          email: r.email,
          phone: r.phone,
          skills: r.skills || [],
          file_url: r.file_url,
          extracted_text: r.extracted_text,
          rating: note.rating || 0,
          comments: note.comments || '',
          status: r.status || 'Applied',
          uploaded_by: r.uploaded_by || '',
          education: r.education || 'Not Specified',
          experience: r.experience || 'Fresher'
        };
      });
      localStorage.setItem('candidates', JSON.stringify(list));
      return list;
    } catch (err: any) {
      const errorMsg = err.response?.data?.detail || 'Failed to fetch candidate pool';
      setError(errorMsg);
      return [];
    } finally {
      setLoading(false);
    }
  };

  const generateSummary = async (text: string) => {
    try {
      const response = await api.post('/resumes/resume-summary', { text });
      return response.data;
    } catch (err: any) {
      const errorMsg = err.response?.data?.detail || 'Failed to generate summary';
      setError(errorMsg);
      throw err;
    }
  };

  const setUploadProgress = (progress: number) => setUploadProgressState(progress);
  const clearError = () => setError(null);

  return (
    <ResumesContext.Provider
      value={{ resumes, loading, error, uploadProgress, uploadResume, uploadResumeUrl, fetchResumes, generateSummary, setUploadProgress, clearError }}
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
