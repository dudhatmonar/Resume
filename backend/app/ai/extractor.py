import re

SKILLS = [
    "Python",
    "Java",
    "React",
    "FastAPI",
    "Django",
    "Spring Boot",
    "MySQL",
    "PostgreSQL",
    "MongoDB",
    "AWS",
    "Docker",
    "Git"
]

def extract_email(text):

    match = re.search(
        r'[\w\.-]+@[\w\.-]+\.\w+',
        text
    )

    return match.group(0) if match else None


def extract_phone(text):

    match = re.search(
        r'(\+91[\-\s]?)?[0-9]{10}',
        text
    )

    return match.group(0) if match else None


def extract_skills(text):

    found = []

    for skill in SKILLS:

        if skill.lower() in text.lower():
            found.append(skill)

    return found


def extract_name(text):

    lines = text.split("\n")

    for line in lines:

        line = line.strip()

        if len(line) > 3 and len(line) < 40:
            return line

    return None

def extract_education(text):
    if not text:
        return "Not Specified"
    
    patterns = {
        "B.Tech": r'\bb\.?\s*tech\b',
        "M.Tech": r'\bm\.?\s*tech\b',
        "B.Sc": r'\bb\.?\s*sc\b',
        "M.Sc": r'\bm\.?\s*sc\b',
        "BCA": r'\bbca\b',
        "MCA": r'\bmca\b',
        "MBA": r'\bmba\b',
        "Ph.D": r'\bph\.?d\b',
        "Bachelor": r'\bbachelor\b',
        "Master": r'\bmaster\b',
        "B.E.": r'\bb\.?\s*e\.?\b',
        "Diploma": r'\bdiploma\b',
        "High School": r'\bhigh\s*school\b',
        "Secondary": r'\bsecondary\b'
    }
    
    found = []
    text_lower = text.lower()
    
    for degree_name, pattern in patterns.items():
        if re.search(pattern, text_lower):
            found.append(degree_name)
            
    if found:
        return ", ".join(found)
        
    return "Not Specified"

def extract_experience(text):
    if not text:
        return "Fresher"
    patterns = [
        r'(\d+)\+?\s*(year|yr)s?\s*of\s*experience',
        r'(\d+)\+?\s*(year|yr)s?\s*experience',
        r'experience\s*:\s*(\d+)\+?\s*(year|yr)s?',
        r'(\d+)\+?\s*years?'
    ]
    for pat in patterns:
        match = re.search(pat, text, re.IGNORECASE)
        if match:
            val = match.group(1)
            return f"{val} years"
    return "Fresher"

def extract_projects(text):
    if not text:
        return "Not Specified"
        
    # Look for "Projects" or "Academic Projects" or "Personal Projects" heading and extract until next common heading
    match = re.search(r'(?i)\b(projects|academic projects|personal projects)\b[\s\S]*?(?=\b(experience|education|skills|certifications|languages|interests|achievements|summary|profile)\b|$)', text)
    if match:
        projects_text = match.group(0).strip()
        if len(projects_text) > 1500:
            projects_text = projects_text[:1500] + "..."
        return projects_text
        
    return "Not Specified"