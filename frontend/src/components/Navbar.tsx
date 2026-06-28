import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useNavigate } from 'react-router-dom';
import { useEffect } from 'react';
import './Navbar.css';

export default function Navbar() {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  useEffect(() => {
    console.log('Navbar rendered, user:', user);
  }, []);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <nav className="navbar">
      <div className="navbar-container">
        <div className="navbar-brand">
          <h1>
            <span>✨ </span>
            <span className="brand-title-full">AI Resume Screener & Ranker</span>
            <span className="brand-title-short">AI Screener</span>
          </h1>
        </div>

        <div className="navbar-content">
          <span className="navbar-user">Hello, {user?.email || 'User'}</span>
          
          <button 
            onClick={toggleTheme} 
            className="btn btn-theme"
            title={`Switch to ${theme === 'light' ? 'Dark' : 'Light'} Mode`}
          >
            <span className="theme-emoji">{theme === 'light' ? '🌙' : '☀️'}</span>
            <span className="theme-text"> {theme === 'light' ? 'Dark' : 'Light'}</span>
          </button>
          
          <button onClick={handleLogout} className="btn btn-secondary">
            Logout
          </button>
        </div>
      </div>
    </nav>
  );
}