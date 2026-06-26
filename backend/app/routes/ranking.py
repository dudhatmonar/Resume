from fastapi import APIRouter, Depends
from app.database.supabase_client import supabase
from app.middleware.auth_middleware import get_current_user

router = APIRouter(
    prefix="/ranking",
    tags=["Ranking"]
)

@router.get("/{job_id}")
def get_ranking(job_id: str, current_user = Depends(get_current_user)):

    scores = (
        supabase
        .table("candidate_scores")
        .select("*")
        .eq("job_id", job_id)
        .order("match_score", desc=True)
        .execute()
    )

    result = []

    for score in scores.data:

        resume = (
            supabase
            .table("resumes")
            .select("*")
            .eq("id", score["resume_id"])
            .execute()
        )

        if resume.data:

            result.append({
                "candidate_name": resume.data[0]["candidate_name"],
                "match_score": score["match_score"]
            })

    return result
    
