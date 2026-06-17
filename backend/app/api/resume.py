from fastapi import APIRouter
from app.services.resume_summary import generate_summary

router = APIRouter()


@router.post("/resume-summary")
def resume_summary(data: dict):
    text = data.get("text", "")

    result = generate_summary(text)

    return {
        "status": "success",
        "data": result
    }