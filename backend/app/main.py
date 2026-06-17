from fastapi import FastAPI
from app.routes import auth
from app.routes import test

app = FastAPI()
app.include_router(test.router)

app.include_router(auth.router)
# app.include_router(test.router)

@app.get("/")
def root():
    return {"message": "API Running"}