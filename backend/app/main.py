from fastapi import FastAPI
from app.routes import auth
from app.routes import test
from app.routes import jobs
from fastapi.middleware.cors import CORSMiddleware
from app.routes import resumes
from app.routes import matching
from app.routes import ranking
from app.routes import ats
# from app.api.resume import router as resume_router




app = FastAPI()
app.include_router(test.router)

app.include_router(auth.router)
app.include_router(jobs.router)
app.include_router(resumes.router)
app.include_router(matching.router) 
app.include_router(ranking.router)
app.include_router(ats.router)
# app.include_router(resume_router)  
# app.include_router(test.router)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://localhost:5174"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/")
def root():
    return {"message": "API Running"}