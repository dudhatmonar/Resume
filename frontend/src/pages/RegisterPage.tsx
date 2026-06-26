import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import ErrorMessage from '../components/shared/ErrorMessage';
import './Auth.css';

export default function RegisterPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  
  const [isEmailDirty, setIsEmailDirty] = useState(false);
  const [isFormSubmitted, setIsFormSubmitted] = useState(false);

  const { register, loading, error, isAuthenticated, clearError } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (isAuthenticated) {
      navigate('/dashboard');
    }
  }, [isAuthenticated, navigate]);

  // Clean errors when mounting
  useEffect(() => {
    clearError();
  }, []);

  // Validation conditions
  const isNameValid = name.length >= 2;
  const isEmailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  const hasMinLength = password.length >= 8;
  const hasUppercase = /[A-Z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const hasSpecialChar = /[^a-zA-Z0-9]/.test(password);
  const doPasswordsMatch = password === confirmPassword && confirmPassword !== '';

  // Password strength logic (out of 4 criteria)
  const strengthScore = [hasMinLength, hasUppercase, hasNumber, hasSpecialChar].filter(Boolean).length;
  
  const getStrengthText = () => {
    if (!password) return { text: 'Enter password', color: '#64748b' };
    if (strengthScore <= 1) return { text: 'Weak Password ⚠️', color: '#ef4444' };
    if (strengthScore <= 3) return { text: 'Medium Password ⚡', color: '#f59e0b' };
    return { text: 'Strong Password 🔥', color: '#10b981' };
  };

  const isFormValid = isNameValid && isEmailValid && strengthScore === 4 && doPasswordsMatch;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearError();
    setIsFormSubmitted(true);

    if (!isFormValid) {
      return;
    }

    try {
      await register(name, email, password);
      alert('Registration successful! Please login.');
      navigate('/login');
    } catch (err) {
      // Error is set in context
    }
  };

  const strengthDetails = getStrengthText();

  return (
    <div className="auth-page">
      <div className="auth-container" style={{ maxWidth: '480px' }}>
        <h1>Resume ATS</h1>
        <h2>Create Account</h2>

        {error && <ErrorMessage message={error} />}

        <form onSubmit={handleSubmit} className="auth-form">
          {/* Full Name */}
          <div className="form-group">
            <label htmlFor="name">Full Name</label>
            <input
              id="name"
              type="text"
              placeholder="John Doe"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={isFormSubmitted && !isNameValid ? 'invalid' : ''}
              required
            />
          </div>

          {/* Email */}
          <div className="form-group">
            <label htmlFor="email">Email Address</label>
            <input
              id="email"
              type="email"
              placeholder="name@company.com"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setIsEmailDirty(true);
              }}
              className={isEmailDirty ? (isEmailValid ? 'valid' : 'invalid') : ''}
              required
            />
          </div>

          {/* Password with Strength bar */}
          <div className="form-group">
            <label htmlFor="password">Password</label>
            <div style={{ position: 'relative', width: '100%' }}>
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                style={{ paddingRight: '60px' }}
                required
              />
              <button
                type="button"
                className="password-toggle-btn"
                onClick={() => setShowPassword(!showPassword)}
                tabIndex={-1}
              >
                {showPassword ? '🙈 Hide' : '👁️ Show'}
              </button>
            </div>
            
            {/* Strength Bar segments */}
            <div className="password-strength-container">
              <div className="password-strength-bar">
                <div 
                  className="password-strength-segment" 
                  style={{ backgroundColor: password ? (strengthScore >= 1 ? '#ef4444' : '#cbd5e1') : '#e2e8f0' }}
                />
                <div 
                  className="password-strength-segment" 
                  style={{ backgroundColor: password ? (strengthScore >= 2 ? '#f59e0b' : '#cbd5e1') : '#e2e8f0' }}
                />
                <div 
                  className="password-strength-segment" 
                  style={{ backgroundColor: password ? (strengthScore >= 4 ? '#10b981' : '#cbd5e1') : '#e2e8f0' }}
                />
              </div>
              <span className="password-strength-text" style={{ color: strengthDetails.color }}>
                {strengthDetails.text}
              </span>
            </div>
          </div>

          {/* Confirm Password */}
          <div className="form-group" style={{ position: 'relative' }}>
            <label htmlFor="confirmPassword">Confirm Password</label>
            <input
              id="confirmPassword"
              type={showConfirmPassword ? 'text' : 'password'}
              placeholder="••••••••"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className={confirmPassword ? (doPasswordsMatch ? 'valid' : 'invalid') : ''}
              style={{ paddingRight: '60px' }}
              required
            />
            <button
              type="button"
              className="password-toggle-btn"
              onClick={() => setShowConfirmPassword(!showConfirmPassword)}
              tabIndex={-1}
            >
              {showConfirmPassword ? '🙈 Hide' : '👁️ Show'}
            </button>
          </div>

          {/* Interactive validation checklist card */}
          <div className="validation-checklist">
            <div className={`validation-item ${hasMinLength ? 'valid' : ''}`}>
              <span className="validation-icon">{hasMinLength ? '✓' : '•'}</span>
              <span>Minimum 8 characters</span>
            </div>
            <div className={`validation-item ${hasUppercase ? 'valid' : ''}`}>
              <span className="validation-icon">{hasUppercase ? '✓' : '•'}</span>
              <span>Contains one uppercase letter</span>
            </div>
            <div className={`validation-item ${hasNumber ? 'valid' : ''}`}>
              <span className="validation-icon">{hasNumber ? '✓' : '•'}</span>
              <span>Contains one number</span>
            </div>
            <div className={`validation-item ${hasSpecialChar ? 'valid' : ''}`}>
              <span className="validation-icon">{hasSpecialChar ? '✓' : '•'}</span>
              <span>Contains one special character</span>
            </div>
            <div className={`validation-item ${doPasswordsMatch ? 'valid' : ''}`}>
              <span className="validation-icon">{doPasswordsMatch ? '✓' : '•'}</span>
              <span>Passwords match</span>
            </div>
          </div>

          <button 
            type="submit" 
            className="auth-submit-btn" 
            disabled={loading || !isFormValid}
            style={{ marginTop: '5px' }}
          >
            {loading ? (
              <>
                <svg className="spinner-svg" viewBox="0 0 24 24">
                  <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" strokeDasharray="30" strokeDashoffset="10" fill="none"></circle>
                </svg>
                Creating Account...
              </>
            ) : (
              'Register Account'
            )}
          </button>
        </form>

        <p className="auth-footer">
          Already have a corporate account? <a href="/login">Login here</a>
        </p>
      </div>
    </div>
  );
}
