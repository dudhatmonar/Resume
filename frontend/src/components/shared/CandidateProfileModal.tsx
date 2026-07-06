import { useState, useEffect } from 'react';
import { getResumeViewUrl } from '../../api/axios';
import { getRecruiterNotes, saveRecruiterNotes, generateOutreachEmail } from '../../api/notes';

interface CandidateProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  candidate: any;
}

export default function CandidateProfileModal({ isOpen, onClose, candidate }: CandidateProfileModalProps) {
  const [activeTab, setActiveTab] = useState<'details' | 'evaluation' | 'outreach'>('details');
  const [rating, setRating] = useState(0);
  const [comments, setComments] = useState('');
  const [saving, setSaving] = useState(false);
  const [notesMessage, setNotesMessage] = useState('');
 
  // Scorecard rating dimensions
  const [codingScore, setCodingScore] = useState(0);
  const [designScore, setDesignScore] = useState(0);
  const [commScore, setCommScore] = useState(0);
  const [logicScore, setLogicScore] = useState(0);
  const [recommendation, setRecommendation] = useState('No Recommendation');
 
  // Scorecard importance weights
  const [codingWeight, setCodingWeight] = useState(25);
  const [designWeight, setDesignWeight] = useState(25);
  const [commWeight, setCommWeight] = useState(25);
  const [logicWeight, setLogicWeight] = useState(25);
 
  // Outreach Email state
  const [outreachType, setOutreachType] = useState<'interview' | 'screening' | 'rejection'>('interview');
  const [jobTitle, setJobTitle] = useState('');
  const [emailSubject, setEmailSubject] = useState('');
  const [emailBody, setEmailBody] = useState('');
  const [generating, setGenerating] = useState(false);
  const [outreachMessage, setOutreachMessage] = useState('');
 
  const resumeId = candidate?.resume_id || candidate?.id;
 
  // Sync data on candidate load
  useEffect(() => {
    if (resumeId) {
      setNotesMessage('');
      setOutreachMessage('');
      setEmailSubject('');
      setEmailBody('');
      setJobTitle(candidate.job_title || '');
      setActiveTab('details'); // Reset to default tab
      
      getRecruiterNotes(resumeId)
        .then((res) => {
          setRating(res.rating || 0);
          setComments(res.comments || '');
          setCodingScore(res.coding_score || 0);
          setDesignScore(res.design_score || 0);
          setCommScore(res.comm_score || 0);
          setLogicScore(res.logic_score || 0);
          setRecommendation(res.recommendation || 'No Recommendation');
        })
        .catch((err) => {
          console.error("Error fetching notes:", err);
        });
    }
  }, [resumeId, candidate]);
 
  if (!isOpen || !candidate) return null;
 
  const handleSaveNotes = async () => {
    if (!resumeId) return;
    setSaving(true);
    setNotesMessage('');
    try {
      await saveRecruiterNotes(resumeId, {
        rating,
        comments,
        coding_score: codingScore,
        design_score: designScore,
        comm_score: commScore,
        logic_score: logicScore,
        recommendation
      });
      setNotesMessage('✅ Evaluation scorecard saved successfully!');
      // Dispatch custom event to notify other components to refresh
      window.dispatchEvent(new CustomEvent('candidateUploaded'));
    } catch (err) {
      setNotesMessage('❌ Failed to save evaluation.');
    } finally {
      setSaving(false);
    }
  };

  const handleGenerateOutreach = async () => {
    setGenerating(true);
    setOutreachMessage('');
    try {
      const res = await generateOutreachEmail({
        candidate_name: candidate.candidate_name,
        email: candidate.email || 'candidate@example.com',
        job_title: jobTitle || 'Software Engineer',
        match_score: candidate.match_score || 70,
        template_type: outreachType,
        matched_skills: candidate.matched_skills || candidate.skills || []
      });
      setEmailSubject(res.subject);
      setEmailBody(res.body);
    } catch (err) {
      setOutreachMessage('❌ Failed to generate email draft.');
    } finally {
      setGenerating(false);
    }
  };

  const handleCopyEmail = () => {
    const textToCopy = `Subject: ${emailSubject}\n\n${emailBody}`;
    navigator.clipboard.writeText(textToCopy)
      .then(() => {
        setOutreachMessage('📋 Copied draft to clipboard!');
      })
      .catch(() => {
        setOutreachMessage('❌ Failed to copy to clipboard.');
      });
  };
 
  const handleSendEmail = () => {
    const toEmail = candidate.email || '';
    const subjectEscaped = encodeURIComponent(emailSubject);
    const bodyEscaped = encodeURIComponent(emailBody);
    const gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${toEmail}&su=${subjectEscaped}&body=${bodyEscaped}`;
    window.open(gmailUrl, '_blank');
  };

  return (
    <div className="modal-overlay" onClick={onClose} style={{ zIndex: 1050 }}>
      <div className="modal-content profile-modal" onClick={e => e.stopPropagation()} style={{ maxWidth: '600px', width: '90%' }}>
        <div className="modal-header" style={{ paddingBottom: '12px' }}>
          <div>
            <h2 style={{ margin: 0, fontSize: '18px', fontWeight: '800', color: '#0f172a' }}>{candidate.candidate_name}</h2>
            <p style={{ margin: '4px 0 0 0', fontSize: '12px', color: '#64748b' }}>Profile workspace & assessment toolkit</p>
          </div>
          <button className="modal-close" onClick={onClose} style={{ fontSize: '24px' }}>&times;</button>
        </div>

        {/* Tab Headers */}
        <div style={{ display: 'flex', borderBottom: '1px solid #e2e8f0', margin: '0 -24px 15px -24px', padding: '0 24px' }}>
          {(['details', 'evaluation', 'outreach'] as const).map((tab) => {
            const isActive = activeTab === tab;
            const label = tab === 'details' ? '📄 Details' : (tab === 'evaluation' ? '⭐ Recruiter Notes' : '✉️ AI Outreach');
            return (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                style={{
                  padding: '12px 16px',
                  fontSize: '13px',
                  fontWeight: '700',
                  border: 'none',
                  borderBottom: isActive ? '3px solid #2563eb' : '3px solid transparent',
                  background: 'none',
                  color: isActive ? '#2563eb' : '#64748b',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease'
                }}
              >
                {label}
              </button>
            );
          })}
        </div>
        
        <div className="modal-body" style={{ minHeight: '300px', padding: '0' }}>
          {/* Tab 1: Candidate Details */}
          {activeTab === 'details' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px' }}>
                <div className="profile-field-group">
                  <label style={{ fontSize: '11px', fontWeight: '700', color: '#64748b', textTransform: 'uppercase' }}>Email</label>
                  <p style={{ margin: '4px 0 0 0', fontSize: '13px', color: '#1e293b', fontWeight: '600' }}>{candidate.email || 'Not found'}</p>
                </div>
                <div className="profile-field-group">
                  <label style={{ fontSize: '11px', fontWeight: '700', color: '#64748b', textTransform: 'uppercase' }}>Phone</label>
                  <p style={{ margin: '4px 0 0 0', fontSize: '13px', color: '#1e293b', fontWeight: '600' }}>{candidate.phone || 'Not found'}</p>
                </div>
              </div>

              {candidate.match_score !== undefined && (
                <div className="profile-field-group">
                  <label style={{ fontSize: '11px', fontWeight: '700', color: '#64748b', textTransform: 'uppercase' }}>Match Suitability Score</label>
                  <p style={{ margin: '4px 0 0 0', fontSize: '18px', color: '#2563eb', fontWeight: '800' }}>{roundScore(candidate.match_score)}%</p>
                </div>
              )}

              <div className="profile-field-group">
                <label style={{ fontSize: '11px', fontWeight: '700', color: '#64748b', textTransform: 'uppercase' }}>Skills Inventory</label>
                <div className="skills-tags" style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '6px' }}>
                  {candidate.matched_skills?.map((skill: string) => (
                    <span key={skill} className="skill-tag match" style={{ fontSize: '11px', padding: '3px 8px', borderRadius: '6px', backgroundColor: '#e8f5e9', border: '1px solid #c8e6c9', color: '#2e7d32', fontWeight: '700' }}>
                      {skill} (Matched)
                    </span>
                  ))}
                  
                  {!(candidate.matched_skills) && candidate.skills?.map((skill: string) => (
                    <span key={skill} className="skill-tag" style={{ fontSize: '11px', padding: '3px 8px', borderRadius: '6px', backgroundColor: '#f1f5f9', border: '1px solid #e2e8f0', color: '#475569', fontWeight: '600' }}>
                      {skill}
                    </span>
                  ))}
                  
                  {!(candidate.matched_skills || candidate.skills) && !(candidate.missing_skills) && (
                    <span style={{ fontSize: '12px', color: '#94a3b8', fontStyle: 'italic' }}>No skills recorded</span>
                  )}
                </div>
              </div>

              {candidate.missing_skills && candidate.missing_skills.length > 0 && (
                <div className="profile-field-group">
                  <label style={{ fontSize: '11px', fontWeight: '700', color: '#64748b', textTransform: 'uppercase' }}>Missing Job Skills</label>
                  <div className="skills-tags" style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '6px' }}>
                    {candidate.missing_skills.map((skill: string) => (
                      <span key={skill} className="skill-tag missing" style={{ fontSize: '11px', padding: '3px 8px', borderRadius: '6px', backgroundColor: '#ffebee', border: '1px solid #ffcdd2', color: '#c2185b', fontWeight: '700' }}>
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Tab 2: Recruiter Notes & Ratings */}
          {activeTab === 'evaluation' && (() => {
            const totalWeight = codingWeight + designWeight + commWeight + logicWeight;
            const weightedScore = totalWeight > 0 ? (
              (codingScore * codingWeight +
               designScore * designWeight +
               commScore * commWeight +
               logicScore * logicWeight) / (5 * totalWeight)
            ) * 100 : 0;
            const scoreVal = Math.round(weightedScore);
 
            const getRecommendationStyle = (rec: string) => {
              if (recommendation === rec) {
                if (rec === 'Strong Hire') return { backgroundColor: '#16a34a', color: 'white', border: '1px solid #16a34a' };
                if (rec === 'Hire') return { backgroundColor: '#4ade80', color: '#14532d', border: '1px solid #4ade80' };
                if (rec === 'No Hire') return { backgroundColor: '#fca5a5', color: '#7f1d1d', border: '1px solid #fca5a5' };
                if (rec === 'Strong No Hire') return { backgroundColor: '#dc2626', color: 'white', border: '1px solid #dc2626' };
                return { backgroundColor: '#94a3b8', color: 'white', border: '1px solid #94a3b8' };
              }
              return { backgroundColor: 'white', color: '#475569', border: '1px solid #cbd5e1' };
            };
 
            return (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
                
                {/* 1. Star Rating Dimensions */}
                <div style={{ backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '16px' }}>
                  <h4 style={{ margin: '0 0 12px 0', fontSize: '12px', fontWeight: '800', color: '#0f172a', textTransform: 'uppercase', letterSpacing: '0.05em' }}>📊 Competency Scorecard</h4>
                  
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {[
                      { label: '💻 Coding / Technical Skills', val: codingScore, set: setCodingScore, wt: codingWeight, setWt: setCodingWeight },
                      { label: '🏗️ System Design / Architecture', val: designScore, set: setDesignScore, wt: designWeight, setWt: setDesignWeight },
                      { label: '🗣️ Communication / Teamwork', val: commScore, set: setCommScore, wt: commWeight, setWt: setCommWeight },
                      { label: '🧠 Logic / Problem Solving', val: logicScore, set: setLogicScore, wt: logicWeight, setWt: setLogicWeight },
                    ].map((dim) => (
                      <div key={dim.label} style={{ display: 'flex', flexDirection: 'column', gap: '4px', borderBottom: '1px solid #f1f5f9', paddingBottom: '8px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ fontSize: '12px', fontWeight: '600', color: '#334155' }}>{dim.label}</span>
                          <div style={{ display: 'flex', gap: '4px' }}>
                            {[1, 2, 3, 4, 5].map((star) => (
                              <span
                                key={star}
                                onClick={() => dim.set(star)}
                                style={{
                                  fontSize: '18px',
                                  cursor: 'pointer',
                                  color: star <= dim.val ? '#eab308' : '#cbd5e1'
                                }}
                              >
                                ★
                              </span>
                            ))}
                          </div>
                        </div>
                        
                        {/* Weight Slider */}
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <span style={{ fontSize: '10px', color: '#94a3b8', width: '90px' }}>Weight Influence:</span>
                          <input
                            type="range"
                            min="0"
                            max="100"
                            value={dim.wt}
                            onChange={(e) => dim.setWt(parseInt(e.target.value))}
                            style={{ flex: 1, cursor: 'pointer', accentColor: '#2563eb', height: '4px' }}
                          />
                          <span style={{ fontSize: '10px', fontWeight: '700', color: '#475569', width: '30px', textAlign: 'right' }}>{dim.wt}%</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
 
                {/* 2. Calculated Scorecard Suitability & Overall Rating */}
                <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '12px', backgroundColor: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '12px', padding: '16px' }}>
                  <div>
                    <h5 style={{ margin: 0, fontSize: '10px', fontWeight: '700', color: '#1e40af', textTransform: 'uppercase' }}>Computed Suitability Index</h5>
                    <div style={{ fontSize: '28px', fontWeight: '800', color: '#1d4ed8', margin: '4px 0' }}>{scoreVal}%</div>
                    <p style={{ margin: 0, fontSize: '10px', color: '#1e3a8a' }}>Weighted average computed across criteria sliders</p>
                  </div>
                  <div>
                    <label style={{ fontSize: '11px', fontWeight: '700', color: '#1e40af', textTransform: 'uppercase', display: 'block', marginBottom: '4px' }}>
                      Overall Star Score
                    </label>
                    <div style={{ display: 'flex', gap: '4px' }}>
                      {[1, 2, 3, 4, 5].map((star) => (
                        <span
                          key={star}
                          onClick={() => setRating(star)}
                          style={{
                            fontSize: '24px',
                            cursor: 'pointer',
                            color: star <= rating ? '#eab308' : '#93c5fd'
                          }}
                        >
                          ★
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
 
                {/* 3. Recommendation Selector */}
                <div className="profile-field-group">
                  <label style={{ fontSize: '11px', fontWeight: '700', color: '#64748b', textTransform: 'uppercase', display: 'block', marginBottom: '6px' }}>
                    Hiring Recommendation Decision
                  </label>
                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                    {['Strong Hire', 'Hire', 'No Recommendation', 'No Hire', 'Strong No Hire'].map((rec) => (
                      <button
                        key={rec}
                        onClick={() => setRecommendation(rec)}
                        style={{
                          padding: '6px 12px',
                          fontSize: '11px',
                          fontWeight: '700',
                          borderRadius: '6px',
                          cursor: 'pointer',
                          transition: 'all 0.15s',
                          ...getRecommendationStyle(rec)
                        }}
                      >
                        {rec}
                      </button>
                    ))}
                  </div>
                </div>
 
                {/* 4. Text comments feedback */}
                <div className="profile-field-group">
                  <label style={{ fontSize: '11px', fontWeight: '700', color: '#64748b', textTransform: 'uppercase', display: 'block', marginBottom: '6px' }}>
                    Evaluation Comments & Feedback
                  </label>
                  <textarea
                    value={comments}
                    onChange={(e) => setComments(e.target.value)}
                    placeholder="Type recruiter notes, interview feedback, communication style assessment, or next steps here..."
                    style={{
                      width: '100%',
                      height: '110px',
                      padding: '12px',
                      border: '1px solid #cbd5e1',
                      borderRadius: '8px',
                      fontSize: '13px',
                      outline: 'none',
                      resize: 'none',
                      fontFamily: 'inherit'
                    }}
                  />
                </div>
 
                {notesMessage && (
                  <div style={{ fontSize: '12px', fontWeight: '700', color: notesMessage.startsWith('✅') ? '#16a34a' : '#dc2626' }}>
                    {notesMessage}
                  </div>
                )}
 
                <button
                  className="btn btn-primary"
                  onClick={handleSaveNotes}
                  disabled={saving}
                  style={{ width: '100%', padding: '10px' }}
                >
                  {saving ? 'Saving...' : '💾 Save Evaluation & Notes'}
                </button>
              </div>
            );
          })()}
 
          {/* Tab 3: Email Outreach Generator */}
          {activeTab === 'outreach' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label style={{ fontSize: '11px', fontWeight: '700', color: '#64748b', textTransform: 'uppercase', display: 'block', marginBottom: '4px' }}>
                    Outreach Type
                  </label>
                  <select
                    value={outreachType}
                    onChange={(e) => setOutreachType(e.target.value as any)}
                    style={{ width: '100%', padding: '8px 12px', border: '1px solid #cbd5e1', borderRadius: '8px', fontSize: '13px', outline: 'none', fontWeight: '600' }}
                  >
                    <option value="interview">Interview Invitation 📅</option>
                    <option value="screening">Phone Screen Request 📞</option>
                    <option value="rejection">Polite Rejection ✉️</option>
                  </select>
                </div>
                <div>
                  <label style={{ fontSize: '11px', fontWeight: '700', color: '#64748b', textTransform: 'uppercase', display: 'block', marginBottom: '4px' }}>
                    Job Opening Reference
                  </label>
                  <input
                    type="text"
                    value={jobTitle}
                    onChange={(e) => setJobTitle(e.target.value)}
                    placeholder="e.g. Senior Frontend Developer"
                    style={{ width: '100%', padding: '8px 12px', border: '1px solid #cbd5e1', borderRadius: '8px', fontSize: '13px', outline: 'none', fontWeight: '600' }}
                  />
                </div>
              </div>

              <button
                className="btn btn-primary"
                onClick={handleGenerateOutreach}
                disabled={generating}
                style={{ backgroundColor: '#4f46e5', width: '100%', padding: '10px' }}
              >
                {generating ? 'Drafting outreach...' : '✨ Generate AI Outreach Email'}
              </button>

              {emailSubject && (
                <div style={{ border: '1px solid #cbd5e1', borderRadius: '10px', overflow: 'hidden', backgroundColor: '#f8fafc', animation: 'fadeIn 0.2s ease' }}>
                  <div style={{ padding: '8px 12px', borderBottom: '1px solid #cbd5e1', backgroundColor: '#f1f5f9', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '11px', fontWeight: '700', color: '#475569', textTransform: 'uppercase' }}>Generated Email Draft</span>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <button
                        onClick={handleSendEmail}
                        style={{ padding: '4px 10px', fontSize: '11px', fontWeight: '700', backgroundColor: '#16a34a', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}
                      >
                        📧 Open in Gmail
                      </button>
                      <button
                        onClick={handleCopyEmail}
                        style={{ padding: '4px 10px', fontSize: '11px', fontWeight: '700', backgroundColor: '#2563eb', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}
                      >
                        📋 Copy Draft
                      </button>
                    </div>
                  </div>
                  <div style={{ padding: '12px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <div style={{ fontSize: '12px' }}>
                      <strong>Subject:</strong>{' '}
                      <input
                        type="text"
                        value={emailSubject}
                        onChange={(e) => setEmailSubject(e.target.value)}
                        style={{ border: 'none', background: 'transparent', outline: 'none', width: '80%', fontWeight: '600', color: '#1e293b' }}
                      />
                    </div>
                    <textarea
                      value={emailBody}
                      onChange={(e) => setEmailBody(e.target.value)}
                      style={{
                        width: '100%',
                        height: '160px',
                        border: 'none',
                        background: 'transparent',
                        resize: 'none',
                        outline: 'none',
                        fontSize: '12px',
                        lineHeight: '1.5',
                        color: '#334155',
                        fontFamily: 'monospace'
                      }}
                    />
                  </div>
                </div>
              )}

              {outreachMessage && (
                <div style={{ fontSize: '12px', fontWeight: '700', color: outreachMessage.startsWith('📋') ? '#16a34a' : '#dc2626' }}>
                  {outreachMessage}
                </div>
              )}
            </div>
          )}
        </div>
        
        <div className="modal-footer" style={{ borderTop: '1px solid #e2e8f0', paddingTop: '15px' }}>
          {candidate.file_url && (
            <button
              className="btn btn-primary"
              onClick={() => window.open(getResumeViewUrl(candidate.file_url), '_blank')}
              style={{ marginRight: '10px' }}
            >
              View Resume File
            </button>
          )}
          <button className="btn btn-secondary" onClick={onClose}>Close Profile</button>
        </div>
      </div>
    </div>
  );
}

// Inline score rounding helper
function roundScore(score: any): number {
  const num = parseFloat(score);
  return isNaN(num) ? 0 : Math.round(num);
}
