from fastapi import APIRouter, UploadFile, File
from app.services.resume_summary import generate_summary
import shutil
import os

from app.ai.parser import (
    extract_pdf_text,
    extract_docx_text
)

from app.services.resume_service import (
    save_resume
)

from app.ai.extractor import (
    extract_email,
    extract_phone,
    extract_name,
    extract_skills
)





router = APIRouter(
    prefix="/resumes",
    tags=["Resumes"]
)

UPLOAD_DIR = "uploads"

os.makedirs(
    UPLOAD_DIR,
    exist_ok=True
)

@router.post("/upload")
async def upload_resume(
    file: UploadFile = File(...)
):

    file_path = os.path.join(
        UPLOAD_DIR,
        file.filename
    )

    with open(file_path, "wb") as buffer:
        shutil.copyfileobj(
            file.file,
            buffer
        )

    text = ""

    if file.filename.endswith(".pdf"):
        text = extract_pdf_text(file_path)

    elif file.filename.endswith(".docx"):
        text = extract_docx_text(file_path)

    candidate_name = extract_name(text)

    email = extract_email(text)

    phone = extract_phone(text)

    skills = extract_skills(text)        

    saved_resume = save_resume({
    "file_url": file.filename,
    "extracted_text": text,
    "candidate_name": candidate_name,
    "email": email,
    "phone": phone,
    "skills": skills
})

    resume_id = saved_resume[0]['id'] if saved_resume else None

    return {
        "message": "Resume Uploaded",
        "resume_id": resume_id,
        "candidate_name": candidate_name,
        "email": email,
        "phone": phone,
        "skills": skills if skills else [],
        "characters": len(text)
    }

@router.post("/resume-summary")
def resume_summary(data: dict):
    text = data.get("text", "")

    result = generate_summary(text)

    return {
        "status": "success",
        "data": result
    }