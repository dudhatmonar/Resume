from fastapi import APIRouter, HTTPException
from app.schemas.auth_schema import RegisterRequest
from app.services.auth_service import create_user

router = APIRouter(
    prefix="/auth",
    tags=["Authentication"]
)

@router.post("/register")
def register(user: RegisterRequest):

    try:

        result = create_user(
            user.name,
            user.email,
            user.password
        )

        return {
            "message": "User Registered",
            "data": result
        }

    except Exception as e:

        raise HTTPException(
            status_code=500,
            detail=str(e)
        )