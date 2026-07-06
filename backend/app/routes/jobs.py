from fastapi import APIRouter, Depends

from app.schemas.job_schema import (
    JobCreate,
    JobUpdate
)

from app.services.job_service import (
    create_job,
    get_jobs,
    get_job,
    update_job,
    delete_job
)

from app.middleware.auth_middleware import get_current_user

router = APIRouter(
    prefix="/jobs",
    tags=["Jobs"]
)


@router.post("/")
def create(job: JobCreate, current_user = Depends(get_current_user)):
    supabase_payload = {
        "title": job.title,
        "description": job.description,
        "required_skills": job.required_skills,
        "experience_required": job.experience_required,
        "location": job.location
    }
    res = create_job(supabase_payload)
    if res and len(res) > 0:
        job_id = res[0].get("id")
        if job_id:
            from app.routes.notes import get_db_connection
            try:
                conn = get_db_connection()
                cursor = conn.cursor()
                cursor.execute("""
                    INSERT INTO recruiter_jobs (job_id, created_by, department, education, salary, status)
                    VALUES (?, ?, ?, ?, ?, ?)
                    ON CONFLICT(job_id) DO UPDATE SET
                        created_by = excluded.created_by,
                        department = excluded.department,
                        education = excluded.education,
                        salary = excluded.salary,
                        status = excluded.status
                """, (job_id, current_user.get("email", ""), job.department, job.education, job.salary, job.status or "Open"))
                conn.commit()
                conn.close()
            except Exception as e:
                print(f"Error saving created_by job association: {e}")
            res[0]["created_by"] = current_user.get("email", "")
            res[0]["department"] = job.department or ""
            res[0]["education"] = job.education or ""
            res[0]["salary"] = job.salary or ""
            res[0]["status"] = job.status or "Open"
    return res


@router.get("/")
def get_all(current_user = Depends(get_current_user)):
    jobs_data = get_jobs()
    from app.routes.notes import get_db_connection
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT job_id, created_by, department, education, salary, status FROM recruiter_jobs")
        rows = cursor.fetchall()
        job_meta = {
            row["job_id"]: {
                "created_by": row["created_by"],
                "department": row["department"] or "",
                "education": row["education"] or "",
                "salary": row["salary"] or "",
                "status": row["status"] or "Open"
            } for row in rows
        }
        conn.close()
    except Exception as e:
        print(f"Error fetching job ownership mappings: {e}")
        job_meta = {}

    for job in jobs_data:
        meta = job_meta.get(job.get("id"), {})
        job["created_by"] = meta.get("created_by", "")
        job["department"] = meta.get("department", "")
        job["education"] = meta.get("education", "")
        job["salary"] = meta.get("salary", "")
        job["status"] = meta.get("status", "Open")

    return jobs_data


@router.get("/{job_id}")
def get_single(job_id: str, current_user = Depends(get_current_user)):
    job_data = get_job(job_id)
    if job_data:
        from app.routes.notes import get_db_connection
        try:
            conn = get_db_connection()
            cursor = conn.cursor()
            cursor.execute("SELECT created_by, department, education, salary, status FROM recruiter_jobs WHERE job_id = ?", (job_id,))
            row = cursor.fetchone()
            if row:
                job_data["created_by"] = row["created_by"]
                job_data["department"] = row["department"] or ""
                job_data["education"] = row["education"] or ""
                job_data["salary"] = row["salary"] or ""
                job_data["status"] = row["status"] or "Open"
            else:
                job_data["created_by"] = ""
                job_data["department"] = ""
                job_data["education"] = ""
                job_data["salary"] = ""
                job_data["status"] = "Open"
            conn.close()
        except Exception as e:
            print(f"Error fetching job metadata: {e}")
    return job_data


@router.put("/{job_id}")
def update(
    job_id: str,
    job: JobUpdate,
    current_user = Depends(get_current_user)
):
    supabase_payload = {
        "title": job.title,
        "description": job.description,
        "required_skills": job.required_skills,
        "experience_required": job.experience_required,
        "location": job.location
    }
    res = update_job(job_id, supabase_payload)
    from app.routes.notes import get_db_connection
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("""
            INSERT INTO recruiter_jobs (job_id, department, education, salary, status)
            VALUES (?, ?, ?, ?, ?)
            ON CONFLICT(job_id) DO UPDATE SET
                department = excluded.department,
                education = excluded.education,
                salary = excluded.salary,
                status = excluded.status
        """, (job_id, job.department, job.education, job.salary, job.status or "Open"))
        conn.commit()
        conn.close()
    except Exception as e:
        print(f"Error updating job metadata: {e}")
    if res and len(res) > 0:
        res[0]["created_by"] = current_user.get("email", "")
        res[0]["department"] = job.department or ""
        res[0]["education"] = job.education or ""
        res[0]["salary"] = job.salary or ""
        res[0]["status"] = job.status or "Open"
    return res


@router.delete("/{job_id}")
def delete(job_id: str, current_user = Depends(get_current_user)):

    return delete_job(job_id)