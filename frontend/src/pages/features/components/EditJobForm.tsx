import { useState } from 'react';
import { useJobs } from '../../../context/JobsContext';
import type { Job, JobCreate } from '../../../types';
import ErrorMessage from '../../../components/shared/ErrorMessage';
import SkillBadge from '../../../components/shared/SkillBadge';

interface EditJobFormProps {
  job: Job;
  onSuccess: () => void;
}

// Popular skills list for quick click-to-add suggestions
const SUGGESTED_SKILLS = [
  'React', 'TypeScript', 'Node.js', 'FastAPI', 'Python', 
  'Django', 'AWS', 'Docker', 'PostgreSQL', 'MongoDB', 
  'Git', 'Kubernetes', 'Java', 'Spring Boot'
];

export default function EditJobForm({ job, onSuccess }: EditJobFormProps) {
  const { updateJob, loading, error } = useJobs();
  const [title, setTitle] = useState(job.title);
  const [description, setDescription] = useState(job.description);
  const [skillInput, setSkillInput] = useState('');
  const [skills, setSkills] = useState<string[]>(job.required_skills);
  const [experience, setExperience] = useState(job.experience_required.toString());
  const [location, setLocation] = useState(job.location);
  const [department, setDepartment] = useState(job.department || '');
  const [education, setEducation] = useState(job.education || '');
  const [salary, setSalary] = useState(job.salary || '');
  const [status, setStatus] = useState<'Open' | 'Closed'>(job.status || 'Open');
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [successMsg, setSuccessMsg] = useState('');

  const validateForm = (): boolean => {
    const errors: string[] = [];

    if (!title || title.length < 3 || title.length > 100) {
      errors.push('Title must be between 3 and 100 characters.');
    }

    if (!description || description.length < 20 || description.length > 2000) {
      errors.push('Description must be between 20 and 2000 characters.');
    }

    if (skills.length === 0) {
      errors.push('Please specify at least one required technical skill.');
    }

    if (!experience || isNaN(Number(experience)) || Number(experience) < 0 || Number(experience) > 60) {
      errors.push('Experience required must be between 0 and 60 years.');
    }

    if (!location || location.length < 2 || location.length > 100) {
      errors.push('Location must be between 2 and 100 characters.');
    }

    setValidationErrors(errors);
    return errors.length === 0;
  };

  const handleAddSkill = (skillToAdd?: string) => {
    const target = skillToAdd || skillInput;
    const trimmed = target.trim();
    if (trimmed) {
      const formatted = trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
      if (!skills.includes(formatted)) {
        setSkills([...skills, formatted]);
      }
      if (!skillToAdd) {
        setSkillInput('');
      }
    }
  };

  const handleRemoveSkill = (skillToRemove: string) => {
    setSkills(skills.filter((s) => s !== skillToRemove));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    const jobData: Partial<JobCreate> = {
      title,
      description,
      required_skills: skills,
      experience_required: Number(experience),
      location,
      department,
      education,
      salary,
      status,
    };

    try {
      await updateJob(job.id, jobData);
      setSuccessMsg('🎉 Job opening successfully updated!');
      setTimeout(() => {
        onSuccess();
      }, 1500);
    } catch (err) {
      // Handled in context
    }
  };

  // Filter suggestion list to avoid displaying skills already added
  const skillSuggestions = SUGGESTED_SKILLS.filter(
    (s) => !skills.map(val => val.toLowerCase()).includes(s.toLowerCase())
  );

  return (
    <div className="form-container" style={{ maxWidth: '700px', margin: '0 auto', padding: '24px', backgroundColor: 'white', borderRadius: '16px', border: '1px solid #e2e8f0', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.02)' }}>
      <h2 style={{ fontSize: '20px', fontWeight: '800', color: '#0f172a', margin: '0 0 8px 0' }}>Edit Position Specifications</h2>
      <p style={{ fontSize: '13px', color: '#64748b', margin: '0 0 24px 0' }}>Update candidate matching constraints, experience thresholds, and skill matrices.</p>

      {error && <ErrorMessage message={error} />}
      {successMsg && (
        <div style={{ padding: '12px 16px', backgroundColor: '#ecfdf5', border: '1px solid #a7f3d0', borderRadius: '8px', color: '#065f46', fontSize: '14px', fontWeight: '700', marginBottom: '20px' }}>
          {successMsg}
        </div>
      )}

      {validationErrors.length > 0 && (
        <div style={{ padding: '12px 16px', backgroundColor: '#fef2f2', border: '1px solid #fecaca', borderRadius: '8px', marginBottom: '20px' }}>
          {validationErrors.map((err, idx) => (
            <p key={idx} style={{ color: '#991b1b', fontSize: '13px', fontWeight: '600', margin: '4px 0' }}>
              • {err}
            </p>
          ))}
        </div>
      )}

      <form onSubmit={handleSubmit} className="job-form" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        
        {/* Title */}
        <div className="form-group" style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <label htmlFor="title" style={{ fontSize: '12px', fontWeight: '700', color: '#334155' }}>Job Title <span style={{ color: '#ef4444' }}>*</span></label>
          <input
            id="title"
            type="text"
            placeholder="e.g., Senior Frontend Engineer"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            style={{ padding: '10px 14px', border: '1px solid #cbd5e1', borderRadius: '8px', outline: 'none', fontSize: '13px' }}
            required
          />
        </div>

        {/* Location & Experience row */}
        <div className="form-grid-2col">
          <div className="form-group" style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <label htmlFor="location" style={{ fontSize: '12px', fontWeight: '700', color: '#334155' }}>Location <span style={{ color: '#ef4444' }}>*</span></label>
            <input
              id="location"
              type="text"
              placeholder="e.g., San Francisco, Remote"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              style={{ padding: '10px 14px', border: '1px solid #cbd5e1', borderRadius: '8px', outline: 'none', fontSize: '13px' }}
              required
            />
          </div>

          <div className="form-group" style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <label htmlFor="experience" style={{ fontSize: '12px', fontWeight: '700', color: '#334155' }}>Experience Required (Years) <span style={{ color: '#ef4444' }}>*</span></label>
            <input
              id="experience"
              type="number"
              placeholder="e.g., 3"
              min="0"
              max="60"
              value={experience}
              onChange={(e) => setExperience(e.target.value)}
              style={{ padding: '10px 14px', border: '1px solid #cbd5e1', borderRadius: '8px', outline: 'none', fontSize: '13px' }}
              required
            />
          </div>
        </div>

        {/* Department & Salary */}
        <div className="form-grid-2col" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
          <div className="form-group" style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <label htmlFor="department" style={{ fontSize: '12px', fontWeight: '700', color: '#334155' }}>Department</label>
            <input
              id="department"
              type="text"
              placeholder="e.g., Engineering, HR"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              style={{ padding: '10px 14px', border: '1px solid #cbd5e1', borderRadius: '8px', outline: 'none', fontSize: '13px' }}
            />
          </div>
          <div className="form-group" style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <label htmlFor="salary" style={{ fontSize: '12px', fontWeight: '700', color: '#334155' }}>Salary</label>
            <input
              id="salary"
              type="text"
              placeholder="e.g., ₹3-5 LPA, $100k-$120k"
              value={salary}
              onChange={(e) => setSalary(e.target.value)}
              style={{ padding: '10px 14px', border: '1px solid #cbd5e1', borderRadius: '8px', outline: 'none', fontSize: '13px' }}
            />
          </div>
        </div>

        {/* Education & Status */}
        <div className="form-grid-2col" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
          <div className="form-group" style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <label htmlFor="education" style={{ fontSize: '12px', fontWeight: '700', color: '#334155' }}>Education</label>
            <input
              id="education"
              type="text"
              placeholder="e.g., B.Tech, MCA, Any Graduate"
              value={education}
              onChange={(e) => setEducation(e.target.value)}
              style={{ padding: '10px 14px', border: '1px solid #cbd5e1', borderRadius: '8px', outline: 'none', fontSize: '13px' }}
            />
          </div>
          <div className="form-group" style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <label htmlFor="status" style={{ fontSize: '12px', fontWeight: '700', color: '#334155' }}>Status</label>
            <select
              id="status"
              value={status}
              onChange={(e) => setStatus(e.target.value as 'Open' | 'Closed')}
              style={{ padding: '10px 14px', border: '1px solid #cbd5e1', borderRadius: '8px', outline: 'none', fontSize: '13px', backgroundColor: 'white', cursor: 'pointer' }}
            >
              <option value="Open">🟢 Open</option>
              <option value="Closed">🔴 Closed</option>
            </select>
          </div>
        </div>

        {/* Description & Character Counter */}
        <div className="form-group" style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <label htmlFor="description" style={{ fontSize: '12px', fontWeight: '700', color: '#334155' }}>Job Description <span style={{ color: '#ef4444' }}>*</span></label>
            <span style={{ fontSize: '10px', color: description.length > 2000 ? '#ef4444' : '#64748b', fontWeight: '600' }}>
              {description.length} / 2000 chars
            </span>
          </div>
          <textarea
            id="description"
            placeholder="Describe role responsibilities, team structures, and project scopes..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={6}
            style={{ padding: '10px 14px', border: '1px solid #cbd5e1', borderRadius: '8px', outline: 'none', fontSize: '13px', fontFamily: 'inherit', resize: 'vertical' }}
            required
          />
        </div>

        {/* Required Skills & Dynamic Input tag cloud */}
        <div className="form-group" style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <label htmlFor="skills" style={{ fontSize: '12px', fontWeight: '700', color: '#334155' }}>Required Technical Skills <span style={{ color: '#ef4444' }}>*</span></label>
          <div className="skill-input-group" style={{ display: 'flex', gap: '8px' }}>
            <input
              id="skills"
              type="text"
              placeholder="Enter skill tag and press Add..."
              value={skillInput}
              onChange={(e) => setSkillInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddSkill();
                }
              }}
              style={{ flex: 1, padding: '10px 14px', border: '1px solid #cbd5e1', borderRadius: '8px', outline: 'none', fontSize: '13px' }}
            />
            <button 
              type="button" 
              className="btn btn-secondary" 
              onClick={() => handleAddSkill()}
              style={{ padding: '10px 20px', borderRadius: '8px', fontWeight: '700', fontSize: '12px' }}
            >
              Add
            </button>
          </div>

          {/* Quick suggestions cloud */}
          {skillSuggestions.length > 0 && (
            <div style={{ marginTop: '6px' }}>
              <div style={{ fontSize: '10px', color: '#64748b', fontWeight: '700', marginBottom: '6px', textTransform: 'uppercase' }}>Quick Suggestions:</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                {skillSuggestions.slice(0, 10).map((skill) => (
                  <button
                    key={skill}
                    type="button"
                    onClick={() => handleAddSkill(skill)}
                    style={{ fontSize: '10px', padding: '3px 8px', border: '1px solid #cbd5e1', backgroundColor: '#f8fafc', color: '#475569', borderRadius: '12px', cursor: 'pointer', fontWeight: '600', transition: 'all 0.15s' }}
                  >
                    + {skill}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Added Skills List */}
          {skills.length > 0 && (
            <div style={{ marginTop: '12px' }}>
              <div style={{ fontSize: '11px', color: '#64748b', fontWeight: '700', marginBottom: '6px', textTransform: 'uppercase' }}>Selected Stack ({skills.length}):</div>
              <div className="skills-list" style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                {skills.map((skill) => (
                  <SkillBadge key={skill} skill={skill} onRemove={() => handleRemoveSkill(skill)} />
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Submit Actions */}
        <div className="form-actions" style={{ marginTop: '12px' }}>
          <button 
            type="submit" 
            className="btn btn-primary" 
            disabled={loading}
            style={{ width: '100%', padding: '12px', fontWeight: '700', fontSize: '14px', borderRadius: '8px' }}
          >
            {loading ? 'Updating Position Spec...' : 'Update Position Specifications'}
          </button>
        </div>
      </form>
    </div>
  );
}
