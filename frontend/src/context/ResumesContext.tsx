import React, { createContext, useContext, useState } from 'react';
import api from '../api/axios';
import type { Resume, ExtractedData } from '../types';

interface ResumesContextType {
  resumes: Resume[];
  loading: boolean;
  error: string | null;
  uploadProgress: number;
  uploadResume: (file: File, overwrite?: boolean, createNew?: boolean) => Promise<ExtractedData>;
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
    const allowedTypes = ['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];
    if (!allowedTypes.includes(file.type)) {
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
      value={{ resumes, loading, error, uploadProgress, uploadResume, generateSummary, setUploadProgress, clearError }}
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
