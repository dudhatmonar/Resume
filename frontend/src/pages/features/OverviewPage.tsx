import { useEffect, useMemo } from 'react';
import { useJobs } from '../../context/JobsContext';
import { useResumes } from '../../context/ResumesContext';
import { useAuth } from '../../context/AuthContext';

export default function OverviewPage() {
  const { jobs, fetchJobs } = useJobs();
  const { resumes, fetchResumes } = useResumes();
  const { user } = useAuth();

  useEffect(() => {
    fetchJobs();
    fetchResumes();
  }, []);

  const myJobs = useMemo(() => jobs.filter(j => !j.created_by || j.created_by === user?.email), [jobs, user]);

  const stats = useMemo(() => {
    let applications = 0;
    let shortlisted = 0;
    let interviews = 0;
    let selected = 0;

    if (user?.email) {
      const pipelineKeys = Object.keys(localStorage).filter(k => k.startsWith(`pipeline_${user.email}_`));
      
      pipelineKeys.forEach(key => {
        try {
          const data = JSON.parse(localStorage.getItem(key) || '{}');
          
          // Total applications (sum of all stages)
          Object.values(data).forEach((stageArr: any) => {
            if (Array.isArray(stageArr)) {
              applications += stageArr.length;
            }
          });

          // Specific stages
          if (Array.isArray(data['Shortlisted'])) shortlisted += data['Shortlisted'].length;
          if (Array.isArray(data['Interview'])) interviews += data['Interview'].length;
          if (Array.isArray(data['Selected'])) selected += data['Selected'].length;
        } catch (e) {}
      });
    }

    return {
      totalJobs: myJobs.length,
      totalCandidates: resumes.length,
      applications,
      shortlisted,
      interviews,
      selected
    };
  }, [myJobs, resumes, user]);

  const recentActivity = useMemo(() => {
    const activities: any[] = [];
    
    myJobs.forEach(j => {
      activities.push({
        id: `job-${j.id}`,
        type: 'job',
        icon: '📋',
        title: 'New Job Posted',
        description: j.title,
        date: j.created_at || new Date().toISOString(),
      });
    });

    resumes.forEach(r => {
      activities.push({
        id: `res-${r.id}`,
        type: 'resume',
        icon: '📄',
        title: 'Resume Uploaded',
        description: r.candidate_name || 'Unknown Candidate',
        date: r.created_at || new Date().toISOString(),
      });
    });

    return activities
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .slice(0, 15);
  }, [myJobs, resumes]);

  return (
    <div className="page-container overview-page" style={{ paddingBottom: '40px' }}>
      <div className="page-header" style={{ marginBottom: '30px' }}>
        <h2 style={{ fontSize: '28px', color: '#0f172a', fontWeight: '800' }}>👋 Welcome back{user?.email ? `, ${user.email.split('@')[0]}` : ''}!</h2>
        <p style={{ color: '#64748b', fontSize: '16px' }}>Here is what's happening with your hiring pipelines today.</p>
      </div>

      {/* Stats Grid */}
      <div className="responsive-grid-2" style={{ marginBottom: '40px' }}>
        
        <div style={cardStyle}>
          <div style={{ fontSize: '38px', marginRight: '16px' }}>📋</div>
          <div>
            <div style={labelStyle}>Jobs Created</div>
            <div style={{ fontSize: '32px', fontWeight: '800', color: '#1e293b' }}>{stats.totalJobs}</div>
          </div>
        </div>

        <div style={cardStyle}>
          <div style={{ fontSize: '38px', marginRight: '16px' }}>👥</div>
          <div>
            <div style={labelStyle}>Candidates</div>
            <div style={{ fontSize: '32px', fontWeight: '800', color: '#1e293b' }}>{stats.totalCandidates}</div>
          </div>
        </div>

        <div style={cardStyle}>
          <div style={{ fontSize: '38px', marginRight: '16px' }}>📥</div>
          <div>
            <div style={labelStyle}>Applications</div>
            <div style={{ fontSize: '32px', fontWeight: '800', color: '#1e293b' }}>{stats.applications}</div>
          </div>
        </div>

        <div style={cardStyle}>
          <div style={{ fontSize: '38px', marginRight: '16px' }}>⭐</div>
          <div>
            <div style={labelStyle}>Shortlisted</div>
            <div style={{ fontSize: '32px', fontWeight: '800', color: '#1e293b' }}>{stats.shortlisted}</div>
          </div>
        </div>

        <div style={cardStyle}>
          <div style={{ fontSize: '38px', marginRight: '16px' }}>💬</div>
          <div>
            <div style={labelStyle}>Interviews</div>
            <div style={{ fontSize: '32px', fontWeight: '800', color: '#1e293b' }}>{stats.interviews}</div>
          </div>
        </div>

        <div style={cardStyle}>
          <div style={{ fontSize: '38px', marginRight: '16px' }}>✅</div>
          <div>
            <div style={labelStyle}>Selected</div>
            <div style={{ fontSize: '32px', fontWeight: '800', color: '#1e293b' }}>{stats.selected}</div>
          </div>
        </div>

      </div>

      {/* Recent Activity Feed */}
      <div style={{ backgroundColor: 'white', borderRadius: '16px', border: '1px solid #e2e8f0', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)', overflow: 'hidden' }}>
        <div style={{ padding: '20px 24px', borderBottom: '1px solid #e2e8f0', backgroundColor: '#f8fafc' }}>
          <h3 style={{ margin: 0, fontSize: '18px', color: '#1e293b' }}>Recent Activity</h3>
        </div>
        
        <div style={{ padding: '0 24px' }}>
          {recentActivity.length > 0 ? (
            recentActivity.map((activity, index) => (
              <div 
                key={activity.id} 
                className="overview-activity-item"
                style={{ 
                  display: 'flex', 
                  alignItems: 'flex-start', 
                  padding: '20px', 
                  margin: '10px 0',
                  borderBottom: index !== recentActivity.length - 1 ? '1px solid #f1f5f9' : 'none' 
                }}
              >
                <div style={{ 
                  width: '54px', height: '54px', 
                  borderRadius: '16px', backgroundColor: 'white', 
                  boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', 
                  fontSize: '24px', marginRight: '20px' 
                }}>
                  {activity.icon}
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: '16px', fontWeight: '700', color: '#1e293b' }}>
                    {activity.title} <span style={{ fontWeight: '400', color: '#64748b' }}>- {activity.description}</span>
                  </div>
                  <div style={{ fontSize: '13px', color: '#94a3b8', marginTop: '6px', fontWeight: '500' }}>
                    {new Date(activity.date).toLocaleDateString()} at {new Date(activity.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </div>
                </div>
              </div>
            ))
          ) : (
            <div style={{ padding: '40px 0', textAlign: 'center', color: '#94a3b8' }}>
              No recent activity found.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// Inline Styles for the cards
const cardStyle = {
  backgroundColor: 'white',
  padding: '24px',
  borderRadius: '12px',
  border: '1px solid #e2e8f0',
  boxShadow: '0 1px 3px rgba(0,0,0,0.02)',
  display: 'flex',
  alignItems: 'center',
};

const labelStyle = {
  fontSize: '13px', 
  color: '#64748b', 
  fontWeight: 600, 
  textTransform: 'uppercase' as const
};
