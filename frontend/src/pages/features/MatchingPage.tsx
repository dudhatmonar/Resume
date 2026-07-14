import { useState, useEffect, useMemo } from 'react';
import { useJobs } from '../../context/JobsContext';
import { useAuth } from '../../context/AuthContext';
import { useMatching, useATS } from '../../context/MatchingContext';
import { useResumes } from '../../context/ResumesContext';
import ErrorMessage from '../../components/shared/ErrorMessage';
import ScoreBar from '../../components/shared/ScoreBar';
import Toast from '../../components/shared/Toast';
import CandidateProfileModal from '../../components/shared/CandidateProfileModal';
import type { ExtractedData, MatchResult } from '../../types';
import { getResumeViewUrl } from '../../api/axios';

export default function MatchingPage() {
  const { jobs, fetchJobs } = useJobs();
  const { matchResults, loading, error, matchCandidates, clearError } = useMatching();
  const { updateStatus } = useATS();
  const { fetchResumes } = useResumes();
  const { user } = useAuth();

  // Selection States
  const [selectedJobId, setSelectedJobId] = useState('');
  const [allCandidates, setAllCandidates] = useState<ExtractedData[]>([]);
  const [selectedCandidates, setSelectedCandidates] = useState<ExtractedData[]>([]);

  // Filter jobs and candidates by recruiter uploader
  const myJobs = useMemo(() => {
    return jobs.filter((job) => {
      if (user?.email && job.created_by && job.created_by !== user.email) {
        return false;
      }
      return true;
    });
  }, [jobs, user]);

  const myCandidates = useMemo(() => {
    return allCandidates.filter(c => {
      return user?.email ? c.uploaded_by === user.email : false;
    });
  }, [allCandidates, user]);

  // Selection List Search Query
  const [selectionSearchQuery, setSelectionSearchQuery] = useState('');

  // Toast Notification State
  const [showToast, setShowToast] = useState(false);
  const [toastMessage, setToastMessage] = useState('');

  // Advanced Scoring & Insights States
  const [skillWeights, setSkillWeights] = useState<Record<string, number>>({});
  const [expandedInsights, setExpandedInsights] = useState<Record<string, boolean>>({});
  const [compareCandidates, setCompareCandidates] = useState<string[]>([]);
  const [showComparisonModal, setShowComparisonModal] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportText, setReportText] = useState('');
  const [profileCandidate, setProfileCandidate] = useState<any | null>(null);

  // Results Filtering States
  const [resultsSearchQuery, setResultsSearchQuery] = useState('');
  const [minScoreThreshold, setMinScoreThreshold] = useState(0);
  const [selectedTierFilter, setSelectedTierFilter] = useState<'All' | 'Top' | 'Strong' | 'Potential'>('All');

  const selectedJob = myJobs.find((j) => j.id === selectedJobId);

  // Initialize weights for selected job
  useEffect(() => {
    if (selectedJob) {
      const initialWeights: Record<string, number> = {};
      selectedJob.required_skills.forEach((skill) => {
        initialWeights[skill.toLowerCase()] = 3; // Default is Must-Have
      });
      setSkillWeights(initialWeights);
    }
  }, [selectedJobId, selectedJob]);

  // Recalculate match results dynamically based on skillWeights state
  const weightedMatchResults = useMemo(() => {
    if (!selectedJob) return matchResults;

    return matchResults.map((result) => {
      let totalWeight = 0;
      let matchedWeight = 0;

      selectedJob.required_skills.forEach((skill) => {
        const skillKey = skill.toLowerCase();
        const weight = skillWeights[skillKey] ?? 3;
        totalWeight += weight;

        const isMatched = (result.matched_skills || []).some(
          (s) => s.toLowerCase() === skillKey
        );
        if (isMatched) {
          matchedWeight += weight;
        }
      });

      const weightedScore = totalWeight > 0 ? (matchedWeight / totalWeight) * 100 : 0;

      return {
        ...result,
        match_score: Math.round(weightedScore * 100) / 100
      };
    }).sort((a, b) => b.match_score - a.match_score);
  }, [matchResults, skillWeights, selectedJob]);

  // Filter candidates list on selection list
  const filteredSelectionCandidates = useMemo(() => {
    if (!selectionSearchQuery.trim()) return myCandidates;
    const query = selectionSearchQuery.toLowerCase();
    return myCandidates.filter(
      (c) => c.candidate_name.toLowerCase().includes(query) ||
        (c.email && c.email.toLowerCase().includes(query)) ||
        (c.skills && c.skills.some((s) => s.toLowerCase().includes(query)))
    );
  }, [myCandidates, selectionSearchQuery]);

  // Filter match results dynamically in UI
  const finalFilteredResults = useMemo(() => {
    return weightedMatchResults.filter((result) => {
      // 1. Min Score Filter
      if (result.match_score < minScoreThreshold) return false;

      // 2. Search query filter
      if (resultsSearchQuery.trim()) {
        const query = resultsSearchQuery.toLowerCase();
        const matchesName = result.candidate_name.toLowerCase().includes(query);
        const matchesSkills = (result.matched_skills || []).some(s => s.toLowerCase().includes(query)) ||
          (result.missing_skills || []).some(s => s.toLowerCase().includes(query));
        if (!matchesName && !matchesSkills) return false;
      }

      // 3. Tier Filter
      if (selectedTierFilter === 'Top' && result.match_score < 80) return false;
      if (selectedTierFilter === 'Strong' && (result.match_score < 50 || result.match_score >= 80)) return false;
      if (selectedTierFilter === 'Potential' && result.match_score >= 50) return false;

      return true;
    });
  }, [weightedMatchResults, minScoreThreshold, resultsSearchQuery, selectedTierFilter]);

  // Calculate counts for each tier
  const tierCounts = useMemo(() => {
    const counts = { All: weightedMatchResults.length, Top: 0, Strong: 0, Potential: 0 };
    weightedMatchResults.forEach((r) => {
      if (r.match_score >= 80) counts.Top++;
      else if (r.match_score >= 50) counts.Strong++;
      else counts.Potential++;
    });
    return counts;
  }, [weightedMatchResults]);

  const getCandidateStatus = (resumeId: string): string => {
    if (user?.email && selectedJobId) {
      const storageKey = `pipeline_${user.email}_${selectedJobId}`;
      const savedPipeline = localStorage.getItem(storageKey);
      if (savedPipeline) {
        try {
          const pipeline = JSON.parse(savedPipeline);
          for (const stage of Object.keys(pipeline)) {
            const found = pipeline[stage].find((c: any) => c.resume_id === resumeId || c.id === resumeId);
            if (found) return stage;
          }
        } catch (err) {
          console.error(err);
        }
      }
    }
    return 'Applied';
  };

  const handleStatusUpdate = async (resumeId: string, newStatus: any) => {
    try {
      await updateStatus(resumeId, newStatus);

      if (user?.email && selectedJobId) {
        const storageKey = `pipeline_${user.email}_${selectedJobId}`;
        const savedPipeline = localStorage.getItem(storageKey);
        const pipeline = savedPipeline ? JSON.parse(savedPipeline) : {
          Applied: [], Screening: [], Shortlisted: [], Interview: [], Selected: [], Rejected: []
        };

        let candidateObj: any = null;
        for (const stage of Object.keys(pipeline)) {
          const idx = pipeline[stage].findIndex((c: any) => c.resume_id === resumeId || c.id === resumeId);
          if (idx !== -1) {
            candidateObj = pipeline[stage][idx];
            pipeline[stage].splice(idx, 1);
            break;
          }
        }

        if (!candidateObj) {
          const savedCandidates = localStorage.getItem('candidates');
          if (savedCandidates) {
            const candidates = JSON.parse(savedCandidates);
            const found = candidates.find((c: any) => c.resume_id === resumeId);
            if (found) {
              candidateObj = {
                ...found,
                id: resumeId,
                status: newStatus
              };
            }
          }
        }

        if (newStatus !== 'Not Applied') {
          if (candidateObj) {
            candidateObj.status = newStatus;
            pipeline[newStatus] = pipeline[newStatus] || [];
            pipeline[newStatus].push(candidateObj);
          } else {
            const matchRes = matchResults.find(r => r.resume_id === resumeId);
            pipeline[newStatus] = pipeline[newStatus] || [];
            pipeline[newStatus].push({
              resume_id: resumeId,
              id: resumeId,
              candidate_name: matchRes?.candidate_name || 'Candidate',
              status: newStatus
            });
          }
        }

        localStorage.setItem(storageKey, JSON.stringify(pipeline));
        setToastMessage('Status updated successfully!');
        setShowToast(true);
        window.dispatchEvent(new CustomEvent('pipelineUpdated', { detail: { key: storageKey, pipeline } }));
      }
    } catch (err) {
      console.error('Failed to update status:', err);
      setToastMessage('Failed to update status');
      setShowToast(true);
    }
  };

  useEffect(() => {
    fetchJobs();

    // Fetch resumes from database to sync localStorage cache
    fetchResumes().then((list) => {
      setAllCandidates(list);
    });

    // Check if a candidate was passed from ResumesPage
    const selected = sessionStorage.getItem('selectedCandidate');
    if (selected) {
      try {
        const candidate = JSON.parse(selected);
        setSelectedCandidates([candidate]);
        sessionStorage.removeItem('selectedCandidate');
      } catch (err) {
        console.error('Failed to parse selected candidate', err);
      }
    }

    // Check if multiple candidates were passed from ResumesPage
    const selectedPlural = sessionStorage.getItem('selectedCandidates');
    if (selectedPlural) {
      try {
        const candidatesList = JSON.parse(selectedPlural);
        setSelectedCandidates(candidatesList);
        sessionStorage.removeItem('selectedCandidates');
      } catch (err) {
        console.error('Failed to parse selected candidates list', err);
      }
    }

    // Check if a job ID was passed from JobsPage
    const selectedJobIdStr = sessionStorage.getItem('selectedJobId');
    if (selectedJobIdStr) {
      setSelectedJobId(selectedJobIdStr);
      sessionStorage.removeItem('selectedJobId');
    }
  }, []);

  useEffect(() => {
    const handleCandidateUploaded = () => {
      const saved = localStorage.getItem('candidates');
      if (saved) {
        setAllCandidates(JSON.parse(saved));
      }
    };

    window.addEventListener('candidateUploaded', handleCandidateUploaded);
    return () => window.removeEventListener('candidateUploaded', handleCandidateUploaded);
  }, []);

  const handleToggleCandidate = (candidate: ExtractedData) => {
    const exists = selectedCandidates.find((c) => c.candidate_name === candidate.candidate_name);
    if (exists) {
      setSelectedCandidates(selectedCandidates.filter((c) => c.candidate_name !== candidate.candidate_name));
    } else {
      setSelectedCandidates([...selectedCandidates, candidate]);
    }
  };


  const handleRunMatching = async () => {
    clearError();

    if (!selectedJobId) {
      setToastMessage('Please select a job');
      setShowToast(true);
      return;
    }

    if (selectedCandidates.length === 0) {
      setToastMessage('Please select at least one candidate');
      setShowToast(true);
      return;
    }

    const candidateIds = selectedCandidates
      .map((c) => c.resume_id)
      .filter((id) => id !== undefined) as string[];

    if (candidateIds.length === 0) {
      setToastMessage('Selected candidates do not have resume IDs. Please re-upload resumes.');
      setShowToast(true);
      return;
    }

    await matchCandidates(selectedJobId, candidateIds);
    setToastMessage(`Matched ${selectedCandidates.length} candidate${selectedCandidates.length !== 1 ? 's' : ''}!`);
    setShowToast(true);
  };

  const toggleInsights = (candidateName: string) => {
    setExpandedInsights((prev) => ({ ...prev, [candidateName]: !prev[candidateName] }));
  };

  // Generate Transferable skills and customized Probing Questions
  const generateAiInsights = (result: MatchResult) => {
    const matched = result.matched_skills || [];
    const missing = result.missing_skills || [];
    const jobTitle = selectedJob?.title || 'this role';
    const candidateName = result.candidate_name;
    const insights: string[] = [];
    const questions: string[] = [];

    // Deterministic hashing helper
    const getTemplate = (seedStr: string, templates: string[]) => {
      let hash = 0;
      for (let i = 0; i < seedStr.length; i++) {
        hash = seedStr.charCodeAt(i) + ((hash << 5) - hash);
      }
      const index = Math.abs(hash) % templates.length;
      return templates[index];
    };

    if (missing.length === 0) {
      insights.push(`⭐ Perfect technical overlap: ${candidateName} satisfies all technical skill keywords for this job.`);

      const matchedStr = matched.slice(0, 2).join(' & ');

      const q1Templates = [
        `"As a candidate with a 100% technical match, how do you see yourself applying your experience in ${matchedStr} to help our engineering team solve scalability challenges?"`,
        `"With a perfect skill alignment in ${matchedStr}, how would you guide or mentor junior developers in our team on these technologies?"`,
        `"How do you plan to leverage your complete mastery of ${matchedStr} to drive feature development forward in your first 30 days?"`
      ];

      const q2Templates = [
        `"Can you share a complex system design bottleneck you solved using ${matched[0] || 'your core stack'} in a previous production environment?"`,
        `"Tell us about a time you optimized database queries or code performance in a project using ${matched[0] || 'your core stack'}."`,
        `"Describe a scenario where you had to debug a critical issue in production that involved ${matched[0] || 'your core stack'}."`
      ];

      const q3Templates = [
        `"Since you already possess all the required skills for this ${jobTitle} position, what next-level technologies or architectural patterns are you excited to explore next at our company?"`,
        `"Where do you see the future of ${matched[0] || 'this stack'} heading, and how can we implement those innovations in our product?"`,
        `"Given your match for the ${jobTitle} role, what technical area do you want to master next to expand your career?"`
      ];

      questions.push(getTemplate(candidateName + "q1", q1Templates));
      questions.push(getTemplate(candidateName + "q2", q2Templates));
      questions.push(getTemplate(candidateName + "q3", q3Templates));
    } else {
      // Setup smart pairing transitions
      const hasPython = matched.some((s: string) => s.toLowerCase() === 'python');
      const hasDjango = matched.some((s: string) => s.toLowerCase() === 'django');
      const missingFastapi = missing.some((s: string) => s.toLowerCase() === 'fastapi');

      const hasReact = matched.some((s: string) => s.toLowerCase() === 'react');
      const missingVue = missing.some((s: string) => s.toLowerCase() === 'vue');
      const missingAngular = missing.some((s: string) => s.toLowerCase() === 'angular');

      const hasDocker = matched.some((s: string) => s.toLowerCase() === 'docker');
      const missingKubernetes = missing.some((s: string) => s.toLowerCase() === 'kubernetes');

      if (missingFastapi && (hasPython || hasDjango)) {
        insights.push(`💡 Transferable Skill: ${candidateName} has solid Python/Django experience. The learning curve for FastAPI will be minimal.`);
      }
      if ((missingVue || missingAngular) && hasReact) {
        insights.push(`💡 Transferable Skill: High frontend foundation. Transitioning from React to Vue/Angular is typically swift.`);
      }
      if (missingKubernetes && hasDocker) {
        insights.push(`💡 Transferable Skill: Hands-on Docker containerization provides a solid conceptual foundation for Kubernetes orchestration.`);
      }

      insights.push(`Technical skill overlap is ${Math.round(result.match_score)}%. Focus is recommended on verifying capability in ${missing.slice(0, 3).join(', ')}.`);

      // Probing questions
      const matchedList = matched.slice(0, 2).join(' & ') || 'your technical skills';
      const missingList = missing.slice(0, 2).join(' & ');

      const q1Templates = [
        `"Given your project experience with ${matchedList}, how would you approach adopting and delivering features using ${missing[0]} for our ${jobTitle} team?"`,
        `"With your background building applications in ${matchedList}, how do you plan to transition to using ${missing[0]} in your upcoming tasks?"`,
        `"How will you leverage the engineering practices from your work with ${matchedList} to quickly master ${missing[0]} on a new project?"`
      ];

      const q2TemplatesMultiple = [
        `"In your past projects, how did you coordinate with other engineers when integrating components built in ${missingList}?"`,
        `"Our stack for this ${jobTitle} position utilizes ${missingList} for deployment. Have you worked on similar infrastructure projects in previous roles?"`,
        `"Describe a project where you had to implement features interfacing with ${missingList}. What was your design approach?"`
      ];

      const q2TemplatesSingle = [
        `"Could you walk us through a project where you had to learn a technology like ${missing[0]} on the fly to complete a critical deliverable? What challenges did you face?"`,
        `"If you were assigned a new project utilizing ${missing[0]}, how would you approach configuring the architecture and developing a prototype?"`,
        `"Can you describe a past project where you had to debug or extend modules built in ${missing[0]}? How did you verify your changes?"`
      ];

      const q3Templates = [
        `"In your previous projects, how did you bridge the gap when integrating ${matched[0] || 'your core stack'} with a service built in ${missing[0]}?"`,
        `"Can you describe a project layout where you successfully integrated ${matched[0] || 'your core stack'} alongside ${missing[0]}?"`,
        `"Based on your project experience, what are the best practices for structuring code when transitioning from ${matched[0] || 'your current stack'} to ${missing[0]}?"`
      ];

      questions.push(getTemplate(candidateName + "q1", q1Templates));
      if (missing.length > 1) {
        questions.push(getTemplate(candidateName + "q2", q2TemplatesMultiple));
      } else {
        questions.push(getTemplate(candidateName + "q2", q2TemplatesSingle));
      }
      questions.push(getTemplate(candidateName + "q3", q3Templates));
    }
    return { insights, questions };
  };

  const handleToggleCompare = (candidateName: string) => {
    if (compareCandidates.includes(candidateName)) {
      setCompareCandidates(compareCandidates.filter(name => name !== candidateName));
    } else {
      if (compareCandidates.length >= 3) {
        setToastMessage("You can compare a maximum of 3 candidates.");
        setShowToast(true);
        return;
      }
      setCompareCandidates([...compareCandidates, candidateName]);
    }
  };

  const suitabilityBadge = (score: number) => {
    if (score >= 80) return { text: '⭐ Top Match', style: { backgroundColor: '#dcfce7', color: '#15803d' } };
    if (score >= 50) return { text: '⚡ Strong Match', style: { backgroundColor: '#dbeafe', color: '#1d4ed8' } };
    return { text: 'Potential Match', style: { backgroundColor: '#f1f5f9', color: '#475569' } };
  };

  const comparisonDataList = useMemo(() => {
    return weightedMatchResults.filter(r => compareCandidates.includes(r.candidate_name));
  }, [compareCandidates, weightedMatchResults]);

  // Copy helper with robust textarea fallback
  const fallbackCopyText = (text: string, successMsg: string) => {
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
        setToastMessage(successMsg);
      } else {
        setToastMessage("Failed to copy to clipboard.");
      }
      setShowToast(true);
    } catch (err) {
      console.error("Fallback copy failed:", err);
      setToastMessage("Failed to copy to clipboard.");
      setShowToast(true);
    }
  };

  const handleCopyQuestions = (questions: string[]) => {
    const formattedText = questions.map((q, idx) => `${idx + 1}. ${q}`).join('\n');
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(formattedText)
        .then(() => {
          setToastMessage("Interview questions copied to clipboard!");
          setShowToast(true);
        })
        .catch(() => {
          fallbackCopyText(formattedText, "Interview questions copied to clipboard!");
        });
    } else {
      fallbackCopyText(formattedText, "Interview questions copied to clipboard!");
    }
  };

  // Export full PDF/Text Match Report by opening the preview modal
  const handleExportReport = () => {
    if (weightedMatchResults.length === 0) return;

    let text = `==================================================\n`;
    text += `           AI CANDIDATE MATCHING REPORT\n`;
    text += `==================================================\n`;
    text += `Job Opening: ${selectedJob?.title || 'Unknown Role'}\n`;
    text += `Job Location: ${selectedJob?.location || 'N/A'}\n`;
    text += `Generated At: ${new Date().toLocaleDateString()}\n\n`;
    text += `RANKED CANDIDATES:\n`;

    weightedMatchResults.forEach((result, index) => {
      const status = getCandidateStatus(result.resume_id);
      text += `--------------------------------------------------\n`;
      text += `#${index + 1} Candidate: ${result.candidate_name}\n`;
      text += `   Weighted Match Score: ${result.match_score}%\n`;
      text += `   Hiring Status:        ${status}\n`;
      text += `   Matched Skills:       ${result.matched_skills.join(', ') || 'None'}\n`;
      text += `   Missing Skills:       ${result.missing_skills.join(', ') || 'None'}\n`;

      const insights = generateAiInsights(result);
      if (insights.questions.length > 0) {
        text += `   Suggested Probing Questions:\n`;
        insights.questions.forEach((q) => {
          text += `     - ${q}\n`;
        });
      }
    });
    text += `==================================================\n`;

    setReportText(text);
    setShowReportModal(true);
  };

  // Export full HTML report helper (used for printing PDF & downloading Word .doc)
  const generateHtmlReport = () => {
    const topCandidate = weightedMatchResults[0];
    const dateStr = new Date().toLocaleDateString('en-US', {
      weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
    });
    
    let candidateHeaders = '';
    let scoreRow = '';
    let skillsMatchedRow = '';
    let skillsMissingRow = '';
    let statusRow = '';
    
    weightedMatchResults.forEach(result => {
      const status = getCandidateStatus(result.resume_id);
      candidateHeaders += `<th style="text-align: center; padding: 12px; background: #4f46e5; color: white;">${result.candidate_name}</th>`;
      scoreRow += `<td style="text-align: center; padding: 12px; font-weight: bold; font-size: 16px; color: #4f46e5;">${result.match_score}%</td>`;
      statusRow += `<td style="text-align: center; padding: 12px;"><span style="display: inline-block; padding: 4px 8px; border-radius: 12px; font-size: 11px; font-weight: 700; background: #eff6ff; color: #1e40af;">${status}</span></td>`;
      
      const matchedBadges = result.matched_skills.map(s => 
        `<span style="display: inline-block; margin: 2px; padding: 2px 6px; background: #e8f5e9; border: 1px solid #c8e6c9; color: #2e7d32; border-radius: 4px; font-size: 10px; font-weight: 600;">${s}</span>`
      ).join('') || '<span style="color: #94a3b8; font-style: italic;">None</span>';
      skillsMatchedRow += `<td style="padding: 12px; font-size: 11px;">${matchedBadges}</td>`;
      
      const missingBadges = result.missing_skills.map(s => 
        `<span style="display: inline-block; margin: 2px; padding: 2px 6px; background: #ffebee; border: 1px solid #ffcdd2; color: #c2185b; border-radius: 4px; font-size: 10px; font-weight: 600;">${s}</span>`
      ).join('') || '<span style="color: #2e7d32; font-weight: 600;">✓ Perfect Match</span>';
      skillsMissingRow += `<td style="padding: 12px; font-size: 11px;">${missingBadges}</td>`;
    });

    let detailedCards = '';
    weightedMatchResults.forEach((result, index) => {
      const status = getCandidateStatus(result.resume_id);
      const insights = generateAiInsights(result);
      
      detailedCards += `
        <div style="background: white; border: 1px solid #e2e8f0; border-radius: 12px; padding: 20px; margin-bottom: 20px; box-shadow: 0 1px 3px rgba(0,0,0,0.02); page-break-inside: avoid;">
          <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #f1f5f9; padding-bottom: 10px; margin-bottom: 15px;">
            <h3 style="margin: 0; color: #0f172a;">#${index + 1} ${result.candidate_name}</h3>
            <div style="display: flex; gap: 10px; align-items: center;">
              <span style="font-size: 16px; font-weight: 800; color: #4f46e5;">Score: ${result.match_score}%</span>
              <span style="padding: 4px 8px; background: #eff6ff; color: #1e40af; border-radius: 12px; font-size: 11px; font-weight: 700;">${status}</span>
            </div>
          </div>
          
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 15px; margin-bottom: 15px;">
            <div>
              <h4 style="margin: 0 0 6px 0; color: #475569; font-size: 12px; text-transform: uppercase;">Matched Skills</h4>
              <div>${result.matched_skills.map(s => `<span style="display: inline-block; margin: 2px; padding: 2px 6px; background: #e8f5e9; border: 1px solid #c8e6c9; color: #2e7d32; border-radius: 4px; font-size: 11px; font-weight: 600;">${s}</span>`).join('') || 'None'}</div>
            </div>
            <div>
              <h4 style="margin: 0 0 6px 0; color: #475569; font-size: 12px; text-transform: uppercase;">Missing Skills</h4>
              <div>${result.missing_skills.map(s => `<span style="display: inline-block; margin: 2px; padding: 2px 6px; background: #ffebee; border: 1px solid #ffcdd2; color: #c2185b; border-radius: 4px; font-size: 11px; font-weight: 600;">${s}</span>`).join('') || '✓ None (Perfect Match)'}</div>
            </div>
          </div>

          <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 15px; margin-bottom: 15px;">
            <h4 style="margin: 0 0 8px 0; color: #0f172a; font-size: 13px;">💡 Recruiter Insights</h4>
            <ul style="margin: 0; padding-left: 15px; font-size: 12px; color: #334155; line-height: 1.5;">
              ${insights.insights.map(n => `<li style="margin-bottom: 4px;">${n}</li>`).join('')}
            </ul>
          </div>

          <div>
            <h4 style="margin: 0 0 8px 0; color: #0f172a; font-size: 13px;">❓ Recommended Interview Questions</h4>
            <ol style="margin: 0; padding-left: 15px; font-size: 12px; color: #334155; line-height: 1.5;">
              ${insights.questions.map(q => `<li style="margin-bottom: 4px;">${q}</li>`).join('')}
            </ol>
          </div>
        </div>
      `;
    });

    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>ATS Candidate Match Report - ${selectedJob?.title}</title>
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;800&family=Outfit:wght@600;800&display=swap" rel="stylesheet">
        <style>
          body {
            font-family: 'Inter', sans-serif;
            color: #334155;
            line-height: 1.6;
            background: #f8fafc;
            margin: 0;
            padding: 40px;
          }
          h1, h2, h3, h4 {
            font-family: 'Outfit', sans-serif;
            margin-top: 0;
          }
          .container {
            max-width: 900px;
            margin: 0 auto;
          }
          .header {
            background: white;
            border: 1px solid #e2e8f0;
            border-radius: 16px;
            padding: 30px;
            margin-bottom: 30px;
            box-shadow: 0 1px 3px rgba(0,0,0,0.02);
          }
          .recommendation-banner {
            background: #eff6ff;
            border: 1px solid #bfdbfe;
            border-radius: 12px;
            padding: 20px;
            margin-bottom: 30px;
            display: flex;
            align-items: center;
            gap: 15px;
          }
          table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 35px;
            background: white;
            border-radius: 12px;
            overflow: hidden;
            border: 1px solid #e2e8f0;
          }
          th, td {
            border: 1px solid #e2e8f0;
            padding: 12px;
            text-align: left;
          }
          @media print {
            body {
              background: white;
              padding: 0;
            }
            .header, table, .recommendation-banner {
              box-shadow: none !important;
              border: 1px solid #cbd5e1 !important;
            }
            .no-print {
              display: none !important;
            }
          }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="no-print" style="display: flex; justify-content: space-between; align-items: center; background: #0f172a; color: white; padding: 12px 24px; border-radius: 12px; margin-bottom: 25px; box-shadow: 0 10px 15px -3px rgba(0,0,0,0.1);">
            <span style="font-size: 13px; font-weight: bold;">📄 Report Print & PDF Export Dashboard</span>
            <button onclick="window.print()" style="padding: 8px 16px; background: #2563eb; color: white; border: none; border-radius: 6px; cursor: pointer; font-weight: bold; font-size: 12px;">🖨️ Print / Save as PDF</button>
          </div>

          <div class="header">
            <div style="display: flex; justify-content: space-between; align-items: flex-start;">
              <div>
                <span style="font-size: 11px; font-weight: 800; text-transform: uppercase; color: #4f46e5; letter-spacing: 0.1em;">ATS Evaluation Report</span>
                <h1 style="font-size: 28px; margin: 4px 0 8px 0; color: #0f172a;">${selectedJob?.title}</h1>
                <p style="margin: 0; font-size: 14px; color: #64748b;">${selectedJob?.location} • Required Experience: ${selectedJob?.experience_required} years</p>
              </div>
              <div style="text-align: right;">
                <div style="font-size: 12px; color: #94a3b8; font-weight: 600;">GENERATED ON</div>
                <div style="font-size: 14px; font-weight: bold; color: #334155; margin-top: 4px;">${dateStr}</div>
              </div>
            </div>
          </div>

          ${topCandidate ? `
            <div class="recommendation-banner">
              <div style="font-size: 32px;">🏆</div>
              <div>
                <h3 style="margin: 0 0 4px 0; color: #1e3a8a; font-size: 16px;">Top Candidate Recommendation</h3>
                <p style="margin: 0; color: #1e40af; font-size: 13.5px; line-height: 1.45;">
                  Based on technical skill overlap and matching configurations, <strong>${topCandidate.candidate_name}</strong> is the highest-ranking applicant for the <strong>${selectedJob?.title}</strong> opening, scoring a matching rate of <strong>${topCandidate.match_score}%</strong>.
                </p>
              </div>
            </div>
          ` : ''}

          <h2 style="font-size: 18px; color: #0f172a; margin-bottom: 12px; border-bottom: 2px solid #e2e8f0; padding-bottom: 6px;">📊 Candidate Side-by-Side Comparison Matrix</h2>
          <table>
            <thead>
              <tr>
                <th style="width: 150px; background: #f8fafc; font-weight: 700; color: #475569; padding: 12px;">Criteria</th>
                ${candidateHeaders}
              </tr>
            </thead>
            <tbody>
              <tr>
                <td style="font-weight: 700; background: #f8fafc; color: #475569;">Match Score</td>
                ${scoreRow}
              </tr>
              <tr>
                <td style="font-weight: 700; background: #f8fafc; color: #475569;">Hiring Status</td>
                ${statusRow}
              </tr>
              <tr>
                <td style="font-weight: 700; background: #f8fafc; color: #475569;">Matched Core</td>
                ${skillsMatchedRow}
              </tr>
              <tr>
                <td style="font-weight: 700; background: #f8fafc; color: #475569;">Missing Stack</td>
                ${skillsMissingRow}
              </tr>
            </tbody>
          </table>

          <h2 style="font-size: 18px; color: #0f172a; margin-top: 40px; margin-bottom: 15px; border-bottom: 2px solid #e2e8f0; padding-bottom: 6px;">👤 Detailed Candidate Evaluation Profiles</h2>
          ${detailedCards}
        </div>
      </body>
      </html>
    `;
  };

  const handlePrintPdf = () => {
    const htmlContent = generateHtmlReport();
    const printWindow = window.open('', '_blank');
    if (printWindow) {
      printWindow.document.write(htmlContent);
      printWindow.document.close();
      printWindow.focus();
      setTimeout(() => {
        printWindow.print();
      }, 500);
    } else {
      setToastMessage("Pop-up blocker prevented printing. Please allow popups for this site.");
      setShowToast(true);
    }
  };

  const handleDownloadDoc = () => {
    const htmlContent = generateHtmlReport();
    const file = new Blob(['\ufeff' + htmlContent], { type: 'application/msword;charset=utf-8' });
    const element = document.createElement("a");
    element.href = URL.createObjectURL(file);
    element.download = `ATS_Match_Report_${(selectedJob?.title || 'Role').replace(/\s+/g, '_')}.doc`;
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
    setToastMessage("Report downloaded as Word Document (.doc)!");
    setShowToast(true);
  };

  return (
    <div className="page-container matching-page" style={{ paddingBottom: '70px', background: '#f8fafc', minHeight: '100vh', borderRadius: 0 }}>
      {/* Header Banner */}
      <div className="page-header responsive-header" style={{ borderBottom: '1px solid #e2e8f0', paddingBottom: '20px', marginBottom: '25px' }}>
        <div className='page-header-div'>
          <h2 style={{ fontSize: '24px', fontWeight: '800', color: '#0f172a', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span>🧠</span> Advanced Match Cockpit
          </h2>
          <p style={{ fontSize: '14px', color: '#64748b', margin: '4px 0 0 0' }}>Tune requirement weightings, filter matching candidate pools, and view interview insights.</p>
        </div>
      </div>

      {error && <ErrorMessage message={error} />}

      {/* Main Cockpit Workspace */}
      <div className="responsive-grid-12">

        {/* Left Side Column: Config & Selection Panel */}
        <div className="col-span-4" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>

          {/* Section 1: Choose Job */}
          <div style={{ backgroundColor: 'white', border: '1px solid #e2e8f0', borderRadius: '16px', padding: '20px', boxShadow: '0 1px 3px rgba(0,0,0,0.02)' }}>
            <h3 style={{ fontSize: '15px', fontWeight: '700', color: '#1e293b', margin: '0 0 12px 0', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span style={{ color: '#2563eb' }}>💼</span> 1. Select Job Position
            </h3>
            <select
              value={selectedJobId}
              onChange={(e) => setSelectedJobId(e.target.value)}
              style={{ width: '100%', padding: '10px 14px', border: '1px solid #cbd5e1', borderRadius: '8px', color: '#1e293b', outline: 'none', cursor: 'pointer', fontWeight: '600', fontSize: '13px', backgroundColor: '#fdfdfd' }}
            >
              <option value="">Choose a job opening...</option>
              {myJobs.map((job) => (
                <option key={job.id} value={job.id}>
                  {job.title} - {job.location}
                </option>
              ))}
            </select>

            {selectedJob && (
              <div style={{ marginTop: '12px', padding: '12px', backgroundColor: '#f8fafc', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
                <div style={{ fontWeight: '700', fontSize: '13px', color: '#0f172a' }}>{selectedJob.title}</div>
                <div style={{ fontSize: '11px', color: '#64748b', marginTop: '2px' }}>{selectedJob.location} • Experience: {selectedJob.experience_required} yrs</div>
              </div>
            )}
          </div>

          {/* Section 2: Weight Configuration */}
          {selectedJob && (
            <div style={{ backgroundColor: 'white', border: '1px solid #e2e8f0', borderRadius: '16px', padding: '20px', boxShadow: '0 1px 3px rgba(0,0,0,0.02)', animation: 'fadeIn 0.2s ease-out' }}>
              <h3 style={{ fontSize: '15px', fontWeight: '700', color: '#1e293b', margin: '0 0 6px 0', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ color: '#2563eb' }}>⚖️</span> 2. Tweak Skill Importance
              </h3>
              <p style={{ fontSize: '11px', color: '#64748b', margin: '0 0 12px 0' }}>Adjust weight values to instantly update match scores.</p>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '250px', overflowY: 'auto', paddingRight: '4px' }}>
                {selectedJob.required_skills.map((skill) => {
                  const skillKey = skill.toLowerCase();
                  const currentWeight = skillWeights[skillKey] ?? 3;
                  return (
                    <div key={skill} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 12px', backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px' }}>
                      <span style={{ fontSize: '12px', fontWeight: '700', color: '#334155' }}>{skill}</span>
                      <select
                        value={currentWeight}
                        onChange={(e) => {
                          const w = parseInt(e.target.value);
                          setSkillWeights((prev) => ({ ...prev, [skillKey]: w }));
                        }}
                        style={{ padding: '4px 8px', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '11px', color: '#0f172a', outline: 'none', cursor: 'pointer', fontWeight: '700', backgroundColor: 'white' }}
                      >
                        <option value="3">⭐ Must-Have (3x)</option>
                        <option value="2">⚡ Good-to-Have (2x)</option>
                        <option value="1">👍 Nice-to-Have (1x)</option>
                      </select>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Section 3: Select Candidate Pool */}
          <div style={{ backgroundColor: 'white', border: '1px solid #e2e8f0', borderRadius: '16px', padding: '20px', boxShadow: '0 1px 3px rgba(0,0,0,0.02)', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <h3 style={{ fontSize: '15px', fontWeight: '700', color: '#1e293b', margin: 0, display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span style={{ color: '#2563eb' }}>👥</span> 3. Select Candidates
            </h3>

            <input
              type="text"
              placeholder="Search available candidates..."
              value={selectionSearchQuery}
              onChange={(e) => setSelectionSearchQuery(e.target.value)}
              style={{ width: '100%', padding: '8px 12px', border: '1px solid #cbd5e1', borderRadius: '8px', fontSize: '12px', outline: 'none' }}
            />

            {filteredSelectionCandidates.length === 0 ? (
              <div style={{ padding: '20px', textAlign: 'center', backgroundColor: '#f8fafc', borderRadius: '10px', color: '#94a3b8', fontSize: '12px' }}>
                No candidates match search
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <div style={{ display: 'flex', gap: '6px' }}>
                  <button
                    type="button"
                    onClick={() => setSelectedCandidates(myCandidates)}
                    style={{ flex: 1, fontSize: '10px', padding: '5px', backgroundColor: '#f1f5f9', border: '1px solid #cbd5e1', color: '#475569', borderRadius: '6px', cursor: 'pointer', fontWeight: '700' }}
                  >
                    Select All
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedCandidates([])}
                    style={{ flex: 1, fontSize: '10px', padding: '5px', backgroundColor: '#f1f5f9', border: '1px solid #cbd5e1', color: '#475569', borderRadius: '6px', cursor: 'pointer', fontWeight: '700' }}
                  >
                    Clear All
                  </button>
                </div>

                <div style={{ maxHeight: '200px', overflowY: 'auto', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '6px', display: 'flex', flexDirection: 'column', gap: '4px', backgroundColor: '#f8fafc' }}>
                  {filteredSelectionCandidates.map((candidate) => {
                    const isSelected = selectedCandidates.some(
                      (c) => c.candidate_name === candidate.candidate_name
                    );
                    return (
                      <label
                        key={candidate.candidate_name}
                        style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '6px 8px', borderRadius: '6px', cursor: 'pointer', backgroundColor: isSelected ? '#eff6ff' : 'white', border: isSelected ? '1px solid #bfdbfe' : '1px solid #e2e8f0', transition: 'all 0.1s' }}
                      >
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => handleToggleCandidate(candidate)}
                          style={{ cursor: 'pointer' }}
                        />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontSize: '11px', fontWeight: '700', color: '#1e293b', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{candidate.candidate_name}</div>
                          <div style={{ fontSize: '9px', color: '#64748b', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{candidate.email}</div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            <button
              onClick={handleRunMatching}
              disabled={loading || !selectedJobId || selectedCandidates.length === 0}
              className="btn btn-primary"
              style={{ width: '100%', padding: '12px', fontSize: '13px', fontWeight: '700', borderRadius: '8px', cursor: 'pointer', marginTop: '10px' }}
            >
              {loading ? 'Analyzing Matches...' : `Run Weighted Matching (${selectedCandidates.length})`}
            </button>
          </div>
        </div>

        {/* Right Side Column: Dynamic Results Dashboard */}
        <div className="col-span-8" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>

          {/* Results Control Dashboard Bar */}
          {weightedMatchResults.length > 0 && (
            <div style={{ backgroundColor: 'white', border: '1px solid #e2e8f0', borderRadius: '16px', padding: '20px', boxShadow: '0 1px 3px rgba(0,0,0,0.02)', display: 'flex', flexDirection: 'column', gap: '15px' }}>

              {/* Filtering Title and Export Actions */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3 style={{ fontSize: '16px', fontWeight: '700', color: '#0f172a', margin: 0 }}>
                  ⚡ Match Analytics Dashboard ({finalFilteredResults.length} / {weightedMatchResults.length})
                </h3>
                <button
                  onClick={handleExportReport}
                  style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 16px', backgroundColor: '#10b981', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: '700', fontSize: '12px', boxShadow: '0 2px 4px rgba(16,185,129,0.1)' }}
                >
                  📥 Export Report
                </button>
              </div>

              {/* Slider, Search and Tier Filters */}
              <div className="form-grid-2col" style={{ borderTop: '1px solid #f1f5f9', paddingTop: '15px' }}>
                {/* Score Slider */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', fontWeight: '700', color: '#475569' }}>
                    <span>MINIMUM MATCH SCORE:</span>
                    <span style={{ color: '#2563eb' }}>{minScoreThreshold}%</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={minScoreThreshold}
                    onChange={(e) => setMinScoreThreshold(parseInt(e.target.value))}
                    style={{ width: '100%', cursor: 'pointer', accentColor: '#2563eb' }}
                  />
                </div>

                {/* Results Search */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <span style={{ fontSize: '11px', fontWeight: '700', color: '#475569' }}>SEARCH RESULTS:</span>
                  <input
                    type="text"
                    placeholder="Search candidate name or skill..."
                    value={resultsSearchQuery}
                    onChange={(e) => setResultsSearchQuery(e.target.value)}
                    style={{ padding: '8px 12px', border: '1px solid #cbd5e1', borderRadius: '8px', fontSize: '12px', outline: 'none' }}
                  />
                </div>
              </div>

              {/* Tier Filter Tabs */}
              <div className="tier-filter-tabs" style={{ borderTop: '1px solid #f1f5f9', paddingTop: '12px' }}>
                {(['All', 'Top', 'Strong', 'Potential'] as const).map((tier) => {
                  const isActive = selectedTierFilter === tier;
                  const label = tier === 'All' ? 'All Candidates' : (tier === 'Top' ? '⭐ Top (80%+)' : (tier === 'Strong' ? '⚡ Strong (50%-80%)' : 'Potential (<50%)'));
                  const count = tier === 'All' ? tierCounts.All : (tier === 'Top' ? tierCounts.Top : (tier === 'Strong' ? tierCounts.Strong : tierCounts.Potential));
                  return (
                    <button
                      key={tier}
                      onClick={() => setSelectedTierFilter(tier)}
                      style={{
                        padding: '6px 12px',
                        fontSize: '11px',
                        fontWeight: '700',
                        borderRadius: '20px',
                        border: 'none',
                        cursor: 'pointer',
                        backgroundColor: isActive ? '#2563eb' : '#f1f5f9',
                        color: isActive ? 'white' : '#475569',
                        transition: 'all 0.15s ease'
                      }}
                    >
                      {label} ({count})
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Results Cards List */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
            {finalFilteredResults.map((result, idx) => {
              const badge = suitabilityBadge(result.match_score);
              const insights = generateAiInsights(result);
              const isComparing = compareCandidates.includes(result.candidate_name);
              const isExpanded = expandedInsights[result.candidate_name];
              const candidateRating = allCandidates.find(c => c.resume_id === result.resume_id)?.rating || 0;

              return (
                <div
                  key={idx}
                  style={{
                    backgroundColor: 'white',
                    border: '1px solid #e2e8f0',
                    borderRadius: '16px',
                    padding: '20px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '15px',
                    boxShadow: '0 4px 6px -1px rgba(0,0,0,0.01), 0 2px 4px -1px rgba(0,0,0,0.006)',
                    position: 'relative',
                    overflow: 'hidden',
                    transition: 'transform 0.2s ease, border-color 0.2s ease',
                    transform: isComparing ? 'scale(0.99)' : 'none',
                    borderColor: isComparing ? '#2563eb' : '#e2e8f0'
                  }}
                >
                  {/* Suitability line indicator */}
                  <div style={{ position: 'absolute', top: 0, left: 0, bottom: 0, width: '4px', backgroundColor: badge.style.color }} />

                  {/* Header Row */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', paddingLeft: '6px' }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }} onClick={() => setProfileCandidate(allCandidates.find(c => c.resume_id === result.resume_id) || result)}>
                        <h4 style={{ margin: 0, fontSize: '16px', fontWeight: '800', color: '#2563eb', textDecoration: 'underline', display: 'flex', alignItems: 'center', gap: '6px' }}>
                          {result.candidate_name}
                          {candidateRating > 0 && (
                            <span style={{ color: '#eab308', fontSize: '12px' }}>
                              {'★'.repeat(candidateRating)}
                            </span>
                          )}
                        </h4>
                        <span style={{ fontSize: '10px', fontWeight: '700', padding: '2px 8px', borderRadius: '12px', ...badge.style }}>
                          {badge.text}
                        </span>
                      </div>
                      <div style={{ fontSize: '10px', color: '#94a3b8', marginTop: '3px' }}>ID: {result.resume_id}</div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
                      <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', color: '#475569', cursor: 'pointer', fontWeight: '700' }}>
                        <input
                          type="checkbox"
                          checked={isComparing}
                          onChange={() => handleToggleCompare(result.candidate_name)}
                          style={{ cursor: 'pointer', accentColor: '#2563eb' }}
                        />
                        Compare Candidate
                      </label>
                      <ScoreBar score={result.match_score} showPercentage={true} />
                    </div>
                  </div>

                  {/* Visual Skill Matrix Indicator */}
                  <div style={{ paddingLeft: '6px' }}>
                    <div style={{ fontSize: '11px', fontWeight: '700', color: '#64748b', marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Skill Matching Visual Matrix:</div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                      {selectedJob?.required_skills.map((skill) => {
                        const skillKey = skill.toLowerCase();
                        const isMatched = (result.matched_skills || []).some(s => s.toLowerCase() === skillKey);
                        const weight = skillWeights[skillKey] ?? 3;
                        return (
                          <div
                            key={skill}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: '4px',
                              padding: '4px 8px',
                              borderRadius: '6px',
                              fontSize: '11px',
                              fontWeight: '600',
                              backgroundColor: isMatched ? '#f0fdf4' : '#fef2f2',
                              border: isMatched ? '1px solid #bbf7d0' : '1px solid #fecaca',
                              color: isMatched ? '#166534' : '#991b1b',
                            }}
                          >
                            <span>{isMatched ? '✓' : '✗'}</span>
                            <span>{skill}</span>
                            <span style={{ fontSize: '9px', opacity: 0.6 }}>({weight}x)</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Dynamic Skill Details columns */}
                  <div className="form-grid-2col" style={{ paddingLeft: '6px' }}>
                    <div style={{ backgroundColor: '#fafafa', border: '1px solid #f0f0f0', borderRadius: '10px', padding: '12px' }}>
                      <div style={{ fontSize: '11px', fontWeight: '700', color: '#16a34a', marginBottom: '6px', textTransform: 'uppercase' }}>Matched Core ({(result.matched_skills || []).length})</div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                        {(result.matched_skills || []).map(s => <span key={s} style={{ fontSize: '10px', padding: '2px 6px', backgroundColor: '#e8f5e9', border: '1px solid #c8e6c9', color: '#2e7d32', borderRadius: '4px', fontWeight: '700' }}>{s}</span>)}
                        {(result.matched_skills || []).length === 0 && <span style={{ fontSize: '10px', color: '#94a3b8', fontStyle: 'italic' }}>None matched</span>}
                      </div>
                    </div>
                    <div style={{ backgroundColor: '#fafafa', border: '1px solid #f0f0f0', borderRadius: '10px', padding: '12px' }}>
                      <div style={{ fontSize: '11px', fontWeight: '700', color: '#d32f2f', marginBottom: '6px', textTransform: 'uppercase' }}>Missing Skills ({(result.missing_skills || []).length})</div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                        {(result.missing_skills || []).map(s => <span key={s} style={{ fontSize: '10px', padding: '2px 6px', backgroundColor: '#ffebee', border: '1px solid #ffcdd2', color: '#c2185b', borderRadius: '4px', fontWeight: '700' }}>{s}</span>)}
                        {(result.missing_skills || []).length === 0 && <span style={{ fontSize: '10px', color: '#2e7d32', fontWeight: '700' }}>✓ Perfect Match</span>}
                      </div>
                    </div>
                  </div>

                  {/* Expanded Probing Interview Helper Drawer */}
                  {isExpanded && (
                    <div style={{ marginLeft: '6px', padding: '15px', backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', display: 'flex', flexDirection: 'column', gap: '12px', animation: 'fadeIn 0.2s ease-out' }}>
                      <div>
                        <h5 style={{ margin: '0 0 6px 0', fontSize: '11px', color: '#475569', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.05em' }}>💡 Transferable Skill & Gap Insights:</h5>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                          {insights.insights.map((n, i) => <p key={i} style={{ fontSize: '12px', color: '#334155', margin: 0, lineHeight: '1.45' }}>{n}</p>)}
                        </div>
                      </div>
                      <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: '10px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                          <h5 style={{ margin: 0, fontSize: '11px', color: '#475569', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.05em' }}>❓ Recruiter Interview Probing Questions:</h5>
                          <button
                            onClick={() => handleCopyQuestions(insights.questions)}
                            style={{ fontSize: '10px', border: 'none', background: 'transparent', color: '#2563eb', fontWeight: '700', cursor: 'pointer' }}
                          >
                            📋 Copy Questions
                          </button>
                        </div>
                        <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '12px', color: '#334155', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                          {insights.questions.map((q, i) => <li key={i} style={{ lineHeight: '1.4' }}>{q}</li>)}
                        </ul>
                      </div>
                    </div>
                  )}

                  {/* Card Actions Footer */}
                  <div className="responsive-flex-row" style={{ borderTop: '1px solid #f1f5f9', paddingTop: '12px', paddingLeft: '6px' }}>
                    <div className="responsive-card-actions">
                      <button
                        onClick={() => {
                          if (result.file_url) {
                            window.open(getResumeViewUrl(result.file_url), '_blank');
                          } else {
                            alert('Resume file URL not found.');
                          }
                        }}
                        className="btn btn-sm btn-primary"
                        style={{ padding: '6px 14px', fontSize: '11px' }}
                      >
                        👁️ View Resume
                      </button>
                      <button
                        onClick={() => toggleInsights(result.candidate_name)}
                        className="btn btn-sm btn-secondary"
                        style={{ padding: '6px 14px', fontSize: '11px', backgroundColor: '#f1f5f9', color: '#475569', border: '1px solid #cbd5e1' }}
                      >
                        {isExpanded ? 'Hide Insights' : 'AI Analysis & Questions ✨'}
                      </button>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span style={{ fontSize: '11px', color: '#64748b', fontWeight: '700', textTransform: 'uppercase' }}>Workflow Status:</span>
                      <div style={{ position: 'relative', display: 'inline-block' }}>
                        <select
                          value={getCandidateStatus(result.resume_id)}
                          onChange={(e) => handleStatusUpdate(result.resume_id, e.target.value)}
                          style={{ appearance: 'none', WebkitAppearance: 'none', padding: '5px 22px 5px 10px', cursor: 'pointer', fontSize: '11px', border: '1px solid #cbd5e1', borderRadius: '6px', fontWeight: '700', backgroundColor: '#fff', color: '#1e293b' }}
                        >
                          <option value="Not Applied">👤 Not Applied</option>
                          <option value="Applied">📋 Applied</option>
                          <option value="Screening">🔍 Screening</option>
                          <option value="Shortlisted">⭐ Shortlisted</option>
                          <option value="Interview">💬 Interview</option>
                          <option value="Selected">✅ Selected</option>
                          <option value="Rejected">❌ Rejected</option>
                        </select>
                        <span style={{ position: 'absolute', right: '6px', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none', fontSize: '8px', color: '#64748b' }}>▼</span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}

            {finalFilteredResults.length === 0 && weightedMatchResults.length > 0 && (
              <div style={{ padding: '40px', textAlign: 'center', backgroundColor: 'white', border: '1px solid #e2e8f0', borderRadius: '16px', color: '#64748b' }}>
                No matched candidates fit the active score slider or tier filters. Try relaxing filters.
              </div>
            )}

            {weightedMatchResults.length === 0 && !loading && (
              <div style={{ padding: '60px 40px', textAlign: 'center', backgroundColor: 'white', border: '1px solid #e2e8f0', borderRadius: '16px' }}>
                <div style={{ fontSize: '40px', marginBottom: '15px' }}>📋</div>
                <h4 style={{ margin: '0 0 6px 0', color: '#1e293b', fontSize: '15px', fontWeight: '700' }}>Matching Cockpit Empty</h4>
                <p style={{ margin: 0, fontSize: '13px', color: '#64748b' }}>Choose a job position, select candidates, and execute match calculation above.</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Floating Comparison Drawer */}
      {compareCandidates.length > 0 && (
        <div style={{ position: 'fixed', bottom: '20px', left: '50%', transform: 'translateX(-50%)', width: '90%', maxWidth: '800px', backgroundColor: '#0f172a', padding: '12px 20px', borderRadius: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', boxShadow: '0 10px 25px -5px rgba(0,0,0,0.3)', zIndex: 100, border: '1px solid #334155', animation: 'fadeIn 0.2s ease-out' }}>
          <div style={{ color: 'white', fontSize: '13px', fontWeight: '700' }}>
            Comparing {compareCandidates.length} Candidate{compareCandidates.length !== 1 ? 's' : ''} (Max 3)
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              onClick={() => setCompareCandidates([])}
              style={{ padding: '6px 12px', border: 'none', background: 'transparent', color: '#94a3b8', fontSize: '12px', cursor: 'pointer', fontWeight: '700' }}
            >
              Clear
            </button>
            <button
              onClick={() => setShowComparisonModal(true)}
              style={{ padding: '8px 16px', backgroundColor: '#2563eb', border: 'none', color: 'white', fontSize: '12px', borderRadius: '6px', cursor: 'pointer', fontWeight: '700', boxShadow: '0 2px 4px rgba(37,99,235,0.2)' }}
            >
              Compare Side-by-Side 📊
            </button>
          </div>
        </div>
      )}

      {/* Side-by-Side Comparison Overlay Modal */}
      {showComparisonModal && (
        <div
          onClick={() => setShowComparisonModal(false)}
          style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(15, 23, 42, 0.65)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '20px', backdropFilter: 'blur(4px)' }}
        >
          <div
            onClick={e => e.stopPropagation()}
            style={{ backgroundColor: 'white', borderRadius: '16px', width: '100%', maxWidth: '900px', maxHeight: '90vh', display: 'flex', flexDirection: 'column', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)', overflow: 'hidden' }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px 24px', borderBottom: '1px solid #e2e8f0' }}>
              <h3 style={{ margin: 0, fontSize: '16px', fontWeight: '800', color: '#0f172a' }}>Candidate Match Comparison Analysis</h3>
              <button
                onClick={() => setShowComparisonModal(false)}
                style={{ background: 'transparent', border: 'none', fontSize: '18px', color: '#94a3b8', cursor: 'pointer', fontWeight: '700' }}
              >
                ✕
              </button>
            </div>

            <div style={{ padding: '24px', overflowY: 'auto', overflowX: 'auto', flex: 1 }}>
              <div style={{ display: 'grid', gridTemplateColumns: `150px repeat(${comparisonDataList.length}, minmax(180px, 1fr))`, gap: '15px', minWidth: '600px' }}>

                {/* Header Profile Row */}
                <div style={{ fontWeight: '700', color: '#64748b', fontSize: '11px', textTransform: 'uppercase', display: 'flex', alignItems: 'center', borderBottom: '1px solid #f1f5f9', paddingBottom: '10px' }}>Candidate Name</div>
                {comparisonDataList.map(cand => (
                  <div key={cand.candidate_name} style={{ textAlign: 'center', padding: '12px', backgroundColor: '#f8fafc', borderRadius: '8px', border: '1px solid #cbd5e1', borderBottom: '1px solid #cbd5e1' }}>
                    <div style={{ fontWeight: '800', fontSize: '14px', color: '#0f172a' }}>{cand.candidate_name}</div>
                    <div style={{ fontSize: '11px', color: '#64748b', marginTop: '3px', fontWeight: '600' }}>Status: {getCandidateStatus(cand.resume_id)}</div>
                  </div>
                ))}

                {/* Score Row */}
                <div style={{ fontWeight: '700', color: '#64748b', fontSize: '11px', textTransform: 'uppercase', display: 'flex', alignItems: 'center', borderBottom: '1px solid #f1f5f9', paddingBottom: '10px' }}>Match Score</div>
                {comparisonDataList.map(cand => (
                  <div key={cand.candidate_name} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '10px', borderBottom: '1px solid #f1f5f9' }}>
                    <div style={{ fontSize: '24px', fontWeight: '900', color: '#2563eb' }}>{cand.match_score}%</div>
                    <div style={{ width: '100%', marginTop: '5px' }}>
                      <ScoreBar score={cand.match_score} showPercentage={false} />
                    </div>
                  </div>
                ))}

                {/* Matched Skills Row */}
                <div style={{ fontWeight: '700', color: '#64748b', fontSize: '11px', textTransform: 'uppercase', paddingTop: '10px', borderBottom: '1px solid #f1f5f9', paddingBottom: '10px' }}>Matched Core</div>
                {comparisonDataList.map(cand => (
                  <div key={cand.candidate_name} style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', padding: '10px 0', borderBottom: '1px solid #f1f5f9' }}>
                    {cand.matched_skills.map(skill => (
                      <span key={skill} style={{ fontSize: '10px', padding: '2px 8px', backgroundColor: '#dcfce7', border: '1px solid #bbf7d0', color: '#15803d', borderRadius: '12px', fontWeight: '700' }}>{skill}</span>
                    ))}
                    {cand.matched_skills.length === 0 && <span style={{ fontSize: '11px', color: '#94a3b8', fontStyle: 'italic' }}>None matched</span>}
                  </div>
                ))}

                {/* Missing Skills Row */}
                <div style={{ fontWeight: '700', color: '#64748b', fontSize: '11px', textTransform: 'uppercase', paddingTop: '10px', borderBottom: '1px solid #f1f5f9', paddingBottom: '10px' }}>Missing Stack</div>
                {comparisonDataList.map(cand => (
                  <div key={cand.candidate_name} style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', padding: '10px 0', borderBottom: '1px solid #f1f5f9' }}>
                    {cand.missing_skills.map(skill => (
                      <span key={skill} style={{ fontSize: '10px', padding: '2px 8px', backgroundColor: '#fee2e2', border: '1px solid #fecaca', color: '#b91c1c', borderRadius: '12px', fontWeight: '700' }}>{skill}</span>
                    ))}
                    {cand.missing_skills.length === 0 && <span style={{ fontSize: '10px', padding: '2px 8px', backgroundColor: '#dcfce7', color: '#15803d', borderRadius: '12px', fontWeight: '700' }}>Perfect Match</span>}
                  </div>
                ))}

                {/* AI Insights Probing Row */}
                <div style={{ fontWeight: '700', color: '#64748b', fontSize: '11px', textTransform: 'uppercase', paddingTop: '10px' }}>AI Match Insights</div>
                {comparisonDataList.map(cand => {
                  const insights = generateAiInsights(cand);
                  return (
                    <div key={cand.candidate_name} style={{ fontSize: '11px', color: '#334155', lineHeight: '1.45', padding: '10px 0' }}>
                      <div style={{ fontWeight: '700', color: '#475569', marginBottom: '4px' }}>Expert Review Note:</div>
                      {insights.insights.map((n, i) => <div key={i} style={{ marginBottom: '4px', position: 'relative', paddingLeft: '10px' }}><span style={{ position: 'absolute', left: 0 }}>•</span>{n}</div>)}
                    </div>
                  );
                })}

              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', padding: '16px 24px', borderTop: '1px solid #e2e8f0', gap: '10px' }}>
              <button
                onClick={() => setShowComparisonModal(false)}
                style={{ padding: '8px 16px', fontSize: '12px', border: '1px solid #cbd5e1', backgroundColor: 'white', color: '#475569', borderRadius: '6px', cursor: 'pointer', fontWeight: '700' }}
              >
                Close Comparison Analysis
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Matching Report Preview Modal */}
      {showReportModal && (
        <div
          onClick={() => setShowReportModal(false)}
          style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(15, 23, 42, 0.65)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '20px', backdropFilter: 'blur(4px)' }}
        >
          <div
            onClick={e => e.stopPropagation()}
            style={{ backgroundColor: 'white', borderRadius: '16px', width: '95%', maxWidth: '1100px', maxHeight: '90vh', display: 'flex', flexDirection: 'column', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)', overflow: 'hidden' }}
          >
            {/* Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px 24px', borderBottom: '1px solid #e2e8f0' }}>
              <h3 style={{ margin: 0, fontSize: '15px', fontWeight: '800', color: '#0f172a' }}>📋 Candidate Evaluation Report Preview</h3>
              <button
                onClick={() => setShowReportModal(false)}
                style={{ background: 'transparent', border: 'none', fontSize: '18px', color: '#94a3b8', cursor: 'pointer', fontWeight: '700' }}
              >
                ✕
              </button>
            </div>

            {/* Scrollable Beautiful Content Preview */}
            <div style={{ padding: '24px', overflowY: 'auto', flex: 1, backgroundColor: '#f8fafc', display: 'flex', flexDirection: 'column', gap: '20px' }}>
              
              {/* Job Summary Banner */}
              <div style={{ backgroundColor: 'white', border: '1px solid #cbd5e1', borderRadius: '12px', padding: '15px' }}>
                <span style={{ fontSize: '10px', fontWeight: '800', color: '#4f46e5', textTransform: 'uppercase', letterSpacing: '0.05em' }}>ATS Job Evaluation Report</span>
                <h4 style={{ margin: '4px 0 2px 0', fontSize: '16px', fontWeight: '800', color: '#0f172a' }}>{selectedJob?.title}</h4>
                <p style={{ margin: 0, fontSize: '11.5px', color: '#64748b' }}>{selectedJob?.location} • Required Experience: {selectedJob?.experience_required} years</p>
              </div>

              {/* Recommendation Winner Banner (Who is Best) */}
              {weightedMatchResults[0] && (
                <div style={{ backgroundColor: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '12px', padding: '15px', display: 'flex', gap: '12px', alignItems: 'center' }}>
                  <span style={{ fontSize: '28px' }}>🏆</span>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: '12px', fontWeight: '800', color: '#1e3a8a', marginBottom: '2px' }}>Top Candidate Recommendation</div>
                    <p style={{ margin: 0, fontSize: '11.5px', color: '#1e40af', lineHeight: '1.45' }}>
                      <strong>{weightedMatchResults[0].candidate_name}</strong> is the highest ranking candidate for this role, with an outstanding match score of <strong>{weightedMatchResults[0].match_score}%</strong>.
                    </p>
                  </div>
                </div>
              )}

              {/* Full Comparison Matrix Table */}
              <div style={{ backgroundColor: 'white', border: '1px solid #cbd5e1', borderRadius: '12px', padding: '15px', overflowX: 'auto' }}>
                <h4 style={{ margin: '0 0 10px 0', fontSize: '12px', fontWeight: '800', color: '#334155', textTransform: 'uppercase' }}>📊 Candidate Comparison Matrix</h4>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '11px', textAlign: 'left', minWidth: '550px' }}>
                  <thead>
                    <tr style={{ borderBottom: '2px solid #e2e8f0', backgroundColor: '#f8fafc' }}>
                      <th style={{ padding: '10px', color: '#475569', fontWeight: '700', width: '120px' }}>Criteria</th>
                      {weightedMatchResults.map(cand => (
                        <th key={cand.candidate_name} style={{ padding: '10px', color: '#0f172a', fontWeight: '800', textAlign: 'center', backgroundColor: '#eff6ff' }}>
                          {cand.candidate_name}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {/* Score Row */}
                    <tr style={{ borderBottom: '1px solid #e2e8f0' }}>
                      <td style={{ padding: '10px', fontWeight: '700', color: '#475569', backgroundColor: '#f8fafc' }}>Match Score</td>
                      {weightedMatchResults.map(cand => (
                        <td key={cand.candidate_name} style={{ padding: '10px', textAlign: 'center', fontWeight: '800', color: '#2563eb', fontSize: '13px' }}>
                          {cand.match_score}%
                        </td>
                      ))}
                    </tr>
                    
                    {/* Status Row */}
                    <tr style={{ borderBottom: '1px solid #e2e8f0' }}>
                      <td style={{ padding: '10px', fontWeight: '700', color: '#475569', backgroundColor: '#f8fafc' }}>Hiring Status</td>
                      {weightedMatchResults.map(cand => (
                        <td key={cand.candidate_name} style={{ padding: '10px', textAlign: 'center' }}>
                          <span style={{ display: 'inline-block', padding: '2px 6px', borderRadius: '10px', fontSize: '9px', fontWeight: '700', backgroundColor: '#eff6ff', color: '#1e40af' }}>
                            {getCandidateStatus(cand.resume_id)}
                          </span>
                        </td>
                      ))}
                    </tr>

                    {/* Matched Core Row */}
                    <tr style={{ borderBottom: '1px solid #e2e8f0' }}>
                      <td style={{ padding: '10px', fontWeight: '700', color: '#475569', backgroundColor: '#f8fafc' }}>Matched Skills</td>
                      {weightedMatchResults.map(cand => (
                        <td key={cand.candidate_name} style={{ padding: '10px' }}>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '3px', justifyContent: 'center' }}>
                            {cand.matched_skills.map(s => (
                              <span key={s} style={{ padding: '1px 4px', background: '#e8f5e9', border: '1px solid #c8e6c9', color: '#2e7d32', borderRadius: '3px', fontSize: '9px', fontWeight: '600' }}>
                                {s}
                              </span>
                            ))}
                            {cand.matched_skills.length === 0 && <span style={{ color: '#94a3b8', fontStyle: 'italic' }}>None</span>}
                          </div>
                        </td>
                      ))}
                    </tr>

                    {/* Missing Stack Row */}
                    <tr style={{ borderBottom: '1px solid #e2e8f0' }}>
                      <td style={{ padding: '10px', fontWeight: '700', color: '#475569', backgroundColor: '#f8fafc' }}>Missing Stack</td>
                      {weightedMatchResults.map(cand => (
                        <td key={cand.candidate_name} style={{ padding: '10px' }}>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '3px', justifyContent: 'center' }}>
                            {cand.missing_skills.map(s => (
                              <span key={s} style={{ padding: '1px 4px', background: '#ffebee', border: '1px solid #ffcdd2', color: '#c2185b', borderRadius: '3px', fontSize: '9px', fontWeight: '600' }}>
                                {s}
                              </span>
                            ))}
                            {cand.missing_skills.length === 0 && <span style={{ color: '#2e7d32', fontWeight: '700' }}>✓ Perfect Match</span>}
                          </div>
                        </td>
                      ))}
                    </tr>
                  </tbody>
                </table>
              </div>



            </div>

            {/* Actions Bar */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', padding: '16px 24px', borderTop: '1px solid #e2e8f0', gap: '10px' }}>
              <button
                onClick={() => {
                  if (navigator.clipboard && window.isSecureContext) {
                    navigator.clipboard.writeText(reportText)
                      .then(() => {
                        setToastMessage("Plain text report copied!");
                        setShowToast(true);
                      })
                      .catch(() => {
                        fallbackCopyText(reportText, "Plain text report copied!");
                      });
                  } else {
                    fallbackCopyText(reportText, "Plain text report copied!");
                  }
                }}
                style={{ padding: '8px 16px', fontSize: '12px', border: '1px solid #cbd5e1', backgroundColor: 'white', color: '#475569', borderRadius: '6px', cursor: 'pointer', fontWeight: '700' }}
              >
                📋 Copy Plain Text
              </button>

              <button
                onClick={handleDownloadDoc}
                style={{ padding: '8px 16px', fontSize: '12px', border: '1px solid #cbd5e1', backgroundColor: '#eff6ff', color: '#1e40af', borderRadius: '6px', cursor: 'pointer', fontWeight: '700' }}
              >
                📝 Download Word (.doc)
              </button>

              <button
                onClick={handlePrintPdf}
                style={{ padding: '8px 16px', fontSize: '12px', border: 'none', backgroundColor: '#4f46e5', color: 'white', borderRadius: '6px', cursor: 'pointer', fontWeight: '700', boxShadow: '0 2px 4px rgba(79,70,229,0.15)' }}
              >
                📄 Print / Save as PDF
              </button>

              <button
                onClick={() => setShowReportModal(false)}
                style={{ padding: '8px 16px', fontSize: '12px', border: '1px solid #cbd5e1', backgroundColor: '#f1f5f9', color: '#475569', borderRadius: '6px', cursor: 'pointer', fontWeight: '700' }}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      <CandidateProfileModal
        isOpen={!!profileCandidate}
        onClose={() => setProfileCandidate(null)}
        candidate={profileCandidate}
      />
 
      {showToast && <Toast message={toastMessage} type="success" onClose={() => setShowToast(false)} />}
    </div>
  );
}
