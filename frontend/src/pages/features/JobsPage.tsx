import { useState, useEffect, useMemo } from 'react';
import { useJobs } from '../../context/JobsContext';
import { useAuth } from '../../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import Loading from '../../components/shared/Loading';
import ErrorMessage from '../../components/shared/ErrorMessage';
import SkillBadge from '../../components/shared/SkillBadge';
import ConfirmDialog from '../../components/shared/ConfirmDialog';
import CreateJobForm from './components/CreateJobForm';
import EditJobForm from './components/EditJobForm';
import type { Job, ExtractedData } from '../../types';

const renderJobDescription = (description: string) => {
  if (!description) return null;

  const lines = description.split('\n');
  const sections: { title: string; content: string[] }[] = [];
  let currentSection: { title: string; content: string[] } = { title: '', content: [] };

  lines.forEach(line => {
    const trimmed = line.trim();
    if (!trimmed) return;

    if (trimmed.startsWith('###') || trimmed.startsWith('##') || trimmed.startsWith('#')) {
      if (currentSection.title || currentSection.content.length > 0) {
        sections.push(currentSection);
      }
      currentSection = {
        title: trimmed.replace(/^#+\s*/, ''),
        content: []
      };
    } else if (trimmed.startsWith('**') && trimmed.endsWith('**')) {
      if (currentSection.title || currentSection.content.length > 0) {
        sections.push(currentSection);
      }
      currentSection = {
        title: trimmed.replace(/\*\*/g, ''),
        content: []
      };
    } else {
      currentSection.content.push(line);
    }
  });

  if (currentSection.title || currentSection.content.length > 0) {
    sections.push(currentSection);
  }

  if (sections.length <= 1 && sections[0]?.title === '') {
    return (
      <div style={{ whiteSpace: 'pre-wrap', lineHeight: '1.6', fontSize: '13px', color: '#475569' }}>
        {description}
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', marginTop: '10px' }}>
      {sections.map((section, idx) => {
        const title = section.title.trim();
        const hasBulletPoints = section.content.some(c => c.trim().startsWith('*') || c.trim().startsWith('-'));

        return (
          <div key={idx} style={{ borderBottom: idx < sections.length - 1 ? '1px solid #f1f5f9' : 'none', paddingBottom: '12px' }}>
            {title && (
              <h4 style={{ fontSize: '14px', fontWeight: '800', color: '#1e293b', marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '0.02em', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span>🎯</span> {title}
              </h4>
            )}
            {hasBulletPoints ? (
              <ul style={{ margin: 0, paddingLeft: '20px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {section.content
                  .filter(c => c.trim())
                  .map((c, i) => {
                    const cleanItem = c.replace(/^[\*\-\s]+/, '').trim();
                    return (
                      <li key={i} style={{ fontSize: '13px', color: '#475569', lineHeight: '1.5' }}>
                        {cleanItem}
                      </li>
                    );
                  })
                }
              </ul>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {section.content
                  .filter(c => c.trim())
                  .map((c, i) => {
                    const match = c.match(/^\*\*([^*]+):\*\*\s*(.*)$/);
                    if (match) {
                      return (
                        <div key={i} style={{ fontSize: '13px', color: '#475569', lineHeight: '1.5', display: 'flex', gap: '6px' }}>
                          <span style={{ fontWeight: '700', color: '#334155' }}>{match[1]}:</span>
                          <span>{match[2]}</span>
                        </div>
                      );
                    }
                    return (
                      <p key={i} style={{ margin: 0, fontSize: '13px', color: '#475569', lineHeight: '1.5' }}>
                        {c.trim()}
                      </p>
                    );
                  })
                }
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};

export default function JobsPage() {
  const { jobs, loading, error, fetchJobs, deleteJob, updateJob } = useJobs();
  const { user } = useAuth();
  const navigate = useNavigate();

  const handleToggleJobStatus = async (job: Job) => {
    const newStatus = job.status === 'Closed' ? 'Open' : 'Closed';
    try {
      await updateJob(job.id, {
        title: job.title,
        description: job.description,
        required_skills: job.required_skills,
        experience_required: job.experience_required,
        location: job.location,
        department: job.department || '',
        education: job.education || '',
        salary: job.salary || '',
        status: newStatus
      });
      fetchJobs();
    } catch (err) {
      console.error("Failed to toggle job status:", err);
    }
  };

  // Selection and Form States
  const [searchTerm, setSearchTerm] = useState('');
  const [experienceFilter, setExperienceFilter] = useState<number | ''>('');
  const [locationFilter, setLocationFilter] = useState('');
  const [selectedSkillFilter, setSelectedSkillFilter] = useState<string | null>(null);

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingJob, setEditingJob] = useState<Job | null>(null);
  const [deletingJobId, setDeletingJobId] = useState<string | null>(null);
  const [deletingLoading, setDeletingLoading] = useState(false);
  const [expandedJobId, setExpandedJobId] = useState<string | null>(null);

  // Candidates Pool state to calculate dynamic match count
  const [candidates, setCandidates] = useState<any[]>([]);

  useEffect(() => {
    fetchJobs();

    // Load candidates list from localStorage and scope by recruiter uploader
    const saved = localStorage.getItem('candidates');
    if (saved) {
      let list: ExtractedData[] = JSON.parse(saved);
      if (user?.email) {
        list = list.filter(c => c.uploaded_by === user.email);
      }
      setCandidates(list);
    }
  }, [user]);

  // Filter jobs by uploader recruiter
  const myJobs = useMemo(() => {
    return jobs.filter((job) => {
      if (user?.email && job.created_by && job.created_by !== user.email) {
        return false;
      }
      return true;
    });
  }, [jobs, user]);

  // Filter Jobs list
  const filteredJobs = useMemo(() => {
    return myJobs.filter((job) => {
      // 1. Search term check
      const matchesSearch = job.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
        job.location.toLowerCase().includes(searchTerm.toLowerCase()) ||
        job.description.toLowerCase().includes(searchTerm.toLowerCase());
      if (!matchesSearch) return false;

      // 2. Experience check
      if (experienceFilter !== '' && job.experience_required > experienceFilter) {
        return false;
      }

      // 3. Location check
      if (locationFilter && job.location.toLowerCase() !== locationFilter.toLowerCase()) {
        return false;
      }

      // 4. Skill tag check
      if (selectedSkillFilter && !job.required_skills.some(s => s.toLowerCase() === selectedSkillFilter.toLowerCase())) {
        return false;
      }

      return true;
    });
  }, [myJobs, searchTerm, experienceFilter, locationFilter, selectedSkillFilter]);

  // Compute job pool statistics
  const jobStats = useMemo(() => {
    const total = myJobs.length;
    const locations = new Set(myJobs.map(j => j.location.trim().toLowerCase())).size;
    const totalExperience = myJobs.reduce((acc, curr) => acc + curr.experience_required, 0);
    const avgExperience = total > 0 ? Math.round((totalExperience / total) * 10) / 10 : 0;

    // Get skill demand distribution
    const skillCounts: Record<string, number> = {};
    myJobs.flatMap(j => j.required_skills).forEach(skill => {
      const clean = skill.trim();
      if (clean) {
        skillCounts[clean] = (skillCounts[clean] || 0) + 1;
      }
    });

    const topSkills = Object.entries(skillCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(entry => entry[0]);

    // Unique list of locations for drop-downs
    const uniqueLocations = Array.from(new Set(myJobs.map(j => j.location.trim()))).sort();

    return { total, locations, avgExperience, topSkills, uniqueLocations };
  }, [myJobs]);

  // Calculate candidate match count for a job
  const getMatchCount = (jobSkills: string[]) => {
    if (candidates.length === 0 || jobSkills.length === 0) return 0;
    const jobSkillsLower = jobSkills.map(s => s.toLowerCase());
    return candidates.filter((c) => {
      const candidateSkills = (c.skills || []).map((s: string) => s.toLowerCase());
      return candidateSkills.some((s: string) => jobSkillsLower.includes(s));
    }).length;
  };

  const handleDelete = async () => {
    if (!deletingJobId) return;
    setDeletingLoading(true);
    try {
      await deleteJob(deletingJobId);
      setDeletingJobId(null);
    } catch (err) {
      // Handled in context
    } finally {
      setDeletingLoading(false);
    }
  };

  const handleToggleExpand = (jobId: string) => {
    setExpandedJobId(expandedJobId === jobId ? null : jobId);
  };

  const handleStartMatching = (jobId: string) => {
    sessionStorage.setItem('selectedJobId', jobId);
    navigate('/dashboard/matching');
  };

  if (showCreateForm) {
    return (
      <div className="page-container" style={{ padding: '24px', backgroundColor: 'var(--bg-card)', borderRadius: '16px', border: '1px solid var(--border)' }}>
        <button
          className="btn btn-secondary"
          onClick={() => setShowCreateForm(false)}
          style={{ marginBottom: '20px', padding: '8px 16px', fontSize: '13px' }}
        >
          ← Back to Jobs list
        </button>
        <CreateJobForm onSuccess={() => setShowCreateForm(false)} />
      </div>
    );
  }

  if (editingJob) {
    return (
      <div className="page-container" style={{ paddingBottom: '50px', backgroundColor: 'var(--bg-app)', minHeight: '100vh', borderRadius: 0 }}>
        <button
          onClick={() => setEditingJob(null)}
          className="btn btn-secondary btn-sm"
          style={{
            marginBottom: '20px',
            backgroundColor: 'var(--bg-panel)',
            color: 'var(--text-secondary)',
            border: '1px solid var(--border)',
            borderRadius: '6px',
            fontSize: '12px'
          }}
        >  ← Back to Jobs list
        </button>
        <EditJobForm job={editingJob} onSuccess={() => setEditingJob(null)} />
      </div>
    );
  }

  return (
    <div className="page-container jobs-page" style={{ paddingBottom: '50px', backgroundColor: 'var(--bg-app)', minHeight: '100vh', borderRadius: 0 }}>
      {/* Header Banner */}
      <div className="page-header responsive-header" style={{ borderBottom: '1px solid var(--border)', paddingBottom: '20px', marginBottom: '25px' }}>
        <div className='page-header-div'>
          <h2 style={{ fontSize: '24px', fontWeight: '800', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span>💼</span> AI Job Specifications
          </h2>
          <p style={{ fontSize: '14px', color: 'var(--text-secondary)', margin: '4px 0 0 0' }}>Configure required expertise levels and match candidates to position requirements.</p>
        </div>
        <button
          className="btn btn-primary"
          onClick={() => setShowCreateForm(true)}
          style={{ padding: '10px 20px', borderRadius: '8px', fontWeight: '700', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '6px', alignSelf: 'flex-start' }}
        >
          ➕ Define New Job
        </button>
      </div>

      {error && <ErrorMessage message={error} onRetry={fetchJobs} />}

      {/* Analytics dashboard overview */}
      {myJobs.length > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '15px', marginBottom: '25px' }}>
          <div style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '12px', padding: '16px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', boxShadow: '0 1px 3px rgba(0,0,0,0.02)' }}>
            <span style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Open Positions</span>
            <span style={{ fontSize: '26px', fontWeight: '800', color: 'var(--text-primary)', marginTop: '6px' }}>{jobStats.total}</span>
          </div>
          <div style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '12px', padding: '16px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', boxShadow: '0 1px 3px rgba(0,0,0,0.02)' }}>
            <span style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Unique Locations</span>
            <span style={{ fontSize: '26px', fontWeight: '800', color: '#3b82f6', marginTop: '6px' }}>{jobStats.locations}</span>
          </div>
          <div style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '12px', padding: '16px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', boxShadow: '0 1px 3px rgba(0,0,0,0.02)' }}>
            <span style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Avg. Required Exp</span>
            <span style={{ fontSize: '26px', fontWeight: '800', color: '#10b981', marginTop: '6px' }}>{jobStats.avgExperience} yrs</span>
          </div>
          <div style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '12px', padding: '16px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', boxShadow: '0 1px 3px rgba(0,0,0,0.02)' }}>
            <span style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '8px' }}>Top Skills in Demand</span>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', justifyContent: 'center' }}>
              {jobStats.topSkills.map(skill => (
                <span key={skill} style={{ fontSize: '9px', padding: '2px 8px', backgroundColor: 'var(--bg-panel)', border: '1px solid var(--border)', borderRadius: '12px', color: 'var(--text-primary)', fontWeight: '700' }}>{skill}</span>
              ))}
              {jobStats.topSkills.length === 0 && <span style={{ fontSize: '10px', color: 'var(--text-tertiary)', fontStyle: 'italic' }}>None defined</span>}
            </div>
          </div>
        </div>
      )}

      {/* Advanced Cockpit Filters Panel */}
      {myJobs.length > 0 && (
        <div style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '16px', padding: '20px', boxShadow: '0 1px 3px rgba(0,0,0,0.02)', marginBottom: '25px', display: 'flex', flexDirection: 'column', gap: '15px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '15px' }}>
            {/* Search Input */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <label style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-secondary)' }}>SEARCH POSITIONS:</label>
              <input
                type="text"
                placeholder="Search title, location, skill..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                style={{ padding: '8px 12px', border: '1px solid var(--border)', borderRadius: '8px', fontSize: '12px', outline: 'none', backgroundColor: 'var(--bg-app)', color: 'var(--text-primary)' }}
              />
            </div>

            {/* Location Dropdown */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <label style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-secondary)' }}>LOCATION FILTER:</label>
              <select
                value={locationFilter}
                onChange={(e) => setLocationFilter(e.target.value)}
                style={{ padding: '8px 12px', border: '1px solid var(--border)', borderRadius: '8px', fontSize: '12px', outline: 'none', cursor: 'pointer', backgroundColor: 'var(--bg-app)', color: 'var(--text-primary)', fontWeight: '600' }}
              >
                <option value="">All Locations</option>
                {jobStats.uniqueLocations.map(loc => (
                  <option key={loc} value={loc}>{loc}</option>
                ))}
              </select>
            </div>

            {/* Experience Filter slider */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', fontWeight: '700', color: 'var(--text-secondary)' }}>
                <span>MAX EXPERIENCE REQUIRED:</span>
                <span style={{ color: 'var(--primary)' }}>{experienceFilter === '' ? 'Any' : `${experienceFilter} yrs`}</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <input
                  type="range"
                  min="0"
                  max="12"
                  value={experienceFilter === '' ? 12 : experienceFilter}
                  onChange={(e) => {
                    const val = parseInt(e.target.value);
                    setExperienceFilter(val === 12 ? '' : val);
                  }}
                  style={{ flex: 1, cursor: 'pointer', accentColor: '#2563eb' }}
                />
                {experienceFilter !== '' && (
                  <button
                    onClick={() => setExperienceFilter('')}
                    style={{ background: 'transparent', border: 'none', color: '#ef4444', fontSize: '10px', fontWeight: '700', cursor: 'pointer' }}
                  >
                    Reset
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Skill Tag Filters */}
          {jobStats.topSkills.length > 0 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', borderTop: '1px solid var(--border)', paddingTop: '12px', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-secondary)' }}>FILTER BY SKILL DEMAND:</span>
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                <button
                  onClick={() => setSelectedSkillFilter(null)}
                  style={{
                    padding: '4px 10px',
                    fontSize: '10px',
                    borderRadius: '12px',
                    border: 'none',
                    cursor: 'pointer',
                    backgroundColor: !selectedSkillFilter ? 'var(--primary)' : 'var(--bg-panel)',
                    color: !selectedSkillFilter ? 'white' : 'var(--text-secondary)',
                    fontWeight: '700'
                  }}
                >
                  All Skills
                </button>
                {jobStats.topSkills.map((skill) => {
                  const isSelected = selectedSkillFilter?.toLowerCase() === skill.toLowerCase();
                  return (
                    <button
                      key={skill}
                      onClick={() => setSelectedSkillFilter(isSelected ? null : skill)}
                      style={{
                        padding: '4px 10px',
                        fontSize: '10px',
                        borderRadius: '12px',
                        border: 'none',
                        cursor: 'pointer',
                        backgroundColor: isSelected ? 'var(--primary)' : 'var(--bg-panel)',
                        color: isSelected ? 'white' : 'var(--text-secondary)',
                        fontWeight: '700',
                        transition: 'all 0.15s ease'
                      }}
                    >
                      {skill}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Main Grid View */}
      {loading ? (
        <Loading />
      ) : filteredJobs.length === 0 ? (
        <div style={{ padding: '60px 40px', textAlign: 'center', backgroundColor: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '16px' }}>
          <div style={{ fontSize: '40px', marginBottom: '15px' }}>💼</div>
          <h4 style={{ margin: '0 0 6px 0', color: 'var(--text-primary)', fontSize: '15px', fontWeight: '700' }}>No Jobs Found</h4>
          <p style={{ margin: '0 0 20px 0', fontSize: '13px', color: 'var(--text-secondary)' }}>Create a new job specification or adjust filters to begin.</p>
          <button className="btn btn-primary" onClick={() => setShowCreateForm(true)}>
            Define New Position
          </button>
        </div>
      ) : (
        <div className="jobs-grid">
          {filteredJobs.map((job) => {
            const isExpanded = expandedJobId === job.id;
            const matchCount = getMatchCount(job.required_skills);

            return (
              <div
                key={job.id}
                className="job-card"
                style={{
                  backgroundColor: 'var(--bg-card)',
                  border: '1px solid var(--border)',
                  borderRadius: '16px',
                  padding: '24px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '14px',
                  boxShadow: isExpanded 
                    ? '0 10px 25px -5px rgba(0, 0, 0, 0.05), 0 8px 10px -6px rgba(0, 0, 0, 0.03)' 
                    : '0 4px 6px -1px rgba(0, 0, 0, 0.02), 0 2px 4px -1px rgba(0, 0, 0, 0.01)',
                  transition: 'all 0.25s cubic-bezier(0.4, 0, 0.2, 1)',
                  position: 'relative',
                  cursor: 'pointer',
                  borderTop: isExpanded ? '4px solid var(--primary)' : '1px solid var(--border)'
                }}
                onClick={() => handleToggleExpand(job.id)}
              >
                {/* Heading details */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px' }}>
                  <div style={{ flex: 1, minWidth: '240px' }}>
                    <h3 style={{ margin: 0, fontSize: '18px', fontWeight: '800', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      {job.title}
                      <span style={{ fontSize: '10px', fontWeight: '800', padding: '2px 8px', borderRadius: '12px', backgroundColor: job.status === 'Closed' ? '#fee2e2' : '#dcfce7', color: job.status === 'Closed' ? '#991b1b' : '#15803d' }}>
                        {job.status || 'Open'}
                      </span>
                    </h3>
                    <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginTop: '6px', display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '3px 8px', borderRadius: '6px', backgroundColor: 'var(--bg-panel)', border: '1px solid var(--border)' }}>
                        📍 {job.location}
                      </span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '3px 8px', borderRadius: '6px', backgroundColor: 'var(--bg-panel)', border: '1px solid var(--border)' }}>
                        🎓 {job.experience_required} yrs experience
                      </span>
                      {job.department && (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '3px 8px', borderRadius: '6px', backgroundColor: 'var(--bg-panel)', border: '1px solid var(--border)' }}>
                          🏢 {job.department}
                        </span>
                      )}
                      {job.salary && (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '3px 8px', borderRadius: '6px', backgroundColor: 'var(--bg-panel)', border: '1px solid var(--border)' }}>
                          💰 {job.salary}
                        </span>
                      )}
                      {job.education && (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '3px 8px', borderRadius: '6px', backgroundColor: 'var(--bg-panel)', border: '1px solid var(--border)' }}>
                          📚 {job.education}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Matching Candidates Count Badge */}
                  {matchCount > 0 && (
                    <span
                      onClick={(e) => { e.stopPropagation(); handleStartMatching(job.id); }}
                      style={{ fontSize: '11px', fontWeight: '800', padding: '5px 10px', borderRadius: '20px', backgroundColor: '#e0f2fe', color: '#0369a1', cursor: 'pointer', transition: 'all 0.2s', border: '1px solid #bae6fd', display: 'inline-flex', alignItems: 'center', gap: '4px', boxShadow: '0 2px 4px rgba(3,105,161,0.05)' }}
                      title="Click to run matching with this job"
                    >
                      🎯 {matchCount} Match{matchCount !== 1 ? 'es' : ''} Available
                    </span>
                  )}
                </div>

                {/* Description Truncation / Full view */}
                {isExpanded ? (
                  <div style={{ backgroundColor: 'var(--bg-panel)', padding: '16px', borderRadius: '12px', border: '1px solid var(--border)', marginTop: '8px', marginBottom: '8px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    {/* Metadata Grid */}
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px', borderBottom: '1px solid var(--border)', paddingBottom: '12px' }}>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                        <span style={{ fontSize: '10px', color: 'var(--text-secondary)', fontWeight: '700', textTransform: 'uppercase' }}>Department</span>
                        <span style={{ fontSize: '13px', color: 'var(--text-primary)', fontWeight: '600' }}>{job.department || 'Not specified'}</span>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                        <span style={{ fontSize: '10px', color: 'var(--text-secondary)', fontWeight: '700', textTransform: 'uppercase' }}>Salary Range</span>
                        <span style={{ fontSize: '13px', color: 'var(--text-primary)', fontWeight: '600' }}>{job.salary || 'Not specified'}</span>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                        <span style={{ fontSize: '10px', color: 'var(--text-secondary)', fontWeight: '700', textTransform: 'uppercase' }}>Education Requirement</span>
                        <span style={{ fontSize: '13px', color: 'var(--text-primary)', fontWeight: '600' }}>{job.education || 'Not specified'}</span>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                        <span style={{ fontSize: '10px', color: 'var(--text-secondary)', fontWeight: '700', textTransform: 'uppercase' }}>Current Status</span>
                        <span style={{ fontSize: '13px', color: job.status === 'Closed' ? '#ef4444' : '#10b981', fontWeight: '800' }}>
                          {job.status === 'Closed' ? '🔴 Closed' : '🟢 Open'}
                        </span>
                      </div>
                    </div>

                    {/* Job Description */}
                    <div>
                      <span style={{ fontSize: '10px', color: 'var(--text-secondary)', fontWeight: '700', textTransform: 'uppercase', display: 'block', marginBottom: '6px' }}>Job Description</span>
                      {renderJobDescription(job.description)}
                    </div>
                  </div>
                ) : (
                  <p
                    style={{
                      fontSize: '13px',
                      color: 'var(--text-secondary)',
                      margin: 0,
                      lineHeight: '1.45',
                      display: '-webkit-box',
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: 'vertical',
                      overflow: 'hidden'
                    }}
                  >
                    {job.description}
                  </p>
                )}

                {/* Skills tags list */}
                <div style={{ marginTop: '4px' }}>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center' }}>
                    {job.required_skills.slice(0, isExpanded ? 20 : 4).map((skill) => (
                      <SkillBadge key={skill} skill={skill} type="default" />
                    ))}
                    {job.required_skills.length > 4 && !isExpanded && (
                      <span style={{ fontSize: '10px', fontWeight: '700', padding: '4px 8px', borderRadius: '6px', backgroundColor: 'var(--bg-panel)', border: '1px solid var(--border)', color: 'var(--text-secondary)' }}>
                        +{job.required_skills.length - 4} more
                      </span>
                    )}
                  </div>
                </div>

                {/* Date Created Info */}
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10px', color: 'var(--text-tertiary)', borderTop: '1px solid var(--border)', paddingTop: '10px', marginTop: '4px' }}>
                  <span>Created: {new Date(job.created_at).toLocaleDateString()}</span>
                  <span>{isExpanded ? 'Click card to collapse ▲' : 'Click card to expand ▼'}</span>
                </div>

                {/* Action Drawers for expanded cards */}
                {isExpanded && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="responsive-card-actions"
                    style={{
                      marginTop: '12px',
                      paddingTop: '12px',
                      borderTop: '1px solid var(--border)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '8px',
                      animation: 'fadeIn 0.15s ease-out'
                    }}
                  >
                    {/* Row 1: Candidate Actions */}
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', width: '100%' }}>
                      <button
                        onClick={() => handleStartMatching(job.id)}
                        className="btn btn-primary btn-sm"
                        style={{ flex: '1 1 140px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', fontSize: '12px', padding: '8px 12px' }}
                      >
                        🎯 Match Candidates
                      </button>
                      <button
                        onClick={() => navigate(`/dashboard/pipeline?jobId=${job.id}`)}
                        className="btn btn-secondary btn-sm"
                        style={{ flex: '1 1 140px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', fontSize: '12px', padding: '8px 12px', backgroundColor: '#eef2ff', color: '#4f46e5', border: '1px solid #c7d2fe' }}
                      >
                        👥 View Applicants
                      </button>
                      <button
                        onClick={() => handleToggleJobStatus(job)}
                        className="btn btn-secondary btn-sm"
                        style={{ flex: '1 1 120px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px', fontSize: '12px', padding: '8px 12px', backgroundColor: '#fdf2f8', color: '#db2777', border: '1px solid #fbcfe8' }}
                      >
                        {job.status === 'Closed' ? '🟢 Open Job' : '🔴 Close Job'}
                      </button>
                    </div>

                    {/* Row 2: Admin Actions */}
                    <div style={{ display: 'flex', gap: '8px', width: '100%' }}>
                      <button
                        onClick={() => setEditingJob(job)}
                        className="btn btn-secondary btn-sm"
                        style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px', fontSize: '12px', padding: '8px 12px', border: '1px solid var(--border)', backgroundColor: 'var(--bg-panel)', color: 'var(--text-primary)' }}
                      >
                        ✏️ Edit Specs
                      </button>
                      <button
                        onClick={() => setDeletingJobId(job.id)}
                        className="btn btn-danger btn-sm"
                        style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px', fontSize: '12px', padding: '8px 12px' }}
                      >
                        🗑️ Delete Spec
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Overwrite Delete Confirmation Dialog */}
      {deletingJobId && (
        <ConfirmDialog
          title="Delete Job Opening"
          message="Are you sure you want to permanently delete this job opening? Candidates matched with this job will lose their match results."
          onConfirm={handleDelete}
          onCancel={() => setDeletingJobId(null)}
          confirmText="Delete Spec"
          cancelText="Cancel"
          isLoading={deletingLoading}
        />
      )}
    </div>
  );
}
