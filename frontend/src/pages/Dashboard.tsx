import { useEffect } from 'react';
import { Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import Navbar from '../components/Navbar';
import JobsPage from './features/JobsPage';
import ResumesPage from './features/ResumesPage';
import MatchingPage from './features/MatchingPage';
import RankingPage from './features/RankingPage';
import PipelinePage from './features/PipelinePage';
import OverviewPage from './features/OverviewPage';
import EphemeralScorePage from './features/EphemeralScorePage';
import AnalyticsPage from './features/AnalyticsPage';
import CandidateProfilePage from './features/CandidateProfilePage';

type TabType = 'overview' | 'jobs' | 'resumes' | 'matching' | 'ranking' | 'pipeline' | 'quick-ats' | 'analytics' | 'candidate';

export default function Dashboard() {
  const location = useLocation();
  const navigate = useNavigate();
  
  const pathParts = location.pathname.split('/');
  const activeTab = pathParts[2] || 'overview';

  const tabs: { id: TabType; label: string }[] = [
    { id: 'overview', label: '🏠 Overview' },
    { id: 'jobs', label: '📋 Jobs' },
    { id: 'resumes', label: '📄 Resumes' },
    { id: 'matching', label: '🔍 Matching' },
    { id: 'ranking', label: '🏆 Ranking' },
    { id: 'pipeline', label: '📊 Pipeline' },
    { id: 'analytics', label: '📈 Analytics' },
    { id: 'quick-ats', label: '⚡ Quick ATS' },
  ];

  // Listen for tab switching events (for backwards compatibility with internal dispatches)
  useEffect(() => {
    const handleSwitchTab = (event: any) => {
      const newTab = event.detail as TabType;
      if (tabs.some((t) => t.id === newTab)) {
        navigate(`/dashboard/${newTab}`);
      }
    };

    window.addEventListener('switchTab', handleSwitchTab);
    return () => window.removeEventListener('switchTab', handleSwitchTab);
  }, [navigate]);

  return (
    <div className="dashboard">
      <Navbar />

      <div className="dashboard-container">
        {/* Only show tab navigation if not on a deep linked candidate page */}
        {activeTab !== 'candidate' && (
          <div className="responsive-tabs-navigation">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                className={`tab-button ${activeTab === tab.id ? 'active' : ''}`}
                onClick={() => navigate(`/dashboard/${tab.id}`)}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}

        <div className="tab-content">
          <Routes>
            <Route path="overview" element={<OverviewPage />} />
            <Route path="jobs" element={<JobsPage />} />
            <Route path="resumes" element={<ResumesPage />} />
            <Route path="matching" element={<MatchingPage />} />
            <Route path="ranking" element={<RankingPage />} />
            <Route path="pipeline" element={<PipelinePage />} />
            <Route path="analytics" element={<AnalyticsPage />} />
            <Route path="quick-ats" element={<EphemeralScorePage />} />
            <Route path="candidate/:id" element={<CandidateProfilePage />} />
            <Route path="*" element={<Navigate to="overview" replace />} />
          </Routes>
        </div>
      </div>
    </div>
  );
}