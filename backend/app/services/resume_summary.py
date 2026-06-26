import spacy
from app.ai.extractor import (
    extract_email,
    extract_phone,
    extract_name,
    extract_skills
)

nlp = spacy.load("en_core_web_sm")


def extract_keywords(text):
    doc = nlp(text)

    nouns = []
    for token in doc:
        if token.pos_ in ["NOUN", "PROPN"] and not token.is_stop:
            nouns.append(token.text.lower())

    return list(set(nouns))


def generate_summary(text):
    doc = nlp(text)
    
    # 1. Basic Metadata Extraction
    candidate_name = extract_name(text) or "Not specified"
    email = extract_email(text) or "Not found"
    phone = extract_phone(text) or "Not found"
    skills = extract_skills(text)
    
    # 2. Sentences extraction
    sentences = [s.text.strip() for s in doc.sents]
    
    # Filter out sentences that are just name, email, phone or short fragments
    clean_sentences = []
    for s in sentences:
        s_clean = s.replace('\n', ' ').strip()
        if len(s_clean) < 15:
            continue
        if "@" in s_clean or (any(char.isdigit() for char in s_clean) and len(s_clean) < 30):
            continue
        clean_sentences.append(s_clean)
        
    # 3. Extract Executive Summary (objective / introduction)
    intro_sentences = []
    for s in clean_sentences[:6]:
        if any(keyword in s.lower() for keyword in ["summary", "objective", "profile", "about", "motivated", "experienced", "professional", "seeking", "years of experience"]):
            intro_sentences.append(s)
            
    if not intro_sentences:
        intro_sentences = clean_sentences[:3]
        
    exec_summary = " ".join(intro_sentences[:3])
    if not exec_summary:
        exec_summary = "No executive summary found in resume text."
        
    # 4. Extract Experience Highlights
    experience_verbs = [
        "develop", "implement", "design", "lead", "manage", "create", "build", 
        "engineer", "optimize", "spearhead", "coordinate", "collaborate", "program",
        "work", "write", "support", "maintain", "direct", "head"
    ]
    exp_sentences = []
    for s in clean_sentences:
        s_lower = s.lower()
        if s in intro_sentences:
            continue
        if any(verb in s_lower for verb in experience_verbs) or any(role in s_lower for role in ["engineer", "developer", "analyst", "manager", "consultant", "specialist"]):
            clean_s = s.strip("-*• ")
            exp_sentences.append(clean_s)
            if len(exp_sentences) >= 3:
                break
                
    # 5. Extract Education Highlights
    edu_keywords = ["bachelor", "master", "degree", "university", "college", "institute", "graduate", "b.tech", "m.tech", "b.sc", "m.sc", "bba", "mba", "phd", "school", "education"]
    edu_sentences = []
    for s in clean_sentences:
        s_lower = s.lower()
        if any(keyword in s_lower for keyword in edu_keywords):
            clean_s = s.strip("-*• ")
            edu_sentences.append(clean_s)
            if len(edu_sentences) >= 2:
                break
                
    # 6. Recruiter Assessment
    strengths_list = ", ".join(skills) if skills else "General technical skills"
    recommended_roles = []
    if any(s in skills for s in ["React", "HTML", "CSS", "Javascript"]):
        recommended_roles.append("Frontend Developer")
    if any(s in skills for s in ["Python", "FastAPI", "Django", "Spring Boot", "Java", "Node.js"]):
        recommended_roles.append("Backend Engineer")
    if any(s in skills for s in ["AWS", "Docker", "Kubernetes", "CI/CD"]):
        recommended_roles.append("DevOps Engineer")
    if not recommended_roles:
        recommended_roles.append("Software Associate")
        
    outreach_status = "Ready to contact (Email & Phone available)" if email != "Not found" and phone != "Not found" else "Incomplete contact details"
    
    # 7. Construct structured summary text for hiring manager
    summary_parts = [
        "=========================================",
        "        CANDIDATE ASSESSMENT PROFILE      ",
        "=========================================",
        f"Candidate Name: {candidate_name}",
        f"Contact Info:   {email} | {phone}",
        "",
        "EXECUTIVE OVERVIEW:",
        "------------------",
        exec_summary,
        ""
    ]
    
    if skills:
        summary_parts.extend([
            "CORE COMPETENCIES & KEY SKILLS:",
            "-------------------------------",
            " • " + "\n • ".join(skills),
            ""
        ])
        
    if exp_sentences:
        summary_parts.extend([
            "PROFESSIONAL EXPERIENCE HIGHLIGHTS:",
            "-----------------------------------",
            " • " + "\n • ".join(exp_sentences),
            ""
        ])
        
    if edu_sentences:
        summary_parts.extend([
            "EDUCATION & ACADEMIC BACKGROUND:",
            "--------------------------------",
            " • " + "\n • ".join(edu_sentences),
            ""
        ])
        
    summary_parts.extend([
        "RECRUITER HIRING ASSESSMENT:",
        "----------------------------",
        f" • Identified Strengths: {strengths_list}",
        f" • Recommended Roles:   {', '.join(recommended_roles)}",
        f" • Outreach Status:     {outreach_status}",
        "========================================="
    ])
    
    summary_text = "\n".join(summary_parts)
    keywords = extract_keywords(text)
    
    return {
        "summary": summary_text,
        "keywords": keywords[:10]
    }