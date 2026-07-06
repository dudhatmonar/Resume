import { useState, useEffect } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useJobs } from '../../context/JobsContext';

import api, { getResumeViewUrl } from '../../api/axios';
import { getRecruiterNotes, saveRecruiterNotes } from '../../api/notes';
import Loading from '../../components/shared/Loading';
import ErrorMessage from '../../components/shared/ErrorMessage';
import SkillBadge from '../../components/shared/SkillBadge';
import { Radar, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, ResponsiveContainer, Tooltip as RechartsTooltip } from 'recharts';

export default function CandidateProfilePage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const jobId = searchParams.get('jobId');
  
  const { user } = useAuth();
  const { jobs } = useJobs();


  const [candidate, setCandidate] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Recruiter Notes State
  const [notes, setNotes] = useState({
    rating: 0,
    comments: '',
    coding_score: 0,
    design_score: 0,
    comm_score: 0,
    logic_score: 0,
    recommendation: 'No Recommendation'
  });
  const [savingNotes, setSavingNotes] = useState(false);
  const [notesMessage, setNotesMessage] = useState('');
  
  // Pipeline Status State
  const [currentStage, setCurrentStage] = useState<string>('Not Applied');
  const [jobContext, setJobContext] = useState<any>(null);

  const sections = [
    { id: 'basic', label: 'Basic Information', icon: '👤' },
    { id: 'resume', label: 'Resume Viewer', icon: '📄' },
    { id: 'education', label: 'Education', icon: '🎓' },
    { id: 'projects', label: 'Projects', icon: '🚀' },
    { id: 'experience', label: 'Experience', icon: '💼' },
    { id: 'skills', label: 'Skills Inventory', icon: '🛠️' },
    { id: 'match', label: 'Match Analytics', icon: '📊' },
    { id: 'notes', label: 'Interview Notes', icon: '📝' },
    { id: 'status', label: 'Status History', icon: '⏳' }
  ];

  const [activeSection, setActiveSection] = useState('basic');

  useEffect(() => {
    if (!id) return;
    
    const fetchCandidateData = async () => {
      try {
        setLoading(true);
        // Fetch candidate base data
        const { data } = await api.get(`/resumes/${id}`);
        setCandidate(data);

        // Fetch recruiter notes
        const notesData = await getRecruiterNotes(id);
        setNotes({
          rating: notesData.rating || 0,
          comments: notesData.comments || '',
          coding_score: notesData.coding_score || 0,
          design_score: notesData.design_score || 0,
          comm_score: notesData.comm_score || 0,
          logic_score: notesData.logic_score || 0,
          recommendation: notesData.recommendation || 'No Recommendation'
        });

        // Determine pipeline status if jobId is provided
        if (jobId && user?.email) {
          const job = jobs.find(j => j.id === jobId);
          setJobContext(job);
          
          const storageKey = `pipeline_${user.email}_${jobId}`;
          const savedPipeline = localStorage.getItem(storageKey);
          if (savedPipeline) {
            const pipeline = JSON.parse(savedPipeline);
            for (const stage of Object.keys(pipeline)) {
              if (pipeline[stage].find((c: any) => c.resume_id === id || c.id === id)) {
                setCurrentStage(stage);
                break;
              }
            }
          }
        }
      } catch (err: any) {
        setError(err.response?.data?.detail || 'Failed to load candidate profile');
      } finally {
        setLoading(false);
      }
    };

    fetchCandidateData();
  }, [id, jobId, user, jobs]);

  const handleSaveNotes = async () => {
    if (!id) return;
    setSavingNotes(true);
    setNotesMessage('');
    try {
      await saveRecruiterNotes(id, notes);
      setNotesMessage('✅ Evaluation scorecard saved successfully!');
    } catch (err) {
      setNotesMessage('❌ Failed to save evaluation.');
    } finally {
      setSavingNotes(false);
    }
  };

  const scrollToSection = (sectionId: string) => {
    setActiveSection(sectionId);
    const element = document.getElementById(`section-${sectionId}`);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  if (loading) return <div className="page-container" style={{ padding: '40px' }}><Loading /></div>;
  if (error) return <div className="page-container" style={{ padding: '40px' }}><ErrorMessage message={error} /></div>;
  if (!candidate) return <div className="page-container" style={{ padding: '40px' }}>Candidate not found</div>;

  // Compute Match Score if we have a job context (or from API ranking data)
  const matchScore = candidate.match_score || 75; 
  const radarData = [
    { skill: 'Coding', value: notes.coding_score * 20, fullMark: 100 },
    { skill: 'Design', value: notes.design_score * 20, fullMark: 100 },
    { skill: 'Communication', value: notes.comm_score * 20, fullMark: 100 },
    { skill: 'Logic', value: notes.logic_score * 20, fullMark: 100 },
    { skill: 'Experience', value: candidate.experience !== 'Fresher' ? 80 : 40, fullMark: 100 },
  ];

  return (
    <div className="candidate-profile-page responsive-profile-layout" style={{ display: 'flex', height: '100vh', backgroundColor: '#f1f5f9', overflow: 'hidden' }}>
      
      {/* Sidebar Navigation */}
      <div className="responsive-profile-sidebar" style={{ width: '280px', backgroundColor: '#fff', borderRight: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', flexShrink: 0 }}>
        <div style={{ padding: '20px', borderBottom: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', gap: '10px' }}>
          <button onClick={() => navigate(-1)} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '20px', color: '#64748b' }}>
            ←
          </button>
          <div>
            <h2 style={{ margin: 0, fontSize: '16px', fontWeight: '800', color: '#0f172a' }}>Candidate Profile</h2>
            <p style={{ margin: '2px 0 0 0', fontSize: '11px', color: '#64748b' }}>{candidate.candidate_name}</p>
          </div>
        </div>
        
        <div style={{ overflowY: 'auto', flex: 1, padding: '15px' }}>
          <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {sections.map(sec => (
              <li key={sec.id}>
                <button
                  onClick={() => scrollToSection(sec.id)}
                  style={{
                    width: '100%',
                    textAlign: 'left',
                    padding: '12px 16px',
                    borderRadius: '8px',
                    border: 'none',
                    cursor: 'pointer',
                    fontSize: '13.5px',
                    fontWeight: activeSection === sec.id ? '700' : '600',
                    backgroundColor: activeSection === sec.id ? '#eff6ff' : 'transparent',
                    color: activeSection === sec.id ? '#2563eb' : '#475569',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '12px',
                    transition: 'all 0.2s ease'
                  }}
                >
                  <span style={{ fontSize: '16px' }}>{sec.icon}</span>
                  {sec.label}
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="responsive-profile-content" style={{ flex: 1, overflowY: 'auto', padding: '30px 40px', scrollBehavior: 'smooth' }}>
        <div style={{ maxWidth: '900px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '40px', paddingBottom: '100px' }}>
          
          {/* Section 1: Basic Information */}
          <section id="section-basic" style={{ backgroundColor: '#fff', padding: '30px', borderRadius: '16px', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)', border: '1px solid #e2e8f0' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div>
                <h1 style={{ margin: '0 0 8px 0', fontSize: '28px', fontWeight: '800', color: '#0f172a' }}>{candidate.candidate_name}</h1>
                <div style={{ display: 'flex', gap: '15px', color: '#64748b', fontSize: '14px', fontWeight: '500' }}>
                  <span>📧 {candidate.email || 'No email provided'}</span>
                  <span>📱 {candidate.phone || 'No phone provided'}</span>
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: '11px', fontWeight: '700', textTransform: 'uppercase', color: '#64748b', marginBottom: '4px' }}>Suitability Score</div>
                <div style={{ fontSize: '32px', fontWeight: '900', color: '#2563eb' }}>{matchScore}%</div>
              </div>
            </div>
          </section>

          {/* Section 2: Resume */}
          <section id="section-resume">
            <h3 style={{ margin: '0 0 15px 0', fontSize: '18px', fontWeight: '800', color: '#1e293b', display: 'flex', alignItems: 'center', gap: '8px' }}>📄 Original Resume</h3>
            {candidate.file_url ? (
              <div style={{ width: '100%', height: '600px', border: '1px solid #e2e8f0', borderRadius: '12px', overflow: 'hidden' }}>
                <iframe src={getResumeViewUrl(candidate.file_url)} width="100%" height="100%" style={{ border: 'none' }} title="Resume PDF"></iframe>
              </div>
            ) : (
              <div style={{ padding: '40px', textAlign: 'center', backgroundColor: '#fff', borderRadius: '12px', border: '1px dashed #cbd5e1', color: '#64748b' }}>
                No document file available for this candidate.
              </div>
            )}
          </section>

          {/* Section 3: Education */}
          <section id="section-education">
            <h3 style={{ margin: '0 0 15px 0', fontSize: '18px', fontWeight: '800', color: '#1e293b', display: 'flex', alignItems: 'center', gap: '8px' }}>🎓 Education Background</h3>
            <div style={{ backgroundColor: '#fff', padding: '24px', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
              <p style={{ margin: 0, fontSize: '15px', color: '#334155', lineHeight: '1.6' }}>{candidate.education || 'Not specified in resume.'}</p>
            </div>
          </section>

          {/* Section 4: Projects */}
          <section id="section-projects">
            <h3 style={{ margin: '0 0 15px 0', fontSize: '18px', fontWeight: '800', color: '#1e293b', display: 'flex', alignItems: 'center', gap: '8px' }}>🚀 Academic & Personal Projects</h3>
            <div style={{ backgroundColor: '#fff', padding: '24px', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
              <p style={{ margin: 0, fontSize: '14px', color: '#334155', lineHeight: '1.7', whiteSpace: 'pre-wrap' }}>
                {candidate.projects || 'No project sections parsed.'}
              </p>
            </div>
          </section>

          {/* Section 5: Experience */}
          <section id="section-experience">
            <h3 style={{ margin: '0 0 15px 0', fontSize: '18px', fontWeight: '800', color: '#1e293b', display: 'flex', alignItems: 'center', gap: '8px' }}>💼 Work Experience</h3>
            <div style={{ backgroundColor: '#fff', padding: '24px', borderRadius: '12px', border: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', gap: '20px' }}>
              <div style={{ fontSize: '32px', backgroundColor: '#eff6ff', color: '#2563eb', width: '80px', height: '80px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: '900' }}>
                {candidate.experience && candidate.experience.includes('years') ? candidate.experience.split(' ')[0] : '0'}
              </div>
              <div>
                <h4 style={{ margin: '0 0 5px 0', fontSize: '16px', color: '#0f172a' }}>{candidate.experience || 'Fresher'}</h4>
                <p style={{ margin: 0, fontSize: '13.5px', color: '#64748b' }}>Extracted experience duration from candidate's profile.</p>
              </div>
            </div>
          </section>

          {/* Section 6: Skills */}
          <section id="section-skills">
            <h3 style={{ margin: '0 0 15px 0', fontSize: '18px', fontWeight: '800', color: '#1e293b', display: 'flex', alignItems: 'center', gap: '8px' }}>🛠️ Skills Inventory</h3>
            <div style={{ backgroundColor: '#fff', padding: '24px', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
              {candidate.skills && candidate.skills.length > 0 ? (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                  {candidate.skills.map((skill: string) => (
                    <SkillBadge key={skill} skill={skill} type="default" />
                  ))}
                </div>
              ) : (
                <p style={{ margin: 0, color: '#64748b' }}>No skills extracted.</p>
              )}
            </div>
          </section>

          {/* Section 7: Match Analytics */}
          <section id="section-match">
            <h3 style={{ margin: '0 0 15px 0', fontSize: '18px', fontWeight: '800', color: '#1e293b', display: 'flex', alignItems: 'center', gap: '8px' }}>📊 Match Analytics</h3>
            <div style={{ backgroundColor: '#fff', padding: '24px', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
              <div style={{ height: '350px', width: '100%' }}>
                <ResponsiveContainer width="100%" height="100%">
                  <RadarChart cx="50%" cy="50%" outerRadius="80%" data={radarData}>
                    <PolarGrid stroke="#e2e8f0" />
                    <PolarAngleAxis dataKey="skill" tick={{ fill: '#475569', fontSize: 12, fontWeight: 'bold' }} />
                    <PolarRadiusAxis angle={30} domain={[0, 100]} tick={false} axisLine={false} />
                    <RechartsTooltip contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)' }} />
                    <Radar name={candidate.candidate_name} dataKey="value" stroke="#3b82f6" fill="#3b82f6" fillOpacity={0.5} />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </section>

          {/* Section 8: Interview Notes */}
          <section id="section-notes">
            <h3 style={{ margin: '0 0 15px 0', fontSize: '18px', fontWeight: '800', color: '#1e293b', display: 'flex', alignItems: 'center', gap: '8px' }}>📝 Interview & Recruiter Notes</h3>
            <div style={{ backgroundColor: '#fff', padding: '24px', borderRadius: '12px', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '20px' }}>
              
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '15px' }}>
                {[
                  { key: 'coding_score', label: 'Coding / Tech', val: notes.coding_score },
                  { key: 'design_score', label: 'System Design', val: notes.design_score },
                  { key: 'comm_score', label: 'Communication', val: notes.comm_score },
                  { key: 'logic_score', label: 'Logic & Problem', val: notes.logic_score },
                ].map((dim) => (
                  <div key={dim.key} style={{ padding: '12px', backgroundColor: '#f8fafc', borderRadius: '8px', border: '1px solid #f1f5f9' }}>
                    <div style={{ fontSize: '12px', fontWeight: '700', color: '#475569', marginBottom: '6px' }}>{dim.label}</div>
                    <div style={{ display: 'flex', gap: '4px' }}>
                      {[1, 2, 3, 4, 5].map((star) => (
                        <span key={star} onClick={() => setNotes({...notes, [dim.key]: star})} style={{ fontSize: '20px', cursor: 'pointer', color: star <= dim.val ? '#eab308' : '#cbd5e1' }}>★</span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', color: '#475569', marginBottom: '8px' }}>Detailed Comments</label>
                <textarea
                  value={notes.comments}
                  onChange={(e) => setNotes({...notes, comments: e.target.value})}
                  placeholder="Add your interview feedback and observations here..."
                  style={{ width: '100%', height: '120px', padding: '12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '14px', outline: 'none', resize: 'vertical' }}
                />
              </div>

              {notesMessage && <div style={{ fontSize: '13px', fontWeight: '600', color: notesMessage.includes('✅') ? '#16a34a' : '#dc2626' }}>{notesMessage}</div>}

              <button 
                onClick={handleSaveNotes}
                disabled={savingNotes}
                style={{ alignSelf: 'flex-start', padding: '10px 24px', backgroundColor: '#2563eb', color: 'white', border: 'none', borderRadius: '8px', fontWeight: '700', cursor: 'pointer' }}
              >
                {savingNotes ? 'Saving...' : '💾 Save Recruiter Notes'}
              </button>
            </div>
          </section>

          {/* Section 9: Status History */}
          <section id="section-status">
            <h3 style={{ margin: '0 0 15px 0', fontSize: '18px', fontWeight: '800', color: '#1e293b', display: 'flex', alignItems: 'center', gap: '8px' }}>⏳ ATS Status Progression</h3>
            <div style={{ backgroundColor: '#fff', padding: '30px', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
              {jobId ? (
                <>
                  <p style={{ margin: '0 0 20px 0', fontSize: '14px', color: '#64748b' }}>Current stage for job: <strong style={{ color: '#0f172a' }}>{jobContext?.title || 'Unknown Job'}</strong></p>
                  
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', position: 'relative' }}>
                    <div style={{ position: 'absolute', top: '50%', left: '0', right: '0', height: '4px', backgroundColor: '#e2e8f0', zIndex: 0, transform: 'translateY(-50%)' }}></div>
                    
                    {['Applied', 'Screening', 'Shortlisted', 'Interview', 'Selected'].map((stage, index) => {
                      const stages = ['Applied', 'Screening', 'Shortlisted', 'Interview', 'Selected'];
                      const currentIndex = stages.indexOf(currentStage);
                      const isPast = index <= currentIndex && currentStage !== 'Rejected';
                      const isCurrent = stage === currentStage;

                      return (
                        <div key={stage} style={{ position: 'relative', zIndex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px', flex: 1 }}>
                          <div style={{ 
                            width: '24px', 
                            height: '24px', 
                            borderRadius: '50%', 
                            backgroundColor: isCurrent ? '#3b82f6' : (isPast ? '#10b981' : '#fff'),
                            border: `3px solid ${isCurrent ? '#bfdbfe' : (isPast ? '#10b981' : '#cbd5e1')}`,
                            boxShadow: isCurrent ? '0 0 0 4px rgba(59, 130, 246, 0.2)' : 'none'
                          }}></div>
                          <span style={{ fontSize: '12px', fontWeight: isCurrent ? '800' : '600', color: isCurrent ? '#1e293b' : (isPast ? '#475569' : '#94a3b8') }}>
                            {stage}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                  
                  {currentStage === 'Rejected' && (
                    <div style={{ marginTop: '20px', padding: '12px', backgroundColor: '#fef2f2', border: '1px solid #fecaca', borderRadius: '8px', color: '#dc2626', fontWeight: '600', textAlign: 'center' }}>
                      Candidate was Rejected for this position.
                    </div>
                  )}
                </>
              ) : (
                <div style={{ textAlign: 'center', color: '#64748b' }}>
                  Navigate from a specific job pipeline to view status progression.
                </div>
              )}
            </div>
          </section>

        </div>
      </div>
    </div>
  );
}
