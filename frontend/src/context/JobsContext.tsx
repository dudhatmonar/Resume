import React, { createContext, useContext, useState } from 'react';
import api from '../api/axios';
import type { Job, JobCreate } from '../types';

interface JobsContextType {
  jobs: Job[];
  loading: boolean;
  error: string | null;
  fetchJobs: () => Promise<void>;
  createJob: (job: JobCreate) => Promise<Job>;
  updateJob: (id: string, job: Partial<JobCreate>) => Promise<Job>;
  deleteJob: (id: string) => Promise<void>;
  getJobById: (id: string) => Job | undefined;
  clearError: () => void;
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
      const response = await api.get<Job[]>('/jobs/');
      setJobs(response.data);
    } catch (err: any) {
      const errorMsg = err.response?.data?.detail || 'Failed to fetch jobs';
      setError(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  const createJob = async (job: JobCreate): Promise<Job> => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.post<Job[]>('/jobs/', job);
      const newJob = response.data[0];
      setJobs([...jobs, newJob]);
      return newJob;
    } catch (err: any) {
      const errorMsg = err.response?.data?.detail || 'Failed to create job';
      setError(errorMsg);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const updateJob = async (id: string, job: Partial<JobCreate>): Promise<Job> => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.put<Job[]>(`/jobs/${id}`, job);
      const updated = response.data[0];
      setJobs(jobs.map(j => (j.id === id ? updated : j)));
      return updated;
    } catch (err: any) {
      const errorMsg = err.response?.data?.detail || 'Failed to update job';
      setError(errorMsg);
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
      const errorMsg = err.response?.data?.detail || 'Failed to delete job';
      setError(errorMsg);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const getJobById = (id: string) => jobs.find(j => j.id === id);

  const clearError = () => setError(null);

  return (
    <JobsContext.Provider
      value={{ jobs, loading, error, fetchJobs, createJob, updateJob, deleteJob, getJobById, clearError }}
    >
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
