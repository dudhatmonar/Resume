import { useState, useEffect } from 'react';
import Loading from '../../components/shared/Loading';
import ErrorMessage from '../../components/shared/ErrorMessage';
import ConfirmDialog from '../../components/shared/ConfirmDialog';
import SkillBadge from '../../components/shared/SkillBadge';
import Toast from '../../components/shared/Toast';
import type { ExtractedData, ResumeStatus } from '../../types';

type PipelineStage = ResumeStatus;

interface PipelineCandidate extends ExtractedData {
  id: string;
  status: PipelineStage;
}

const PIPELINE_STAGES: { id: PipelineStage; label: string; color: string }[] = [
  { id: 'Applied', label: '📋 Applied', color: '#2196F3' },
  { id: 'Screening', label: '🔍 Screening', color: '#FF9800' },
  { id: 'Shortlisted', label: '⭐ Shortlisted', color: '#9C27B0' },
  { id: 'Interview', label: '💬 Interview', color: '#00BCD4' },
  { id: 'Selected', label: '✅ Selected', color: '#4CAF50' },
  { id: 'Rejected', label: '❌ Rejected', color: '#f44336' },
];

export default function PipelinePage() {
  const [stageCandidates, setStageCandidates] = useState<Record<PipelineStage, PipelineCandidate[]>>({
    Applied: [],
    Screening: [],
    Shortlisted: [],
    Interview: [],
    Selected: [],
    Rejected: [],
  });
  const [selectedCandidate, setSelectedCandidate] = useState<PipelineCandidate | null>(null);
  const [showStatusDialog, setShowStatusDialog] = useState(false);
  const [newStatus, setNewStatus] = useState<PipelineStage | ''>('');
  const [draggedCandidate, setDraggedCandidate] = useState<PipelineCandidate | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showToast, setShowToast] = useState(false);
  const [toastMessage, setToastMessage] = useState('');

  // Load candidates from localStorage and initialize pipeline
  useEffect(() => {
    try {
      setLoading(true);

      // Load pipeline state from localStorage
      const savedPipeline = localStorage.getItem('pipeline');
      if (savedPipeline) {
        setStageCandidates(JSON.parse(savedPipeline));
        setLoading(false);
      } else {
        // If no saved pipeline, load candidates from resumes and initialize as "Applied"
        const savedCandidates = localStorage.getItem('candidates');
        if (!savedCandidates) {
          setError('No candidates uploaded. Please upload resumes first.');
          setLoading(false);
          return;
        }

        const candidates: ExtractedData[] = JSON.parse(savedCandidates);
        const pipelineData: Record<PipelineStage, PipelineCandidate[]> = {
          Applied: [],
          Screening: [],
          Shortlisted: [],
          Interview: [],
          Selected: [],
          Rejected: [],
        };

        // Initialize all candidates as "Applied"
        pipelineData.Applied = candidates.map((candidate, idx) => ({
          ...candidate,
          id: candidate.resume_id || `candidate-${idx}`,
          status: 'Applied' as PipelineStage,
        }));

        setStageCandidates(pipelineData);
        localStorage.setItem('pipeline', JSON.stringify(pipelineData));
        setLoading(false);
      }
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Failed to load pipeline';
      setError(errorMsg);
      setLoading(false);
    }
  }, []);

  // Listen for new candidate uploads and add them to the pipeline
  useEffect(() => {
    const handleCandidateUploaded = (event: any) => {
      const newCandidate: ExtractedData = event.detail;
      
      const pipelineCandidate: PipelineCandidate = {
        ...newCandidate,
        id: newCandidate.resume_id || `candidate-${Date.now()}`,
        status: 'Applied' as PipelineStage,
      };

      setStageCandidates((prev) => {
        const updated = { ...prev };
        updated.Applied = [pipelineCandidate, ...updated.Applied];
        localStorage.setItem('pipeline', JSON.stringify(updated));
        return updated;
      });

      setToastMessage(`New candidate added to pipeline: ${newCandidate.candidate_name}`);
      setShowToast(true);
    };

    const handleCandidateRemoved = (event: any) => {
      const { candidateName } = event.detail;

      setStageCandidates((prev) => {
        const updated = { ...prev };
        // Remove candidate from all stages
        Object.keys(updated).forEach((stage) => {
          updated[stage as PipelineStage] = updated[stage as PipelineStage].filter(
            (c) => c.candidate_name !== candidateName
          );
        });
        localStorage.setItem('pipeline', JSON.stringify(updated));
        return updated;
      });

      setToastMessage(`${candidateName} removed from pipeline`);
      setShowToast(true);
    };

    const handlePipelineUpdated = (event: any) => {
      const updatedPipeline = event.detail;
      setStageCandidates(updatedPipeline);
      setToastMessage('Pipeline updated');
      setShowToast(true);
    };

    window.addEventListener('candidateUploaded', handleCandidateUploaded);
    window.addEventListener('candidateRemoved', handleCandidateRemoved);
    window.addEventListener('pipelineUpdated', handlePipelineUpdated);
    
    return () => {
      window.removeEventListener('candidateUploaded', handleCandidateUploaded);
      window.removeEventListener('candidateRemoved', handleCandidateRemoved);
      window.removeEventListener('pipelineUpdated', handlePipelineUpdated);
    };
  }, []);

  const savePipeline = (newData: Record<PipelineStage, PipelineCandidate[]>) => {
    setStageCandidates(newData);
    localStorage.setItem('pipeline', JSON.stringify(newData));
  };

  const handleCandidateClick = (candidate: PipelineCandidate) => {
    setSelectedCandidate(candidate);
    setNewStatus(candidate.status);
  };

  const handleMoveToInterview = (candidate: PipelineCandidate) => {
    if (candidate.status === 'Interview') {
      setToastMessage('Already in Interview stage');
      setShowToast(true);
      return;
    }
    handleStatusChange(candidate, 'Interview');
  };

  const handleReject = (candidate: PipelineCandidate) => {
    if (candidate.status === 'Rejected') {
      setToastMessage('Already rejected');
      setShowToast(true);
      return;
    }
    handleStatusChange(candidate, 'Rejected');
  };

  const handleStatusChange = (candidate: PipelineCandidate, newStat: PipelineStage) => {
    const oldStatus = candidate.status as PipelineStage;

    const updated = { ...stageCandidates };
    updated[oldStatus] = updated[oldStatus].filter((c) => c.id !== candidate.id);
    updated[newStat] = [
      ...updated[newStat],
      { ...candidate, status: newStat },
    ];

    savePipeline(updated);
    setToastMessage(`${candidate.candidate_name} moved to ${newStat}`);
    setShowToast(true);
    setShowStatusDialog(false);
    setSelectedCandidate(null);
  };

  const handleDragStart = (candidate: PipelineCandidate) => {
    setDraggedCandidate(candidate);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.currentTarget.classList.add('drag-over');
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.currentTarget.classList.remove('drag-over');
  };

  const handleDropOnStage = (stage: PipelineStage, e: React.DragEvent) => {
    e.preventDefault();
    e.currentTarget.classList.remove('drag-over');

    if (!draggedCandidate || draggedCandidate.status === stage) return;

    const oldStatus = draggedCandidate.status as PipelineStage;
    const updated = { ...stageCandidates };

    updated[oldStatus] = updated[oldStatus].filter((c) => c.id !== draggedCandidate.id);
    updated[stage] = [
      ...updated[stage],
      { ...draggedCandidate, status: stage },
    ];

    savePipeline(updated);
    setDraggedCandidate(null);
    setToastMessage(`${draggedCandidate.candidate_name} moved to ${stage}`);
    setShowToast(true);
  };

  return (
    <div className="page-container pipeline-page">
      <div className="page-header">
        <h2>Hiring Pipeline</h2>
        <p>Manage candidates through each stage of the hiring process</p>
      </div>

      {error && <ErrorMessage message={error} />}

      {loading && <Loading />}

      <div className="pipeline-board">
        {PIPELINE_STAGES.map((stage) => (
          <div
            key={stage.id}
            className="pipeline-column"
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={(e) => handleDropOnStage(stage.id, e)}
          >
            <div className="column-header" style={{ borderColor: stage.color }}>
              <h3>{stage.label}</h3>
              <span className="candidate-count">{stageCandidates[stage.id].length}</span>
            </div>

            <div className="column-content">
              {stageCandidates[stage.id].map((candidate) => (
                <div
                  key={candidate.id}
                  className="candidate-card"
                  draggable
                  onDragStart={() => handleDragStart(candidate)}
                  style={{ borderLeftColor: stage.color }}
                >
                  <h4>{candidate.candidate_name}</h4>
                  <p className="candidate-email">{candidate.email || 'N/A'}</p>

                  {(candidate.skills || []).length > 0 && (
                    <div className="candidate-skills">
                      {(candidate.skills || []).slice(0, 2).map((skill: string) => (
                        <SkillBadge key={skill} skill={skill} type="default" />
                      ))}
                      {(candidate.skills || []).length > 2 && (
                        <span className="skill-badge-more">
                          +{(candidate.skills?.length || 0) - 2}
                        </span>
                      )}
                    </div>
                  )}

                  <div className="card-actions">
                    <button
                      className="btn btn-sm btn-primary"
                      onClick={() => {
                        handleCandidateClick(candidate);
                        setShowStatusDialog(true);
                      }}
                    >
                      View Full Profile
                    </button>
                    <button
                      className="btn btn-sm btn-secondary"
                      onClick={() => handleMoveToInterview(candidate)}
                    >
                      Move to Interview
                    </button>
                    <button
                      className="btn btn-sm btn-danger"
                      onClick={() => handleReject(candidate)}
                    >
                      Reject
                    </button>
                  </div>
                </div>
              ))}

              {stageCandidates[stage.id].length === 0 && (
                <div className="empty-column">
                  <p>No candidates</p>
                  <small>Drag and drop candidates here</small>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Status Change Dialog */}
      {showStatusDialog && selectedCandidate && (
        <ConfirmDialog
          title="Change Candidate Status"
          message={
            <div className="status-dialog-content">
              <p>
                <strong>{selectedCandidate.candidate_name}</strong>
              </p>
              <p style={{ marginBottom: '15px', color: '#666' }}>
                Email: <strong>{selectedCandidate.email}</strong>
              </p>
              <p style={{ marginBottom: '15px', color: '#666' }}>
                Current Status: <strong>{selectedCandidate.status}</strong>
              </p>
              <label htmlFor="status-select">Move to:</label>
              <select
                id="status-select"
                value={newStatus}
                onChange={(e) => setNewStatus(e.target.value as PipelineStage)}
                style={{ width: '100%', padding: '8px', marginTop: '10px' }}
              >
                {PIPELINE_STAGES.map((stg) => (
                  <option key={stg.id} value={stg.id}>
                    {stg.label}
                  </option>
                ))}
              </select>
            </div>
          }
          onConfirm={() => {
            if (newStatus && selectedCandidate) {
              handleStatusChange(selectedCandidate, newStatus as PipelineStage);
            }
          }}
          onCancel={() => {
            setShowStatusDialog(false);
            setSelectedCandidate(null);
          }}
          confirmText="Update Status"
          cancelText="Cancel"
        />
      )}

      {showToast && (
        <Toast
          message={toastMessage}
          type="success"
          onClose={() => setShowToast(false)}
        />
      )}
    </div>
  );
}
