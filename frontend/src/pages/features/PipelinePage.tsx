import { useState, useEffect, useMemo } from 'react';
import Loading from '../../components/shared/Loading';
import ErrorMessage from '../../components/shared/ErrorMessage';
import ConfirmDialog from '../../components/shared/ConfirmDialog';
import SkillBadge from '../../components/shared/SkillBadge';
import Toast from '../../components/shared/Toast';
import CandidateProfileModal from '../../components/shared/CandidateProfileModal';
import { useATS } from '../../context/MatchingContext';
import { useJobs } from '../../context/JobsContext';
import api from '../../api/axios';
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
  const { jobs, fetchJobs } = useJobs();
  const [selectedJobId, setSelectedJobId] = useState<string>('');
  const [matchedResumeIds, setMatchedResumeIds] = useState<Set<string>>(new Set());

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
  const [profileModalCandidate, setProfileModalCandidate] = useState<PipelineCandidate | null>(null);

  const { updateStatus } = useATS();
  const [showHelp, setShowHelp] = useState(true);
  const [showStats, setShowStats] = useState(true);
  const [pipelineSearch, setPipelineSearch] = useState('');
  const [expandedSkills, setExpandedSkills] = useState<Record<string, boolean>>({});

  // Filter stage candidates by search query and target job position
  const filteredStageCandidates = useMemo(() => {
    const result: Record<PipelineStage, PipelineCandidate[]> = {
      Applied: [],
      Screening: [],
      Shortlisted: [],
      Interview: [],
      Selected: [],
      Rejected: [],
    };

    Object.keys(stageCandidates).forEach((stageKey) => {
      const list = stageCandidates[stageKey as PipelineStage] || [];
      let filtered = list;

      // 1. Filter by search query
      if (pipelineSearch.trim()) {
        const q = pipelineSearch.toLowerCase();
        filtered = filtered.filter(c =>
          c.candidate_name.toLowerCase().includes(q) ||
          c.skills?.some(s => s.toLowerCase().includes(q))
        );
      }

      // 2. Filter by Job Position
      if (selectedJobId) {
        filtered = filtered.filter(c => matchedResumeIds.has(c.resume_id || ''));
      }

      result[stageKey as PipelineStage] = filtered;
    });

    return result;
  }, [stageCandidates, pipelineSearch, selectedJobId, matchedResumeIds]);

  // Calculate dynamic stats based on filtered candidates
  const stats = useMemo(() => {
    const total = Object.values(filteredStageCandidates).flat().length;
    const active = (filteredStageCandidates.Applied?.length || 0) +
      (filteredStageCandidates.Screening?.length || 0) +
      (filteredStageCandidates.Shortlisted?.length || 0) +
      (filteredStageCandidates.Interview?.length || 0);
    const hired = filteredStageCandidates.Selected?.length || 0;
    const conversionRate = total > 0 ? (hired / total) * 100 : 0;
    return { total, active, hired, conversionRate };
  }, [filteredStageCandidates]);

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

  useEffect(() => {
    fetchJobs();
  }, []);

  useEffect(() => {
    if (selectedJobId) {
      api.get(`/ranking/${selectedJobId}`)
        .then(res => {
          const ids = new Set((res.data || []).map((c: any) => c.resume_id).filter(Boolean));
          setMatchedResumeIds(ids as Set<string>);
        })
        .catch(err => {
          console.error("Failed to fetch job matches:", err);
        });
    } else {
      setMatchedResumeIds(new Set());
    }
  }, [selectedJobId]);

  const savePipeline = (newData: Record<PipelineStage, PipelineCandidate[]>) => {
    setStageCandidates(newData);
    localStorage.setItem('pipeline', JSON.stringify(newData));
  };

  const handleStatusChange = async (candidate: PipelineCandidate, newStat: PipelineStage) => {
    const oldStatus = candidate.status as PipelineStage;

    // Update in Backend Database
    try {
      const idToUpdate = candidate.resume_id || candidate.id;
      if (idToUpdate && !idToUpdate.startsWith('candidate-')) {
        await updateStatus(idToUpdate, newStat);
      }
    } catch (err) {
      console.error("Backend status update failed:", err);
    }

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

  const handleReject = (candidate: PipelineCandidate) => {
    if (candidate.status === 'Rejected') {
      setToastMessage('Already rejected');
      setShowToast(true);
      return;
    }
    handleStatusChange(candidate, 'Rejected');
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

  const handleDropOnStage = async (stage: PipelineStage, e: React.DragEvent) => {
    e.preventDefault();
    e.currentTarget.classList.remove('drag-over');

    if (!draggedCandidate || draggedCandidate.status === stage) return;

    const oldStatus = draggedCandidate.status as PipelineStage;

    // Update in Backend Database
    try {
      const idToUpdate = draggedCandidate.resume_id || draggedCandidate.id;
      if (idToUpdate && !idToUpdate.startsWith('candidate-')) {
        await updateStatus(idToUpdate, stage);
      }
    } catch (err) {
      console.error("Backend status update failed:", err);
    }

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
    <div className="page-container pipeline-page" style={{ paddingBottom: '40px' }}>
      <div className="page-header responsive-header" style={{ marginBottom: '15px' }}>
        <div className='page-header-div'>
          <h2>📊 AI Hiring Pipeline</h2>
          <p>Manage candidates through each stage of the AI-powered hiring process</p>
        </div>
      </div>

      {error && <ErrorMessage message={error} />}

      {/* Dismissible Help Banner */}
      {showHelp && (
        <div style={{ backgroundColor: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '12px', padding: '16px 20px', marginBottom: '20px', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', boxShadow: '0 2px 4px rgba(0,0,0,0.02)', flexWrap: 'wrap', gap: '10px' }}>
          <div style={{ marginRight: '15px', flex: 1, minWidth: '240px' }}>
            <h4 style={{ color: '#1e3a8a', margin: '0 0 6px 0', fontSize: '15px', fontWeight: '600' }}>💡 What is the Hiring Pipeline?</h4>
            <p style={{ color: '#1e40af', margin: 0, fontSize: '13.5px', lineHeight: '1.5' }}>
              This board visualizes candidate progression. Easily update statuses by <strong>dragging and dropping</strong> cards to other columns, or by clicking the quick-action buttons on the cards. Status changes are automatically synchronized with candidates' database profiles.
            </p>
          </div>
          <button
            onClick={() => setShowHelp(false)}
            style={{ background: 'transparent', border: 'none', color: '#1e40af', fontSize: '16px', fontWeight: 'bold', cursor: 'pointer', opacity: 0.6 }}
          >
            &times;
          </button>
        </div>
      )}

      {/* Analytics Dashboard & Search Bar */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '15px', marginBottom: '25px' }}>
        {/* Toggle Stats & Filter Controls */}
        <div className="responsive-flex-row" style={{ width: '100%', justifyContent: 'space-between', alignItems: 'center', gap: '15px' }}>
          <button
            onClick={() => setShowStats(!showStats)}
            style={{ background: 'none', border: 'none', color: '#2563eb', fontWeight: '600', cursor: 'pointer', fontSize: '13px', padding: 0 }}
          >
            {showStats ? 'Hide Pipeline Analytics ▲' : 'Show Pipeline Analytics ▼'}
          </button>

          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'center' }}>
            {/* Position Filter Dropdown */}
            <div style={{ width: '220px', maxWidth: '100%' }}>
              <select
                value={selectedJobId}
                onChange={(e) => setSelectedJobId(e.target.value)}
                style={{ width: '100%', padding: '8px 12px', border: '1px solid var(--border)', borderRadius: '8px', fontSize: '13.5px', outline: 'none', backgroundColor: 'white', color: '#1e293b' }}
              >
                <option value="">Show All Job Openings</option>
                {jobs.map(job => (
                  <option key={job.id} value={job.id}>{job.title}</option>
                ))}
              </select>
            </div>

            {/* Column Search Bar */}
            <div className="pipeline-search-container" style={{ width: '250px', maxWidth: '100%' }}>
              <input
                type="text"
                placeholder="Search candidate name or skill..."
                value={pipelineSearch}
                onChange={(e) => setPipelineSearch(e.target.value)}
                style={{ width: '100%', padding: '8px 12px', border: '1px solid var(--border)', borderRadius: '8px', fontSize: '13.5px', outline: 'none' }}
              />
            </div>
          </div>
        </div>

        {/* Stats Dashboard Grid */}
        {showStats && !loading && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '15px', animation: 'fadeIn 0.2s ease-out' }}>
            <div style={{ backgroundColor: 'white', border: '1px solid #e2e8f0', padding: '16px', borderRadius: '12px', textAlign: 'center', boxShadow: '0 1px 3px rgba(0,0,0,0.02)' }}>
              <div style={{ fontSize: '13px', color: '#64748b', fontWeight: '600' }}>TOTAL CANDIDATES</div>
              <div style={{ fontSize: '28px', fontWeight: 'bold', color: '#1e293b', marginTop: '6px' }}>{stats.total}</div>
            </div>
            <div style={{ backgroundColor: 'white', border: '1px solid #e2e8f0', padding: '16px', borderRadius: '12px', textAlign: 'center', boxShadow: '0 1px 3px rgba(0,0,0,0.02)' }}>
              <div style={{ fontSize: '13px', color: '#64748b', fontWeight: '600' }}>ACTIVE PIPELINE</div>
              <div style={{ fontSize: '28px', fontWeight: 'bold', color: '#2563eb', marginTop: '6px' }}>{stats.active}</div>
            </div>
            <div style={{ backgroundColor: 'white', border: '1px solid #e2e8f0', padding: '16px', borderRadius: '12px', textAlign: 'center', boxShadow: '0 1px 3px rgba(0,0,0,0.02)' }}>
              <div style={{ fontSize: '13px', color: '#64748b', fontWeight: '600' }}>TOTAL SELECTED (HIRES)</div>
              <div style={{ fontSize: '28px', fontWeight: 'bold', color: '#10b981', marginTop: '6px' }}>{stats.hired}</div>
            </div>
            <div style={{ backgroundColor: 'white', border: '1px solid #e2e8f0', padding: '16px', borderRadius: '12px', textAlign: 'center', boxShadow: '0 1px 3px rgba(0,0,0,0.02)' }}>
              <div style={{ fontSize: '13px', color: '#64748b', fontWeight: '600' }}>HIRE CONVERSION RATE</div>
              <div style={{ fontSize: '28px', fontWeight: 'bold', color: '#8b5cf6', marginTop: '6px' }}>{stats.conversionRate.toFixed(1)}%</div>
            </div>
          </div>
        )}
      </div>

      {loading && <Loading />}

      <div className="pipeline-board">
        {PIPELINE_STAGES.map((stage) => {
          const filteredList = filteredStageCandidates[stage.id];

          return (
            <div
              key={stage.id}
              className="pipeline-column"
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={(e) => handleDropOnStage(stage.id, e)}
            >
              <div className="column-header" style={{ borderColor: stage.color }}>
                <h3>{stage.label}</h3>
                <span className="candidate-count">{filteredList.length}</span>
              </div>

              <div className="column-content">
                {filteredList.map((candidate) => (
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
                      <div className="candidate-skills" style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                        {expandedSkills[candidate.id] ? (
                          <>
                            {(candidate.skills || []).map((skill: string) => (
                              <SkillBadge key={skill} skill={skill} type="default" />
                            ))}
                            <span 
                              className="skill-badge-more"
                              onClick={(e) => {
                                e.stopPropagation();
                                setExpandedSkills(prev => ({ ...prev, [candidate.id]: false }));
                              }}
                              style={{ cursor: 'pointer', backgroundColor: '#e2e8f0', padding: '2px 6px', borderRadius: '4px', fontSize: '11px', fontWeight: 'bold' }}
                              title="Click to collapse"
                            >
                              Show less ▲
                            </span>
                          </>
                        ) : (
                          <>
                            {(candidate.skills || []).slice(0, 2).map((skill: string) => (
                              <SkillBadge key={skill} skill={skill} type="default" />
                            ))}
                            {(candidate.skills || []).length > 2 && (
                              <span 
                                className="skill-badge-more"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setExpandedSkills(prev => ({ ...prev, [candidate.id]: true }));
                                }}
                                style={{ cursor: 'pointer', backgroundColor: '#e2e8f0', padding: '2px 6px', borderRadius: '4px', fontSize: '11px', fontWeight: 'bold' }}
                                title="Click to expand skills"
                              >
                                +{(candidate.skills?.length || 0) - 2}
                              </span>
                            )}
                          </>
                        )}
                      </div>
                    )}

                    {/* Context-aware dynamic actions */}
                    <div className="card-actions" style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginTop: '12px' }}>
                      <div style={{ display: 'flex', gap: '6px' }}>
                        <button
                          className="btn btn-sm btn-primary"
                          onClick={() => setProfileModalCandidate(candidate)}
                          style={{ flex: 1, padding: '4px 8px', fontSize: '11px' }}
                        >
                          Profile
                        </button>

                        {candidate.status === 'Applied' && (
                          <button
                            className="btn btn-sm"
                            onClick={() => handleStatusChange(candidate, 'Screening')}
                            style={{ flex: 1.3, padding: '4px 8px', fontSize: '11px', backgroundColor: '#FF9800', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: '500' }}
                          >
                            Screening 🔍
                          </button>
                        )}
                        {candidate.status === 'Screening' && (
                          <button
                            className="btn btn-sm"
                            onClick={() => handleStatusChange(candidate, 'Shortlisted')}
                            style={{ flex: 1.3, padding: '4px 8px', fontSize: '11px', backgroundColor: '#9C27B0', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: '500' }}
                          >
                            Shortlist ⭐
                          </button>
                        )}
                        {candidate.status === 'Shortlisted' && (
                          <button
                            className="btn btn-sm"
                            onClick={() => handleStatusChange(candidate, 'Interview')}
                            style={{ flex: 1.3, padding: '4px 8px', fontSize: '11px', backgroundColor: '#00BCD4', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: '500' }}
                          >
                            Interview 💬
                          </button>
                        )}
                        {candidate.status === 'Interview' && (
                          <button
                            className="btn btn-sm"
                            onClick={() => handleStatusChange(candidate, 'Selected')}
                            style={{ flex: 1.3, padding: '4px 8px', fontSize: '11px', backgroundColor: '#4CAF50', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: '500' }}
                          >
                            Select ✅
                          </button>
                        )}
                        {(candidate.status === 'Selected' || candidate.status === 'Rejected') && (
                          <button
                            className="btn btn-sm"
                            onClick={() => handleStatusChange(candidate, 'Applied')}
                            style={{ flex: 1.3, padding: '4px 8px', fontSize: '11px', backgroundColor: '#64748b', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: '500' }}
                          >
                            Re-apply 📋
                          </button>
                        )}
                      </div>

                      {candidate.status !== 'Rejected' && candidate.status !== 'Selected' && (
                        <button
                          className="btn btn-sm btn-danger"
                          onClick={() => handleReject(candidate)}
                          style={{ width: '100%', padding: '4px 8px', fontSize: '11px' }}
                        >
                          Reject Candidate ❌
                        </button>
                      )}
                    </div>
                  </div>
                ))}

                {filteredList.length === 0 && (
                  <div className="empty-column">
                    <p>No candidates</p>
                    <small>Drag cards or update status</small>
                  </div>
                )}
              </div>
            </div>
          );
        })}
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

      <CandidateProfileModal
        isOpen={!!profileModalCandidate}
        onClose={() => setProfileModalCandidate(null)}
        candidate={profileModalCandidate}
      />
    </div>
  );
}
