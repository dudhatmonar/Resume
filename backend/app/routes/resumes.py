from fastapi import APIRouter, UploadFile, File, Depends, HTTPException
from app.services.resume_summary import generate_summary
import shutil
import os
import time
from app.middleware.auth_middleware import get_current_user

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

from app.database.supabase_client import supabase

@router.get("/check")
def check_resume_exists(
    filename: str,
    current_user = Depends(get_current_user)
):
    response = (
        supabase
        .table("resumes")
        .select("id, candidate_name, file_url")
        .eq("file_url", filename)
        .execute()
    )
    exists = len(response.data) > 0
    candidate_name = response.data[0]["candidate_name"] if exists else None
    file_url = response.data[0]["file_url"] if exists else None
    return {
        "exists": exists,
        "candidate_name": candidate_name,
        "file_url": file_url
    }

@router.post("/upload")
async def upload_resume(
    file: UploadFile = File(...),
    overwrite: bool = False,
    create_new: bool = False,
    current_user = Depends(get_current_user)
):
    # Check if a resume with the same filename exists in the database
    existing = (
        supabase
        .table("resumes")
        .select("*")
        .eq("file_url", file.filename)
        .execute()
    )

    if existing.data and not overwrite and not create_new:
        raise HTTPException(
            status_code=409,
            detail={
                "error": "duplicate_file",
                "message": f"A resume with filename '{file.filename}' already exists.",
                "filename": file.filename
            }
        )

    filename = file.filename
    if existing.data and create_new:
        name_part, ext_part = os.path.splitext(file.filename)
        filename = f"{name_part}_{int(time.time())}{ext_part}"

    file_path = os.path.join(
        UPLOAD_DIR,
        filename
    )

    with open(file_path, "wb") as buffer:
        shutil.copyfileobj(
            file.file,
            buffer
        )

    text = ""

    if filename.endswith(".pdf"):
        text = extract_pdf_text(file_path)

    elif filename.endswith(".docx"):
        text = extract_docx_text(file_path)

    candidate_name = extract_name(text)

    email = extract_email(text)

    phone = extract_phone(text)

    skills = extract_skills(text)        

    if existing.data and overwrite:
        resume_id = existing.data[0]['id']
        supabase.table("resumes").update({
            "extracted_text": text,
            "candidate_name": candidate_name,
            "email": email,
            "phone": phone,
            "skills": skills
        }).eq("id", resume_id).execute()
    else:
        saved_resume = save_resume({
            "file_url": filename,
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
        "characters": len(text),
        "file_url": filename,
        "extracted_text": text
    }

@router.get("/{resume_id}")
def get_resume(
    resume_id: str,
    current_user = Depends(get_current_user)
):
    response = (
        supabase
        .table("resumes")
        .select("*")
        .eq("id", resume_id)
        .execute()
    )
    if not response.data:
        raise HTTPException(status_code=404, detail="Resume not found")
    return response.data[0]

@router.post("/resume-summary")
def resume_summary(data: dict):
    text = data.get("text", "")

    result = generate_summary(text)

    return {
        "status": "success",
        "data": result
    }