import { useState, useEffect, useMemo } from 'react';
import { useJobs } from '../../context/JobsContext';
import { useNavigate } from 'react-router-dom';
import Loading from '../../components/shared/Loading';
import ErrorMessage from '../../components/shared/ErrorMessage';
import SkillBadge from '../../components/shared/SkillBadge';
import ConfirmDialog from '../../components/shared/ConfirmDialog';
import CreateJobForm from './components/CreateJobForm';
import EditJobForm from './components/EditJobForm';
import type { Job } from '../../types';

export default function JobsPage() {
  const { jobs, loading, error, fetchJobs, deleteJob } = useJobs();
  const navigate = useNavigate();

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

    // Load candidates list from localStorage
    const saved = localStorage.getItem('candidates');
    if (saved) {
      setCandidates(JSON.parse(saved));
    }
  }, []);

  // Filter Jobs list
  const filteredJobs = useMemo(() => {
    return jobs.filter((job) => {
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
  }, [jobs, searchTerm, experienceFilter, locationFilter, selectedSkillFilter]);

  // Compute job pool statistics
  const jobStats = useMemo(() => {
    const total = jobs.length;
    const locations = new Set(jobs.map(j => j.location.trim().toLowerCase())).size;
    const totalExperience = jobs.reduce((acc, curr) => acc + curr.experience_required, 0);
    const avgExperience = total > 0 ? Math.round((totalExperience / total) * 10) / 10 : 0;

    // Get skill demand distribution
    const skillCounts: Record<string, number> = {};
    jobs.flatMap(j => j.required_skills).forEach(skill => {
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
    const uniqueLocations = Array.from(new Set(jobs.map(j => j.location.trim()))).sort();

    return { total, locations, avgExperience, topSkills, uniqueLocations };
  }, [jobs]);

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
      <div className="page-header" style={{ borderBottom: '1px solid var(--border)', paddingBottom: '20px', marginBottom: '25px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div className='page-header-div'>
          <h2 style={{ fontSize: '24px', fontWeight: '800', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span>💼</span> AI Job Specifications
          </h2>
          <p style={{ fontSize: '14px', color: 'var(--text-secondary)', margin: '4px 0 0 0' }}>Configure required expertise levels and match candidates to position requirements.</p>
        </div>
        <button
          className="btn btn-primary"
          onClick={() => setShowCreateForm(true)}
          style={{ padding: '10px 20px', borderRadius: '8px', fontWeight: '700', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '6px' }}
        >
          ➕ Define New Job
        </button>
      </div>

      {error && <ErrorMessage message={error} onRetry={fetchJobs} />}

      {/* Analytics dashboard overview */}
      {jobs.length > 0 && (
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
      {jobs.length > 0 && (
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
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(360px, 1fr))', gap: '20px' }}>
          {filteredJobs.map((job) => {
            const isExpanded = expandedJobId === job.id;
            const matchCount = getMatchCount(job.required_skills);

            return (
              <div
                key={job.id}
                style={{
                  backgroundColor: 'var(--bg-card)',
                  border: '1px solid var(--border)',
                  borderRadius: '16px',
                  padding: '20px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '12px',
                  boxShadow: '0 4px 6px -1px rgba(0,0,0,0.01), 0 2px 4px -1px rgba(0,0,0,0.006)',
                  transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
                  position: 'relative',
                  cursor: 'pointer',
                  borderTop: isExpanded ? '4px solid var(--primary)' : '1px solid var(--border)'
                }}
                onClick={() => handleToggleExpand(job.id)}
              >
                {/* Heading details */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div>
                    <h3 style={{ margin: 0, fontSize: '16px', fontWeight: '800', color: 'var(--text-primary)' }}>{job.title}</h3>
                    <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginTop: '3px', display: 'flex', gap: '8px' }}>
                      <span>📍 {job.location}</span>
                      <span>•</span>
                      <span>🎓 {job.experience_required} yrs experience</span>
                    </div>
                  </div>

                  {/* Matching Candidates Count Badge */}
                  {matchCount > 0 && (
                    <span
                      onClick={(e) => { e.stopPropagation(); handleStartMatching(job.id); }}
                      style={{ fontSize: '10px', fontWeight: '700', padding: '4px 8px', borderRadius: '12px', backgroundColor: '#e0f2fe', color: '#0369a1', cursor: 'pointer', transition: 'background-color 0.15s' }}
                      title="Click to run matching with this job"
                    >
                      🎯 {matchCount} Match{matchCount !== 1 ? 'es' : ''} Available
                    </span>
                  )}
                </div>

                {/* Description Truncation / Full view */}
                <p
                  style={{
                    fontSize: '13px',
                    color: 'var(--text-secondary)',
                    margin: 0,
                    lineHeight: '1.45',
                    whiteSpace: isExpanded ? 'pre-wrap' : 'normal',
                    display: isExpanded ? 'block' : '-webkit-box',
                    WebkitLineClamp: 2,
                    WebkitBoxOrient: 'vertical',
                    overflow: 'hidden'
                  }}
                >
                  {job.description}
                </p>

                {/* Skills tags list */}
                <div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                    {job.required_skills.slice(0, isExpanded ? 20 : 4).map((skill) => (
                      <SkillBadge key={skill} skill={skill} type="default" />
                    ))}
                    {job.required_skills.length > 4 && !isExpanded && (
                      <span className="skill-more" style={{ fontSize: '10px', padding: '3px 8px', borderRadius: '6px' }}>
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
                    style={{
                      marginTop: '8px',
                      paddingTop: '12px',
                      borderTop: '1px solid var(--border)',
                      display: 'flex',
                      gap: '8px',
                      animation: 'fadeIn 0.15s ease-out'
                    }}
                  >
                    <button
                      onClick={() => handleStartMatching(job.id)}
                      className="btn btn-primary btn-sm"
                      style={{ flex: 1.5, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', fontSize: '12px', padding: '8px 12px' }}
                    >
                      🎯 Match Candidates
                    </button>
                    <button
                      onClick={() => setEditingJob(job)}
                      className="btn btn-secondary btn-sm"
                      style={{ flex: 1, fontSize: '12px', padding: '8px 12px', border: '1px solid var(--border)', backgroundColor: 'var(--bg-panel)', color: 'var(--text-primary)' }}
                    >
                      ✏️ Edit Specs
                    </button>
                    <button
                      onClick={() => setDeletingJobId(job.id)}
                      className="btn btn-danger btn-sm"
                      style={{ flex: 1, fontSize: '12px', padding: '8px 12px' }}
                    >
                      🗑️ Delete
                    </button>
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
