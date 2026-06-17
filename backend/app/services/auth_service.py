from app.database.supabase_client import supabase
from app.utils.security import hash_password

def create_user(name, email, password):

    hashed_password = hash_password(password)

    data = {
        "name": name,
        "email": email,
        "password_hash": hashed_password,
        "role": "recruiter"
    }

    response = (
        supabase
        .table("users")
        .insert(data)
        .execute()
    )

    return response.data