from app.database.supabase_client import supabase

def create_job(data):

    response = (
        supabase
        .table("jobs")
        .insert(data)
        .execute()
    )

    return response.data


def get_jobs():

    response = (
        supabase
        .table("jobs")
        .select("*")
        .execute()
    )

    return response.data


def get_job(job_id):

    response = (
        supabase
        .table("jobs")
        .select("*")
        .eq("id", job_id)
        .execute()
    )

    return response.data


def update_job(job_id, data):

    response = (
        supabase
        .table("jobs")
        .update(data)
        .eq("id", job_id)
        .execute()
    )

    return response.data


def delete_job(job_id):

    response = (
        supabase
        .table("jobs")
        .delete()
        .eq("id", job_id)
        .execute()
    )

    return response.data