from fastapi import APIRouter, HTTPException
from app.schemas.auth_schema import RegisterRequest
from app.services.auth_service import create_user
from app.schemas.auth_schema import LoginRequest
from app.services.auth_service import login_user
from app.utils.jwt_handler import create_access_token

from app.middleware.auth_middleware import get_current_user
from fastapi import Depends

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
    

@router.post("/login")
def login(user: LoginRequest):

    db_user = login_user(
        user.email,
        user.password
    )

    if not db_user:

        raise HTTPException(
            status_code=401,
            detail="Invalid credentials"
        )

    token = create_access_token({
        "user_id": db_user["id"],
        "email": db_user["email"]
    })

    return {
        "access_token": token,
        "token_type": "bearer"
    }    

@router.get("/me")
def get_me(
    current_user = Depends(get_current_user)
):

    return {
        "user": current_user
    }