import os
import sqlite3
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from app.middleware.auth_middleware import get_current_user

router = APIRouter(
    prefix="/notes",
    tags=["Recruiter Notes"]
)

DB_PATH = os.path.join("uploads", "recruiter_notes.db")

def get_db_connection():
    os.makedirs("uploads", exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

# Create table on startup
def init_db():
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS recruiter_notes (
            resume_id TEXT PRIMARY KEY,
            rating INTEGER DEFAULT 0,
            comments TEXT DEFAULT ''
        )
    """)
    new_columns = [
        ("coding_score", "INTEGER DEFAULT 0"),
        ("design_score", "INTEGER DEFAULT 0"),
        ("comm_score", "INTEGER DEFAULT 0"),
        ("logic_score", "INTEGER DEFAULT 0"),
        ("recommendation", "TEXT DEFAULT 'No Recommendation'"),
        ("uploaded_by", "TEXT DEFAULT ''"),
        ("education", "TEXT DEFAULT ''"),
        ("experience", "TEXT DEFAULT ''"),
        ("projects", "TEXT DEFAULT ''")
    ]
    for col_name, col_type in new_columns:
        try:
            cursor.execute(f"ALTER TABLE recruiter_notes ADD COLUMN {col_name} {col_type}")
        except sqlite3.OperationalError:
            pass
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS recruiter_jobs (
            job_id TEXT PRIMARY KEY,
            created_by TEXT DEFAULT '',
            department TEXT DEFAULT '',
            education TEXT DEFAULT '',
            salary TEXT DEFAULT '',
            status TEXT DEFAULT 'Open'
        )
    """)
    for col_name in ["department", "education", "salary", "status"]:
        try:
            cursor.execute(f"ALTER TABLE recruiter_jobs ADD COLUMN {col_name} TEXT DEFAULT ''")
        except sqlite3.OperationalError:
            pass
    conn.commit()
    conn.close()

# Run database initializer
init_db()

class NotesUpdateRequest(BaseModel):
    rating: int
    comments: str
    coding_score: int = 0
    design_score: int = 0
    comm_score: int = 0
    logic_score: int = 0
    recommendation: str = "No Recommendation"

@router.get("/")
def get_all_notes(
    current_user = Depends(get_current_user)
):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("""
        SELECT resume_id, rating, comments, coding_score, design_score, comm_score, logic_score, recommendation 
        FROM recruiter_notes
    """)
    rows = cursor.fetchall()
    conn.close()

    return {
        row["resume_id"]: {
            "rating": row["rating"],
            "comments": row["comments"],
            "coding_score": row["coding_score"],
            "design_score": row["design_score"],
            "comm_score": row["comm_score"],
            "logic_score": row["logic_score"],
            "recommendation": row["recommendation"]
        } for row in rows
    }

@router.get("/{resume_id}")
def get_notes(
    resume_id: str,
    current_user = Depends(get_current_user)
):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("""
        SELECT rating, comments, coding_score, design_score, comm_score, logic_score, recommendation, education, experience, projects 
        FROM recruiter_notes 
        WHERE resume_id = ?
    """, (resume_id,))
    row = cursor.fetchone()
    conn.close()

    if row:
        row_dict = dict(row)
        return {
            "resume_id": resume_id,
            "rating": row_dict.get("rating", 0),
            "comments": row_dict.get("comments", ""),
            "coding_score": row_dict.get("coding_score", 0),
            "design_score": row_dict.get("design_score", 0),
            "comm_score": row_dict.get("comm_score", 0),
            "logic_score": row_dict.get("logic_score", 0),
            "recommendation": row_dict.get("recommendation", "No Recommendation"),
            "education": row_dict.get("education", ""),
            "experience": row_dict.get("experience", ""),
            "projects": row_dict.get("projects", "")
        }
    else:
        return {
            "resume_id": resume_id,
            "rating": 0,
            "comments": "",
            "coding_score": 0,
            "design_score": 0,
            "comm_score": 0,
            "logic_score": 0,
            "recommendation": "No Recommendation",
            "education": "",
            "experience": "",
            "projects": ""
        }

@router.post("/{resume_id}")
def update_notes(
    resume_id: str,
    payload: NotesUpdateRequest,
    current_user = Depends(get_current_user)
):
    if payload.rating < 0 or payload.rating > 5:
        raise HTTPException(status_code=400, detail="Rating must be between 0 and 5 stars")

    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("""
        INSERT INTO recruiter_notes (
            resume_id, rating, comments, coding_score, design_score, comm_score, logic_score, recommendation
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(resume_id) DO UPDATE SET
            rating = excluded.rating,
            comments = excluded.comments,
            coding_score = excluded.coding_score,
            design_score = excluded.design_score,
            comm_score = excluded.comm_score,
            logic_score = excluded.logic_score,
            recommendation = excluded.recommendation
    """, (
        resume_id, 
        payload.rating, 
        payload.comments, 
        payload.coding_score, 
        payload.design_score, 
        payload.comm_score, 
        payload.logic_score, 
        payload.recommendation
    ))
    conn.commit()
    conn.close()

    return {
        "status": "success",
        "message": "Evaluation notes updated successfully",
        "resume_id": resume_id,
        "rating": payload.rating,
        "comments": payload.comments,
        "coding_score": payload.coding_score,
        "design_score": payload.design_score,
        "comm_score": payload.comm_score,
        "logic_score": payload.logic_score,
        "recommendation": payload.recommendation
    }
