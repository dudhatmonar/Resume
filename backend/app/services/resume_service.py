from app.database.supabase_client import supabase

def save_resume(data):

    response = (
        supabase
        .table("resumes")
        .insert(data)
        .execute()
    )

    return response.data