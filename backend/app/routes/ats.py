from fastapi import APIRouter
from pydantic import BaseModel
from typing import Literal

from app.database.supabase_client import supabase

router = APIRouter(
    prefix="/ats",
    tags=["ATS"]
)

class StatusUpdate(BaseModel):
    status: Literal[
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
    data: StatusUpdate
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