import { useState, useEffect } from 'react';
import { useJobs } from '../../context/JobsContext';
import Loading from '../../components/shared/Loading';
import ErrorMessage from '../../components/shared/ErrorMessage';
import SkillBadge from '../../components/shared/SkillBadge';
import ConfirmDialog from '../../components/shared/ConfirmDialog';
import CreateJobForm from './components/CreateJobForm';
import EditJobForm from './components/EditJobForm';
import type { Job } from '../../types';

export default function JobsPage() {
  const { jobs, loading, error, fetchJobs, deleteJob } = useJobs();
  const [searchTerm, setSearchTerm] = useState('');
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingJob, setEditingJob] = useState<Job | null>(null);
  const [deletingJobId, setDeletingJobId] = useState<string | null>(null);
  const [deletingLoading, setDeletingLoading] = useState(false);

  useEffect(() => {
    fetchJobs();
  }, []);

  const filteredJobs = jobs.filter(
    (job) =>
      job.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      job.location.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleDelete = async () => {
    if (!deletingJobId) return;
    setDeletingLoading(true);
    try {
      await deleteJob(deletingJobId);
      setDeletingJobId(null);
    } catch (err) {
      // Error is already handled in context
    } finally {
      setDeletingLoading(false);
    }
  };

  if (showCreateForm) {
    return (
      <div className="page-container">
        <button className="btn btn-secondary" onClick={() => setShowCreateForm(false)}>
          ← Back to Jobs
        </button>
        <CreateJobForm onSuccess={() => setShowCreateForm(false)} />
      </div>
    );
  }

  if (editingJob) {
    return (
      <div className="page-container">
        <button className="btn btn-secondary" onClick={() => setEditingJob(null)}>
          ← Back to Jobs
        </button>
        <EditJobForm job={editingJob} onSuccess={() => setEditingJob(null)} />
      </div>
    );
  }

  return (
    <div className="page-container">
      <div className="page-header">
        <h2>Jobs Management</h2>
        <button className="btn btn-primary" onClick={() => setShowCreateForm(true)}>
          + Create New Job
        </button>
      </div>

      <div className="search-bar">
        <input
          type="text"
          placeholder="Search jobs by title or location..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
      </div>

      {error && <ErrorMessage message={error} onRetry={fetchJobs} />}

      {loading ? (
        <Loading />
      ) : filteredJobs.length === 0 ? (
        <div className="empty-state">
          <p>No jobs found. Create one to get started!</p>
          <button className="btn btn-primary" onClick={() => setShowCreateForm(true)}>
            Create First Job
          </button>
        </div>
      ) : (
        <div className="jobs-grid">
          {filteredJobs.map((job) => (
            <div key={job.id} className="job-card">
              <h3>{job.title}</h3>
              <p className="job-location">📍 {job.location}</p>
              <p className="job-description">{job.description.substring(0, 100)}...</p>

              <div className="job-skills">
                {job.required_skills.slice(0, 3).map((skill) => (
                  <SkillBadge key={skill} skill={skill} />
                ))}
                {job.required_skills.length > 3 && (
                  <span className="skill-more">+{job.required_skills.length - 3} more</span>
                )}
              </div>

              <div className="job-meta">
                <span>🎓 {job.experience_required} years</span>
                <span>{new Date(job.created_at).toLocaleDateString()}</span>
              </div>

              <div className="job-actions">
                <button className="btn btn-sm btn-secondary" onClick={() => setEditingJob(job)}>
                  Edit
                </button>
                <button className="btn btn-sm btn-danger" onClick={() => setDeletingJobId(job.id)}>
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {deletingJobId && (
        <ConfirmDialog
          title="Delete Job"
          message="Are you sure you want to delete this job? This cannot be undone."
          onConfirm={handleDelete}
          onCancel={() => setDeletingJobId(null)}
          confirmText="Delete"
          cancelText="Cancel"
          isLoading={deletingLoading}
        />
      )}
    </div>
  );
}
