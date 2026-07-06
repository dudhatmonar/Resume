from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from app.middleware.auth_middleware import get_current_user

router = APIRouter(
    prefix="/outreach",
    tags=["Outreach Email Generator"]
)

class OutreachGenerateRequest(BaseModel):
    candidate_name: str
    email: str
    job_title: str
    match_score: float
    template_type: str  # 'interview' | 'screening' | 'rejection'
    matched_skills: list[str] = []

@router.post("/generate")
def generate_email_outreach(
    payload: OutreachGenerateRequest,
    current_user = Depends(get_current_user)
):
    name = payload.candidate_name
    role = payload.job_title
    score = round(payload.match_score)
    skills_str = ", ".join(payload.matched_skills) if payload.matched_skills else "your technical background"
    
    subject = ""
    body = ""

    if payload.template_type == "interview":
        subject = f"Interview Invitation: {role} opening at our Company"
        body = (
            f"Dear {name},\n\n"
            f"Thank you for applying to the {role} position! Our recruiting team has reviewed your application details and "
            f"we are highly impressed by your qualifications.\n\n"
            f"In particular, our screening tool matched your background at a solid score of {score}% suitability, "
            f"highlighting your expertise in areas such as: {skills_str}.\n\n"
            f"We would love to invite you for a 30-minute technical interview (via Google Meet) to learn more about your "
            f"experience and discuss how your skills align with our engineering requirements.\n\n"
            f"Please let us know your availability over the next few days, or share a link to your calendar.\n\n"
            f"Looking forward to speaking with you!\n\n"
            f"Best regards,\n"
            f"Recruiting Team"
        )
    elif payload.template_type == "screening":
        subject = f"Let's Connect: {role} role screening call"
        body = (
            f"Hi {name},\n\n"
            f"I hope you are doing well.\n\n"
            f"I am reaching out from the recruitment team regarding your application for the {role} position. "
            f"We noticed your strong matching credentials (scoring {score}% in our system match score) and want to learn "
            f"more about your experience working with {skills_str}.\n\n"
            f"Are you available for a brief, 15-minute introductory phone call sometime this week? If so, please let me "
            f"know which dates/times work best for you, and the best number to reach you at.\n\n"
            f"Thank you and hope to speak soon!\n\n"
            f"Best,\n"
            f"Recruiting Team"
        )
    elif payload.template_type == "rejection":
        subject = f"Application Status: {role} position"
        body = (
            f"Dear {name},\n\n"
            f"Thank you for your interest in the {role} position and for taking the time to share your credentials with us.\n\n"
            f"We appreciate your impressive technical background, especially your capabilities in {skills_str}. "
            f"However, after careful review of all candidates, we have decided to move forward with other applicants "
            f"whose profiles align more closely with our specific requirements at this time.\n\n"
            f"We will keep your resume in our talent pool and reach out if another position opens up that fits your profile.\n\n"
            f"We wish you the very best of luck in your job search and future professional endeavors.\n\n"
            f"Sincerely,\n"
            f"Recruitment Team"
        )
    else:
        raise HTTPException(status_code=400, detail="Invalid template_type specified. Use 'interview', 'screening', or 'rejection'.")

    return {
        "subject": subject,
        "body": body,
        "candidate_name": name,
        "email": payload.email,
        "template_type": payload.template_type
    }
