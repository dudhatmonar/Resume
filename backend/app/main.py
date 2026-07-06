from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from app.routes import auth
from app.routes import test
from app.routes import jobs
from fastapi.middleware.cors import CORSMiddleware
from app.routes import resumes
from app.routes import matching
from app.routes import ranking
from app.routes import ats
from app.routes import notes
from app.routes import outreach
import os
from dotenv import load_dotenv

load_dotenv()
# from app.api.resume import router as resume_router




app = FastAPI()
app.include_router(test.router)

app.include_router(auth.router)
app.include_router(jobs.router)
app.include_router(resumes.router)
app.include_router(matching.router) 
app.include_router(ranking.router)
app.include_router(ats.router)
app.include_router(notes.router)
app.include_router(outreach.router)

# Ensure uploads directory exists
os.makedirs("uploads", exist_ok=True)
app.mount("/uploads", StaticFiles(directory="uploads"), name="uploads")
# app.include_router(resume_router)  
# app.include_router(test.router)

allowed_origins_env = os.getenv("ALLOWED_ORIGINS")
if allowed_origins_env:
    allow_origins = [origin.strip() for origin in allowed_origins_env.split(",") if origin.strip()]
else:
    allow_origins = [
        "http://localhost:5173",
        "http://localhost:5174",
        "http://localhost:3000",
        "http://127.0.0.1:5173",
        "http://127.0.0.1:5174"
    ]

# Include production Vercel domain in allow_origins list
vercel_origin = "https://resume-63h7.vercel.app"
if vercel_origin not in allow_origins:
    allow_origins.append(vercel_origin)

app.add_middleware(
    CORSMiddleware,
    allow_origins=allow_origins,
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/")
def root():
    return {"message": "API Running"}