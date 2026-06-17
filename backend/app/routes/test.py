from fastapi import APIRouter
from app.database.supabase_client import supabase

router = APIRouter()

@router.get("/supabase-test")
def supabase_test():

    response = (
        supabase
        .table("users")
        .select("*")
        .execute()
    )

    return response.data