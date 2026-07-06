import { useState, useEffect, useMemo } from 'react';
import { useJobs } from '../../context/JobsContext';
import Loading from '../../components/shared/Loading';
import ErrorMessage from '../../components/shared/ErrorMessage';
import ScoreBar from '../../components/shared/ScoreBar';
import Toast from '../../components/shared/Toast';
import CandidateProfileModal from '../../components/shared/CandidateProfileModal';
import type { ExtractedData } from '../../types';
import api, { API_BASE_URL, getResumeViewUrl } from '../../api/axios';

interface RankedCandidate {
  resume_id?: string;
  candidate_name: string;
  email?: string;
  phone?: string;
  overall_score: number;
  rank: number;
  matched_skills?: string[];
  missing_skills?: string[];
  file_url?: string;
}

interface CandidateWithScore extends ExtractedData {
  overall_score?: number;
  matched_skills?: string[];
  missing_skills?: string[];
}

export default function RankingPage() {
  const { jobs, fetchJobs } = useJobs();
  const [selectedJobId, setSelectedJobId] = useState('');
  const [candidates, setCandidates] = useState<CandidateWithScore[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showToast, setShowToast] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const [sortBy, setSortBy] = useState<'rank' | 'score'>('rank');
  const [profileModalCandidate, setProfileModalCandidate] = useState<any | null>(null);
  const [expandedMatchedSkills, setExpandedMatchedSkills] = useState<Record<string, boolean>>({});
  const [expandedMissingSkills, setExpandedMissingSkills] = useState<Record<string, boolean>>({});

  const [skillWeights, setSkillWeights] = useState<Record<string, number>>({});
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCandidatesForComparison, setSelectedCandidatesForComparison] = useState<RankedCandidate[]>([]);
  const [showComparisonModal, setShowComparisonModal] = useState(false);

  useEffect(() => {
    fetchJobs();
  }, []);

  const handleSelectJob = async (jobId: string) => {
    setError(null);
    setSelectedJobId(jobId);

    if (jobId) {
      try {
        setLoading(true);
        const response = await api.get(`/ranking/${jobId}`);
        const backendRankings = response.data || [];

        const saved = localStorage.getItem('candidates');
        const candidatesData: ExtractedData[] = saved ? JSON.parse(saved) : [];

        if (candidatesData.length === 0) {
          setError('No candidates uploaded yet');
          setCandidates([]);
          return;
        }

        const mapped = candidatesData.map(candidate => {
          const match = backendRankings.find((r: any) => r.resume_id === candidate.resume_id);
          if (match) {
            return {
              ...candidate,
              overall_score: match.match_score,
              matched_skills: match.matched_skills,
              missing_skills: match.missing_skills
            };
          }
          return candidate;
        });

        setCandidates(mapped);
        setToastMessage(`Loaded rankings from database`);
        setShowToast(true);
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : 'Failed to load rankings';
        setError(errorMsg);
        setToastMessage('Failed to load rankings');
        setShowToast(true);
      } finally {
        setLoading(false);
      }
    } else {
      setCandidates([]);
    }
  };

  useEffect(() => {
    if (selectedJobId) {
      const selectedJob = jobs.find((j) => j.id === selectedJobId);
      if (selectedJob) {
        const weights: Record<string, number> = {};
        (selectedJob.required_skills || []).forEach((skill) => {
          weights[skill.toLowerCase()] = 2; // Default: Good-to-Have (2)
        });
        setSkillWeights(weights);
      }
    } else {
      setSkillWeights({});
    }
    setSelectedCandidatesForComparison([]);
  }, [selectedJobId, jobs]);

  // Dynamically calculate match score based on weights or use backend scores
  const computedRankedCandidates = useMemo(() => {
    if (!selectedJobId) return [];
    const selectedJob = jobs.find((j) => j.id === selectedJobId);
    if (!selectedJob) return [];
    if (candidates.length === 0) return [];

    const calculated = candidates.map((candidate) => {
      // If overall_score is defined (retrieved from backend), use it directly
      if (candidate.overall_score !== undefined) {
        return {
          resume_id: candidate.resume_id,
          candidate_name: candidate.candidate_name,
          email: candidate.email,
          phone: candidate.phone,
          overall_score: candidate.overall_score,
          rank: 1,
          matched_skills: candidate.matched_skills || [],
          missing_skills: candidate.missing_skills || [],
          file_url: candidate.file_url
        };
      }

      // Fallback: Dynamically compute matched and missing skills using intelligent flexible matching
      const requiredSkills = selectedJob.required_skills || [];
      const candidateSkillsClean = (candidate.skills || []).map(s => s.trim().toLowerCase()).filter(Boolean);
      const candidateSkillsNoSpace = candidateSkillsClean.map(s => s.replace(/\s+/g, ''));

      const matchedSkills: string[] = [];
      const missingSkills: string[] = [];

      requiredSkills.forEach((reqSkill) => {
        if (!reqSkill) return;
        const reqLower = reqSkill.trim().toLowerCase();
        const reqNoSpace = reqLower.replace(/\s+/g, '');

        let found = false;
        
        // 1. Try exact or substring matches (e.g. "python" matches "python developer")
        for (const candSkill of candidateSkillsClean) {
          if (reqLower === candSkill || candSkill.includes(reqLower) || reqLower.includes(candSkill)) {
            found = true;
            break;
          }
        }

        // 2. Try space-agnostic matches as fallback (e.g. "java script" vs "javascript")
        if (!found) {
          for (const candNoSpace of candidateSkillsNoSpace) {
            if (reqNoSpace === candNoSpace || candNoSpace.includes(reqNoSpace) || reqNoSpace.includes(candNoSpace)) {
              found = true;
              break;
            }
          }
        }

        if (found) {
          matchedSkills.push(reqSkill);
        } else {
          missingSkills.push(reqSkill);
        }
      });

      // Compute simple overlap percentage for the fallback score
      const fallbackScore = requiredSkills.length > 0 ? (matchedSkills.length / requiredSkills.length) * 100 : 0;

      return {
        resume_id: candidate.resume_id,
        candidate_name: candidate.candidate_name,
        email: candidate.email,
        phone: candidate.phone,
        overall_score: fallbackScore,
        rank: 1,
        matched_skills: matchedSkills,
        missing_skills: missingSkills,
        file_url: candidate.file_url
      };
    });

    // Sort by score descending
    calculated.sort((a, b) => b.overall_score - a.overall_score);

    // Assign rank
    calculated.forEach((cand, idx) => {
      cand.rank = idx + 1;
    });

    return calculated;
  }, [selectedJobId, jobs, candidates]);

  // Apply sorting and filtering
  const sortedAndFilteredCandidates = useMemo(() => {
    let result = [...computedRankedCandidates];

    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      result = result.filter(
        (c) =>
          c.candidate_name.toLowerCase().includes(query) ||
          c.matched_skills?.some((s) => s.toLowerCase().includes(query))
      );
    }

    if (sortBy === 'score') {
      result.sort((a, b) => b.overall_score - a.overall_score);
    } else {
      result.sort((a, b) => a.rank - b.rank);
    }

    return result;
  }, [computedRankedCandidates, searchQuery, sortBy]);

  const selectedJob = jobs.find((j) => j.id === selectedJobId);

  // Top Metrics Dashboard Computations
  const dashboardStats = useMemo(() => {
    if (computedRankedCandidates.length === 0) {
      return { total: 0, avgScore: 0, topMatches: 0, strongMatches: 0, weightsCalibrated: false };
    }
    const total = computedRankedCandidates.length;
    const avgScore = computedRankedCandidates.reduce((sum, c) => sum + c.overall_score, 0) / total;
    const topMatches = computedRankedCandidates.filter(c => c.overall_score >= 80).length;
    const strongMatches = computedRankedCandidates.filter(c => c.overall_score >= 50 && c.overall_score < 80).length;
    const weightsCalibrated = Object.values(skillWeights).some(w => w !== 2);

    return { total, avgScore, topMatches, strongMatches, weightsCalibrated };
  }, [computedRankedCandidates, skillWeights]);

  const getRankBadge = (rank: number) => {
    if (rank === 1) return '🥇';
    if (rank === 2) return '🥈';
    if (rank === 3) return '🥉';
    return `#${rank}`;
  };

  const getScoreColor = (score: number) => {
    if (score >= 80) return '#10b981'; // green
    if (score >= 50) return '#f59e0b'; // yellow
    return '#ef4444'; // red
  };

  const getTierBadge = (score: number) => {
    if (score >= 80) {
      return (
        <span style={{ padding: '4px 8px', borderRadius: '20px', fontSize: '11px', fontWeight: '600', backgroundColor: '#def7ec', color: '#03543f', marginLeft: '10px' }}>
          ⭐ Top Match
        </span>
      );
    }
    if (score >= 50) {
      return (
        <span style={{ padding: '4px 8px', borderRadius: '20px', fontSize: '11px', fontWeight: '600', backgroundColor: '#fef3c7', color: '#92400e', marginLeft: '10px' }}>
          ⚡ Strong Match
        </span>
      );
    }
    return (
      <span style={{ padding: '4px 8px', borderRadius: '20px', fontSize: '11px', fontWeight: '600', backgroundColor: '#f3f4f6', color: '#374151', marginLeft: '10px' }}>
        Potential Match
      </span>
    );
  };

  const handleMoveToInterview = (candidate: RankedCandidate) => {
    try {
      const pipelineData = localStorage.getItem('pipeline');
      const pipeline = pipelineData ? JSON.parse(pipelineData) : { Applied: [], Interview: [], Offer: [], Rejected: [] };

      const pipelineCandidate = {
        resume_id: candidate.resume_id,
        candidate_name: candidate.candidate_name,
        email: candidate.email,
        phone: candidate.phone,
        skills: candidate.matched_skills,
        id: candidate.resume_id || `candidate-${Date.now()}`,
        status: 'Interview' as const,
        file_url: candidate.file_url
      };

      pipeline.Interview = pipeline.Interview || [];
      if (!pipeline.Interview.find((c: any) => c.resume_id === candidate.resume_id)) {
        pipeline.Interview.push(pipelineCandidate);
      }

      if (pipeline.Applied) {
        pipeline.Applied = pipeline.Applied.filter((c: any) => c.resume_id !== candidate.resume_id);
      }

      localStorage.setItem('pipeline', JSON.stringify(pipeline));
      setToastMessage(`${candidate.candidate_name} moved to Interview`);
      setShowToast(true);
      window.dispatchEvent(new CustomEvent('pipelineUpdated', { detail: pipeline }));
    } catch (err) {
      console.error('Error moving to interview:', err);
      setToastMessage('Failed to move candidate');
      setShowToast(true);
    }
  };

  const handleRejectCandidate = (candidate: RankedCandidate) => {
    try {
      const pipelineData = localStorage.getItem('pipeline');
      const pipeline = pipelineData ? JSON.parse(pipelineData) : { Applied: [], Interview: [], Offer: [], Rejected: [] };

      const pipelineCandidate = {
        resume_id: candidate.resume_id,
        candidate_name: candidate.candidate_name,
        email: candidate.email,
        phone: candidate.phone,
        skills: candidate.matched_skills,
        id: candidate.resume_id || `candidate-${Date.now()}`,
        status: 'Rejected' as const,
        file_url: candidate.file_url
      };

      pipeline.Rejected = pipeline.Rejected || [];
      if (!pipeline.Rejected.find((c: any) => c.resume_id === candidate.resume_id)) {
        pipeline.Rejected.push(pipelineCandidate);
      }

      if (pipeline.Applied) {
        pipeline.Applied = pipeline.Applied.filter((c: any) => c.resume_id !== candidate.resume_id);
      }
      if (pipeline.Interview) {
        pipeline.Interview = pipeline.Interview.filter((c: any) => c.resume_id !== candidate.resume_id);
      }

      localStorage.setItem('pipeline', JSON.stringify(pipeline));
      setToastMessage(`${candidate.candidate_name} rejected`);
      setShowToast(true);
      window.dispatchEvent(new CustomEvent('pipelineUpdated', { detail: pipeline }));
    } catch (err) {
      console.error('Error rejecting candidate:', err);
      setToastMessage('Failed to reject candidate');
      setShowToast(true);
    }
  };

  const handleViewProfile = (candidate: RankedCandidate) => {
    setProfileModalCandidate(candidate);
  };

  const fallbackCopy = (text: string) => {
    try {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.style.top = "0";
      textarea.style.left = "0";
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.focus();
      textarea.select();
      const successful = document.execCommand("copy");
      document.body.removeChild(textarea);
      if (successful) {
        setToastMessage("Report copied to clipboard! (Fallback)");
        setShowToast(true);
      } else {
        throw new Error("Copy command failed");
      }
    } catch (err) {
      console.error("Fallback copying failed:", err);
      alert("Could not automatically copy report. Please copy the text manually from console.");
    }
  };

  const handleExportReport = () => {
    if (!selectedJob) return;

    let report = `# Candidate Comparison Report for ${selectedJob.title}\n`;
    report += `Location: ${selectedJob.location}\n`;
    report += `Date Generated: ${new Date().toLocaleDateString()}\n\n`;

    report += `## Summary Dashboard\n\n`;
    report += `| Candidate Name | Match Score | Rank | Contact Info | File Link |\n`;
    report += `|---|---|---|---|---|\n`;
    selectedCandidatesForComparison.forEach((cand) => {
      const fileUrl = cand.file_url ? `[View Resume](${getResumeViewUrl(cand.file_url)})` : 'N/A';
      report += `| ${cand.candidate_name} | ${cand.overall_score.toFixed(1)}% | #${cand.rank} | ${cand.email || 'N/A'} | ${fileUrl} |\n`;
    });
    report += `\n`;

    report += `## Technical Requirements Alignment Matrix\n\n`;
    let headers = `| Skill / Requirement | Importance |`;
    let separator = `|---|---|`;
    selectedCandidatesForComparison.forEach((cand) => {
      headers += ` ${cand.candidate_name} |`;
      separator += `---|`;
    });
    report += headers + `\n` + separator + `\n`;

    (selectedJob.required_skills || []).forEach((skill) => {
      const skillLower = skill.toLowerCase();
      const weight = skillWeights[skillLower] || 2;
      const weightText = weight === 3 ? 'Must (3x)' : weight === 2 ? 'Good (2x)' : 'Nice (1x)';

      let row = `| ${skill} | ${weightText} |`;
      selectedCandidatesForComparison.forEach((cand) => {
        const hasSkill = cand.matched_skills?.some((s) => s.toLowerCase() === skillLower);
        row += ` ${hasSkill ? '✓ Matched' : '✗ Missing'} |`;
      });
      report += row + `\n`;
    });
    report += `\n`;

    report += `## AI Recruiter Probing Guidelines\n\n`;
    selectedCandidatesForComparison.forEach((cand) => {
      report += `### ${cand.candidate_name} (${cand.overall_score.toFixed(1)}% match)\n`;
      if (cand.missing_skills && cand.missing_skills.length > 0) {
        report += `*Probing Question*: "Given your skillset, how would you approach adapting to and delivering outcomes using ${cand.missing_skills.slice(0, 3).join(', ')} which are required for this ${selectedJob.title} role?"\n\n`;
      } else {
        report += `*Probing Question*: "You meet all technical specifications perfectly! Can you walk us through a time you led engineering efforts utilizing these core technologies?"\n\n`;
      }
    });

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(report)
        .then(() => {
          setToastMessage("Report Markdown copied to clipboard!");
          setShowToast(true);
        })
        .catch((err) => {
          console.error("Clipboard API failed, using fallback:", err);
          fallbackCopy(report);
        });
    } else {
      fallbackCopy(report);
    }
  };

  return (
    <div className="page-container" style={{ background: 'white', borderRadius: '16px', padding: '30px', border: '1px solid var(--border)' }}>
      <div className="page-header" style={{ borderBottom: '2px solid #f1f5f9', paddingBottom: '20px', marginBottom: '25px' }}>
        <div className='page-header-div'>
          <h2 style={{ fontSize: '28px', color: '#0f172a', fontWeight: '800' }}>🏆 Spec Candidate Ranking Cockpit</h2>
          <p style={{ color: '#64748b', fontSize: '14px', marginTop: '4px' }}>Analyze alignment, calibrate weights, and export comparative reports side-by-side.</p>
        </div>
      </div>

      {error && <ErrorMessage message={error} />}

      {/* Job Selector Controls */}
      <div className="ranking-controls" style={{ display: 'flex', flexWrap: 'wrap', gap: '20px', alignItems: 'center', marginBottom: '25px', backgroundColor: '#f8fafc', padding: '16px', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
        <div className="control-group" style={{ flex: '1 1 250px' }}>
          <label htmlFor="job-select" style={{ display: 'block', fontSize: '12px', fontWeight: '700', color: '#475569', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Target Position:</label>
          <select
            id="job-select"
            value={selectedJobId}
            onChange={(e) => handleSelectJob(e.target.value)}
            style={{ width: '100%', padding: '10px 14px', border: '1px solid #cbd5e1', borderRadius: '8px', fontSize: '14px', color: '#1e293b', outline: 'none', backgroundColor: 'white' }}
          >
            <option value="">Choose a job position...</option>
            {jobs.map((job) => (
              <option key={job.id} value={job.id}>
                {job.title} - {job.location}
              </option>
            ))}
          </select>
        </div>

        {selectedJobId && (
          <>
            <div className="control-group" style={{ flex: '1 1 150px' }}>
              <label htmlFor="sort-select" style={{ display: 'block', fontSize: '12px', fontWeight: '700', color: '#475569', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Sort Priority:</label>
              <select
                id="sort-select"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as 'rank' | 'score')}
                style={{ width: '100%', padding: '10px 14px', border: '1px solid #cbd5e1', borderRadius: '8px', fontSize: '14px', color: '#1e293b', outline: 'none', backgroundColor: 'white' }}
              >
                <option value="rank">Leaderboard Rank</option>
                <option value="score">Match Score (Highest First)</option>
              </select>
            </div>

            <div className="control-group" style={{ flex: '2 1 300px' }}>
              <label htmlFor="search-input" style={{ display: 'block', fontSize: '12px', fontWeight: '700', color: '#475569', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Filter Results:</label>
              <input
                id="search-input"
                type="text"
                placeholder="Search candidate name or matched skill..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={{ width: '100%', padding: '10px 14px', border: '1px solid #cbd5e1', borderRadius: '8px', outline: 'none', fontSize: '14px', backgroundColor: 'white' }}
              />
            </div>
          </>
        )}
      </div>

      {/* Top Metrics Dashboard */}
      {selectedJobId && !loading && computedRankedCandidates.length > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '15px', marginBottom: '25px' }}>
          <div style={{ background: 'linear-gradient(135deg, #eff6ff 0%, #dbeafe 100%)', border: '1px solid #bfdbfe', borderRadius: '12px', padding: '16px', display: 'flex', flexDirection: 'column', gap: '4px', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.03)' }}>
            <span style={{ fontSize: '11px', fontWeight: '700', color: '#1e40af', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Match Pool</span>
            <span style={{ fontSize: '28px', fontWeight: '800', color: '#1e3a8a' }}>{dashboardStats.total} Resumes</span>
            <span style={{ fontSize: '12px', color: '#3b82f6', fontWeight: '500' }}>Candidates analyzed</span>
          </div>
          <div style={{ background: 'linear-gradient(135deg, #f0fdf4 0%, #dcfce7 100%)', border: '1px solid #bbf7d0', borderRadius: '12px', padding: '16px', display: 'flex', flexDirection: 'column', gap: '4px', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.03)' }}>
            <span style={{ fontSize: '11px', fontWeight: '700', color: '#166534', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Average Score</span>
            <span style={{ fontSize: '28px', fontWeight: '800', color: '#14532d' }}>{dashboardStats.avgScore.toFixed(1)}%</span>
            <span style={{ fontSize: '12px', color: '#10b981', fontWeight: '500' }}>Overall pool match rate</span>
          </div>
          <div style={{ background: 'linear-gradient(135deg, #faf5ff 0%, #f3e8ff 100%)', border: '1px solid #e9d5ff', borderRadius: '12px', padding: '16px', display: 'flex', flexDirection: 'column', gap: '4px', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.03)' }}>
            <span style={{ fontSize: '11px', fontWeight: '700', color: '#6b21a8', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Top Candidates</span>
            <span style={{ fontSize: '28px', fontWeight: '800', color: '#581c87' }}>{dashboardStats.topMatches} 🔥</span>
            <span style={{ fontSize: '12px', color: '#9333ea', fontWeight: '500' }}>Score &ge; 80% (Ready)</span>
          </div>
          <div style={{ background: 'linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%)', border: '1px solid #fde68a', borderRadius: '12px', padding: '16px', display: 'flex', flexDirection: 'column', gap: '4px', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.03)' }}>
            <span style={{ fontSize: '11px', fontWeight: '700', color: '#92400e', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Weights Status</span>
            <span style={{ fontSize: '22px', fontWeight: '800', color: '#78350f', marginTop: '4px' }}>{dashboardStats.weightsCalibrated ? 'Tuned Custom' : 'Default Preset'}</span>
            <span style={{ fontSize: '12px', color: '#d97706', fontWeight: '500' }}>{dashboardStats.weightsCalibrated ? 'Calibrated to spec' : 'Equally distributed'}</span>
          </div>
        </div>
      )}

      {/* Selected Job & Interactive Weights pill-deck */}
      {selectedJob && (
        <div style={{ padding: '20px', backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', marginBottom: '25px' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '15px', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '1px solid #e2e8f0', paddingBottom: '15px', marginBottom: '15px' }}>
            <div>
              <h3 style={{ fontSize: '18px', color: '#0f172a', fontWeight: '800', margin: 0 }}>{selectedJob.title}</h3>
              <p style={{ fontSize: '13px', color: '#64748b', marginTop: '2px' }}>{selectedJob.location} • Min {selectedJob.experience_required} Years Exp Required</p>
            </div>
            <div style={{ backgroundColor: '#eff6ff', padding: '6px 12px', borderRadius: '8px', border: '1px solid #bfdbfe', fontSize: '12px', color: '#1e40af', fontWeight: '600' }}>
              ℹ Adjust weight metrics to update the match rankings dynamically.
            </div>
          </div>
          <div>
            <h4 style={{ fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.05em', color: '#475569', marginBottom: '12px', fontWeight: '700' }}>Calibrate Requirement Weights:</h4>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
              {(selectedJob.required_skills || []).map((skill) => {
                const skillLower = skill.toLowerCase();
                const weight = skillWeights[skillLower] || 2;
                return (
                  <div key={skill} style={{ display: 'flex', flexDirection: 'column', backgroundColor: 'white', border: '1px solid #cbd5e1', borderRadius: '10px', padding: '8px 12px', minWidth: '130px', boxShadow: '0 2px 4px rgba(0,0,0,0.02)' }}>
                    <span style={{ fontWeight: '700', fontSize: '13px', color: '#334155', marginBottom: '8px', textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>{skill}</span>
                    <div style={{ display: 'flex', gap: '4px' }}>
                      {[
                        { val: 3, label: 'Must', color: '#ef4444', bg: '#fef2f2', border: '#fee2e2', activeBg: '#ef4444' },
                        { val: 2, label: 'Good', color: '#f59e0b', bg: '#fffbeb', border: '#fef3c7', activeBg: '#f59e0b' },
                        { val: 1, label: 'Nice', color: '#3b82f6', bg: '#eff6ff', border: '#dbeafe', activeBg: '#3b82f6' }
                      ].map(opt => {
                        const isActive = weight === opt.val;
                        return (
                          <button
                            key={opt.val}
                            onClick={() => setSkillWeights(prev => ({ ...prev, [skillLower]: opt.val }))}
                            style={{
                              flex: 1,
                              padding: '3px 4px',
                              fontSize: '10px',
                              fontWeight: '800',
                              borderRadius: '5px',
                              border: `1px solid ${isActive ? opt.activeBg : opt.border}`,
                              backgroundColor: isActive ? opt.activeBg : opt.bg,
                              color: isActive ? '#ffffff' : opt.color,
                              cursor: 'pointer',
                              transition: 'all 0.15s ease'
                            }}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {loading && <Loading />}

      {/* Ranked Candidate List */}
      {sortedAndFilteredCandidates.length > 0 && !loading && (
        <div className="ranking-results">
          <div className="results-summary" style={{ display: 'flex', justifyContent: 'space-between', padding: '12px 16px', backgroundColor: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0', marginBottom: '15px' }}>
            <p style={{ color: '#475569', fontSize: '13px', fontWeight: '600' }}>Matched Candidate Pool: <strong>{sortedAndFilteredCandidates.length}</strong> Profiles found</p>
            <p style={{ color: '#64748b', fontSize: '13px' }}>Sorted: <strong>{sortBy === 'rank' ? 'Best Rank Match' : 'Absolute Score'}</strong></p>
          </div>

          <div className="ranking-list" style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
            {sortedAndFilteredCandidates.map((candidate, idx) => {
              const isSelected = selectedCandidatesForComparison.some(c => c.candidate_name === candidate.candidate_name);
              return (
                <div key={idx} className="ranking-card" style={{ border: isSelected ? '1px solid #bfdbfe' : '1px solid var(--border)', boxShadow: isSelected ? '0 8px 24px rgba(59, 130, 246, 0.08)' : '0 4px 12px rgba(0,0,0,0.02)' }}>
                  <div className="ranking-header" style={{ padding: '18px 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid #f1f5f9', background: isSelected ? 'linear-gradient(135deg, #f0f7ff 0%, #ffffff 100%)' : 'linear-gradient(135deg, #f8fafc 0%, #ffffff 100%)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '48px', height: '48px', backgroundColor: candidate.rank === 1 ? '#fef3c7' : candidate.rank === 2 ? '#f1f5f9' : candidate.rank === 3 ? '#ffedd5' : '#eff6ff', border: '1px solid #e2e8f0', borderRadius: '50%', fontWeight: '800', fontSize: '16px' }}>
                        {getRankBadge(candidate.rank)}
                      </div>

                      <div>
                        <div style={{ display: 'flex', alignItems: 'center' }}>
                          <h4 style={{ margin: 0, fontSize: '16px', fontWeight: '800', color: '#0f172a' }}>{candidate.candidate_name}</h4>
                          {getTierBadge(candidate.overall_score)}
                        </div>
                        <p style={{ margin: '2px 0 0 0', color: '#64748b', fontSize: '12px' }}>{candidate.email || 'No email provided'}</p>
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
                      <div style={{ borderLeft: '1px solid #e2e8f0', paddingLeft: '15px', textAlign: 'right' }}>
                        <div style={{ fontSize: '22px', fontWeight: '900', color: getScoreColor(candidate.overall_score) }}>
                          {candidate.overall_score.toFixed(1)}%
                        </div>
                        <div style={{ fontSize: '10px', fontWeight: '700', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Match Score</div>
                      </div>
                    </div>
                  </div>

                  <div className="ranking-body" style={{ padding: '18px 20px' }}>
                    <ScoreBar score={candidate.overall_score} showPercentage={false} />

                    <div className="form-grid-2col" style={{ marginTop: '15px' }}>
                      {/* Matched list */}
                      <div>
                        <h5 style={{ margin: '0 0 6px 0', fontSize: '12px', fontWeight: '700', color: '#166534' }}>✓ Matched Skills ({candidate.matched_skills?.length || 0})</h5>
                        <div className="skills-preview" style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                          {!expandedMatchedSkills[candidate.candidate_name] ? (
                            <>
                              {(candidate.matched_skills || []).slice(0, 5).map((skill, idx) => (
                                <span key={idx} style={{ fontSize: '11px', padding: '3px 8px', backgroundColor: '#dcfce7', border: '1px solid #bbf7d0', color: '#15803d', borderRadius: '12px', fontWeight: '600' }}>
                                  {skill}
                                </span>
                              ))}
                              {(candidate.matched_skills || []).length > 5 && (
                                <span
                                  style={{ cursor: 'pointer', fontSize: '11px', padding: '3px 8px', backgroundColor: '#f1f5f9', color: '#64748b', borderRadius: '12px', fontWeight: '700' }}
                                  onClick={() => setExpandedMatchedSkills(prev => ({ ...prev, [candidate.candidate_name]: true }))}
                                >
                                  +{(candidate.matched_skills?.length || 0) - 5} more
                                </span>
                              )}
                            </>
                          ) : (
                            <>
                              {(candidate.matched_skills || []).map((skill, idx) => (
                                <span key={idx} style={{ fontSize: '11px', padding: '3px 8px', backgroundColor: '#dcfce7', border: '1px solid #bbf7d0', color: '#15803d', borderRadius: '12px', fontWeight: '600' }}>
                                  {skill}
                                </span>
                              ))}
                              <span
                                style={{ cursor: 'pointer', fontSize: '11px', padding: '3px 8px', backgroundColor: '#e2e8f0', color: '#475569', borderRadius: '12px', fontWeight: '700' }}
                                onClick={() => setExpandedMatchedSkills(prev => ({ ...prev, [candidate.candidate_name]: false }))}
                              >
                                Show less
                              </span>
                            </>
                          )}
                        </div>
                      </div>

                      {/* Missing list */}
                      <div>
                        <h5 style={{ margin: '0 0 6px 0', fontSize: '12px', fontWeight: '700', color: '#991b1b' }}>✗ Missing Skills ({candidate.missing_skills?.length || 0})</h5>
                        <div className="skills-preview" style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                          {!expandedMissingSkills[candidate.candidate_name] ? (
                            <>
                              {(candidate.missing_skills || []).slice(0, 5).map((skill, idx) => (
                                <span key={idx} style={{ fontSize: '11px', padding: '3px 8px', backgroundColor: '#fee2e2', border: '1px solid #fecaca', color: '#c53030', borderRadius: '12px', fontWeight: '600' }}>
                                  {skill}
                                </span>
                              ))}
                              {(candidate.missing_skills || []).length > 5 && (
                                <span
                                  style={{ cursor: 'pointer', fontSize: '11px', padding: '3px 8px', backgroundColor: '#f1f5f9', color: '#64748b', borderRadius: '12px', fontWeight: '700' }}
                                  onClick={() => setExpandedMissingSkills(prev => ({ ...prev, [candidate.candidate_name]: true }))}
                                >
                                  +{(candidate.missing_skills?.length || 0) - 5} more
                                </span>
                              )}
                            </>
                          ) : (
                            <>
                              {(candidate.missing_skills || []).map((skill, idx) => (
                                <span key={idx} style={{ fontSize: '11px', padding: '3px 8px', backgroundColor: '#fee2e2', border: '1px solid #fecaca', color: '#c53030', borderRadius: '12px', fontWeight: '600' }}>
                                  {skill}
                                </span>
                              ))}
                              <span
                                style={{ cursor: 'pointer', fontSize: '11px', padding: '3px 8px', backgroundColor: '#e2e8f0', color: '#475569', borderRadius: '12px', fontWeight: '700' }}
                                onClick={() => setExpandedMissingSkills(prev => ({ ...prev, [candidate.candidate_name]: false }))}
                              >
                                Show less
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Card Actions Footer */}
                  <div className="ranking-footer responsive-flex-row" style={{ borderTop: '1px solid #f1f5f9', padding: '12px 20px', backgroundColor: '#fafafa' }}>
                    <div
                      onClick={() => {
                        const isChecked = selectedCandidatesForComparison.some(c => c.candidate_name === candidate.candidate_name);
                        if (!isChecked) {
                          if (selectedCandidatesForComparison.length >= 3) {
                            setToastMessage("You can compare up to 3 candidates at a time.");
                            setShowToast(true);
                            return;
                          }
                          setSelectedCandidatesForComparison([...selectedCandidatesForComparison, candidate]);
                        } else {
                          setSelectedCandidatesForComparison(selectedCandidatesForComparison.filter(c => c.candidate_name !== candidate.candidate_name));
                        }
                      }}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        fontSize: '13px',
                        cursor: 'pointer',
                        color: isSelected ? '#2563eb' : '#64748b',
                        fontWeight: isSelected ? '700' : '500',
                        backgroundColor: isSelected ? '#eff6ff' : 'transparent',
                        border: isSelected ? '1px solid #bfdbfe' : '1px solid transparent',
                        padding: '5px 12px',
                        borderRadius: '8px',
                        transition: 'all 0.2s ease'
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={isSelected}
                        readOnly
                        style={{ cursor: 'pointer' }}
                      />
                      Add to Comparison Panel
                    </div>

                    <div className="responsive-card-actions">
                      <button className="btn btn-sm btn-primary" onClick={() => handleViewProfile(candidate)} style={{ borderRadius: '6px' }}>View Profile</button>
                      <button className="btn btn-sm btn-secondary" onClick={() => handleMoveToInterview(candidate)} style={{ borderRadius: '6px', backgroundColor: '#0f766e' }}>Invite Interview</button>
                      <button className="btn btn-sm btn-danger" onClick={() => handleRejectCandidate(candidate)} style={{ borderRadius: '6px' }}>Reject</button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {sortedAndFilteredCandidates.length === 0 && !loading && selectedJobId && (
        <div className="empty-state" style={{ padding: '60px 20px', textAlign: 'center', border: '2px dashed #cbd5e1', borderRadius: '12px', marginTop: '20px' }}>
          <p style={{ fontSize: '18px', fontWeight: '700', color: '#475569' }}>No candidates found matching the query.</p>
          <p style={{ fontSize: '14px', color: '#64748b', marginTop: '4px' }}>Try adjusting your search criteria, weights calibrated, or uploading resumes in the Talent Pool.</p>
        </div>
      )}

      {!selectedJobId && !loading && (
        <div className="empty-state" style={{ padding: '80px 20px', textAlign: 'center', border: '2px dashed #cbd5e1', borderRadius: '12px' }}>
          <span style={{ fontSize: '48px' }}>🎯</span>
          <p style={{ fontSize: '18px', fontWeight: '700', color: '#475569', marginTop: '15px' }}>Position Selection Required</p>
          <p style={{ fontSize: '14px', color: '#64748b', marginTop: '4px' }}>Select an active job position from the dropdown menu to inspect ranks and matching matrices.</p>
        </div>
      )}

      {/* Floating Compare Action bar */}
      {selectedCandidatesForComparison.length > 0 && (
        <div className="responsive-floating-bar">
          <span style={{ fontSize: '14px', fontWeight: '500' }}>
            Selected <strong style={{ color: '#60a5fa' }}>{selectedCandidatesForComparison.length}</strong> / 3 Candidates
          </span>
          <div style={{ display: 'flex', gap: '10px' }}>
            <button
              onClick={() => setShowComparisonModal(true)}
              disabled={selectedCandidatesForComparison.length < 2}
              style={{
                backgroundColor: selectedCandidatesForComparison.length < 2 ? '#475569' : '#2563eb',
                color: 'white',
                border: 'none',
                borderRadius: '20px',
                padding: '6px 16px',
                cursor: selectedCandidatesForComparison.length < 2 ? 'not-allowed' : 'pointer',
                fontWeight: '700',
                fontSize: '12px',
                transition: 'all 0.2s'
              }}
              title={selectedCandidatesForComparison.length < 2 ? "Select at least 2 candidates to compare" : ""}
            >
              📊 Compare side-by-side
            </button>
            <button
              onClick={() => setSelectedCandidatesForComparison([])}
              style={{ background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer', fontSize: '12px', fontWeight: '600' }}
            >
              Clear Selection
            </button>
          </div>
        </div>
      )}

      {/* Alignment Matrix Comparison Modal */}
      {showComparisonModal && selectedJob && (
        <div className="modal-overlay" onClick={() => setShowComparisonModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ width: '95%', maxWidth: '900px', padding: '0', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>

            {/* Modal Header */}
            <div className="modal-header" style={{ padding: '20px 24px', borderBottom: '1px solid #e2e8f0', backgroundColor: '#f8fafc', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h2 style={{ fontSize: '20px', fontWeight: '800', color: '#0f172a', margin: '0' }}>📋 Spec Requirements Alignment Matrix</h2>
                <p style={{ margin: '2px 0 0 0', fontSize: '12px', color: '#64748b' }}>Side-by-side comparison of candidate core skill matching details.</p>
              </div>
              <button className="modal-close" onClick={() => setShowComparisonModal(false)} style={{ background: 'none', border: 'none', fontSize: '28px', cursor: 'pointer', color: '#94a3b8' }}>&times;</button>
            </div>

            {/* Modal Body with matrix table */}
            <div className="modal-body" style={{ padding: '24px', overflowY: 'auto', flex: 1, maxHeight: '60vh' }}>
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', border: '1px solid #e2e8f0', borderRadius: '8px', overflow: 'hidden' }}>
                  <thead>
                    <tr style={{ backgroundColor: '#f1f5f9' }}>
                      <th style={{ padding: '12px 16px', textAlign: 'left', fontSize: '11px', fontWeight: '800', color: '#475569', borderBottom: '2px solid #e2e8f0', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Skill Requirement</th>
                      <th style={{ padding: '12px 16px', textAlign: 'center', fontSize: '11px', fontWeight: '800', color: '#475569', borderBottom: '2px solid #e2e8f0', textTransform: 'uppercase', letterSpacing: '0.05em', width: '110px' }}>Calibrated Weight</th>
                      {selectedCandidatesForComparison.map((cand) => (
                        <th key={cand.candidate_name} style={{ padding: '12px 16px', textAlign: 'center', fontSize: '11px', fontWeight: '800', color: '#475569', borderBottom: '2px solid #e2e8f0', textTransform: 'uppercase', letterSpacing: '0.05em', borderLeft: '1px solid #e2e8f0' }}>
                          <div style={{ color: '#0f172a', fontWeight: '800', fontSize: '13px' }}>{cand.candidate_name}</div>
                          <div style={{ fontSize: '14px', fontWeight: '900', color: getScoreColor(cand.overall_score), marginTop: '4px' }}>
                            {cand.overall_score.toFixed(1)}% <span style={{ fontSize: '11px', fontWeight: 'normal', color: '#475569' }}>({getRankBadge(cand.rank)})</span>
                          </div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {(selectedJob.required_skills || []).map((skill, rowIdx) => {
                      const skillLower = skill.toLowerCase();
                      const weight = skillWeights[skillLower] || 2;
                      const weightText = weight === 3 ? 'Must (3x)' : weight === 2 ? 'Good (2x)' : 'Nice (1x)';
                      const weightColor = weight === 3 ? '#ef4444' : weight === 2 ? '#f59e0b' : '#3b82f6';
                      const weightBg = weight === 3 ? '#fef2f2' : weight === 2 ? '#fffbeb' : '#eff6ff';

                      return (
                        <tr key={skill} style={{ borderBottom: '1px solid #e2e8f0', backgroundColor: rowIdx % 2 === 0 ? 'white' : '#f8fafc' }}>
                          <td style={{ padding: '12px 16px', fontSize: '13px', fontWeight: '700', color: '#334155' }}>
                            {skill}
                          </td>
                          <td style={{ padding: '12px 16px', textAlign: 'center' }}>
                            <span style={{ display: 'inline-block', padding: '3px 8px', borderRadius: '12px', fontSize: '10px', fontWeight: '800', backgroundColor: weightBg, color: weightColor, border: `1px solid ${weightColor}40` }}>
                              {weightText}
                            </span>
                          </td>
                          {selectedCandidatesForComparison.map((cand) => {
                            const hasSkill = cand.matched_skills?.some((s) => s.toLowerCase() === skillLower);
                            return (
                              <td key={cand.candidate_name} style={{ padding: '12px 16px', textAlign: 'center', borderLeft: '1px solid #e2e8f0' }}>
                                {hasSkill ? (
                                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', color: '#16a34a', fontWeight: '700', fontSize: '12px' }}>
                                    <span style={{ fontSize: '15px' }}>✓</span> Matched
                                  </div>
                                ) : (
                                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', color: '#dc2626', fontWeight: '700', fontSize: '12px' }}>
                                    <span style={{ fontSize: '15px' }}>✗</span> Missing
                                  </div>
                                )}
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}

                    {/* Overall Summary Details Row */}
                    <tr style={{ borderTop: '2px solid #cbd5e1', backgroundColor: '#f8fafc' }}>
                      <td style={{ padding: '16px', fontSize: '12px', fontWeight: '800', color: '#475569', textTransform: 'uppercase' }}>Contact Details</td>
                      <td style={{ padding: '16px' }}></td>
                      {selectedCandidatesForComparison.map((cand) => (
                        <td key={cand.candidate_name} style={{ padding: '16px', textAlign: 'center', borderLeft: '1px solid #e2e8f0', fontSize: '12px', color: '#475569' }}>
                          <div>{cand.email || 'N/A'}</div>
                          <div style={{ marginTop: '2px', color: '#94a3b8' }}>{cand.phone || 'N/A'}</div>
                        </td>
                      ))}
                    </tr>

                    {/* Operational Row */}
                    <tr style={{ backgroundColor: '#f1f5f9' }}>
                      <td style={{ padding: '16px', fontSize: '12px', fontWeight: '800', color: '#475569', textTransform: 'uppercase' }}>Cockpit Actions</td>
                      <td style={{ padding: '16px' }}></td>
                      {selectedCandidatesForComparison.map((cand) => (
                        <td key={cand.candidate_name} style={{ padding: '16px', textAlign: 'center', borderLeft: '1px solid #e2e8f0' }}>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxWidth: '160px', margin: '0 auto' }}>
                            {cand.file_url && (
                              <button
                                className="btn btn-sm btn-primary"
                                onClick={() => window.open(getResumeViewUrl(cand.file_url), '_blank')}
                                style={{ fontSize: '11px', padding: '6px', borderRadius: '6px' }}
                              >
                                📄 View Resume
                              </button>
                            )}
                            <button
                              className="btn btn-sm"
                              onClick={() => {
                                handleMoveToInterview(cand);
                                setShowComparisonModal(false);
                              }}
                              style={{ fontSize: '11px', padding: '6px', borderRadius: '6px', backgroundColor: '#0f766e', color: 'white' }}
                            >
                              🤝 Invite Interview
                            </button>
                            <button
                              className="btn btn-sm btn-danger"
                              onClick={() => {
                                handleRejectCandidate(cand);
                                setShowComparisonModal(false);
                              }}
                              style={{ fontSize: '11px', padding: '6px', borderRadius: '6px' }}
                            >
                              ✗ Reject Profile
                            </button>
                          </div>
                        </td>
                      ))}
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="modal-footer" style={{ padding: '16px 24px', borderTop: '1px solid #e2e8f0', backgroundColor: '#f8fafc', display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
              <button
                className="btn btn-secondary"
                onClick={handleExportReport}
                style={{ marginRight: 'auto', backgroundColor: '#3b82f6', color: 'white', display: 'inline-flex', alignItems: 'center', gap: '6px', borderRadius: '6px' }}
              >
                📋 Export Comparison Report (MD)
              </button>
              <button className="btn btn-secondary" onClick={() => setShowComparisonModal(false)} style={{ borderRadius: '6px' }}>Close Window</button>
            </div>
          </div>
        </div>
      )}

      {showToast && <Toast message={toastMessage} type="info" onClose={() => setShowToast(false)} />}

      <CandidateProfileModal
        isOpen={!!profileModalCandidate}
        onClose={() => setProfileModalCandidate(null)}
        candidate={profileModalCandidate}
      />
    </div>
  );
}
