import { API_BASE_URL } from '../../api/axios';

interface CandidateProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  candidate: any;
}

export default function CandidateProfileModal({ isOpen, onClose, candidate }: CandidateProfileModalProps) {
  if (!isOpen || !candidate) return null;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content profile-modal" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Candidate Profile</h2>
          <button className="modal-close" onClick={onClose}>&times;</button>
        </div>
        
        <div className="modal-body">
          <div className="profile-header">
            <div className="profile-avatar">
              {candidate.candidate_name ? candidate.candidate_name.charAt(0).toUpperCase() : '?'}
            </div>
            <div>
              <h3>{candidate.candidate_name || 'Unknown Candidate'}</h3>
              <p className="profile-contact">
                {candidate.email && <span>📧 {candidate.email}</span>}
                {candidate.phone && <span>📱 {candidate.phone}</span>}
              </p>
            </div>
          </div>
          
          {candidate.overall_score !== undefined && (
            <div className="profile-section">
              <h4>Match Score</h4>
              <div className="score-display" style={{ 
                color: candidate.overall_score >= 80 ? '#10b981' : candidate.overall_score >= 50 ? '#f59e0b' : '#ef4444' 
              }}>
                {candidate.overall_score.toFixed(1)}%
              </div>
            </div>
          )}

          <div className="profile-section">
            <h4>Skills</h4>
            <div className="skills-preview">
              {/* Show all skills or matched/missing if available */}
              {(candidate.matched_skills || candidate.skills || []).map((skill: string, idx: number) => (
                <span key={`skill-${idx}`} className="skill-tag">✓ {skill}</span>
              ))}
              
              {(candidate.missing_skills || []).map((skill: string, idx: number) => (
                <span key={`missing-${idx}`} className="skill-tag missing">✗ {skill}</span>
              ))}
              
              {!(candidate.matched_skills || candidate.skills) && !(candidate.missing_skills) && (
                <span className="no-skills">No skills recorded</span>
              )}
            </div>
          </div>
        </div>
        
        <div className="modal-footer">
          {candidate.file_url && (
            <button
              className="btn btn-primary"
              onClick={() => window.open(`${API_BASE_URL}/uploads/${candidate.file_url}`, '_blank')}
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
