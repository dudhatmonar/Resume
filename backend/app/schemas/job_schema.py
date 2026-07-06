from pydantic import BaseModel
from typing import List, Optional

class JobCreate(BaseModel):
    title: str
    description: str
    required_skills: List[str]
    experience_required: int
    location: str
    department: Optional[str] = ""
    education: Optional[str] = ""
    salary: Optional[str] = ""
    status: Optional[str] = "Open"

class JobUpdate(BaseModel):
    title: str
    description: str
    required_skills: List[str]
    experience_required: int
    location: str
    department: Optional[str] = ""
    education: Optional[str] = ""
    salary: Optional[str] = ""
    status: Optional[str] = "Open"