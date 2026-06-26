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

    return create_job(
        job.model_dump()
    )


@router.get("/")
def get_all(current_user = Depends(get_current_user)):

    return get_jobs()


@router.get("/{job_id}")
def get_single(job_id: str, current_user = Depends(get_current_user)):

    return get_job(job_id)


@router.put("/{job_id}")
def update(
    job_id: str,
    job: JobUpdate,
    current_user = Depends(get_current_user)
):

    return update_job(
        job_id,
        job.model_dump()
    )


@router.delete("/{job_id}")
def delete(job_id: str, current_user = Depends(get_current_user)):

    return delete_job(job_id)