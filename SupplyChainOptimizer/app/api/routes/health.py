
from fastapi import APIRouter
from sqlalchemy import text

from app.db.connection import engine

router = APIRouter(tags=["Health"])


@router.get("/health")
def health_check():
    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1 FROM DUAL"))

        return {
            "status": "healthy",
            "database": "connected",
            "database_type": "Oracle 26ai",
        }

    except Exception as exc:
        return {
            "status": "unhealthy",
            "database": "disconnected",
            "error": str(exc),
        }
