from app.database.supabase_client import supabase

def save_match_result(data):

    response = (
        supabase
        .table("candidate_scores")
        .insert(data)
        .execute()
    )

    return response.data