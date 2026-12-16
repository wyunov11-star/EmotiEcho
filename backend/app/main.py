from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text

from app.db.base import Base
from app.db.database import engine
import app.models

from app.api import (
    emotions,
    daily_events,
    daytime_reviews,
    dreams,
    sleep_records,
    statistics
)


app = FastAPI(
    title="EmotiEcho API",
    description="A Personal Day-Night Emotion Tracking and Analysis System",
    version="0.1.0"
)


# CORS configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Register API routers
app.include_router(emotions.router)
app.include_router(daily_events.router)
app.include_router(daytime_reviews.router)
app.include_router(dreams.router)
app.include_router(sleep_records.router)
app.include_router(statistics.router)


# Initialize database tables when the application starts
@app.on_event("startup")
def initialize_database():
    Base.metadata.create_all(bind=engine)


@app.get("/")
async def root():
    return {
        "message": "Welcome to EmotiEcho!",
        "status": "running"
    }


@app.get("/health")
async def health_check():
    return {
        "status": "healthy"
    }


@app.get("/health/database")
async def database_health_check():
    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))

        return {
            "status": "connected",
            "database": "SQLite"
        }

    except Exception as e:
        return {
            "status": "error",
            "detail": str(e)
        }
