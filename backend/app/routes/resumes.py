from fastapi import APIRouter, UploadFile, File, Depends, HTTPException, Form, Query
from app.services.resume_summary import generate_summary
import shutil
import os
import time
import re
import requests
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
    extract_skills,
    extract_education,
    extract_experience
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

def get_google_drive_file_id(url: str):
    if not url:
        return None
    # Standard file view pattern
    match = re.search(r'/file/d/([a-zA-Z0-9_-]+)', url)
    if match:
        return match.group(1)
    # open?id= pattern
    match = re.search(r'[?&]id=([a-zA-Z0-9_-]+)', url)
    if match:
        return match.group(1)
    # docs document pattern
    match = re.search(r'/document/d/([a-zA-Z0-9_-]+)', url)
    if match:
        return match.group(1)
    return None

def download_google_drive_file(url: str, save_path: str):
    file_id = get_google_drive_file_id(url)
    if not file_id:
        raise HTTPException(status_code=400, detail="Invalid Google Drive link. Could not parse File ID.")
        
    download_urls = [
        f"https://docs.google.com/document/d/{file_id}/export?format=pdf",
        f"https://drive.google.com/uc?export=download&id={file_id}",
        f"https://drive.google.com/uc?export=download&id={file_id}&confirm=t"
    ]
    
    success = False
    last_err = ""
    
    for dl_url in download_urls:
        try:
            response = requests.get(dl_url, stream=True, timeout=15)
            if response.status_code == 200:
                content_type = response.headers.get('content-type', '')
                if 'text/html' in content_type and ('Google' in response.text or 'login' in response.text.lower()):
                    raise Exception("Access Denied. Google Drive file is private. Please set sharing to 'Anyone with the link can view'.")
                
                with open(save_path, "wb") as f:
                    for chunk in response.iter_content(chunk_size=8192):
                        f.write(chunk)
                success = True
                break
        except Exception as e:
            last_err = str(e)
            continue
            
    if not success:
        raise HTTPException(
            status_code=400, 
            detail=last_err if last_err else "Failed to download document from Google Drive. Verify link and sharing permissions."
        )

@router.get("/")
def get_all_resumes(
    current_user = Depends(get_current_user)
):
    response = (
        supabase
        .table("resumes")
        .select("*")
        .execute()
    )
    resumes_list = response.data
    
    from app.routes.notes import get_db_connection
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT resume_id, uploaded_by, education, experience FROM recruiter_notes")
        rows = cursor.fetchall()
        conn.close()
        meta_map = {
            row["resume_id"]: {
                "uploaded_by": row["uploaded_by"],
                "education": row["education"] or "Not Specified",
                "experience": row["experience"] or "Fresher"
            } for row in rows
        }
    except Exception as e:
        print(f"Error reading metadata from SQLite: {e}")
        meta_map = {}
        
    for r in resumes_list:
        meta = meta_map.get(r.get("id"), {})
        r["uploaded_by"] = meta.get("uploaded_by", "")
        r["education"] = meta.get("education", "Not Specified")
        r["experience"] = meta.get("experience", "Fresher")
        
    return resumes_list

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
    file: UploadFile = File(None),
    resume_url: str = Form(None),
    overwrite: bool = Query(False),
    create_new: bool = Query(False),
    current_user = Depends(get_current_user)
):
    if not file and not resume_url:
        raise HTTPException(status_code=400, detail="Please select a file to upload or paste a Google Drive link.")

    filename = ""
    is_link = False

    if resume_url:
        is_link = True
        file_id = get_google_drive_file_id(resume_url)
        if not file_id:
            raise HTTPException(status_code=400, detail="Invalid Google Drive URL. Could not parse File ID.")
        
        filename = f"gdrive_{file_id}.pdf"
        file_path = os.path.join(UPLOAD_DIR, filename)
        
        download_google_drive_file(resume_url, file_path)
    else:
        filename = file.filename
        existing = (
            supabase
            .table("resumes")
            .select("*")
            .eq("file_url", filename)
            .execute()
        )

        if existing.data and not overwrite and not create_new:
            raise HTTPException(
                status_code=409,
                detail={
                    "error": "duplicate_file",
                    "message": f"A resume with filename '{file.filename}' already exists.",
                    "filename": file.filename,
                    "candidate_name": existing.data[0].get("candidate_name", "Unknown")
                }
            )

        if existing.data and create_new:
            name_part, ext_part = os.path.splitext(file.filename)
            filename = f"{name_part}_{int(time.time())}{ext_part}"

        file_path = os.path.join(UPLOAD_DIR, filename)
        with open(file_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)

    text = ""
    if filename.endswith(".pdf") or is_link:
        text = extract_pdf_text(file_path)
    elif filename.endswith(".docx"):
        text = extract_docx_text(file_path)

    candidate_name = extract_name(text)
    email = extract_email(text)
    phone = extract_phone(text)
    skills = extract_skills(text)
    education = extract_education(text)
    experience = extract_experience(text)
    projects = extract_projects(text)

    db_file_url = resume_url if is_link else filename

    existing_entry = (
        supabase
        .table("resumes")
        .select("*")
        .eq("file_url", db_file_url)
        .execute()
    )

    if existing_entry.data and not overwrite and not create_new:
        raise HTTPException(
            status_code=409,
            detail={
                "error": "duplicate_file",
                "message": f"A resume reference with link/path '{db_file_url}' already exists.",
                "filename": db_file_url,
                "candidate_name": existing_entry.data[0].get("candidate_name", "Unknown")
            }
        )
 
    if existing_entry.data and overwrite:
        resume_id = existing_entry.data[0]['id']
        supabase.table("resumes").update({
            "extracted_text": text,
            "candidate_name": candidate_name,
            "email": email,
            "phone": phone,
            "skills": skills
        }).eq("id", resume_id).execute()
    elif existing_entry.data and create_new:
        if is_link:
            name_part = db_file_url
            db_file_url = f"{name_part}?version={int(time.time())}"
        saved_resume = save_resume({
            "file_url": db_file_url,
            "extracted_text": text,
            "candidate_name": candidate_name,
            "email": email,
            "phone": phone,
            "skills": skills
        })
        resume_id = saved_resume[0]['id'] if saved_resume else None
    else:
        saved_resume = save_resume({
            "file_url": db_file_url,
            "extracted_text": text,
            "candidate_name": candidate_name,
            "email": email,
            "phone": phone,
            "skills": skills
        })
        resume_id = saved_resume[0]['id'] if saved_resume else None

    if resume_id:
        from app.routes.notes import get_db_connection
        try:
            conn = get_db_connection()
            cursor = conn.cursor()
            cursor.execute("""
                INSERT INTO recruiter_notes (resume_id, uploaded_by, education, experience, projects)
                VALUES (?, ?, ?, ?, ?)
                ON CONFLICT(resume_id) DO UPDATE SET
                    uploaded_by = excluded.uploaded_by,
                    education = excluded.education,
                    experience = excluded.experience,
                    projects = excluded.projects
            """, (resume_id, current_user.get("email", ""), education, experience, projects))
            conn.commit()
            conn.close()
        except Exception as e:
            print(f"Error saving uploaded_by association: {e}")

    return {
        "message": "Resume Uploaded Successfully",
        "resume_id": resume_id,
        "candidate_name": candidate_name,
        "email": email,
        "phone": phone,
        "skills": skills if skills else [],
        "education": education,
        "experience": experience,
        "projects": projects,
        "characters": len(text),
        "file_url": db_file_url,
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
        
    resume_data = response.data[0]
    
    from app.routes.notes import get_db_connection
    uploaded_by = ""
    education = "Not Specified"
    experience = "Fresher"
    projects = "Not Specified"
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT uploaded_by, education, experience, projects FROM recruiter_notes WHERE resume_id = ?", (resume_id,))
        row = cursor.fetchone()
        conn.close()
        if row:
            uploaded_by = row["uploaded_by"] or ""
            education = row["education"] or "Not Specified"
            experience = row["experience"] or "Fresher"
            projects = row.get("projects") or "Not Specified"
    except Exception as e:
        print(f"Error reading metadata from SQLite: {e}")
        
    resume_data["uploaded_by"] = uploaded_by
    resume_data["education"] = education
    resume_data["experience"] = experience
    resume_data["projects"] = projects
    return resume_data

@router.post("/resume-summary")
def resume_summary(data: dict):
    text = data.get("text", "")

    result = generate_summary(text)

    return {
        "status": "success",
        "data": result
    }

@router.delete("/{resume_id}")
def delete_resume(
    resume_id: str,
    current_user = Depends(get_current_user)
):
    # 1. Fetch resume to get the file url
    res = (
        supabase
        .table("resumes")
        .select("file_url")
        .eq("id", resume_id)
        .execute()
    )
    if not res.data:
        raise HTTPException(status_code=404, detail="Resume not found")

    file_url = res.data[0]["file_url"]

    # 2. Delete scores from database
    supabase.table("candidate_scores").delete().eq("resume_id", resume_id).execute()

    # 3. Delete from resumes table
    supabase.table("resumes").delete().eq("id", resume_id).execute()

    # 4. Remove physical file if it exists
    file_path = os.path.join(UPLOAD_DIR, file_url)
    if os.path.exists(file_path):
        try:
            os.remove(file_path)
        except Exception as e:
            print(f"Error removing file {file_path}: {e}")

    return {"message": "Resume successfully deleted and cleaned from database"}