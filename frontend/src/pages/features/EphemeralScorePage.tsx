import { useState, useEffect, useRef } from 'react';
import { useJobs } from '../../context/JobsContext';
import api, { getResumeViewUrl } from '../../api/axios';
import ScoreBar from '../../components/shared/ScoreBar';
import ErrorMessage from '../../components/shared/ErrorMessage';
import Toast from '../../components/shared/Toast';

export default function EphemeralScorePage() {
  const { jobs } = useJobs();
  const [selectedJobId, setSelectedJobId] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [linkInput, setLinkInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState('');
  const [showToast, setShowToast] = useState(false);
  const [scoreResult, setScoreResult] = useState<any | null>(null);
  
  // Track active candidate in state before saving or wiping
  const [activeCandidate, setActiveCandidate] = useState<{
    resume_id: string;
    candidate_name: string;
    email: string;
    phone: string;
    file_url: string;
    skills: string[];
  } | null>(null);

  // Keep track of the active candidate and its status using refs to prevent cleanup issues on saved entries
  const activeCandidateRef = useRef<any>(null);
  const isSavedRef = useRef<boolean>(false);

  // Keep refs in sync
  useEffect(() => {
    activeCandidateRef.current = activeCandidate;
    if (activeCandidate) {
      isSavedRef.current = false;
    }
  }, [activeCandidate]);

  // Auto-cleanup hook when component unmounts
  useEffect(() => {
    return () => {
      // Wipe candidate if they leave the page without saving
      const candidate = activeCandidateRef.current;
      const isSaved = isSavedRef.current;
      if (candidate?.resume_id && !isSaved) {
        api.delete(`/resumes/${candidate.resume_id}`).catch(err => {
          console.error("Cleanup on unmount failed:", err);
        });
      }
    };
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
      setLinkInput(''); // Mutually exclusive
      triggerWipeActive();
      setScoreResult(null);
      setError(null);
    }
  };

  const handleLinkChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setLinkInput(e.target.value);
    setFile(null); // Mutually exclusive
    triggerWipeActive();
    setScoreResult(null);
    setError(null);
  };

  const triggerWipeActive = async () => {
    if (activeCandidate?.resume_id && !isSavedRef.current) {
      try {
        await api.delete(`/resumes/${activeCandidate.resume_id}`);
      } catch (err) {
        console.error("Failed to delete previous candidate:", err);
      }
    }
    setActiveCandidate(null);
    isSavedRef.current = false;
  };

  const handleEvaluate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedJobId) {
      setError("Please select a target job position first.");
      return;
    }
    if (!file && !linkInput.trim()) {
      setError("Please select a resume file or paste a Google Drive link.");
      return;
    }

    setLoading(true);
    setError(null);
    setScoreResult(null);
    
    // Wipe previous candidate if unsaved
    await triggerWipeActive();

    try {
      // 1. Upload and Parse Resume (forces unique names via create_new)
      const formData = new FormData();
      if (file) {
        formData.append('file', file);
      } else {
        formData.append('resume_url', linkInput.trim());
      }
      
      const uploadRes = await api.post('/resumes/upload?create_new=true', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });

      const { resume_id, candidate_name, email, phone, file_url, skills } = uploadRes.data;

      if (!resume_id) {
        throw new Error("Failed to retrieve resume ID during parsing.");
      }

      // 2. Perform Matching Score Calculation
      const matchRes = await api.post(`/matching/${selectedJobId}/${resume_id}`);
      const scoreData = matchRes.data;

      // Keep active candidate details in state
      setActiveCandidate({
        resume_id,
        candidate_name: candidate_name || "Candidate",
        email: email || "",
        phone: phone || "",
        file_url: file_url || "",
        skills: skills || [],
      });

      setScoreResult(scoreData);
      setToastMessage("Evaluation completed! Review details below.");
      setShowToast(true);
      setFile(null); // Clear input file
      setLinkInput(''); // Clear input link
    } catch (err: any) {
      console.error(err);
      const errMsg = err.response?.data?.detail || err.message || "An error occurred during evaluation.";
      setError(errMsg);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveToPipeline = () => {
    if (!activeCandidate || !scoreResult) return;

    try {
      // Add to pipeline localStorage
      const pipelineData = localStorage.getItem('pipeline');
      const pipeline = pipelineData ? JSON.parse(pipelineData) : { Applied: [], Interview: [], Offer: [], Rejected: [] };

      const pipelineCandidate = {
        resume_id: activeCandidate.resume_id,
        candidate_name: activeCandidate.candidate_name,
        email: activeCandidate.email,
        phone: activeCandidate.phone,
        skills: activeCandidate.skills,
        id: activeCandidate.resume_id,
        status: 'Applied' as const,
        file_url: activeCandidate.file_url,
        match_score: scoreResult.match_score
      };

      pipeline.Applied = pipeline.Applied || [];
      if (!pipeline.Applied.find((c: any) => c.resume_id === activeCandidate.resume_id)) {
        pipeline.Applied.push(pipelineCandidate);
      }

      localStorage.setItem('pipeline', JSON.stringify(pipeline));
      
      // Update global candidates cache
      const saved = localStorage.getItem('candidates');
      const candidatesList = saved ? JSON.parse(saved) : [];
      if (!candidatesList.find((c: any) => c.resume_id === activeCandidate.resume_id)) {
        candidatesList.push({
          resume_id: activeCandidate.resume_id,
          candidate_name: activeCandidate.candidate_name,
          email: activeCandidate.email,
          phone: activeCandidate.phone,
          skills: activeCandidate.skills,
          file_url: activeCandidate.file_url,
        });
        localStorage.setItem('candidates', JSON.stringify(candidatesList));
      }

      setToastMessage(`Success! ${activeCandidate.candidate_name} saved to Applied status.`);
      setShowToast(true);
      
      // Reset active candidate details so unmount/tab switches don't trigger deletion
      isSavedRef.current = true;
      setActiveCandidate(null);
      setScoreResult(null);
      
      // Trigger UI synchronization events
      window.dispatchEvent(new CustomEvent('pipelineUpdated', { detail: pipeline }));
      window.dispatchEvent(new CustomEvent('candidateUploaded'));
    } catch (err) {
      console.error(err);
      setError("Failed to save candidate to pipeline.");
    }
  };

  const handleDiscardAndWipe = async () => {
    if (!activeCandidate) return;
    setLoading(true);
    try {
      await api.delete(`/resumes/${activeCandidate.resume_id}`);
      setToastMessage("Candidate deleted permanently from database.");
      setShowToast(true);
      isSavedRef.current = true;
      setActiveCandidate(null);
      setScoreResult(null);
    } catch (err) {
      console.error(err);
      setError("Failed to discard candidate.");
    } finally {
      setLoading(false);
    }
  };

  const getScoreColor = (score: number) => {
    if (score >= 80) return '#10b981';
    if (score >= 50) return '#f59e0b';
    return '#ef4444';
  };

  // Generate dynamic recruiter evaluation insights
  const generateInsights = () => {
    if (!scoreResult || !activeCandidate) return { tier: '', action: '', strengths: [], warnings: [], questions: [], tierColor: '#64748b' };
    const score = scoreResult.match_score;
    let tier = '⚠️ Unaligned Match';
    let action = 'Discard or evaluate for other matching roles.';
    let tierColor = '#ef4444';

    if (score >= 80) {
      tier = '🔥 Elite Candidate Match';
      action = 'Highly recommended for an interview. Excellent capability alignment.';
      tierColor = '#10b981';
    } else if (score >= 50) {
      tier = '⚡ Qualified Match';
      action = 'Suitable for screening or initial talk. Review core gaps first.';
      tierColor = '#f59e0b';
    }

    const strengths: string[] = [];
    const warnings: string[] = [];
    const questions: string[] = [];

    const reqJob = jobs.find(j => j.id === selectedJobId);
    const reqExp = reqJob ? reqJob.experience_required : 0;
    if (scoreResult.candidate_experience_parsed >= reqExp) {
      strengths.push(`Experience: Meets/exceeds requirement with ${scoreResult.candidate_experience_parsed} parsed years.`);
    } else {
      warnings.push(`Experience Gap: Has only ${scoreResult.candidate_experience_parsed} parsed years, target is ${reqExp}+ years.`);
    }

    if (scoreResult.matched_skills.length > 0) {
      strengths.push(`Matches key tech stack: ${scoreResult.matched_skills.slice(0, 3).join(', ')}.`);
    }
    if (scoreResult.missing_skills.length > 0) {
      warnings.push(`Lacks required skills: ${scoreResult.missing_skills.slice(0, 3).join(', ')}.`);
      questions.push(`"How would you bridge the gap or adapt to working with ${scoreResult.missing_skills.slice(0, 2).join(' / ')} in this project?"`);
    } else {
      questions.push(`"You hit all tech stack requirements! Can you describe a project where you successfully implemented these tech stacks together?"`);
    }

    if (!activeCandidate.email || !activeCandidate.phone) {
      warnings.push("Contact Details: Missing email or phone number in contact blocks.");
    } else {
      strengths.push("Contact Info: Clean email and phone layout parsed.");
    }

    if (scoreResult.completeness_score < 75) {
      warnings.push("Completeness: Resume lacks structured sections (Summary, History, or Education).");
    }

    questions.push(`"Describe a complex technical challenge you faced when building applications with ${scoreResult.matched_skills[0] || 'your core skills'}."`);

    return { tier, action, strengths, warnings, questions, tierColor };
  };

  const { tier, action, strengths, warnings, questions, tierColor } = generateInsights();

  return (
    <div className="page-container" style={{ background: 'white', borderRadius: '16px', padding: '30px', border: '1px solid var(--border)' }}>
      <div className="page-header" style={{ borderBottom: '2px solid #f1f5f9', paddingBottom: '20px', marginBottom: '25px' }}>
        <h2 style={{ fontSize: '28px', color: '#0f172a', fontWeight: '800' }}>⚡ Ephemeral ATS Score Checker</h2>
        <p style={{ color: '#64748b', fontSize: '14px', marginTop: '4px' }}>
          Evaluate a candidate's ATS match score in real-time. The uploaded resume is immediately checked and temporarily held. You decide whether to save them to your pipeline or wipe them.
        </p>
      </div>

      {error && <ErrorMessage message={error} />}

      <div style={{ display: 'grid', gridTemplateColumns: scoreResult ? '1.1fr 1.3fr' : '1fr', gap: '30px', alignItems: 'start' }}>
        {/* Upload & Setup Section */}
        <div style={{ backgroundColor: '#f8fafc', padding: '24px', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
          <h3 style={{ margin: '0 0 16px 0', fontSize: '16px', fontWeight: '800', color: '#0f172a' }}>⚙️ Setup Quick Analysis</h3>
          
          <form onSubmit={handleEvaluate} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            {/* Job Selector */}
            <div>
              <label htmlFor="job-select" style={{ display: 'block', fontSize: '12px', fontWeight: '700', color: '#475569', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Select Position:
              </label>
              <select
                id="job-select"
                value={selectedJobId}
                onChange={(e) => setSelectedJobId(e.target.value)}
                style={{ width: '100%', padding: '12px', border: '1px solid #cbd5e1', borderRadius: '8px', fontSize: '14px', outline: 'none', backgroundColor: 'white' }}
              >
                <option value="">Choose a job position...</option>
                {jobs.map((job) => (
                  <option key={job.id} value={job.id}>
                    {job.title} - {job.location}
                  </option>
                ))}
              </select>
            </div>

            {/* File Upload Dropzone */}
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', color: '#475569', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Resume (PDF or DOCX):
              </label>
              <div 
                style={{
                  border: '2px dashed #cbd5e1',
                  borderRadius: '8px',
                  padding: '35px 20px',
                  textAlign: 'center',
                  backgroundColor: 'white',
                  cursor: 'pointer',
                  position: 'relative'
                }}
              >
                <input
                  type="file"
                  accept=".pdf,.docx"
                  onChange={handleFileChange}
                  style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    width: '100%',
                    height: '100%',
                    opacity: 0,
                    cursor: 'pointer'
                  }}
                />
                <span style={{ fontSize: '32px', display: 'block', marginBottom: '8px' }}>📁</span>
                <span style={{ fontSize: '13px', fontWeight: '600', color: '#475569', display: 'block' }}>
                  {file ? file.name : "Drag & drop or click to browse"}
                </span>
                <span style={{ fontSize: '11px', color: '#94a3b8', display: 'block', marginTop: '4px' }}>
                  PDF and DOCX formats up to 10MB
                </span>
              </div>
            </div>

            {/* Google Drive URL Input */}
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', color: '#475569', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                🔗 Or Paste Google Drive Resume Link:
              </label>
              <input
                type="url"
                placeholder="Paste public Google Drive document link..."
                value={linkInput}
                onChange={handleLinkChange}
                disabled={loading}
                style={{ width: '100%', padding: '12px', border: '1px solid #cbd5e1', borderRadius: '8px', fontSize: '14px', outline: 'none', backgroundColor: 'white', color: '#0f172a' }}
              />
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={loading || !selectedJobId || (!file && !linkInput.trim())}
              style={{
                padding: '12px',
                backgroundColor: loading || !selectedJobId || (!file && !linkInput.trim()) ? '#94a3b8' : '#2563eb',
                color: 'white',
                border: 'none',
                borderRadius: '8px',
                fontWeight: '700',
                cursor: loading || !selectedJobId || (!file && !linkInput.trim()) ? 'not-allowed' : 'pointer',
                boxShadow: '0 4px 6px -1px rgba(37,99,235,0.15)',
                transition: 'all 0.2s ease',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px'
              }}
            >
              {loading ? (
                <>
                  <div className="spinner-small" style={{ width: '16px', height: '16px', border: '2px solid white', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
                  Running Match Scorer...
                </>
              ) : (
                "⚡ Evaluate Candidate Resume"
              )}
            </button>
          </form>
        </div>

        {/* Results Showcase Section */}
        {scoreResult && activeCandidate && (
          <div style={{ backgroundColor: 'white', border: '1px solid #cbd5e1', borderRadius: '12px', padding: '24px', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.02)' }}>
            
            {/* Header / Score */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #f1f5f9', paddingBottom: '12px', marginBottom: '20px' }}>
              <div>
                <span style={{ display: 'inline-block', padding: '3px 8px', borderRadius: '12px', fontSize: '10px', fontWeight: '700', backgroundColor: '#eff6ff', color: '#1e40af', textTransform: 'uppercase', marginBottom: '4px' }}>Candidate Profile Evaluated</span>
                <h3 style={{ margin: 0, fontSize: '20px', fontWeight: '800', color: '#0f172a' }}>{activeCandidate.candidate_name}</h3>
                <p style={{ margin: '2px 0 0 0', fontSize: '11px', color: '#64748b' }}>
                  {activeCandidate.email} • {activeCandidate.phone}
                  {activeCandidate.file_url && (
                    <>
                      {' • '}
                      <a href={getResumeViewUrl(activeCandidate.file_url)} target="_blank" rel="noreferrer" style={{ color: '#2563eb', fontWeight: '700', textDecoration: 'underline' }}>
                        View Document ↗
                      </a>
                    </>
                  )}
                </p>
              </div>
              <div style={{ textAlign: 'right' }}>
                <span style={{ fontSize: '38px', fontWeight: '800', color: getScoreColor(scoreResult.match_score) }}>{scoreResult.match_score}%</span>
                <span style={{ display: 'block', fontSize: '9px', color: '#64748b', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.05em' }}>ATS Score</span>
              </div>
            </div>

            {/* Recruiter Evaluation Tier & Actions */}
            <div style={{ backgroundColor: '#fafafa', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '15px', marginBottom: '20px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ fontSize: '13px', fontWeight: '800', color: tierColor }}>{tier}</div>
                  <div style={{ fontSize: '11.5px', color: '#475569', marginTop: '2px' }}>{action}</div>
                </div>
              </div>
              
              {/* Decision Action Buttons */}
              <div style={{ display: 'flex', gap: '10px', marginTop: '12px', borderTop: '1px solid #e2e8f0', paddingTop: '10px' }}>
                <button
                  onClick={handleSaveToPipeline}
                  style={{
                    flex: 1,
                    padding: '8px 12px',
                    backgroundColor: '#10b981',
                    color: 'white',
                    border: 'none',
                    borderRadius: '6px',
                    fontSize: '12px',
                    fontWeight: '700',
                    cursor: 'pointer',
                    boxShadow: '0 2px 4px rgba(16,185,129,0.15)'
                  }}
                >
                  ✅ Save & Add to Pipeline
                </button>
                <button
                  onClick={handleDiscardAndWipe}
                  style={{
                    padding: '8px 12px',
                    backgroundColor: '#ef4444',
                    color: 'white',
                    border: 'none',
                    borderRadius: '6px',
                    fontSize: '12px',
                    fontWeight: '700',
                    cursor: 'pointer',
                    boxShadow: '0 2px 4px rgba(239,68,68,0.15)'
                  }}
                >
                  ❌ Discard & Wipe Resume
                </button>
              </div>
            </div>

            {/* Score Breakdowns */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '15px', marginBottom: '20px' }}>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', fontWeight: '600', marginBottom: '4px' }}>
                  <span>🎯 Technical Skills Relevance (40%)</span>
                  <span>{scoreResult.skill_score}%</span>
                </div>
                <ScoreBar score={scoreResult.skill_score} />
              </div>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', fontWeight: '600', marginBottom: '4px' }}>
                  <span>💼 Work Experience Match (30%)</span>
                  <span>{scoreResult.experience_score}%</span>
                </div>
                <ScoreBar score={scoreResult.experience_score} />
                <span style={{ fontSize: '11px', color: '#64748b', marginTop: '2px', display: 'block' }}>Parsed Experience: {scoreResult.candidate_experience_parsed} years</span>
              </div>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', fontWeight: '600', marginBottom: '4px' }}>
                  <span>🎨 Formatting & Contact Info (20%)</span>
                  <span>{scoreResult.formatting_score}%</span>
                </div>
                <ScoreBar score={scoreResult.formatting_score} />
              </div>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', fontWeight: '600', marginBottom: '4px' }}>
                  <span>📄 Section Completeness (10%)</span>
                  <span>{scoreResult.completeness_score}%</span>
                </div>
                <ScoreBar score={scoreResult.completeness_score} />
              </div>
            </div>

            {/* AI Recruiter Strengths & Warnings Checklist */}
            <div style={{ borderTop: '1px solid #f1f5f9', paddingTop: '15px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {strengths.length > 0 && (
                <div>
                  <h4 style={{ margin: '0 0 4px 0', fontSize: '12px', fontWeight: '800', color: '#166534', textTransform: 'uppercase' }}>🎉 Candidate Strengths</h4>
                  <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '11.5px', color: '#1e3a8a', lineHeight: '1.45' }}>
                    {strengths.map((str, idx) => <li key={idx} style={{ marginBottom: '2px' }}>{str}</li>)}
                  </ul>
                </div>
              )}

              {warnings.length > 0 && (
                <div>
                  <h4 style={{ margin: '0 0 4px 0', fontSize: '12px', fontWeight: '800', color: '#991b1b', textTransform: 'uppercase' }}>⚠️ Evaluation Alerts</h4>
                  <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '11.5px', color: '#7f1d1d', lineHeight: '1.45' }}>
                    {warnings.map((warn, idx) => <li key={idx} style={{ marginBottom: '2px' }}>{warn}</li>)}
                  </ul>
                </div>
              )}

              <div>
                <h4 style={{ margin: '0 0 4px 0', fontSize: '12px', fontWeight: '800', color: '#0f172a', textTransform: 'uppercase' }}>❓ Probing Interview Questions</h4>
                <ol style={{ margin: 0, paddingLeft: '18px', fontSize: '11.5px', color: '#334155', lineHeight: '1.45' }}>
                  {questions.map((quest, idx) => <li key={idx} style={{ marginBottom: '4px', fontStyle: 'italic' }}>{quest}</li>)}
                </ol>
              </div>
            </div>

          </div>
        )}
      </div>

      {showToast && <Toast message={toastMessage} type="success" onClose={() => setShowToast(false)} />}
    </div>
  );
}
