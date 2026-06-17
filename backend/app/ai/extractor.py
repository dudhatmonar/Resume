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