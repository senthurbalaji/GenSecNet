import os

from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.all_models import AuditLog, User
from app.security.auth import get_current_user
from app.ml.artifacts import load_model_artifacts

router = APIRouter()


@router.get("/status")
def get_system_status(db: Session = Depends(get_db), _user: User = Depends(get_current_user)):
    try:
        db.execute(text("SELECT 1"))
        database_status = "available"
    except SQLAlchemyError:
        database_status = "unavailable"

    metadata = None
    feature_count = None
    try:
        artifacts = load_model_artifacts()
        metadata = artifacts.metadata
        feature_count = len(artifacts.features)
        model_status = "available"
    except (OSError, ValueError, TypeError, KeyError, EOFError):
        model_status = "unavailable"

    try:
        from app.routers.rag import CHROMA_COLLECTION, RAG_ENABLED
        rag_status = {
            "enabled": RAG_ENABLED,
            "vector_store": "ChromaDB" if RAG_ENABLED else None,
            "vector_count": CHROMA_COLLECTION.count() if RAG_ENABLED else 0,
            "embedding_model": "all-MiniLM-L6-v2" if RAG_ENABLED else None,
        }
    except (ImportError, AttributeError, RuntimeError):
        rag_status = {"enabled": False, "vector_store": None, "vector_count": None, "embedding_model": None}

    provider = os.getenv("LLM_PROVIDER", "none").strip().lower()
    provider_key = {
        "openai": "OPENAI_API_KEY",
        "huggingface": "HUGGINGFACE_API_KEY",
    }.get(provider or "")
    llm_configured = bool(
        provider != "none"
        and (
            os.getenv(provider_key) if provider_key
            else os.getenv("OLLAMA_BASE_URL") if provider == "local"
            else False
        )
    )

    return {
        "api": "available",
        "database": database_status,
        "model": {
            "status": model_status,
            "name": metadata.get("model_name", "Random Forest") if metadata else None,
            "version": metadata.get("model_version") if metadata else None,
            "dataset_mode": metadata.get("dataset_mode") if metadata else None,
            "dataset": metadata.get("source_file", metadata.get("dataset_files")) if metadata else None,
            "training_date": metadata.get("training_date") if metadata else None,
            "feature_count": feature_count,
        },
        "rag": rag_status,
        "llm": {
            "provider": provider,
            "model": os.getenv("LLM_MODEL_NAME") if provider != "none" else None,
            "configured": llm_configured,
        },
        "security": {
            "jwt_signing_key_from_environment": bool(os.getenv("SECRET_KEY")),
            "response_execution_mode": "simulation_only",
            "audit_events": db.query(AuditLog).count(),
        },
    }
