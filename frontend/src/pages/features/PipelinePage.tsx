import { useState, useEffect, useMemo } from 'react';
import Loading from '../../components/shared/Loading';
import ErrorMessage from '../../components/shared/ErrorMessage';
import ConfirmDialog from '../../components/shared/ConfirmDialog';
import SkillBadge from '../../components/shared/SkillBadge';
import Toast from '../../components/shared/Toast';
import CandidateProfileModal from '../../components/shared/CandidateProfileModal';
import { useATS } from '../../context/MatchingContext';
import { useJobs } from '../../context/JobsContext';
import { useAuth } from '../../context/AuthContext';
import api from '../../api/axios';
import { useSearchParams, useNavigate } from 'react-router-dom';
import type { ExtractedData, ResumeStatus } from '../../types';

type PipelineStage = Exclude<ResumeStatus, 'Not Applied'>;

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
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const queryJobId = searchParams.get('jobId');
  const [selectedJobId, setSelectedJobId] = useState<string>('');

  useEffect(() => {
    if (queryJobId) {
      setSelectedJobId(queryJobId);
    }
  }, [queryJobId]);

  // Filter jobs by uploader recruiter
  const myJobs = useMemo(() => {
    return jobs.filter((job) => {
      if (user?.email && job.created_by && job.created_by !== user.email) {
        return false;
      }
      return true;
    });
  }, [jobs, user]);
  const [matchedResumeIds, setMatchedResumeIds] = useState<Set<string>>(new Set());
  const [matchedScoresMap, setMatchedScoresMap] = useState<Record<string, number>>({});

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

  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editingNoteText, setEditingNoteText] = useState('');

  const handleSaveNote = (candidate: PipelineCandidate, stage: PipelineStage) => {
    const updated = { ...stageCandidates };
    const list = updated[stage];
    const index = list.findIndex(c => c.id === candidate.id);
    if (index !== -1) {
      list[index] = { ...list[index], ai_summary: editingNoteText };
      savePipeline(updated);
    }
    setEditingNoteId(null);
  };

  // Filter stage candidates by search query, recruiter uploader, and target job position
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

      // 0. Recruiter Filter (Show only my uploads)
      if (user?.email) {
        filtered = filtered.filter(c => c.uploaded_by === user.email);
      }

      // 1. Filter by search query
      if (pipelineSearch.trim()) {
        const q = pipelineSearch.toLowerCase();
        filtered = filtered.filter(c =>
          c.candidate_name.toLowerCase().includes(q) ||
          c.skills?.some(s => s.toLowerCase().includes(q))
        );
      }

      // 2. Sort by Match Score (if available)
      if (selectedJobId) {
        // Sort by match score descending ("show best first")
        filtered = [...filtered].sort((a, b) => {
          const scoreA = matchedScoresMap[a.resume_id || ''] || 0;
          const scoreB = matchedScoresMap[b.resume_id || ''] || 0;
          return scoreB - scoreA;
        });
      }

      result[stageKey as PipelineStage] = filtered;
    });

    return result;
  }, [stageCandidates, pipelineSearch, selectedJobId, matchedResumeIds, matchedScoresMap, user]);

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

  // Sync/Load pipeline whenever user, selectedJobId, or matchedResumeIds changes
  useEffect(() => {
    if (!user?.email || !selectedJobId) {
      // Clear pipeline columns if no job is selected
      setStageCandidates({
        Applied: [],
        Screening: [],
        Shortlisted: [],
        Interview: [],
        Selected: [],
        Rejected: [],
      });
      return;
    }

    try {
      setLoading(true);

      const storageKey = `pipeline_${user.email}_${selectedJobId}`;
      const savedPipeline = localStorage.getItem(storageKey);
      let pipelineData: Record<PipelineStage, PipelineCandidate[]>;

      if (savedPipeline) {
        const parsed = JSON.parse(savedPipeline);
        pipelineData = {
          Applied: parsed.Applied || [],
          Screening: parsed.Screening || [],
          Shortlisted: parsed.Shortlisted || [],
          Interview: parsed.Interview || [],
          Selected: parsed.Selected || [],
          Rejected: parsed.Rejected || [],
        };
      } else {
        pipelineData = {
          Applied: [],
          Screening: [],
          Shortlisted: [],
          Interview: [],
          Selected: [],
          Rejected: [],
        };
      }

      // We just load the saved pipeline. Any candidate placed in the pipeline 
      // for this job by the user remains in the pipeline.
      if (!savedPipeline) {
        localStorage.setItem(storageKey, JSON.stringify(pipelineData));
      }

      setStageCandidates(pipelineData);
      setLoading(false);
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Failed to load pipeline';
      setError(errorMsg);
      setLoading(false);
    }
  }, [user, selectedJobId, matchedResumeIds]);

  // Listen for new candidate uploads and add them to the pipeline
  useEffect(() => {
    const handleCandidateUploaded = (event: any) => {
      const newCandidate: ExtractedData = event.detail;

      if (user?.email && selectedJobId && newCandidate.uploaded_by === user.email && matchedResumeIds.has(newCandidate.resume_id || '')) {
        const pipelineCandidate: PipelineCandidate = {
          ...newCandidate,
          id: newCandidate.resume_id || `candidate-${Date.now()}`,
          status: 'Applied' as PipelineStage,
        };

        setStageCandidates((prev) => {
          const updated = { ...prev };
          const ids = new Set(Object.values(updated).flat().map((c: any) => c.resume_id || c.id));
          if (!ids.has(pipelineCandidate.resume_id)) {
            updated.Applied = [pipelineCandidate, ...updated.Applied];
            const storageKey = `pipeline_${user.email}_${selectedJobId}`;
            localStorage.setItem(storageKey, JSON.stringify(updated));
          }
          return updated;
        });

        setToastMessage(`New candidate added to pipeline: ${newCandidate.candidate_name}`);
        setShowToast(true);
      }
    };

    const handleCandidateRemoved = (event: any) => {
      const { candidateName } = event.detail;

      if (user?.email && selectedJobId) {
        const storageKey = `pipeline_${user.email}_${selectedJobId}`;
        setStageCandidates((prev) => {
          const updated = { ...prev };
          Object.keys(updated).forEach((stage) => {
            updated[stage as PipelineStage] = updated[stage as PipelineStage].filter(
              (c) => c.candidate_name !== candidateName
            );
          });
          localStorage.setItem(storageKey, JSON.stringify(updated));
          return updated;
        });

        setToastMessage(`${candidateName} removed from pipeline`);
        setShowToast(true);
      }
    };

    const handlePipelineUpdated = (event: any) => {
      const { key, pipeline: updatedPipeline } = event.detail || {};
      if (user?.email && selectedJobId) {
        const currentKey = `pipeline_${user.email}_${selectedJobId}`;
        if (key === currentKey) {
          setStageCandidates(updatedPipeline);
          setToastMessage('Pipeline updated');
          setShowToast(true);
        }
      }
    };

    window.addEventListener('candidateUploaded', handleCandidateUploaded);
    window.addEventListener('candidateRemoved', handleCandidateRemoved);
    window.addEventListener('pipelineUpdated', handlePipelineUpdated);

    return () => {
      window.removeEventListener('candidateUploaded', handleCandidateUploaded);
      window.removeEventListener('candidateRemoved', handleCandidateRemoved);
      window.removeEventListener('pipelineUpdated', handlePipelineUpdated);
    };
  }, [user, selectedJobId]);

  useEffect(() => {
    fetchJobs();
  }, []);

  useEffect(() => {
    if (selectedJobId) {
      api.get(`/ranking/${selectedJobId}`)
        .then(res => {
          const scoresMap: Record<string, number> = {};
          const ids = new Set<string>();
          (res.data || []).forEach((c: any) => {
            if (c.resume_id) {
              ids.add(c.resume_id);
              scoresMap[c.resume_id] = c.match_score;
            }
          });
          setMatchedResumeIds(ids);
          setMatchedScoresMap(scoresMap);
        })
        .catch(err => {
          console.error("Failed to fetch job matches:", err);
        });
    } else {
      setMatchedResumeIds(new Set());
      setMatchedScoresMap({});
    }
  }, [selectedJobId]);

  const savePipeline = (newData: Record<PipelineStage, PipelineCandidate[]>) => {
    setStageCandidates(newData);
    if (user?.email && selectedJobId) {
      const storageKey = `pipeline_${user.email}_${selectedJobId}`;
      localStorage.setItem(storageKey, JSON.stringify(newData));
    }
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
    
    // Ensure both source and destination arrays exist
    if (!updated[oldStatus]) updated[oldStatus] = [];
    if (!updated[stage]) updated[stage] = [];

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
                {myJobs.map(job => (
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
          const filteredList = filteredStageCandidates[stage.id] || [];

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
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                      <h4 style={{ margin: 0 }}>{candidate.candidate_name}</h4>
                      {selectedJobId && matchedScoresMap[candidate.resume_id || ''] !== undefined && (
                        <span style={{ fontSize: '10.5px', fontWeight: '800', padding: '2px 6px', borderRadius: '10px', backgroundColor: '#e0f2fe', color: '#0369a1', whiteSpace: 'nowrap' }}>
                          🎯 {matchedScoresMap[candidate.resume_id || '']}%
                        </span>
                      )}
                    </div>
                    <p className="candidate-email" style={{ marginTop: 0, fontSize: '12px', color: '#64748b' }}>{candidate.email || 'N/A'}</p>

                    <div className="candidate-info-box" style={{ backgroundColor: '#f8fafc', padding: '8px 10px', borderRadius: '8px', marginBottom: '10px', fontSize: '11px', color: '#475569', border: '1px solid #f1f5f9', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '6px' }}>
                        <span style={{ fontSize: '12px', marginTop: '1px' }}>💼</span>
                        <span style={{ lineHeight: '1.4', overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>
                          {candidate.experience || 'Experience not specified'}
                        </span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '6px' }}>
                        <span style={{ fontSize: '12px', marginTop: '1px' }}>📝</span>
                        <div style={{ flex: 1 }}>
                          {editingNoteId === candidate.id ? (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                              <textarea 
                                autoFocus
                                value={editingNoteText} 
                                onChange={(e) => setEditingNoteText(e.target.value)}
                                style={{ width: '100%', minHeight: '40px', fontSize: '11px', padding: '4px', borderRadius: '4px', border: '1px solid #cbd5e1', outline: 'none', resize: 'vertical' }} 
                              />
                              <div style={{ display: 'flex', gap: '4px', justifyContent: 'flex-end' }}>
                                <button onClick={() => setEditingNoteId(null)} style={{ fontSize: '10px', padding: '2px 6px', cursor: 'pointer', background: 'transparent', border: 'none', color: '#64748b' }}>Cancel</button>
                                <button onClick={() => handleSaveNote(candidate, stage.id)} style={{ fontSize: '10px', padding: '2px 6px', cursor: 'pointer', background: '#3b82f6', color: 'white', border: 'none', borderRadius: '4px' }}>Save</button>
                              </div>
                            </div>
                          ) : (
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '4px' }}>
                              <span style={{ lineHeight: '1.4', overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', fontStyle: 'italic', flex: 1 }}>
                                {candidate.ai_summary || 'No notes available'}
                              </span>
                              <button onClick={() => { setEditingNoteId(candidate.id); setEditingNoteText(candidate.ai_summary || ''); }} style={{ background: 'transparent', border: 'none', cursor: 'pointer', padding: 0, fontSize: '12px', opacity: 0.6 }} title="Edit notes">
                                ✏️
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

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
                          onClick={() => navigate(`/dashboard/candidate/${candidate.resume_id || candidate.id}?jobId=${selectedJobId}`)}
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
