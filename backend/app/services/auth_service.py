from app.database.supabase_client import supabase
from app.utils.security import hash_password
from app.utils.security import verify_password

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

def login_user(email, password):

    response = (
        supabase
        .table("users")
        .select("*")
        .eq("email", email)
        .execute()
    )

    users = response.data

    if not users:
        return None

    user = users[0]

    valid = verify_password(
        password,
        user["password_hash"]
    )

    if not valid:
        return None

    return user