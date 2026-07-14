import { useState, useEffect, useMemo } from 'react';
import { useJobs } from '../../context/JobsContext';
import { useResumes } from '../../context/ResumesContext';
import { useAuth } from '../../context/AuthContext';
import api from '../../api/axios';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, LineChart, Line
} from 'recharts';

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4', '#f43f5e'];

export default function AnalyticsPage() {
  const { jobs, fetchJobs } = useJobs();
  const { resumes, fetchResumes } = useResumes();
  const { user } = useAuth();
  
  const [selectedJobId, setSelectedJobId] = useState<string>('ALL');
  const [funnelData, setFunnelData] = useState<any[]>([]);
  const [avgScore, setAvgScore] = useState<number>(0);
  const [loading, setLoading] = useState(false);

  // Initialize data
  useEffect(() => {
    fetchJobs();
    fetchResumes();
  }, []);

  const myJobs = useMemo(() => jobs.filter(j => !j.created_by || j.created_by === user?.email), [jobs, user]);

  // Compute Funnel
  useEffect(() => {
    if (!user?.email) return;
    
    let pipelineKeys = Object.keys(localStorage).filter(k => k.startsWith(`pipeline_${user.email}_`));
    if (selectedJobId !== 'ALL') {
      pipelineKeys = pipelineKeys.filter(k => k === `pipeline_${user.email}_${selectedJobId}`);
    }

    const funnelCounts = {
      Applied: 0,
      Screening: 0,
      Shortlisted: 0,
      Interview: 0,
      Selected: 0
    };

    pipelineKeys.forEach(key => {
      try {
        const data = JSON.parse(localStorage.getItem(key) || '{}');
        Object.keys(funnelCounts).forEach(stage => {
          if (data[stage]) {
            funnelCounts[stage as keyof typeof funnelCounts] += data[stage].length;
          }
        });
      } catch (e) {}
    });

    setFunnelData([
      { stage: 'Applied', count: funnelCounts.Applied },
      { stage: 'Screening', count: funnelCounts.Screening },
      { stage: 'Shortlisted', count: funnelCounts.Shortlisted },
      { stage: 'Interview', count: funnelCounts.Interview },
      { stage: 'Selected', count: funnelCounts.Selected }
    ]);
  }, [user, selectedJobId]);

  // Skill Demand
  const skillDemandData = useMemo(() => {
    const counts: Record<string, number> = {};
    const jobsToAnalyze = selectedJobId === 'ALL' ? myJobs : myJobs.filter(j => j.id === selectedJobId);
    
    jobsToAnalyze.forEach(job => {
      (job.required_skills || []).forEach(skill => {
        const s = skill.toLowerCase();
        counts[s] = (counts[s] || 0) + 1;
      });
    });

    return Object.entries(counts)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 6);
  }, [myJobs, selectedJobId]);

  // Missing Skills
  const missingSkillsData = useMemo(() => {
    if (selectedJobId === 'ALL') return [];
    const job = myJobs.find(j => j.id === selectedJobId);
    if (!job) return [];
    
    const required = job.required_skills || [];
    const missingCounts: Record<string, number> = {};
    
    const pipelineKeys = Object.keys(localStorage).filter(k => k === `pipeline_${user?.email}_${selectedJobId}`);
    let appliedCandidates: any[] = [];
    if (pipelineKeys.length > 0) {
      try {
        const data = JSON.parse(localStorage.getItem(pipelineKeys[0]) || '{}');
        appliedCandidates = Object.values(data).flat();
      } catch (e) {}
    }

    if (appliedCandidates.length === 0) return [];

    required.forEach(reqSkill => {
      const s = reqSkill.toLowerCase();
      let missingCount = 0;
      appliedCandidates.forEach(c => {
        const hasSkill = c.skills && c.skills.some((cs: string) => cs.toLowerCase() === s);
        if (!hasSkill) missingCount++;
      });
      missingCounts[reqSkill] = missingCount;
    });

    return Object.entries(missingCounts)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 5);
  }, [myJobs, selectedJobId, user]);

  // Top Universities
  const uniData = useMemo(() => {
    const counts: Record<string, number> = {};
    resumes.forEach((r: any) => {
      if (r.education) {
        const lower = r.education.toLowerCase();
        let uni = null;
        if (lower.includes('university of')) {
          const match = r.education.match(/University of [A-Za-z ]+/i);
          if (match) uni = match[0].trim();
        } else if (lower.includes('university') || lower.includes('institute') || lower.includes('college')) {
          const match = r.education.match(/([A-Z][a-z]+ )+(University|Institute|College)/);
          if (match) uni = match[0].trim();
        }
        if (uni) counts[uni] = (counts[uni] || 0) + 1;
      }
    });
    
    return Object.entries(counts)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 5);
  }, [resumes]);

  // Fetch Avg Score
  useEffect(() => {
    if (selectedJobId !== 'ALL') {
      setLoading(true);
      api.get(`/ranking/${selectedJobId}`)
        .then(res => {
          const candidates = Array.isArray(res.data) ? res.data : [];
          if (candidates.length > 0) {
            const sum = candidates.reduce((acc: number, c: any) => acc + (c.match_score || 0), 0);
            setAvgScore(Math.round(sum / candidates.length));
          } else {
            setAvgScore(0);
          }
        })
        .catch(() => setAvgScore(0))
        .finally(() => setLoading(false));
    } else {
      setAvgScore(0);
    }
  }, [selectedJobId]);

  const totalCandidates = funnelData.reduce((acc, f) => acc + f.count, 0);
  const totalSelected = funnelData.find(f => f.stage === 'Selected')?.count || 0;
  const selectionRatio = totalCandidates > 0 ? ((totalSelected / totalCandidates) * 100).toFixed(1) : '0.0';

  return (
    <div className="page-container analytics-page" style={{ paddingBottom: '40px' }}>
      <div className="page-header responsive-header" style={{ marginBottom: '25px' }}>
        <div className='page-header-div'>
          <h2>📈 Recruitment Analytics</h2>
          <p>Gain insights into your hiring funnel and candidate pool</p>
        </div>
        
        <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
          <label style={{ fontSize: '13px', fontWeight: '600', color: '#475569' }}>Filter by Job:</label>
          <select
            className="input-field"
            value={selectedJobId}
            onChange={(e) => setSelectedJobId(e.target.value)}
            style={{ width: '250px', padding: '8px 12px' }}
          >
            <option value="ALL">All Jobs Overview</option>
            {myJobs.map(job => (
              <option key={job.id} value={job.id}>{job.title}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Top Metrics Row */}
      <div className="responsive-grid-2" style={{ marginBottom: '30px' }}>
        <div style={{ backgroundColor: 'white', border: '1px solid #e2e8f0', padding: '20px', borderRadius: '12px', boxShadow: '0 1px 3px rgba(0,0,0,0.02)' }}>
          <div style={{ fontSize: '13px', color: '#64748b', fontWeight: '600', textTransform: 'uppercase' }}>Total Applications</div>
          <div style={{ fontSize: '32px', fontWeight: '800', color: '#1e293b', marginTop: '8px' }}>{totalCandidates}</div>
        </div>
        <div style={{ backgroundColor: 'white', border: '1px solid #e2e8f0', padding: '20px', borderRadius: '12px', boxShadow: '0 1px 3px rgba(0,0,0,0.02)' }}>
          <div style={{ fontSize: '13px', color: '#64748b', fontWeight: '600', textTransform: 'uppercase' }}>Selection Ratio</div>
          <div style={{ fontSize: '32px', fontWeight: '800', color: '#10b981', marginTop: '8px' }}>{selectionRatio}%</div>
        </div>
        <div style={{ backgroundColor: 'white', border: '1px solid #e2e8f0', padding: '20px', borderRadius: '12px', boxShadow: '0 1px 3px rgba(0,0,0,0.02)' }}>
          <div style={{ fontSize: '13px', color: '#64748b', fontWeight: '600', textTransform: 'uppercase' }}>Avg Match Score</div>
          <div style={{ fontSize: '32px', fontWeight: '800', color: '#3b82f6', marginTop: '8px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            {selectedJobId === 'ALL' ? 'N/A' : (loading ? '...' : `${avgScore}%`)}
            {selectedJobId === 'ALL' && <span style={{ fontSize: '12px', color: '#94a3b8', fontWeight: 'normal' }}>(Select a Job)</span>}
          </div>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="responsive-grid-2">
        
        {/* Hiring Funnel (Bar Chart) */}
        <div style={{ backgroundColor: 'white', border: '1px solid #e2e8f0', padding: '20px', borderRadius: '12px', boxShadow: '0 1px 3px rgba(0,0,0,0.02)' }}>
          <h3 style={{ fontSize: '16px', marginTop: 0, marginBottom: '20px', color: '#1e293b' }}>Hiring Funnel</h3>
          <div style={{ height: '300px', width: '100%' }}>
            <ResponsiveContainer>
              <BarChart data={funnelData} layout="vertical" margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
                <XAxis type="number" />
                <YAxis dataKey="stage" type="category" width={80} tick={{ fontSize: 12, fill: '#64748b' }} />
                <Tooltip cursor={{ fill: '#f8fafc' }} contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)' }} />
                <Bar dataKey="count" fill="#3b82f6" radius={[0, 4, 4, 0]}>
                  {funnelData.map((_entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Skill Demand (Pie Chart) */}
        <div style={{ backgroundColor: 'white', border: '1px solid #e2e8f0', padding: '20px', borderRadius: '12px', boxShadow: '0 1px 3px rgba(0,0,0,0.02)' }}>
          <h3 style={{ fontSize: '16px', marginTop: 0, marginBottom: '20px', color: '#1e293b' }}>Skill Demand</h3>
          <div style={{ height: '300px', width: '100%' }}>
            {skillDemandData.length > 0 ? (
              <ResponsiveContainer>
                <PieChart>
                  <Pie
                    data={skillDemandData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={100}
                    paddingAngle={2}
                    dataKey="value"
                    label={({ name, percent }) => `${name} ${((percent || 0) * 100).toFixed(0)}%`}
                    labelLine={false}
                  >
                    {skillDemandData.map((_entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)' }} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#94a3b8' }}>No skill data available</div>
            )}
          </div>
        </div>

        {/* Missing Skills (Bar Chart) - Only show if a job is selected */}
        {selectedJobId !== 'ALL' && (
          <div style={{ backgroundColor: 'white', border: '1px solid #e2e8f0', padding: '20px', borderRadius: '12px', boxShadow: '0 1px 3px rgba(0,0,0,0.02)' }}>
            <h3 style={{ fontSize: '16px', marginTop: 0, marginBottom: '20px', color: '#1e293b' }}>Most Missing Skills (Gap Analysis)</h3>
            <div style={{ height: '300px', width: '100%' }}>
              {missingSkillsData.length > 0 ? (
                <ResponsiveContainer>
                  <BarChart data={missingSkillsData} margin={{ top: 20, right: 30, left: 0, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#64748b' }} />
                    <YAxis allowDecimals={false} />
                    <Tooltip cursor={{ fill: '#fef2f2' }} contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)' }} />
                    <Bar dataKey="value" name="Candidates Missing Skill" fill="#ef4444" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#94a3b8' }}>No missing skills data</div>
              )}
            </div>
          </div>
        )}

        {/* Top Universities (Line/Composed Chart) */}
        <div style={{ backgroundColor: 'white', border: '1px solid #e2e8f0', padding: '20px', borderRadius: '12px', boxShadow: '0 1px 3px rgba(0,0,0,0.02)', gridColumn: selectedJobId === 'ALL' ? 'span 2' : 'auto' }}>
          <h3 style={{ fontSize: '16px', marginTop: 0, marginBottom: '20px', color: '#1e293b' }}>Top Sourced Universities</h3>
          <div style={{ height: '300px', width: '100%' }}>
            {uniData.length > 0 ? (
              <ResponsiveContainer>
                <LineChart data={uniData} margin={{ top: 20, right: 30, left: 20, bottom: 25 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis 
                    dataKey="name" 
                    tick={{ fontSize: 11, fill: '#64748b' }} 
                    angle={-25} 
                    textAnchor="end"
                    height={50}
                  />
                  <YAxis allowDecimals={false} />
                  <Tooltip contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)' }} />
                  <Line type="monotone" dataKey="value" name="Candidates" stroke="#8b5cf6" strokeWidth={3} activeDot={{ r: 8 }} />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#94a3b8' }}>No university data extracted</div>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
