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

    if not scores.data:
        return []

    resume_ids = [score["resume_id"] for score in scores.data]

    # Bulk fetch all resumes in a single query
    resumes = (
        supabase
        .table("resumes")
        .select("*")
        .in_("id", resume_ids)
        .execute()
    )

    resume_map = {r["id"]: r for r in resumes.data}
    result = []

    for score in scores.data:
        r_data = resume_map.get(score["resume_id"])
        if r_data:
            result.append({
                "resume_id": r_data.get("id"),
                "candidate_name": r_data.get("candidate_name"),
                "email": r_data.get("email"),
                "phone": r_data.get("phone"),
                "file_url": r_data.get("file_url"),
                "match_score": score["match_score"],
                "matched_skills": score.get("matched_skills", []),
                "missing_skills": score.get("missing_skills", [])
            })

    # Read resume uploader mapping from local SQLite notes db
    from app.routes.notes import get_db_connection
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT resume_id, uploaded_by FROM recruiter_notes")
        rows = cursor.fetchall()
        ownership = {row["resume_id"]: row["uploaded_by"] for row in rows}
        conn.close()
    except Exception as e:
        print(f"Error fetching resume ownership mappings for ranking: {e}")
        ownership = {}

    user_email = current_user.get("email", "")
    filtered_result = []
    for item in result:
        res_id = item["resume_id"]
        uploader = ownership.get(res_id, "")
        if user_email and uploader and uploader != user_email:
            continue
        filtered_result.append(item)

    return filtered_result
    
