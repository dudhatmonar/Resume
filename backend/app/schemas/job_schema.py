from pydantic import BaseModel
from typing import List

class JobCreate(BaseModel):
    title: str
    description: str
    required_skills: List[str]
    experience_required: int
    location: str

class JobUpdate(BaseModel):
    title: str
    description: str
    required_skills: List[str]
    experience_required: int
    location: str