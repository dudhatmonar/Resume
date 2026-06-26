from fastapi import APIRouter, Depends

from app.database.supabase_client import supabase
from app.ai.matcher import calculate_match_score
from app.services.matching_service import save_match_result
from app.middleware.auth_middleware import get_current_user

router = APIRouter(
    prefix="/matching",
    tags=["Matching"]
)

@router.get("/test")
def test():
    return {"message": "matching works"}


@router.post("/{job_id}/{resume_id}")
def match_candidate(
    job_id: str,
    resume_id: str,
    current_user = Depends(get_current_user)
):

    job = (
        supabase
        .table("jobs")
        .select("*")
        .eq("id", job_id)
        .execute()
    )

    resume = (
        supabase
        .table("resumes")
        .select("*")
        .eq("id", resume_id)
        .execute()
    )

    if not job.data:
        return {
            "error": "Job not found"
        }

    if not resume.data:
        return {
            "error": "Resume not found"
        }

    job_data = job.data[0]
    resume_data = resume.data[0]

    result = calculate_match_score(
        job_data["required_skills"],
        resume_data["skills"]
    )

    save_match_result({
        "resume_id": resume_id,
        "job_id": job_id,
        "match_score": result["score"],
        "matched_skills": result["matched_skills"],
        "missing_skills": result["missing_skills"]
    })

    return {
        "resume_id": resume_id,
        "candidate_name": resume_data["candidate_name"],
        "job_title": job_data["title"],
        "match_score": result["score"],
        "matched_skills": result["matched_skills"],
        "missing_skills": result["missing_skills"],
        "file_url": resume_data.get("file_url")
    }