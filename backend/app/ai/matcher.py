import re

def extract_candidate_experience(text):
    """
    Heuristically extracts years of experience from resume text using regex.
    """
    if not text or not isinstance(text, str):
        return 0
        
    # Standard patterns: e.g. "5+ years", "3 years of experience", "10 yrs"
    patterns = [
        r'(\d+)\+?\s*(?:years?|yrs?)\b',
        r'(?:experience|work|history)\s*(?:of)?\s*(\d+)\+?\s*(?:years?|yrs?)\b'
    ]
    
    found_years = []
    
    # Scan line by line or search the entire text
    for pattern in patterns:
        try:
            matches = re.findall(pattern, text, re.IGNORECASE)
            for m in matches:
                try:
                    found_years.append(int(m))
                except ValueError:
                    pass
        except Exception:
            pass
                
    if found_years:
        max_years = max(found_years)
        return max_years if max_years <= 40 else 0
        
    return 0


def check_section_completeness(text):
    """
    Scores section completeness out of 100 based on presence of key headings/terms.
    """
    if not text or not isinstance(text, str):
        return 0
        
    score = 0
    text_lower = text.lower()
    
    # 1. Experience Section
    if any(k in text_lower for k in ["experience", "employment", "history", "work", "job"]):
        score += 25
        
    # 2. Education Section
    if any(k in text_lower for k in ["education", "academic", "university", "college", "degree"]):
        score += 25
        
    # 3. Skills Section
    if any(k in text_lower for k in ["skills", "technologies", "competencies", "tools"]):
        score += 25
        
    # 4. Summary Section
    if any(k in text_lower for k in ["summary", "objective", "profile", "about me", "introduction"]):
        score += 25
        
    return score


def calculate_match_score(
    job_skills,
    candidate_skills,
    candidate_text="",
    email=None,
    phone=None,
    job_experience=0
):
    # Normalize job_skills and candidate_skills
    if job_skills is None:
        job_skills = []
    elif isinstance(job_skills, str):
        if job_skills.startswith('[') and job_skills.endswith(']'):
            try:
                import json
                job_skills = json.loads(job_skills)
            except:
                job_skills = [s.strip() for s in job_skills[1:-1].split(',') if s.strip()]
        else:
            job_skills = [s.strip() for s in job_skills.split(',') if s.strip()]
            
    if candidate_skills is None:
        candidate_skills = []
    elif isinstance(candidate_skills, str):
        if candidate_skills.startswith('[') and candidate_skills.endswith(']'):
            try:
                import json
                candidate_skills = json.loads(candidate_skills)
            except:
                candidate_skills = [s.strip() for s in candidate_skills[1:-1].split(',') if s.strip()]
        else:
            candidate_skills = [s.strip() for s in candidate_skills.split(',') if s.strip()]

    if not hasattr(job_skills, '__iter__'):
        job_skills = []
    if not hasattr(candidate_skills, '__iter__'):
        candidate_skills = []

    # 1. Skill Score (40% weight)
    matched = []
    missing = []
    
    candidate_skills_clean = [str(s).strip().lower() for s in candidate_skills if s is not None]
    candidate_skills_no_space = [re.sub(r'\s+', '', s) for s in candidate_skills_clean]
    
    for req_skill in job_skills:
        if req_skill is None:
            continue
        req_lower = str(req_skill).strip().lower()
        req_no_space = re.sub(r'\s+', '', req_lower)
        
        found = False
        # 1. Try exact or substring matches (e.g. "python" in "python programming")
        for cand_skill in candidate_skills_clean:
            if req_lower == cand_skill or req_lower in cand_skill or cand_skill in req_lower:
                found = True
                break
                
        # 2. Try space-agnostic matches as fallback (e.g. "java script" vs "javascript")
        if not found:
            for cand_no_space in candidate_skills_no_space:
                if req_no_space == cand_no_space or req_no_space in cand_no_space or cand_no_space in req_no_space:
                    found = True
                    break
                    
        if found:
            matched.append(req_skill)
        else:
            missing.append(req_skill)

    skill_score = 0
    if len(job_skills) > 0:
        skill_score = (
            len(matched)
            /
            len(job_skills)
        ) * 100
        
    # 2. Experience Score (30% weight)
    candidate_exp = extract_candidate_experience(candidate_text)
    
    try:
        job_exp_val = float(job_experience) if job_experience is not None else 0.0
    except (ValueError, TypeError):
        job_exp_val = 0.0
        
    if job_exp_val <= 0:
        experience_score = 100.0
    else:
        experience_score = min(100.0, (candidate_exp / job_exp_val) * 100)
        
    # 3. Formatting/Parseability Score (20% weight)
    formatting_score = 0
    if email:
        formatting_score += 50
    if phone:
        formatting_score += 50
        
    # 4. Section Completeness Score (10% weight)
    completeness_score = check_section_completeness(candidate_text)
    
    # Calculate final weighted ATS Score
    final_score = (
        (skill_score * 0.40) +
        (experience_score * 0.30) +
        (formatting_score * 0.20) +
        (completeness_score * 0.10)
    )
    
    return {
        "score": round(final_score, 2),
        "skill_score": round(skill_score, 2),
        "experience_score": round(experience_score, 2),
        "formatting_score": round(formatting_score, 2),
        "completeness_score": round(completeness_score, 2),
        "matched_skills": matched,
        "missing_skills": missing,
        "candidate_experience_parsed": candidate_exp
    }