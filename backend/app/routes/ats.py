from fastapi import APIRouter, Depends
from pydantic import BaseModel
from typing import Literal

from app.database.supabase_client import supabase
from app.middleware.auth_middleware import get_current_user

router = APIRouter(
    prefix="/ats",
    tags=["ATS"]
)

class StatusUpdate(BaseModel):
    status: Literal[
        "Not Applied",
        "Applied",
        "Screening",
        "Shortlisted",
        "Interview",
        "Selected",
        "Rejected"
    ]


@router.patch("/status/{resume_id}")
def update_status(
    resume_id: str,
    data: StatusUpdate,
    current_user = Depends(get_current_user)
):

    response = (
        supabase
        .table("resumes")
        .update({
            "status": data.status
        })
        .eq("id", resume_id)
        .execute()
    )

    return response.data