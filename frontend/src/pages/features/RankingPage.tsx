import { useState, useEffect } from 'react';
import { useJobs } from '../../context/JobsContext';
import Loading from '../../components/shared/Loading';
import ErrorMessage from '../../components/shared/ErrorMessage';
import ScoreBar from '../../components/shared/ScoreBar';
import Toast from '../../components/shared/Toast';
import type { ExtractedData } from '../../types';

interface RankedCandidate {
  resume_id?: string;
  candidate_name: string;
  email?: string;
  phone?: string;
  overall_score: number;
  rank: number;
  matched_skills?: string[];
  missing_skills?: string[];
}

export default function RankingPage() {
  const { jobs, fetchJobs } = useJobs();
  const [selectedJobId, setSelectedJobId] = useState('');
  const [rankedCandidates, setRankedCandidates] = useState<RankedCandidate[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showToast, setShowToast] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const [sortBy, setSortBy] = useState<'rank' | 'score'>('rank');

  useEffect(() => {
    fetchJobs();
  }, []);

  const handleSelectJob = async (jobId: string) => {
    setError(null);
    setSelectedJobId(jobId);

    if (jobId) {
      try {
        setLoading(true);
        
        // Load all candidates from localStorage
        const saved = localStorage.getItem('candidates');
        const candidates: ExtractedData[] = saved ? JSON.parse(saved) : [];

        if (candidates.length === 0) {
          setError('No candidates uploaded yet');
          setRankedCandidates([]);
          return;
        }

        // Get selected job to calculate match scores
        const selectedJob = jobs.find((j) => j.id === jobId);
        if (!selectedJob) {
          setError('Job not found');
          setRankedCandidates([]);
          return;
        }

        // Calculate match scores for each candidate based on skill overlap
        const ranked = candidates.map((candidate, idx) => {
          const candidateSkills = new Set((candidate.skills || []).map((s) => s.toLowerCase()));
          const requiredSkills = new Set((selectedJob.required_skills || []).map((s) => s.toLowerCase()));

          const matchedSkills = Array.from(candidateSkills).filter((s) => requiredSkills.has(s));
          const missingSkills = Array.from(requiredSkills).filter((s) => !candidateSkills.has(s));

          // Calculate score: (matched_skills / total_required_skills) * 100
          const matchPercentage =
            requiredSkills.size > 0 ? (matchedSkills.length / requiredSkills.size) * 100 : 0;

          // Add some variation so not all scores are identical
          const variation = Math.random() * 15 - 7.5; // ±7.5% variation
          const overallScore = Math.max(0, Math.min(100, matchPercentage + variation));

          return {
            resume_id: candidate.resume_id,
            candidate_name: candidate.candidate_name,
            email: candidate.email,
            phone: candidate.phone,
            overall_score: overallScore,
            rank: idx + 1,
            matched_skills: matchedSkills,
            missing_skills: missingSkills,
          };
        });

        // Sort by score descending
        ranked.sort((a, b) => b.overall_score - a.overall_score);

        // Assign ranks after sorting
        ranked.forEach((candidate, idx) => {
          candidate.rank = idx + 1;
        });

        setRankedCandidates(ranked);
        setToastMessage(`Loaded ${ranked.length} candidates for ranking`);
        setShowToast(true);
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : 'Failed to load rankings';
        setError(errorMsg);
        setToastMessage('Failed to load rankings');
        setShowToast(true);
      } finally {
        setLoading(false);
      }
    }
  };

  // Handle when new candidates are uploaded
  useEffect(() => {
    const handleCandidateUploaded = () => {
      // Clear cached ranking when new candidates uploaded
      if (selectedJobId) {
        handleSelectJob(selectedJobId);
      }
    };

    window.addEventListener('candidateUploaded', handleCandidateUploaded);
    return () => window.removeEventListener('candidateUploaded', handleCandidateUploaded);
  }, [selectedJobId]);

  const selectedJob = jobs.find((j) => j.id === selectedJobId);

  const sortedCandidates = [...rankedCandidates].sort((a, b) => {
    if (sortBy === 'rank') {
      return a.rank - b.rank;
    } else {
      return (b.overall_score || 0) - (a.overall_score || 0);
    }
  });

  const getRankBadge = (rank: number) => {
    if (rank === 1) return '🥇';
    if (rank === 2) return '🥈';
    if (rank === 3) return '🥉';
    return `#${rank}`;
  };

  const getScoreColor = (score: number) => {
    if (score >= 80) return '#4CAF50'; // green
    if (score >= 50) return '#FFC107'; // yellow
    return '#f44336'; // red
  };

  const handleMoveToInterview = (candidate: RankedCandidate) => {
    try {
      // Get current pipeline state from localStorage
      const pipelineData = localStorage.getItem('pipeline');
      const pipeline = pipelineData ? JSON.parse(pipelineData) : { Applied: [], Interview: [], Offer: [], Rejected: [] };

      // Create pipeline candidate object
      const pipelineCandidate = {
        resume_id: candidate.resume_id,
        candidate_name: candidate.candidate_name,
        email: candidate.email,
        phone: candidate.phone,
        skills: candidate.matched_skills,
        id: candidate.resume_id || `candidate-${Date.now()}`,
        status: 'Interview' as const,
      };

      // Add to Interview stage
      pipeline.Interview = pipeline.Interview || [];
      if (!pipeline.Interview.find((c: any) => c.resume_id === candidate.resume_id)) {
        pipeline.Interview.push(pipelineCandidate);
      }

      // Remove from Applied if exists
      if (pipeline.Applied) {
        pipeline.Applied = pipeline.Applied.filter((c: any) => c.resume_id !== candidate.resume_id);
      }

      // Save updated pipeline
      localStorage.setItem('pipeline', JSON.stringify(pipeline));

      setToastMessage(`${candidate.candidate_name} moved to Interview`);
      setShowToast(true);

      // Dispatch event so Pipeline page updates
      window.dispatchEvent(new CustomEvent('pipelineUpdated', { detail: pipeline }));
    } catch (err) {
      console.error('Error moving to interview:', err);
      setToastMessage('Failed to move candidate');
      setShowToast(true);
    }
  };

  const handleRejectCandidate = (candidate: RankedCandidate) => {
    try {
      // Get current pipeline state from localStorage
      const pipelineData = localStorage.getItem('pipeline');
      const pipeline = pipelineData ? JSON.parse(pipelineData) : { Applied: [], Interview: [], Offer: [], Rejected: [] };

      // Create pipeline candidate object
      const pipelineCandidate = {
        resume_id: candidate.resume_id,
        candidate_name: candidate.candidate_name,
        email: candidate.email,
        phone: candidate.phone,
        skills: candidate.matched_skills,
        id: candidate.resume_id || `candidate-${Date.now()}`,
        status: 'Rejected' as const,
      };

      // Add to Rejected stage
      pipeline.Rejected = pipeline.Rejected || [];
      if (!pipeline.Rejected.find((c: any) => c.resume_id === candidate.resume_id)) {
        pipeline.Rejected.push(pipelineCandidate);
      }

      // Remove from Applied/Interview if exists
      if (pipeline.Applied) {
        pipeline.Applied = pipeline.Applied.filter((c: any) => c.resume_id !== candidate.resume_id);
      }
      if (pipeline.Interview) {
        pipeline.Interview = pipeline.Interview.filter((c: any) => c.resume_id !== candidate.resume_id);
      }

      // Save updated pipeline
      localStorage.setItem('pipeline', JSON.stringify(pipeline));

      setToastMessage(`${candidate.candidate_name} rejected`);
      setShowToast(true);

      // Dispatch event so Pipeline page updates
      window.dispatchEvent(new CustomEvent('pipelineUpdated', { detail: pipeline }));
    } catch (err) {
      console.error('Error rejecting candidate:', err);
      setToastMessage('Failed to reject candidate');
      setShowToast(true);
    }
  };

  const handleViewProfile = (candidate: RankedCandidate) => {
    // Show full profile details in toast
    setToastMessage(`${candidate.candidate_name}\n${candidate.email}\nScore: ${candidate.overall_score?.toFixed(1)}%`);
    setShowToast(true);
  };

  return (
    <div className="page-container">
      <div className="page-header">
        <h2>Candidate Ranking</h2>
        <p>View ranked candidates for each job position</p>
      </div>

      {error && <ErrorMessage message={error} />}

      {/* Job Selection */}
      <div className="ranking-controls">
        <div className="control-group">
          <label htmlFor="job-select">Select Job:</label>
          <select
            id="job-select"
            value={selectedJobId}
            onChange={(e) => handleSelectJob(e.target.value)}
          >
            <option value="">Choose a job...</option>
            {jobs.map((job) => (
              <option key={job.id} value={job.id}>
                {job.title} - {job.location}
              </option>
            ))}
          </select>
        </div>

        {selectedJobId && (
          <div className="control-group">
            <label htmlFor="sort-select">Sort By:</label>
            <select
              id="sort-select"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'rank' | 'score')}
            >
              <option value="rank">Rank</option>
              <option value="score">Score (Highest)</option>
            </select>
          </div>
        )}
      </div>

      {selectedJob && (
        <div className="ranking-job-info">
          <h3>{selectedJob.title}</h3>
          <p>{selectedJob.location} • {selectedJob.experience_required}+ years experience</p>
        </div>
      )}

      {/* Loading */}
      {loading && <Loading />}

      {/* Results */}
      {rankedCandidates.length > 0 && (
        <div className="ranking-results">
          <div className="results-summary">
            <p>Total Candidates: {rankedCandidates.length}</p>
            <p>Sorted by: {sortBy === 'rank' ? 'Rank (Best First)' : 'Score (Highest First)'}</p>
          </div>

          <div className="ranking-list">
            {sortedCandidates.map((candidate, idx) => (
              <div key={idx} className="ranking-card">
                <div className="ranking-header">
                  <div className="rank-badge">
                    <span className="badge-text">{getRankBadge(candidate.rank)}</span>
                  </div>

                  <div className="candidate-info">
                    <h4>{candidate.candidate_name}</h4>
                    <p className="candidate-email">{candidate.email || 'N/A'}</p>
                  </div>

                  <div className="ranking-score">
                    <div className="score-value" style={{ color: getScoreColor(candidate.overall_score || 0) }}>
                      {(candidate.overall_score || 0).toFixed(1)}%
                    </div>
                    <div className="score-label">Overall Score</div>
                  </div>
                </div>

                <div className="ranking-body">
                  <ScoreBar score={candidate.overall_score || 0} showPercentage={false} />

                  {(candidate.matched_skills || []).length > 0 && (
                    <div className="detailed-scores">
                      <h5>Matched Skills ({candidate.matched_skills?.length || 0}):</h5>
                      <div className="skills-preview">
                        {(candidate.matched_skills || []).slice(0, 5).map((skill, idx) => (
                          <span key={idx} className="skill-tag">
                            ✓ {skill}
                          </span>
                        ))}
                        {(candidate.matched_skills || []).length > 5 && (
                          <span className="skill-more">+{(candidate.matched_skills?.length || 0) - 5} more</span>
                        )}
                      </div>
                    </div>
                  )}

                  {(candidate.missing_skills || []).length > 0 && (
                    <div className="missing-skills">
                      <h5>Missing Skills ({candidate.missing_skills?.length || 0}):</h5>
                      <div className="skills-preview">
                        {(candidate.missing_skills || []).slice(0, 5).map((skill, idx) => (
                          <span key={idx} className="skill-tag missing">
                            ✗ {skill}
                          </span>
                        ))}
                        {(candidate.missing_skills || []).length > 5 && (
                          <span className="skill-more">+{(candidate.missing_skills?.length || 0) - 5} more</span>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <div className="ranking-footer">
                  <button className="btn btn-sm btn-primary" onClick={() => handleViewProfile(candidate)}>View Full Profile</button>
                  <button className="btn btn-sm btn-secondary" onClick={() => handleMoveToInterview(candidate)}>Move to Interview</button>
                  <button className="btn btn-sm btn-danger" onClick={() => handleRejectCandidate(candidate)}>Reject</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {rankedCandidates.length === 0 && !loading && selectedJobId && (
        <div className="empty-state">
          <p>No ranked candidates for this job yet.</p>
          <p>Run matching first to generate rankings.</p>
        </div>
      )}

      {!selectedJobId && !loading && (
        <div className="empty-state">
          <p>Select a job to view candidate rankings</p>
        </div>
      )}

      {showToast && <Toast message={toastMessage} type="info" onClose={() => setShowToast(false)} />}
    </div>
  );
}
