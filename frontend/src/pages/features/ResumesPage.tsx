import { useState, useEffect } from 'react';
import { useResumes } from '../../context/ResumesContext';
import { useNavigate } from 'react-router-dom';
import ErrorMessage from '../../components/shared/ErrorMessage';
import ProgressBar from '../../components/shared/ProgressBar';
import SkillBadge from '../../components/shared/SkillBadge';
import Toast from '../../components/shared/Toast';
import type { ExtractedData } from '../../types';

export default function ResumesPage() {
  const { uploadResume, loading, error, uploadProgress, clearError } = useResumes();
  const navigate = useNavigate();
  const [dragActive, setDragActive] = useState(false);
  const [candidates, setCandidates] = useState<ExtractedData[]>([]);
  const [showToast, setShowToast] = useState(false);
  const [toastMessage, setToastMessage] = useState('');

  // Load candidates from localStorage on mount
  useEffect(() => {
    const saved = localStorage.getItem('candidates');
    if (saved) {
      setCandidates(JSON.parse(saved));
    }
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

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    clearError();

    const files = e.dataTransfer.files;
    if (files.length > 0) {
      await handleFile(files[0]);
    }
  };

  const handleFile = async (file: File) => {
    clearError();
    try {
      const data = await uploadResume(file);
      const newCandidates = [data, ...candidates];
      saveCandidates(newCandidates);
      setToastMessage(`✅ ${data.candidate_name} added successfully!`);
      setShowToast(true);
      
      // Dispatch event to notify Pipeline and other components
      window.dispatchEvent(new CustomEvent('candidateUploaded', { detail: data }));
    } catch (err) {
      // Error is already handled in context
    }
  };

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.currentTarget.files;
    if (files && files.length > 0) {
      handleFile(files[0]);
    }
  };

  const handleRemoveCandidate = (candidateName: string) => {
    const updated = candidates.filter((c) => c.candidate_name !== candidateName);
    saveCandidates(updated);
    setToastMessage('Candidate removed');
    setShowToast(true);
    
    // Dispatch event to notify Pipeline to refresh
    window.dispatchEvent(new CustomEvent('candidateRemoved', { detail: { candidateName } }));
  };

  return (
    <div className="page-container resumes-page">
      {/* Header */}
      <div className="page-header">
        <div>
          <h2>Resume Management</h2>
          <p>Upload resumes and build your candidate pool</p>
        </div>
        {candidates.length > 0 && (
          <div className="candidates-badge">
            {candidates.length} Candidate{candidates.length !== 1 ? 's' : ''} Ready
          </div>
        )}
      </div>

      {error && <ErrorMessage message={error} />}

      {/* Upload Section */}
      <div className="upload-box">
        <div
          className={`drag-drop-zone ${dragActive ? 'active' : ''} ${loading ? 'disabled' : ''}`}
          onDragEnter={handleDrag}
          onDragLeave={handleDrag}
          onDragOver={handleDrag}
          onDrop={handleDrop}
        >
          <span className="upload-icon">📄</span>
          <h3>Upload Resume</h3>
          <p>Drag & drop PDF or DOCX file here</p>
          <label htmlFor="file-input" className="btn btn-primary">
            Select File
          </label>
          <input
            id="file-input"
            type="file"
            accept=".pdf,.docx"
            onChange={handleFileInput}
            style={{ display: 'none' }}
            disabled={loading}
          />
          <p className="upload-hint">Max 10MB • PDF or DOCX only</p>
        </div>

        {loading && <ProgressBar progress={uploadProgress} label="Parsing resume..." />}
      </div>

      {/* Candidates List */}
      {candidates.length > 0 ? (
        <div className="candidates-section">
          <h3>Your Candidates ({candidates.length})</h3>
          <div className="candidates-grid">
            {candidates.map((candidate) => (
              <div key={candidate.candidate_name} className="candidate-card">
                <div className="candidate-card-header">
                  <h4>{candidate.candidate_name}</h4>
                  <button
                    className="btn-close"
                    onClick={() => handleRemoveCandidate(candidate.candidate_name)}
                    title="Remove candidate"
                  >
                    ✕
                  </button>
                </div>

                <div className="candidate-card-body">
                  <div className="info-row">
                    <span className="label">Email:</span>
                    <span className="value">{candidate.email || 'Not found'}</span>
                  </div>
                  <div className="info-row">
                    <span className="label">Phone:</span>
                    <span className="value">{candidate.phone || 'Not found'}</span>
                  </div>

                  {(candidate.skills?.length || 0) > 0 && (
                    <div className="skills-row">
                      <span className="label">Skills:</span>
                      <div className="skills-list">
                        {candidate.skills.slice(0, 6).map((skill) => (
                          <SkillBadge key={skill} skill={skill} type="default" />
                        ))}
                        {(candidate.skills?.length || 0) > 6 && (
                          <span className="skill-more">+{(candidate.skills?.length || 0) - 6}</span>
                        )}
                      </div>
                    </div>
                  )}

                  <div className="info-row">
                    <span className="label">Characters:</span>
                    <span className="value">{candidate.characters}</span>
                  </div>
                </div>

                <div className="candidate-card-actions">
                  <button
                    className="btn btn-primary btn-sm"
                    onClick={() => {
                      // Store selected candidate for matching
                      sessionStorage.setItem('selectedCandidate', JSON.stringify(candidate));
                      navigate('/dashboard');
                      // Trigger matching tab
                      setTimeout(() => {
                        window.dispatchEvent(new CustomEvent('switchTab', { detail: 'matching' }));
                      }, 500);
                    }}
                  >
                    Match with Jobs →
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="empty-state">
          <div className="empty-icon">📋</div>
          <h3>No candidates yet</h3>
          <p>Upload your first resume to get started</p>
        </div>
      )}

      {showToast && <Toast message={toastMessage} type="success" onClose={() => setShowToast(false)} />}
    </div>
  );
}
