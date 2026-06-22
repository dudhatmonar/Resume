import { useState } from 'react';
import { useJobs } from '../../../context/JobsContext';
import type { Job, JobCreate } from '../../../types';
import ErrorMessage from '../../../components/shared/ErrorMessage';
import SkillBadge from '../../../components/shared/SkillBadge';

interface EditJobFormProps {
  job: Job;
  onSuccess: () => void;
}

export default function EditJobForm({ job, onSuccess }: EditJobFormProps) {
  const { updateJob, loading, error } = useJobs();
  const [title, setTitle] = useState(job.title);
  const [description, setDescription] = useState(job.description);
  const [skillInput, setSkillInput] = useState('');
  const [skills, setSkills] = useState<string[]>(job.required_skills);
  const [experience, setExperience] = useState(job.experience_required.toString());
  const [location, setLocation] = useState(job.location);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);

  const validateForm = (): boolean => {
    const errors: string[] = [];

    if (!title || title.length < 3 || title.length > 100) {
      errors.push('Title must be 3-100 characters');
    }

    if (!description || description.length < 20 || description.length > 2000) {
      errors.push('Description must be 20-2000 characters');
    }

    if (skills.length === 0) {
      errors.push('Add at least one skill');
    }

    if (!experience || isNaN(Number(experience)) || Number(experience) < 0 || Number(experience) > 60) {
      errors.push('Experience must be 0-60 years');
    }

    if (!location || location.length < 2 || location.length > 100) {
      errors.push('Location must be 2-100 characters');
    }

    setValidationErrors(errors);
    return errors.length === 0;
  };

  const handleAddSkill = () => {
    const trimmed = skillInput.trim();
    if (trimmed && !skills.includes(trimmed)) {
      setSkills([...skills, trimmed]);
      setSkillInput('');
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
    };

    try {
      await updateJob(job.id, jobData);
      alert('Job updated successfully!');
      onSuccess();
    } catch (err) {
      // Error is already handled in context
    }
  };

  return (
    <div className="form-container">
      <h2>Edit Job</h2>

      {error && <ErrorMessage message={error} />}

      {validationErrors.length > 0 && (
        <div className="error-list">
          {validationErrors.map((err, idx) => (
            <p key={idx} className="error-item">
              • {err}
            </p>
          ))}
        </div>
      )}

      <form onSubmit={handleSubmit} className="job-form">
        <div className="form-group">
          <label htmlFor="title">Job Title *</label>
          <input
            id="title"
            type="text"
            placeholder="Senior React Developer"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
        </div>

        <div className="form-group">
          <label htmlFor="description">Description *</label>
          <textarea
            id="description"
            placeholder="Describe the job position..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={5}
            required
          />
        </div>

        <div className="form-group">
          <label htmlFor="location">Location *</label>
          <input
            id="location"
            type="text"
            placeholder="e.g., New York, Remote"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            required
          />
        </div>

        <div className="form-group">
          <label htmlFor="experience">Experience Required (Years) *</label>
          <input
            id="experience"
            type="number"
            placeholder="3"
            min="0"
            max="60"
            value={experience}
            onChange={(e) => setExperience(e.target.value)}
            required
          />
        </div>

        <div className="form-group">
          <label htmlFor="skills">Required Skills *</label>
          <div className="skill-input-group">
            <input
              id="skills"
              type="text"
              placeholder="Enter a skill..."
              value={skillInput}
              onChange={(e) => setSkillInput(e.target.value)}
              onKeyPress={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddSkill();
                }
              }}
            />
            <button type="button" className="btn btn-secondary" onClick={handleAddSkill}>
              Add Skill
            </button>
          </div>

          {skills.length > 0 && (
            <div className="skills-list">
              {skills.map((skill) => (
                <SkillBadge key={skill} skill={skill} onRemove={() => handleRemoveSkill(skill)} />
              ))}
            </div>
          )}
        </div>

        <div className="form-actions">
          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading ? 'Updating...' : 'Update Job'}
          </button>
        </div>
      </form>
    </div>
  );
}
