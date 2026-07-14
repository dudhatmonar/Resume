import { useState, useEffect, useMemo } from 'react';
import { useResumes } from '../../context/ResumesContext';
import { useJobs } from '../../context/JobsContext';
import { useAuth } from '../../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import ErrorMessage from '../../components/shared/ErrorMessage';
import ProgressBar from '../../components/shared/ProgressBar';
import SkillBadge from '../../components/shared/SkillBadge';
import Toast from '../../components/shared/Toast';

import api, { getResumeViewUrl } from '../../api/axios';
import type { ExtractedData } from '../../types';

export default function ResumesPage() {
  const { uploadResume, uploadResumeUrl, fetchResumes, loading, error, uploadProgress, clearError, generateSummary } = useResumes();
  const { jobs, fetchJobs } = useJobs();
  const { user } = useAuth();
  const navigate = useNavigate();

  // Basic States
  const [candidates, setCandidates] = useState<ExtractedData[]>([]);
  const [showToast, setShowToast] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const [linkInput, setLinkInput] = useState('');


  // Conflict Resolution States
  const [showConflictModal, setShowConflictModal] = useState(false);
  const [pendingFile, setPendingFile] = useState<File | string | null>(null);
  const [conflictCandidate, setConflictCandidate] = useState<string | null>(null);
  const [resolver, setResolver] = useState<((action: 'overwrite' | 'keep_both' | 'cancel') => void) | null>(null);
  const [duplicatePolicy, setDuplicatePolicy] = useState<'ask' | 'overwrite' | 'keep_both'>('ask');
  const [currentUploadingFile, setCurrentUploadingFile] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [batchProgress, setBatchProgress] = useState<{ current: number; total: number } | null>(null);

  // Search & Filter Cockpit States
  const [searchQuery, setSearchQuery] = useState('');
  const [activeSkillFilter, setActiveSkillFilter] = useState<string | null>(null);
  const [onlyCompleteContact, setOnlyCompleteContact] = useState(false);

  // AI Summary States
  const [loadingSummaries, setLoadingSummaries] = useState<Record<string, boolean>>({});
  const [summaries, setSummaries] = useState<Record<string, string>>({});
  const [expandedSummary, setExpandedSummary] = useState<Record<string, boolean>>({});
  const [expandedSkills, setExpandedSkills] = useState<Record<string, boolean>>({});

  // Batch Selection States
  const [selectedCandidateNames, setSelectedCandidateNames] = useState<string[]>([]);
  const [showBatchMatchModal, setShowBatchMatchModal] = useState(false);
  const [batchMatchJobId, setBatchMatchJobId] = useState('');
  const [showAllSkillsModal, setShowAllSkillsModal] = useState(false);

  // Load candidates and jobs on mount, and listen to sync updates
  useEffect(() => {
    fetchJobs();
    fetchResumes().then((list) => {
      setCandidates(list);
    });

    const handleCandidateUploaded = () => {
      fetchResumes().then((list) => {
        setCandidates(list);
      });
    };

    window.addEventListener('candidateUploaded', handleCandidateUploaded);
    return () => {
      window.removeEventListener('candidateUploaded', handleCandidateUploaded);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const saveCandidates = (newCandidates: ExtractedData[]) => {
    setCandidates(newCandidates);
    localStorage.setItem('candidates', JSON.stringify(newCandidates));
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const proceedUpload = async (file: File, overwrite: boolean, createNew: boolean) => {
    try {
      setCurrentUploadingFile(file.name);
      const data = await uploadResume(file, overwrite, createNew);

      let newCandidates = [...candidates];
      if (overwrite) {
        newCandidates = newCandidates.filter((c) => c.file_url !== data.file_url);
      }
      newCandidates = [data, ...newCandidates];
      saveCandidates(newCandidates);

      setToastMessage(`✅ ${data.candidate_name} ${overwrite ? 'updated' : 'added'} successfully!`);
      setShowToast(true);

      if (overwrite) {
        for (let i = 0; i < localStorage.length; i++) {
          const key = localStorage.key(i);
          if (key && key.startsWith('pipeline_')) {
            try {
              const pipeline = JSON.parse(localStorage.getItem(key) || '{}');
              let updated = false;
              for (const stage of Object.keys(pipeline)) {
                const index = pipeline[stage].findIndex((c: any) => c.file_url === data.file_url || c.resume_id === data.resume_id);
                if (index !== -1) {
                  pipeline[stage][index] = {
                    ...pipeline[stage][index],
                    ...data,
                    id: data.resume_id
                  };
                  updated = true;
                  break;
                }
              }
              if (updated) {
                localStorage.setItem(key, JSON.stringify(pipeline));
                window.dispatchEvent(new CustomEvent('pipelineUpdated', { detail: { key, pipeline } }));
              }
            } catch (err) {
              console.error(err);
            }
          }
        }
      }

      window.dispatchEvent(new CustomEvent('candidateUploaded', { detail: data }));
    } catch (err) {
      // Error handled in context
    } finally {
      setCurrentUploadingFile(null);
    }
  };

  const handleSingleFile = async (file: File) => {
    try {
      if (duplicatePolicy === 'overwrite') {
        await proceedUpload(file, true, false);
      } else if (duplicatePolicy === 'keep_both') {
        await proceedUpload(file, false, true);
      } else {
        const response = await api.get('/resumes/check', { params: { filename: file.name } });
        if (response.data.exists) {
          return new Promise<void>((resolve) => {
            setPendingFile(file);
            setConflictCandidate(response.data.candidate_name);
            setResolver(() => (action: 'overwrite' | 'keep_both' | 'cancel') => {
              if (action === 'overwrite') {
                proceedUpload(file, true, false).then(() => resolve());
              } else if (action === 'keep_both') {
                proceedUpload(file, false, true).then(() => resolve());
              } else {
                resolve();
              }
            });
            setShowConflictModal(true);
          });
        } else {
          await proceedUpload(file, false, false);
        }
      }
    } catch (err) {
      try {
        await proceedUpload(file, false, false);
      } catch (uploadErr) {
        // Handled in context
      }
    }
  };

  const handleMultipleFiles = async (files: File[]) => {
    setBatchProgress({ current: 1, total: files.length });
    for (let i = 0; i < files.length; i++) {
      setBatchProgress({ current: i + 1, total: files.length });
      await handleSingleFile(files[i]);
    }
    setBatchProgress(null);
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    clearError();

    const files = e.dataTransfer.files;
    if (files.length > 0) {
      await handleMultipleFiles(Array.from(files));
    }
  };

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.currentTarget.files;
    if (files && files.length > 0) {
      handleMultipleFiles(Array.from(files));
    }
  };

  const handleLinkSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!linkInput.trim()) return;
    clearError();
    
    const url = linkInput.trim();
    try {
      setCurrentUploadingFile(url);
      const data = await uploadResumeUrl(url, false, false);
      
      const newCandidates = [data, ...candidates];
      saveCandidates(newCandidates);
      
      setToastMessage(`✅ ${data.candidate_name} added successfully from Google Drive!`);
      setShowToast(true);
      setLinkInput('');
      window.dispatchEvent(new CustomEvent('candidateUploaded', { detail: data }));
    } catch (err: any) {
      console.error(err);
      if (err.response?.status === 409) {
        const errDetail = err.response.data.detail;
        setPendingFile(url);
        setConflictCandidate(errDetail.candidate_name);
        setResolver(() => async (action: 'overwrite' | 'keep_both' | 'cancel') => {
          if (action === 'overwrite') {
            try {
              setCurrentUploadingFile(url);
              const data = await uploadResumeUrl(url, true, false);
              const newCandidates = [data, ...candidates.filter(c => c.file_url !== url)];
              saveCandidates(newCandidates);
              setToastMessage(`✅ ${data.candidate_name} updated successfully!`);
              setShowToast(true);
              setLinkInput('');
              window.dispatchEvent(new CustomEvent('candidateUploaded', { detail: data }));
            } catch (e) {
              console.error(e);
            } finally {
              setCurrentUploadingFile(null);
            }
          } else if (action === 'keep_both') {
            try {
              setCurrentUploadingFile(url);
              const data = await uploadResumeUrl(url, false, true);
              const newCandidates = [data, ...candidates];
              saveCandidates(newCandidates);
              setToastMessage(`✅ ${data.candidate_name} added successfully!`);
              setShowToast(true);
              setLinkInput('');
              window.dispatchEvent(new CustomEvent('candidateUploaded', { detail: data }));
            } catch (e) {
              console.error(e);
            } finally {
              setCurrentUploadingFile(null);
            }
          }
        });
        setShowConflictModal(true);
      }
    } finally {
      setCurrentUploadingFile(null);
    }
  };

  const handleRemoveCandidate = async (candidate: ExtractedData) => {
    try {
      if (candidate.resume_id) {
        await api.delete(`/resumes/${candidate.resume_id}`);
      }
      const updated = candidates.filter((c) => c.candidate_name !== candidate.candidate_name);
      saveCandidates(updated);
      setSelectedCandidateNames(prev => prev.filter(name => name !== candidate.candidate_name));
      setToastMessage(`Candidate ${candidate.candidate_name} removed`);
      setShowToast(true);
      window.dispatchEvent(new CustomEvent('candidateRemoved', { detail: { candidateName: candidate.candidate_name } }));
    } catch (err) {
      console.error("Failed to delete candidate:", err);
      // Fallback local delete
      const updated = candidates.filter((c) => c.candidate_name !== candidate.candidate_name);
      saveCandidates(updated);
      setSelectedCandidateNames(prev => prev.filter(name => name !== candidate.candidate_name));
      setToastMessage(`Removed locally (backend sync failed)`);
      setShowToast(true);
      window.dispatchEvent(new CustomEvent('candidateRemoved', { detail: { candidateName: candidate.candidate_name } }));
    }
  };

  // AI Summary handler with legacy upgrade and database fallback
  const handleToggleSummary = async (candidateName: string, text: string, resumeId?: string) => {
    if (expandedSummary[candidateName]) {
      setExpandedSummary(prev => ({ ...prev, [candidateName]: false }));
      return;
    }

    setExpandedSummary(prev => ({ ...prev, [candidateName]: true }));

    const cachedCandidate = candidates.find(c => c.candidate_name === candidateName);
    if (cachedCandidate && cachedCandidate.ai_summary && cachedCandidate.ai_summary.includes("CANDIDATE ASSESSMENT")) {
      setSummaries(prev => ({ ...prev, [candidateName]: cachedCandidate.ai_summary || '' }));
      return;
    }

    if (!summaries[candidateName]) {
      try {
        setLoadingSummaries(prev => ({ ...prev, [candidateName]: true }));

        let textToSummarize = text || (cachedCandidate ? cachedCandidate.extracted_text : "");
        let updatedCandidates = [...candidates];
        let hasChanges = false;

        if (!textToSummarize && resumeId) {
          try {
            const response = await api.get(`/resumes/${resumeId}`);
            if (response.data && response.data.extracted_text) {
              textToSummarize = response.data.extracted_text;
              updatedCandidates = updatedCandidates.map(c => {
                if (c.candidate_name === candidateName) {
                  hasChanges = true;
                  return { ...c, extracted_text: textToSummarize };
                }
                return c;
              });
            }
          } catch (fetchErr) {
            console.error("Error fetching resume text from DB:", fetchErr);
          }
        }

        if (!textToSummarize) {
          setSummaries(prev => ({ ...prev, [candidateName]: "No resume text found to generate summary." }));
          if (hasChanges) {
            saveCandidates(updatedCandidates);
          }
          return;
        }

        const summaryData = await generateSummary(textToSummarize);
        const summaryText = typeof summaryData.data === 'object' && summaryData.data !== null
          ? summaryData.data.summary
          : (typeof summaryData.data === 'string' ? summaryData.data : "Summary generated successfully.");

        setSummaries(prev => ({ ...prev, [candidateName]: summaryText }));

        updatedCandidates = updatedCandidates.map(c => {
          if (c.candidate_name === candidateName) {
            hasChanges = true;
            return { ...c, ai_summary: summaryText };
          }
          return c;
        });

        if (hasChanges) {
          saveCandidates(updatedCandidates);
        }
      } catch (err) {
        console.error(err);
        setSummaries(prev => ({ ...prev, [candidateName]: "Failed to generate AI Summary. Please try again." }));
      } finally {
        setLoadingSummaries(prev => ({ ...prev, [candidateName]: false }));
      }
    }
  };

  // Filter candidates by recruiter uploader
  const myCandidates = useMemo(() => {
    return candidates.filter(c => {
      return user?.email ? c.uploaded_by === user.email : false;
    });
  }, [candidates, user]);

  // Calculate unique skills distribution
  const poolStats = useMemo(() => {
    const total = myCandidates.length;
    const allSkills = myCandidates.flatMap(c => c.skills || []);
    const uniqueSkills = new Set(allSkills.map(s => s.toLowerCase())).size;

    const skillCounts: Record<string, number> = {};
    allSkills.forEach(skill => {
      const cleanSkill = skill.trim();
      if (cleanSkill) {
        skillCounts[cleanSkill] = (skillCounts[cleanSkill] || 0) + 1;
      }
    });

    const topSkills = Object.entries(skillCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(entry => entry[0]);

    // Format all skills list for modal cloud
    const allSkillsSorted = Object.entries(skillCounts)
      .sort((a, b) => b[1] - a[1])
      .map(entry => ({ name: entry[0], count: entry[1] }));

    return { total, uniqueSkills, topSkills, allSkillsSorted };
  }, [myCandidates]);

  // Apply filters
  const filteredCandidates = useMemo(() => {
    return myCandidates.filter((c) => {
      // 1. Search Query
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const matchesName = c.candidate_name.toLowerCase().includes(query);
        const matchesEmail = c.email?.toLowerCase().includes(query);
        const matchesSkills = c.skills?.some(s => s.toLowerCase().includes(query));
        if (!matchesName && !matchesEmail && !matchesSkills) return false;
      }

      // 2. Active Tag Filter
      if (activeSkillFilter && !c.skills?.some(s => s.toLowerCase() === activeSkillFilter.toLowerCase())) {
        return false;
      }

      // 3. Complete Contact Filter
      if (onlyCompleteContact && (!c.email || !c.phone || c.email.toLowerCase().includes('not') || c.phone.toLowerCase().includes('not'))) {
        return false;
      }

      // 4. Recruiter Filter (Show only my uploads)
      if (user?.email && c.uploaded_by && c.uploaded_by !== user.email) {
        return false;
      }

      return true;
    });
  }, [candidates, searchQuery, activeSkillFilter, onlyCompleteContact, user]);

  // Filter jobs by uploader recruiter
  const myJobs = useMemo(() => {
    return jobs.filter((job) => {
      if (user?.email && job.created_by && job.created_by !== user.email) {
        return false;
      }
      return true;
    });
  }, [jobs, user]);

  const handleApplyCandidateToJob = async (candidate: ExtractedData, jobId: string) => {
    if (!user?.email) return;
    try {
      await api.patch(`/ats/status/${candidate.resume_id}`, { status: 'Applied' });

      const storageKey = `pipeline_${user.email}_${jobId}`;
      const savedPipeline = localStorage.getItem(storageKey);
      const pipeline = savedPipeline ? JSON.parse(savedPipeline) : {
        Applied: [], Screening: [], Shortlisted: [], Interview: [], Selected: [], Rejected: []
      };

      const ids = new Set(Object.values(pipeline).flat().map((c: any) => c.resume_id || c.id));
      if (!ids.has(candidate.resume_id)) {
        pipeline.Applied.push({
          ...candidate,
          id: candidate.resume_id || `candidate-${Date.now()}`,
          status: 'Applied'
        });
        localStorage.setItem(storageKey, JSON.stringify(pipeline));
        window.dispatchEvent(new CustomEvent('pipelineUpdated', { detail: { key: storageKey, pipeline } }));
      }

      setToastMessage(`Candidate successfully applied to job!`);
      setShowToast(true);
      fetchResumes();
    } catch (err) {
      console.error(err);
      setToastMessage(`Failed to apply candidate to job`);
      setShowToast(true);
    }
  };

  // Check candidate status in Kanban board
  const getCandidatePipelineStage = (resumeId?: string) => {
    if (!resumeId) return 'Not Applied';
    if (!user?.email) return 'Not Applied';
    // Scan all job-specific pipelines for this recruiter
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith(`pipeline_${user.email}_`)) {
        try {
          const pipeline = JSON.parse(localStorage.getItem(key) || '{}');
          for (const stage of Object.keys(pipeline)) {
            const found = pipeline[stage].find((c: any) => c.resume_id === resumeId || c.id === resumeId);
            if (found) return stage;
          }
        } catch (err) {
          console.error(err);
        }
      }
    }
    return 'Not Applied';
  };

  // Toggle selection check on card
  const handleToggleSelectCandidate = (candidateName: string) => {
    if (selectedCandidateNames.includes(candidateName)) {
      setSelectedCandidateNames(selectedCandidateNames.filter(name => name !== candidateName));
    } else {
      setSelectedCandidateNames([...selectedCandidateNames, candidateName]);
    }
  };

  const handleSelectAllFiltered = () => {
    const names = filteredCandidates.map(c => c.candidate_name);
    setSelectedCandidateNames(names);
  };

  const handleClearBatchSelection = () => {
    setSelectedCandidateNames([]);
  };

  // Batch delete candidates
  const handleBatchDelete = () => {
    if (selectedCandidateNames.length === 0) return;
    const confirm = window.confirm(`Are you sure you want to delete the ${selectedCandidateNames.length} selected candidates?`);
    if (confirm) {
      const remaining = candidates.filter(c => !selectedCandidateNames.includes(c.candidate_name));
      saveCandidates(remaining);

      selectedCandidateNames.forEach((name) => {
        window.dispatchEvent(new CustomEvent('candidateRemoved', { detail: { candidateName: name } }));
      });

      setSelectedCandidateNames([]);
      setToastMessage('Selected candidates successfully removed.');
      setShowToast(true);
    }
  };

  // Batch Match navigation redirect
  const handleBatchMatchRedirect = () => {
    if (!batchMatchJobId || selectedCandidateNames.length === 0) return;

    // Find the candidate objects for selection
    const batchObjects = candidates.filter(c => selectedCandidateNames.includes(c.candidate_name));

    sessionStorage.setItem('selectedJobId', batchMatchJobId);
    sessionStorage.setItem('selectedCandidates', JSON.stringify(batchObjects));

    setShowBatchMatchModal(false);
    navigate('/dashboard/matching');
  };

  return (
    <div className="page-container resumes-page" style={{ paddingBottom: '70px', background: '#f8fafc', minHeight: '100vh', borderRadius: 0 }}>
      {/* Header Banner */}
      <div className="page-header responsive-header" style={{ borderBottom: '1px solid #e2e8f0', paddingBottom: '20px', marginBottom: '25px' }}>
        <div className='page-header-div'>
          <h2 style={{ fontSize: '24px', fontWeight: '800', color: '#0f172a', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span>📄</span> Talent Pool Management
          </h2>
          <p style={{ fontSize: '14px', color: '#64748b', margin: '4px 0 0 0' }}>Upload multi-resumes, inspect parsed credentials, and review pipeline statistics.</p>
        </div>
      </div>

      {error && <ErrorMessage message={error} />}

      {/* Drag Drop Multi Upload box */}
      <div className="upload-box" style={{ backgroundColor: 'white', border: '1px solid #e2e8f0', borderRadius: '16px', padding: '24px', boxShadow: '0 1px 3px rgba(0,0,0,0.02)', marginBottom: '25px' }}>
        <div
          className={`drag-drop-zone ${dragActive ? 'active' : ''} ${loading ? 'disabled' : ''}`}
          onDragEnter={handleDrag}
          onDragLeave={handleDrag}
          onDragOver={handleDrag}
          onDrop={handleDrop}
          style={{ border: '2px dashed #cbd5e1', borderRadius: '12px', padding: '40px 20px', backgroundColor: '#f8fafc', transition: 'all 0.2s', display: 'flex', flexDirection: 'column', alignItems: 'center' }}
        >
          <span style={{ fontSize: '32px', marginBottom: '10px' }}>📁</span>
          <h3 style={{ fontSize: '15px', fontWeight: '700', color: '#1e293b', margin: '0 0 4px 0' }}>Upload Candidate Resumes</h3>
          <p style={{ fontSize: '12px', color: '#64748b', margin: '0 0 16px 0', textAlign: 'center' }}>Drag and drop PDF or DOCX files here (batch uploading supported)</p>

          <label htmlFor="file-input" className="btn btn-primary" style={{ padding: '8px 20px', borderRadius: '8px', cursor: 'pointer', fontSize: '12px', fontWeight: '700' }}>
            Select Files
          </label>
          <input
            id="file-input"
            type="file"
            accept=".pdf,.docx"
            multiple
            onChange={handleFileInput}
            style={{ display: 'none' }}
            disabled={loading}
          />
          <p className="upload-hint" style={{ fontSize: '10px', color: '#94a3b8', marginTop: '12px', margin: 0 }}>Max 10MB per file • PDF or DOCX files only</p>
        </div>

        {/* Duplicate Policy Config */}
        <div className="responsive-flex-row" style={{ marginTop: '15px', justifyContent: 'center', fontSize: '12px', borderTop: '1px solid #f1f5f9', paddingTop: '12px', gap: '8px' }}>
          <span style={{ color: '#475569', fontWeight: '700' }}>Collision Policy:</span>
          <select
            value={duplicatePolicy}
            onChange={(e) => setDuplicatePolicy(e.target.value as any)}
            style={{ padding: '5px 10px', border: '1px solid #cbd5e1', borderRadius: '6px', color: '#1e293b', outline: 'none', cursor: 'pointer', fontWeight: '600' }}
          >
            <option value="ask">💬 Ask for each duplicate</option>
            <option value="overwrite">🔄 Auto replace existing</option>
            <option value="keep_both">➕ Keep both (rename files)</option>
          </select>
        </div>

        {/* Google Drive Link Input Block */}
        <div style={{ marginTop: '20px', borderTop: '1px solid #f1f5f9', paddingTop: '15px' }}>
          <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', color: '#475569', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            🔗 Or Paste Google Drive Resume Link:
          </label>
          <form onSubmit={handleLinkSubmit} style={{ display: 'flex', gap: '10px' }}>
            <input
              type="url"
              placeholder="Paste public Google Drive file/document view link..."
              value={linkInput}
              onChange={(e) => setLinkInput(e.target.value)}
              disabled={loading}
              style={{ flex: 1, padding: '8px 12px', border: '1px solid #cbd5e1', borderRadius: '8px', fontSize: '13px', outline: 'none' }}
            />
            <button
              type="submit"
              disabled={loading || !linkInput.trim()}
              className="btn btn-primary"
              style={{ padding: '8px 16px', borderRadius: '8px', fontSize: '12px', fontWeight: '700', whiteSpace: 'nowrap' }}
            >
              Import Link
            </button>
          </form>
        </div>

        {loading && currentUploadingFile && (
          <div style={{ marginTop: '15px' }}>
            <ProgressBar 
              progress={uploadProgress} 
              label={batchProgress 
                ? `[Batch: ${batchProgress.current}/${batchProgress.total}] Parsing contact & skills: ${currentUploadingFile}...`
                : `Extracting skills and contact details: ${currentUploadingFile}...`
              } 
            />
          </div>
        )}
      </div>

      {/* Talent Pool Stats & Filter Panel */}
      {candidates.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', marginBottom: '25px' }}>

          {/* Stats metrics */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '15px' }}>
            <div style={{ backgroundColor: 'white', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '16px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', boxShadow: '0 1px 3px rgba(0,0,0,0.02)' }}>
              <span style={{ fontSize: '11px', fontWeight: '700', color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Talent Pool size</span>
              <span style={{ fontSize: '26px', fontWeight: '800', color: '#0f172a', marginTop: '4px' }}>{poolStats.total}</span>
            </div>
            <div style={{ backgroundColor: 'white', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '16px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', boxShadow: '0 1px 3px rgba(0,0,0,0.02)' }}>
              <span style={{ fontSize: '11px', fontWeight: '700', color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Unique Skills</span>
              <span style={{ fontSize: '26px', fontWeight: '800', color: '#2563eb', marginTop: '4px' }}>{poolStats.uniqueSkills}</span>
            </div>
            <div style={{ backgroundColor: 'white', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '16px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', boxShadow: '0 1px 3px rgba(0,0,0,0.02)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', alignItems: 'center', marginBottom: '8px' }}>
                <span style={{ fontSize: '11px', fontWeight: '700', color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>In-Demand Skills</span>
                <button
                  onClick={() => setShowAllSkillsModal(true)}
                  style={{ border: 'none', background: 'transparent', color: '#2563eb', fontSize: '9px', fontWeight: '700', cursor: 'pointer' }}
                >
                  View All ({poolStats.uniqueSkills})
                </button>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', justifyContent: 'center' }}>
                {poolStats.topSkills.map(skill => {
                  const isActive = activeSkillFilter?.toLowerCase() === skill.toLowerCase();
                  return (
                    <span
                      key={skill}
                      onClick={() => setActiveSkillFilter(isActive ? null : skill)}
                      style={{
                        fontSize: '9px',
                        padding: '2px 8px',
                        backgroundColor: isActive ? '#2563eb' : '#f1f5f9',
                        border: '1px solid #cbd5e1',
                        borderRadius: '12px',
                        color: isActive ? 'white' : '#334155',
                        fontWeight: '700',
                        cursor: 'pointer',
                        transition: 'all 0.15s'
                      }}
                      title={`Filter by ${skill}`}
                    >
                      {skill}
                    </span>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Filtering cockpit */}
          <div style={{ backgroundColor: 'white', border: '1px solid #e2e8f0', borderRadius: '16px', padding: '20px', boxShadow: '0 1px 3px rgba(0,0,0,0.02)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '20px', flexWrap: 'wrap' }}>

            <div style={{ display: 'flex', alignItems: 'center', gap: '15px', flexWrap: 'wrap' }}>
              {/* Search Bar */}
              <input
                type="text"
                placeholder="Search candidates, emails, skills..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={{ padding: '8px 12px', border: '1px solid #cbd5e1', borderRadius: '8px', fontSize: '13px', outline: 'none', width: '280px', maxWidth: '100%' }}
              />

              {/* Complete contact details toggle */}
              <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: '#475569', cursor: 'pointer', fontWeight: '600' }}>
                <input
                  type="checkbox"
                  checked={onlyCompleteContact}
                  onChange={(e) => setOnlyCompleteContact(e.target.checked)}
                  style={{ cursor: 'pointer', accentColor: '#2563eb' }}
                />
                Complete Contacts Only
              </label>



              {activeSkillFilter && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', padding: '4px 10px', backgroundColor: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '20px', color: '#1d4ed8', fontWeight: '700' }}>
                  <span>Tag: {activeSkillFilter}</span>
                  <button
                    onClick={() => setActiveSkillFilter(null)}
                    style={{ border: 'none', background: 'transparent', color: '#ef4444', fontWeight: '700', cursor: 'pointer', padding: 0 }}
                  >
                    ✕
                  </button>
                </div>
              )}
            </div>

            <div style={{ fontSize: '12px', color: '#64748b', fontWeight: '600' }}>
              Showing {filteredCandidates.length} of {candidates.length} candidates
            </div>
          </div>
        </div>
      )}

      {/* Batch Operations Actions Bar */}
      {selectedCandidateNames.length > 0 && (
        <div className="responsive-batch-bar">
          <div style={{ color: 'white', fontSize: '13px', fontWeight: '700' }}>
            Batch Selection: {selectedCandidateNames.length} Candidate{selectedCandidateNames.length !== 1 ? 's' : ''} Checked
          </div>
          <div className="btn-group" style={{ display: 'flex', gap: '8px' }}>
            <button
              onClick={handleClearBatchSelection}
              style={{ padding: '6px 12px', border: 'none', background: 'transparent', color: '#94a3b8', fontSize: '12px', cursor: 'pointer', fontWeight: '700' }}
            >
              Cancel
            </button>
            <button
              onClick={() => setShowBatchMatchModal(true)}
              style={{ padding: '8px 16px', backgroundColor: '#2563eb', border: 'none', color: 'white', fontSize: '12px', borderRadius: '6px', cursor: 'pointer', fontWeight: '700' }}
            >
              Batch Job Match 🧠
            </button>
            <button
              onClick={handleBatchDelete}
              style={{ padding: '8px 16px', backgroundColor: '#ef4444', border: 'none', color: 'white', fontSize: '12px', borderRadius: '6px', cursor: 'pointer', fontWeight: '700' }}
            >
              Batch Delete 🗑️
            </button>
          </div>
        </div>
      )}

      {/* Candidates list grid view */}
      {filteredCandidates.length > 0 ? (
        <div className="candidates-section">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px' }}>
            <h3 style={{ margin: 0, fontSize: '16px', fontWeight: '700', color: '#1e293b' }}>Pool Candidates ({filteredCandidates.length})</h3>
            <div style={{ display: 'flex', gap: '6px' }}>
              <button
                onClick={handleSelectAllFiltered}
                style={{ border: 'none', background: 'transparent', color: '#2563eb', fontSize: '11px', fontWeight: '700', cursor: 'pointer' }}
              >
                Check All Filtered
              </button>
            </div>
          </div>

          <div className="candidates-grid">
            {filteredCandidates.map((candidate) => {
              const isSelected = selectedCandidateNames.includes(candidate.candidate_name);
              const stage = getCandidatePipelineStage(candidate.resume_id);
              const isHired = stage === 'Selected';
              const emailStr = candidate.email?.trim().toLowerCase();
              const isRehire = !isHired && emailStr && emailStr !== 'not found' && !emailStr.includes('not') && candidates.some(c => 
                c.resume_id !== candidate.resume_id && 
                c.email?.trim().toLowerCase() === emailStr
              );

              // contact details validation
              const hasEmail = candidate.email && !candidate.email.toLowerCase().includes('not');
              const hasPhone = candidate.phone && !candidate.phone.toLowerCase().includes('not');

              return (
                <div
                  key={candidate.candidate_name}
                  style={{
                    backgroundColor: 'white',
                    border: '1px solid #e2e8f0',
                    borderRadius: '16px',
                    padding: '20px',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    boxShadow: '0 4px 6px -1px rgba(0,0,0,0.01), 0 2px 4px -1px rgba(0,0,0,0.006)',
                    borderColor: isSelected ? '#2563eb' : '#e2e8f0',
                    transform: isSelected ? 'scale(0.99)' : 'none',
                    transition: 'all 0.15s'
                  }}
                >
                  <div>
                    {/* Header profile row */}
                    <div className="candidate-card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '1px solid #f1f5f9', paddingBottom: '10px', marginBottom: '10px' }}>
                      <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => handleToggleSelectCandidate(candidate.candidate_name)}
                          style={{ cursor: 'pointer', accentColor: '#2563eb' }}
                        />
                        <div style={{ cursor: 'pointer' }} onClick={() => navigate(`/dashboard/candidate/${candidate.resume_id}`)}>
                          <h4 style={{ margin: 0, fontSize: '15px', fontWeight: '800', color: '#0f172a', display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                            <span style={{ textDecoration: 'underline', color: '#2563eb' }}>{candidate.candidate_name}</span>
                            {isHired ? (
                              <span style={{ fontSize: '10px', fontWeight: '800', padding: '2px 8px', borderRadius: '12px', backgroundColor: '#dcfce7', color: '#15803d', display: 'inline-block' }}>
                                🎉 Hired
                              </span>
                            ) : isRehire ? (
                              <span style={{ fontSize: '10px', fontWeight: '800', padding: '2px 8px', borderRadius: '12px', backgroundColor: '#fef3c7', color: '#b45309', display: 'inline-block' }}>
                                🔄 Rehire Candidate
                              </span>
                            ) : stage === 'Not Applied' ? (
                              <span style={{ fontSize: '10px', fontWeight: '800', padding: '2px 8px', borderRadius: '12px', backgroundColor: '#f1f5f9', color: '#64748b', display: 'inline-block' }}>
                                👤 Not Applied
                              </span>
                            ) : (
                              <span style={{ fontSize: '10px', fontWeight: '800', padding: '2px 8px', borderRadius: '12px', backgroundColor: '#eff6ff', color: '#1d4ed8', display: 'inline-block' }}>
                                👤 Applied
                              </span>
                            )}
                            {candidate.rating !== undefined && candidate.rating > 0 && (
                              <span style={{ color: '#eab308', fontSize: '12px' }}>
                                {'★'.repeat(candidate.rating)}
                              </span>
                            )}
                          </h4>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginTop: '3px' }}>
                            <span style={{ fontSize: '9px', fontWeight: '700', padding: '2px 6px', borderRadius: '10px', backgroundColor: '#f1f5f9', color: '#475569', display: 'inline-block' }}>
                              Stage: {stage}
                            </span>
                            {stage === 'Not Applied' && (
                              <select
                                defaultValue=""
                                onChange={(e) => {
                                  const jobId = e.target.value;
                                  if (jobId) handleApplyCandidateToJob(candidate, jobId);
                                }}
                                onClick={(e) => e.stopPropagation()}
                                style={{ fontSize: '9px', padding: '2px 6px', borderRadius: '6px', border: '1px solid #cbd5e1', outline: 'none', backgroundColor: '#fff', color: '#2563eb', fontWeight: '700', cursor: 'pointer' }}
                              >
                                <option value="" disabled>➕ Add Job</option>
                                {myJobs.map(job => (
                                  <option key={job.id} value={job.id}>{job.title}</option>
                                ))}
                              </select>
                            )}
                          </div>
                        </div>
                      </div>
                      <button
                        className="btn-close"
                        onClick={() => handleRemoveCandidate(candidate)}
                        title="Remove candidate from pool"
                        style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#94a3b8', fontSize: '13px' }}
                      >
                        ✕
                      </button>
                    </div>

                    <div className="candidate-card-body" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                      {/* Contacts Visual badges */}
                      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                        <span style={{ fontSize: '9px', fontWeight: '700', padding: '2px 8px', borderRadius: '4px', backgroundColor: hasEmail ? '#ecfdf5' : '#fef2f2', color: hasEmail ? '#047857' : '#b91c1c' }}>
                          {hasEmail ? '✓ Email Verified' : '✗ Email Missing'}
                        </span>
                        <span style={{ fontSize: '9px', fontWeight: '700', padding: '2px 8px', borderRadius: '4px', backgroundColor: hasPhone ? '#ecfdf5' : '#fef2f2', color: hasPhone ? '#047857' : '#b91c1c' }}>
                          {hasPhone ? '✓ Phone Verified' : '✗ Phone Missing'}
                        </span>
                      </div>

                      {/* Main info tags row */}
                      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '4px' }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '3px 8px', borderRadius: '6px', backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', fontSize: '11px', color: '#475569', fontWeight: '600' }}>
                          📧 {candidate.email || 'No Email'}
                        </span>
                        {candidate.phone && (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '3px 8px', borderRadius: '6px', backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', fontSize: '11px', color: '#475569', fontWeight: '600' }}>
                            📞 {candidate.phone}
                          </span>
                        )}
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '3px 8px', borderRadius: '6px', backgroundColor: '#eff6ff', border: '1px solid #bfdbfe', fontSize: '11px', color: '#1e40af', fontWeight: '600' }}>
                          🎓 Experience: {candidate.experience || 'Fresher'}
                        </span>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '3px 8px', borderRadius: '6px', backgroundColor: '#f5f3ff', border: '1px solid #ddd6fe', fontSize: '11px', color: '#5b21b6', fontWeight: '600' }}>
                          📚 Education: {candidate.education || 'Not Specified'}
                        </span>
                      </div>

                      {/* Resume File URL */}
                      {candidate.file_url && (
                        <div style={{ marginTop: '4px' }}>
                          <span style={{ fontSize: '10px', color: '#64748b', fontWeight: '700', textTransform: 'uppercase', display: 'block', marginBottom: '4px' }}>Document Reference:</span>
                          <a
                            href={getResumeViewUrl(candidate.file_url)}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: '700', color: '#2563eb', textDecoration: 'none', backgroundColor: '#eff6ff', padding: '6px 12px', borderRadius: '8px', border: '1px solid #bfdbfe', transition: 'all 0.15s' }}
                            onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = '#dbeafe'; }}
                            onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = '#eff6ff'; }}
                          >
                            📄 View Uploaded Resume File
                          </a>
                        </div>
                      )}

                      {/* Parsed Skills */}
                      {(candidate.skills?.length || 0) > 0 && (
                        <div className="skills-row" style={{ display: 'flex', flexDirection: 'column', gap: '4px', marginTop: '4px' }}>
                          <span className="label" style={{ fontSize: '10px', color: '#64748b', fontWeight: '700', textTransform: 'uppercase' }}>Parsed Skills ({candidate.skills.length}):</span>
                          <div className="skills-list" style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                            {candidate.skills.slice(0, expandedSkills[candidate.candidate_name] ? undefined : 6).map((skill) => (
                              <SkillBadge key={skill} skill={skill} type="default" />
                            ))}
                            {(candidate.skills?.length || 0) > 6 && (
                              <span 
                                onClick={(e) => { e.stopPropagation(); setExpandedSkills(prev => ({...prev, [candidate.candidate_name]: !prev[candidate.candidate_name]})); }}
                                style={{ fontSize: '10px', fontWeight: '700', padding: '4px 8px', borderRadius: '6px', backgroundColor: '#f1f5f9', border: '1px solid #cbd5e1', color: '#475569', cursor: 'pointer' }}
                              >
                                {expandedSkills[candidate.candidate_name] ? 'Hide' : `+${(candidate.skills?.length || 0) - 6} more`}
                              </span>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Expandable summary block */}
                      {expandedSummary[candidate.candidate_name] && (
                        <div style={{ marginTop: '12px', padding: '12px', backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', animation: 'fadeIn 0.2s ease-out' }}>
                          <h5 style={{ fontSize: '10px', margin: '0 0 6px 0', textTransform: 'uppercase', letterSpacing: '0.05em', color: '#475569', fontWeight: '700' }}>AI Candidate Assessment Profile:</h5>
                          {loadingSummaries[candidate.candidate_name] ? (
                            <div style={{ display: 'flex', gap: '8px', alignItems: 'center', fontSize: '11px', color: '#64748b' }}>
                              <span style={{ display: 'inline-block', animation: 'spin 1s linear infinite' }}>⏳</span> Generating profile...
                            </div>
                          ) : (
                            <pre style={{ fontSize: '11px', color: '#334155', margin: 0, fontFamily: 'monospace', whiteSpace: 'pre-wrap', overflowX: 'auto', lineHeight: '1.4' }}>
                              {summaries[candidate.candidate_name]}
                            </pre>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Actions buttons */}
                  <div className="candidate-card-actions responsive-card-actions" style={{ marginTop: '15px', borderTop: '1px solid #f1f5f9', paddingTop: '12px' }}>
                    <button
                      className="btn btn-primary btn-sm"
                      onClick={() => {
                        sessionStorage.setItem('selectedCandidate', JSON.stringify(candidate));
                        navigate('/dashboard/matching');
                      }}
                      style={{ flex: 1.5, fontSize: '11px', padding: '6px 12px' }}
                    >
                      Match with Jobs →
                    </button>
                    <button
                      className="btn btn-secondary btn-sm"
                      onClick={() => handleToggleSummary(candidate.candidate_name, candidate.extracted_text || "", candidate.resume_id)}
                      style={{ flex: 1, backgroundColor: '#f1f5f9', color: '#334155', border: '1px solid #cbd5e1', fontSize: '11px', padding: '6px 12px' }}
                    >
                      {expandedSummary[candidate.candidate_name] ? 'Hide' : 'AI Summary ✨'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : candidates.length > 0 ? (
        <div className="empty-state" style={{ padding: '40px', textAlign: 'center', backgroundColor: 'white', border: '1px solid #e2e8f0', borderRadius: '16px', color: '#64748b' }}>
          No candidates in pool match your active cockpit filters or tag searches.
        </div>
      ) : (
        <div className="empty-state" style={{ padding: '60px 40px', textAlign: 'center', backgroundColor: 'white', border: '1px solid #e2e8f0', borderRadius: '16px' }}>
          <div style={{ fontSize: '40px', marginBottom: '15px' }}>📋</div>
          <h3 style={{ margin: '0 0 6px 0', color: '#1e293b', fontSize: '15px', fontWeight: '700' }}>No Candidates Uploaded</h3>
          <p style={{ margin: 0, fontSize: '13px', color: '#64748b' }}>Select files or drop resumes above to build your parsed candidate pool.</p>
        </div>
      )}

      {/* Batch Matching Modal Setup */}
      {showBatchMatchModal && (
        <div
          onClick={() => setShowBatchMatchModal(false)}
          style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(15, 23, 42, 0.65)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '20px', backdropFilter: 'blur(4px)' }}
        >
          <div
            onClick={e => e.stopPropagation()}
            style={{ backgroundColor: 'white', borderRadius: '16px', width: '100%', maxWidth: '400px', display: 'flex', flexDirection: 'column', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)', padding: '20px' }}
          >
            <h3 style={{ margin: '0 0 8px 0', fontSize: '15px', fontWeight: '800', color: '#0f172a' }}>Batch Match Candidates</h3>
            <p style={{ fontSize: '12px', color: '#64748b', margin: '0 0 16px 0' }}>Select the job opening to match the {selectedCandidateNames.length} selected candidates against.</p>

            <select
              value={batchMatchJobId}
              onChange={(e) => setBatchMatchJobId(e.target.value)}
              style={{ width: '100%', padding: '10px 14px', border: '1px solid #cbd5e1', borderRadius: '8px', color: '#1e293b', outline: 'none', cursor: 'pointer', fontWeight: '600', fontSize: '13px', marginBottom: '20px' }}
            >
              <option value="">Choose a job Opening...</option>
              {jobs.map((job) => (
                <option key={job.id} value={job.id}>{job.title} - {job.location}</option>
              ))}
            </select>

            <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
              <button
                onClick={() => setShowBatchMatchModal(false)}
                style={{ padding: '8px 16px', fontSize: '12px', border: '1px solid #cbd5e1', backgroundColor: 'white', color: '#475569', borderRadius: '6px', cursor: 'pointer', fontWeight: '600' }}
              >
                Cancel
              </button>
              <button
                onClick={handleBatchMatchRedirect}
                disabled={!batchMatchJobId}
                style={{ padding: '8px 16px', backgroundColor: '#2563eb', border: 'none', color: 'white', fontSize: '12px', borderRadius: '6px', cursor: 'pointer', fontWeight: '700' }}
              >
                Execute Match 🧠
              </button>
            </div>
          </div>
        </div>
      )}

      {/* View All Unique Pool Skills Modal */}
      {showAllSkillsModal && (
        <div
          onClick={() => setShowAllSkillsModal(false)}
          style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(15, 23, 42, 0.65)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '20px', backdropFilter: 'blur(4px)' }}
        >
          <div
            onClick={e => e.stopPropagation()}
            style={{ backgroundColor: 'white', borderRadius: '16px', width: '100%', maxWidth: '500px', maxHeight: '80vh', display: 'flex', flexDirection: 'column', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)', padding: '20px' }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #e2e8f0', paddingBottom: '10px', marginBottom: '15px' }}>
              <h3 style={{ margin: 0, fontSize: '15px', fontWeight: '800', color: '#0f172a' }}>Talent Pool Skill Inventory</h3>
              <button
                onClick={() => setShowAllSkillsModal(false)}
                style={{ background: 'transparent', border: 'none', fontSize: '16px', color: '#94a3b8', cursor: 'pointer', fontWeight: '700' }}
              >
                ✕
              </button>
            </div>

            <div style={{ overflowY: 'auto', flex: 1, paddingRight: '4px', marginBottom: '15px' }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                {poolStats.allSkillsSorted.map(skill => {
                  const isActive = activeSkillFilter?.toLowerCase() === skill.name.toLowerCase();
                  return (
                    <button
                      key={skill.name}
                      onClick={() => {
                        setActiveSkillFilter(isActive ? null : skill.name);
                        setShowAllSkillsModal(false);
                      }}
                      style={{
                        padding: '4px 10px',
                        fontSize: '11px',
                        borderRadius: '20px',
                        border: '1px solid #cbd5e1',
                        cursor: 'pointer',
                        backgroundColor: isActive ? '#2563eb' : '#f8fafc',
                        color: isActive ? 'white' : '#475569',
                        fontWeight: '700',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        transition: 'all 0.15s'
                      }}
                    >
                      <span>{skill.name}</span>
                      <span style={{ fontSize: '9px', opacity: 0.7, padding: '1px 5px', borderRadius: '10px', backgroundColor: isActive ? 'rgba(255,255,255,0.2)' : '#e2e8f0', color: isActive ? 'white' : '#64748b' }}>
                        {skill.count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button
                onClick={() => setShowAllSkillsModal(false)}
                style={{ padding: '8px 16px', fontSize: '12px', border: '1px solid #cbd5e1', backgroundColor: 'white', color: '#475569', borderRadius: '6px', cursor: 'pointer', fontWeight: '600' }}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Conflict Overwrite Confirmation Dialog */}
      {showConflictModal && pendingFile && (() => {
        const pendingFileName = pendingFile instanceof File ? pendingFile.name : (typeof pendingFile === 'string' ? pendingFile : '');
        return (
          <div className="modal-overlay" onClick={() => { setShowConflictModal(false); setPendingFile(null); if (resolver) resolver('cancel'); }}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ padding: '24px' }}>
              <h2 className="modal-title" style={{ marginBottom: '16px', color: '#1e293b' }}>Duplicate Resume Detected</h2>
              <div className="modal-message" style={{ marginBottom: '24px', color: '#475569', fontSize: '15px', lineHeight: '1.5' }}>
                A resume with the filename/link <strong>{pendingFileName}</strong> has already been uploaded for candidate <strong>{conflictCandidate || 'Unknown'}</strong>.
                <br /><br />
                What would you like to do?
              </div>
              <div className="modal-actions" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <button
                  onClick={() => {
                    setShowConflictModal(false);
                    setPendingFile(null);
                    if (resolver) resolver('overwrite');
                  }}
                  className="btn btn-primary"
                  style={{ width: '100%', padding: '12px' }}
                >
                  Replace Existing Resume
                </button>
                <button
                  onClick={() => {
                    setShowConflictModal(false);
                    setPendingFile(null);
                    if (resolver) resolver('keep_both');
                  }}
                  className="btn btn-secondary"
                  style={{ width: '100%', padding: '12px', backgroundColor: '#f1f5f9', color: '#1e293b', border: '1px solid #cbd5e1' }}
                >
                  Keep Both (Upload as New Candidate)
                </button>
                <button
                  onClick={() => {
                    setShowConflictModal(false);
                    setPendingFile(null);
                    if (resolver) resolver('cancel');
                  }}
                  className="btn btn-secondary"
                  style={{ width: '100%', padding: '12px', border: 'none', background: 'transparent', color: '#64748b' }}
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        );
      })()}


 
      {showToast && <Toast message={toastMessage} type="success" onClose={() => setShowToast(false)} />}
    </div>
  );
}
