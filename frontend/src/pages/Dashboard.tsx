import { useState, useEffect } from 'react';
import Navbar from '../components/Navbar';
import JobsPage from './features/JobsPage';
import ResumesPage from './features/ResumesPage';
import MatchingPage from './features/MatchingPage';
import RankingPage from './features/RankingPage';
import PipelinePage from './features/PipelinePage';

type TabType = 'jobs' | 'resumes' | 'matching' | 'ranking' | 'pipeline';

export default function Dashboard() {
  const [activeTab, setActiveTab] = useState<TabType>('jobs');

  const tabs: { id: TabType; label: string }[] = [
    { id: 'jobs', label: '📋 Jobs' },
    { id: 'resumes', label: '📄 Resumes' },
    { id: 'matching', label: '🔍 Matching' },
    { id: 'ranking', label: '🏆 Ranking' },
    { id: 'pipeline', label: '📊 Pipeline' },
  ];

  // Listen for tab switching events
  useEffect(() => {
    const handleSwitchTab = (event: any) => {
      const newTab = event.detail as TabType;
      if (tabs.some((t) => t.id === newTab)) {
        setActiveTab(newTab);
      }
    };

    window.addEventListener('switchTab', handleSwitchTab);
    return () => window.removeEventListener('switchTab', handleSwitchTab);
  }, []);

  const renderTabContent = () => {
    switch (activeTab) {
      case 'jobs':
        return <JobsPage />;
      case 'resumes':
        return <ResumesPage />;
      case 'matching':
        return <MatchingPage />;
      case 'ranking':
        return <RankingPage />;
      case 'pipeline':
        return <PipelinePage />;
      default:
        return <div>Select a tab</div>;
    }
  };

  return (
    <div className="dashboard">
      <Navbar />

      <div className="dashboard-container">
        <div className="tabs-navigation">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              className={`tab-button ${activeTab === tab.id ? 'active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="tab-content">{renderTabContent()}</div>
      </div>
    </div>
  );
}