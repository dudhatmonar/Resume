import { useState, useEffect } from 'react';
import { useJobs } from '../../context/JobsContext';
import { useMatching } from '../../context/MatchingContext';
import Loading from '../../components/shared/Loading';
import ErrorMessage from '../../components/shared/ErrorMessage';
import ScoreBar from '../../components/shared/ScoreBar';
import SkillBadge from '../../components/shared/SkillBadge';
import Toast from '../../components/shared/Toast';
import type { ExtractedData } from '../../types';

export default function MatchingPage() {
  const { jobs, fetchJobs } = useJobs();
  const { matchResults, loading, error, matchCandidates, clearResults, clearError } = useMatching();
  const [selectedJobId, setSelectedJobId] = useState('');
  const [allCandidates, setAllCandidates] = useState<ExtractedData[]>([]);
  const [selectedCandidates, setSelectedCandidates] = useState<ExtractedData[]>([]);
  const [showToast, setShowToast] = useState(false);
  const [toastMessage, setToastMessage] = useState('');

  useEffect(() => {
    fetchJobs();
    
    // Load candidates from localStorage
    const saved = localStorage.getItem('candidates');
    if (saved) {
      setAllCandidates(JSON.parse(saved));
    }

    // Check if a candidate was passed from ResumesPage
    const selected = sessionStorage.getItem('selectedCandidate');
    if (selected) {
      try {
        const candidate = JSON.parse(selected);
        setSelectedCandidates([candidate]);
        sessionStorage.removeItem('selectedCandidate');
      } catch (err) {
        console.error('Failed to parse selected candidate', err);
      }
    }
  }, []);

  // Handle when new candidates are uploaded
  useEffect(() => {
    const handleCandidateUploaded = () => {
      // Reload candidates from localStorage
      const saved = localStorage.getItem('candidates');
      if (saved) {
        setAllCandidates(JSON.parse(saved));
      }
    };

    window.addEventListener('candidateUploaded', handleCandidateUploaded);
    return () => window.removeEventListener('candidateUploaded', handleCandidateUploaded);
  }, []);

  const handleToggleCandidate = (candidate: ExtractedData) => {
    const exists = selectedCandidates.find((c) => c.candidate_name === candidate.candidate_name);
    if (exists) {
      setSelectedCandidates(selectedCandidates.filter((c) => c.candidate_name !== candidate.candidate_name));
    } else {
      setSelectedCandidates([...selectedCandidates, candidate]);
    }
  };

  const handleRemoveCandidate = (candidateName: string) => {
    setSelectedCandidates(selectedCandidates.filter((c) => c.candidate_name !== candidateName));
  };

  const handleRunMatching = async () => {
    clearError();

    if (!selectedJobId) {
      setToastMessage('Please select a job');
      setShowToast(true);
      return;
    }

    if (selectedCandidates.length === 0) {
      setToastMessage('Please select at least one candidate');
      setShowToast(true);
      return;
    }

    // Extract resume IDs for the matching service
    const candidateIds = selectedCandidates
      .map((c) => c.resume_id)
      .filter((id) => id !== undefined) as string[];
    
    if (candidateIds.length === 0) {
      setToastMessage('Selected candidates do not have resume IDs. Please re-upload resumes.');
      setShowToast(true);
      return;
    }
    
    await matchCandidates(selectedJobId, candidateIds);
    setToastMessage(`Matched ${selectedCandidates.length} candidate${selectedCandidates.length !== 1 ? 's' : ''}!`);
    setShowToast(true);
  };

  const selectedJob = jobs.find((j) => j.id === selectedJobId);

  return (
    <div className="page-container">
      <div className="page-header">
        <h2>Candidate Matching</h2>
        <p>Match candidates to job openings and calculate match scores</p>
      </div>

      {error && <ErrorMessage message={error} />}

      {/* Selection Panel */}
      <div className="matching-panel">
        <div className="panel-section">
          <h3>1. Select Job</h3>
          <select value={selectedJobId} onChange={(e) => setSelectedJobId(e.target.value)}>
            <option value="">Choose a job...</option>
            {jobs.map((job) => (
              <option key={job.id} value={job.id}>
                {job.title} - {job.location}
              </option>
            ))}
          </select>

          {selectedJob && (
            <div className="selected-job-info">
              <h4>{selectedJob.title}</h4>
              <p>{selectedJob.description.substring(0, 100)}...</p>
              <div className="skills-list">
                {selectedJob.required_skills.map((skill) => (
                  <SkillBadge key={skill} skill={skill} />
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="panel-section">
          <h3>2. Select Candidates</h3>
          
          {allCandidates.length === 0 ? (
            <div className="no-candidates-message">
              <p>📋 No candidates uploaded yet</p>
              <p style={{ fontSize: '13px', color: '#999' }}>Go to the Resumes tab to upload candidates</p>
            </div>
          ) : (
            <div className="candidates-selector">
              <p style={{ marginBottom: '15px', color: '#666' }}>Available candidates:</p>
              <div className="candidates-checklist">
                {allCandidates.map((candidate) => {
                  const isSelected = selectedCandidates.some(
                    (c) => c.candidate_name === candidate.candidate_name
                  );
                  return (
                    <label key={candidate.candidate_name} className="candidate-checkbox">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => handleToggleCandidate(candidate)}
                      />
                      <div className="checkbox-content">
                        <div className="candidate-name">{candidate.candidate_name}</div>
                        <div className="candidate-email">{candidate.email}</div>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          {selectedCandidates.length > 0 && (
            <div className="selected-candidates-display">
              <p className="count">Selected: {selectedCandidates.length} candidate{selectedCandidates.length !== 1 ? 's' : ''}</p>
              <div className="candidates-list">
                {selectedCandidates.map((candidate) => (
                  <div key={candidate.candidate_name} className="candidate-item">
                    <div className="candidate-info">
                      <div className="name">{candidate.candidate_name}</div>
                      <div className="email">{candidate.email}</div>
                    </div>
                    <button
                      className="btn btn-sm btn-danger"
                      onClick={() => handleRemoveCandidate(candidate.candidate_name)}
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="panel-action">
          <button
            className="btn btn-primary btn-large"
            onClick={handleRunMatching}
            disabled={loading || !selectedJobId || selectedCandidates.length === 0}
          >
            {loading ? 'Matching...' : 'Run Matching'}
          </button>
        </div>
      </div>

      {/* Results Section */}
      {loading && <Loading />}

      {matchResults.length > 0 && (
        <div className="matching-results">
          <div className="results-header">
            <h3>Matching Results - {selectedJob?.title}</h3>
            <button className="btn btn-secondary btn-sm" onClick={() => clearResults()}>
              Clear Results
            </button>
          </div>

          <div className="results-grid">
            {matchResults.map((result, idx) => (
              <div key={idx} className="match-card">
                <div className="match-card-header">
                  <h4>{result.candidate_name}</h4>
                  <ScoreBar score={result.match_score} showPercentage={true} />
                </div>

                <div className="match-card-body">
                  <div className="match-section">
                    <h5>✅ Matched Skills ({result.matched_skills.length})</h5>
                    <div className="skills-list">
                      {result.matched_skills.length > 0 ? (
                        result.matched_skills.map((skill) => (
                          <SkillBadge key={skill} skill={skill} type="matched" />
                        ))
                      ) : (
                        <p className="no-skills">No skills matched</p>
                      )}
                    </div>
                  </div>

                  <div className="match-section">
                    <h5>❌ Missing Skills ({result.missing_skills.length})</h5>
                    <div className="skills-list">
                      {result.missing_skills.length > 0 ? (
                        result.missing_skills.map((skill) => (
                          <SkillBadge key={skill} skill={skill} type="missing" />
                        ))
                      ) : (
                        <p className="no-skills">Perfect match!</p>
                      )}
                    </div>
                  </div>
                </div>

                <div className="match-card-footer">
                  <button className="btn btn-sm btn-primary">View Resume</button>
                  <button className="btn btn-sm btn-secondary">Update Status</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {matchResults.length === 0 && !loading && selectedJobId && (
        <div className="empty-state">
          <p>Run matching to see results</p>
        </div>
      )}

      {showToast && <Toast message={toastMessage} type="info" onClose={() => setShowToast(false)} />}
    </div>
  );
}
