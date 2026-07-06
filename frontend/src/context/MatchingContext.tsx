import React, { createContext, useContext, useState } from 'react';
import api from '../api/axios';
import type { MatchResult, RankedCandidate, ResumeStatus } from '../types';

interface MatchingContextType {
  matchResults: MatchResult[];
  loading: boolean;
  error: string | null;
  matchCandidates: (jobId: string, resumeIds: string[]) => Promise<void>;
  clearResults: () => void;
  clearError: () => void;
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
      const promises = resumeIds.map((resumeId) =>
        api.post<any>(`/matching/${jobId}/${resumeId}`)
      );
      const responses = await Promise.all(promises);
      const results = responses
        .map((response) => response.data)
        .filter((data) => data && !data.error && data.match_score !== undefined) as MatchResult[];

      // Sort by match_score descending
      results.sort((a, b) => b.match_score - a.match_score);
      setMatchResults(results);
    } catch (err: any) {
      const errorMsg = err.response?.data?.detail || err.response?.data?.error || 'Failed to match candidates';
      setError(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  const clearResults = () => setMatchResults([]);
  const clearError = () => setError(null);

  return (
    <MatchingContext.Provider value={{ matchResults, loading, error, matchCandidates, clearResults, clearError }}>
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

// Ranking Context
interface RankingContextType {
  rankedCandidates: (RankedCandidate & { rank: number })[];
  loading: boolean;
  error: string | null;
  fetchRanking: (jobId: string) => Promise<void>;
  clearError: () => void;
}

const RankingContext = createContext<RankingContextType | undefined>(undefined);

export function RankingProvider({ children }: { children: React.ReactNode }) {
  const [rankedCandidates, setRankedCandidates] = useState<(RankedCandidate & { rank: number })[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchRanking = async (jobId: string) => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.get<RankedCandidate[]>(`/ranking/${jobId}`);
      const candidates = response.data.map((candidate, index) => ({
        ...candidate,
        rank: index + 1,
      }));
      setRankedCandidates(candidates);
    } catch (err: any) {
      const errorMsg = err.response?.data?.detail || 'Failed to fetch ranking';
      setError(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  const clearError = () => setError(null);

  return (
    <RankingContext.Provider value={{ rankedCandidates, loading, error, fetchRanking, clearError }}>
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

// ATS Context
interface ATSContextType {
  candidatesByStatus: { [key in Exclude<ResumeStatus, 'Not Applied'>]: any[] };
  loading: boolean;
  error: string | null;
  updateStatus: (resumeId: string, newStatus: ResumeStatus) => Promise<void>;
  setCandidatesByStatus: (candidates: { [key in Exclude<ResumeStatus, 'Not Applied'>]: any[] }) => void;
  clearError: () => void;
}

const ATSContext = createContext<ATSContextType | undefined>(undefined);

export function ATSProvider({ children }: { children: React.ReactNode }) {
  const [candidatesByStatus, setCandidatesByStatusState] = useState<{ [key in Exclude<ResumeStatus, 'Not Applied'>]: any[] }>({
    Applied: [],
    Screening: [],
    Shortlisted: [],
    Interview: [],
    Selected: [],
    Rejected: [],
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const updateStatus = async (resumeId: string, newStatus: ResumeStatus) => {
    setLoading(true);
    setError(null);
    try {
      await api.patch(`/ats/status/${resumeId}`, { status: newStatus });
    } catch (err: any) {
      const errorMsg = err.response?.data?.detail || 'Failed to update status';
      setError(errorMsg);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const setCandidatesByStatus = (candidates: { [key in Exclude<ResumeStatus, 'Not Applied'>]: any[] }) => {
    setCandidatesByStatusState(candidates);
  };

  const clearError = () => setError(null);

  return (
    <ATSContext.Provider
      value={{ candidatesByStatus, loading, error, updateStatus, setCandidatesByStatus, clearError }}
    >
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
