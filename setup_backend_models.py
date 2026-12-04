import os

models_dir = "backend/app/models"
os.makedirs(models_dir, exist_ok=True)

models_code = """
from sqlalchemy import Column, Integer, String, Boolean, DateTime, Float, ForeignKey, Text, JSON
from app.core.database import Base
from datetime import datetime
import uuid

def generate_uuid():
    return str(uuid.uuid4())

class User(Base):
    __tablename__ = "users"
    id = Column(String, primary_key=True, index=True, default=generate_uuid)
    email = Column(String, unique=True, index=True, nullable=False)
    hashed_password = Column(String, nullable=False)
    role = Column(String, default="viewer")
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

class LogEvent(Base):
    __tablename__ = "log_events"
    id = Column(String, primary_key=True, index=True, default=generate_uuid)
    filename = Column(String, nullable=False)
    source_ip = Column(String(45), nullable=True)
    destination_ip = Column(String(45), nullable=True)
    protocol = Column(String(20), nullable=True)
    timestamp = Column(DateTime, nullable=True)
    raw_features = Column(JSON, nullable=True)
    status = Column(String, nullable=False, default="pending", index=True)
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow, index=True)

class Prediction(Base):
    __tablename__ = "predictions"
    id = Column(String, primary_key=True, index=True, default=generate_uuid)
    log_event_id = Column(String, ForeignKey("log_events.id"), index=True)
    model_version = Column(String, nullable=False)
    dataset_mode = Column(String, nullable=False)
    predicted_label = Column(String, nullable=False)
    confidence = Column(Float, nullable=False)
    latency_ms = Column(Float, nullable=True)
    feature_vector = Column(JSON, nullable=True)
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)

class Incident(Base):
    __tablename__ = "incidents"
    id = Column(String, primary_key=True, index=True, default=generate_uuid)
    title = Column(String, nullable=False)
    summary = Column(Text, nullable=True)
    threat_category = Column(String, nullable=False)
    severity = Column(String, nullable=False)
    status = Column(String, nullable=False, default="open", index=True)
    correlation_rule = Column(Text, nullable=True)
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow, index=True)
    updated_at = Column(DateTime, nullable=False, default=datetime.utcnow, onupdate=datetime.utcnow)

class Alert(Base):
    __tablename__ = "alerts"
    id = Column(String, primary_key=True, index=True, default=generate_uuid)
    log_event_id = Column(String, ForeignKey("log_events.id"))
    prediction_id = Column(String, ForeignKey("predictions.id"))
    incident_id = Column(String, ForeignKey("incidents.id"), nullable=True, index=True)
    assigned_to = Column(String, ForeignKey("users.id"), nullable=True)
    timestamp = Column(DateTime, nullable=False, index=True)
    threat_category = Column(String, nullable=False)
    severity = Column(String, nullable=False)
    confidence = Column(Float, nullable=False)
    priority_score = Column(Float, nullable=True)
    priority_reason = Column(Text, nullable=True)
    source_ip = Column(String(45), nullable=True)
    destination_ip = Column(String(45), nullable=True)
    status = Column(String, nullable=False, default="open", index=True)
    original_ml_label = Column(String, nullable=False)
    analyst_confirmed_label = Column(String, nullable=True)
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)
    updated_at = Column(DateTime, nullable=False, default=datetime.utcnow, onupdate=datetime.utcnow)

class IncidentEvent(Base):
    __tablename__ = "incident_events"
    id = Column(String, primary_key=True, index=True, default=generate_uuid)
    incident_id = Column(String, ForeignKey("incidents.id"), index=True)
    event_type = Column(String, nullable=False)
    description = Column(Text, nullable=False)
    actor = Column(String, nullable=True)
    timestamp = Column(DateTime, nullable=False, default=datetime.utcnow)

class AIReport(Base):
    __tablename__ = "ai_reports"
    id = Column(String, primary_key=True, index=True, default=generate_uuid)
    incident_id = Column(String, ForeignKey("incidents.id"), index=True)
    generated_by = Column(String, ForeignKey("users.id"), nullable=True)
    llm_provider = Column(String, nullable=True)
    model_name = Column(String, nullable=True)
    summary = Column(Text, nullable=False)
    threat_category = Column(String, nullable=True)
    severity_recommendation = Column(String, nullable=True)
    evidence = Column(JSON, nullable=True)
    possible_impact = Column(Text, nullable=True)
    uncertainty = Column(Text, nullable=True)
    recommended_steps = Column(JSON, nullable=True)
    rag_sources_used = Column(JSON, nullable=True)
    limitations = Column(Text, nullable=False)
    is_llm_generated = Column(Boolean, nullable=False, default=False)
    raw_llm_response = Column(Text, nullable=True)
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)

class KnowledgeDocument(Base):
    __tablename__ = "knowledge_documents"
    id = Column(String, primary_key=True, index=True, default=generate_uuid)
    uploaded_by = Column(String, ForeignKey("users.id"))
    title = Column(String, nullable=False)
    source_url = Column(String, nullable=True)
    file_type = Column(String, nullable=False)
    version = Column(String, nullable=True)
    is_indexed = Column(Boolean, nullable=False, default=False)
    chunk_count = Column(Integer, nullable=True)
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)

class KnowledgeChunk(Base):
    __tablename__ = "knowledge_chunks"
    id = Column(String, primary_key=True, index=True, default=generate_uuid)
    document_id = Column(String, ForeignKey("knowledge_documents.id"), index=True)
    chunk_index = Column(Integer, nullable=False)
    content = Column(Text, nullable=False)
    chroma_id = Column(String, unique=True, nullable=True)
    embedding_model = Column(String, nullable=True)
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)

class ResponseAction(Base):
    __tablename__ = "response_actions"
    id = Column(String, primary_key=True, index=True, default=generate_uuid)
    incident_id = Column(String, ForeignKey("incidents.id"), index=True)
    requested_by = Column(String, ForeignKey("users.id"))
    approved_by = Column(String, ForeignKey("users.id"), nullable=True)
    action_type = Column(String, nullable=False)
    action_description = Column(Text, nullable=False)
    reason = Column(Text, nullable=False)
    evidence = Column(Text, nullable=True)
    priority = Column(String, nullable=False)
    requires_approval = Column(Boolean, nullable=False, default=True)
    approval_status = Column(String, nullable=False, default="pending", index=True)
    execution_status = Column(String, nullable=False, default="pending")
    simulation_result = Column(Text, nullable=True)
    is_real_execution = Column(Boolean, nullable=False, default=False)
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)
    updated_at = Column(DateTime, nullable=False, default=datetime.utcnow, onupdate=datetime.utcnow)

class AuditLog(Base):
    __tablename__ = "audit_logs"
    id = Column(String, primary_key=True, index=True, default=generate_uuid)
    user_id = Column(String, ForeignKey("users.id"), nullable=True, index=True)
    action = Column(String, nullable=False, index=True)
    resource_type = Column(String, nullable=True)
    resource_id = Column(String, nullable=True)
    details = Column(JSON, nullable=True)
    ip_address = Column(String(45), nullable=True)
    timestamp = Column(DateTime, nullable=False, default=datetime.utcnow, index=True)

"""
with open(os.path.join(models_dir, "all_models.py"), "w") as f:
    f.write(models_code)

with open(os.path.join(models_dir, "__init__.py"), "w") as f:
    f.write("from .all_models import *\\n")

main_content = """from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.routers import auth, detection, rag, logs, dashboard, reports
from app.core.database import Base, engine
from app.models.all_models import * # Import to register models

Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="GenSecNet API",
    description="Enhancing Autonomous Threat Mitigation - A Generative AI-Driven Framework",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router,       prefix="/api/auth",       tags=["Authentication"])
app.include_router(logs.router,       prefix="/api/logs",       tags=["Log Ingestion"])
app.include_router(detection.router,  prefix="/api/detection",  tags=["ML Detection"])
app.include_router(dashboard.router,  prefix="/api/dashboard",  tags=["Dashboard"])
app.include_router(rag.router,        prefix="/api/knowledge",  tags=["RAG Knowledge Base"])
app.include_router(reports.router,    prefix="/api/reports",    tags=["Reports"])

@app.get("/health", tags=["Health"])
def health_check():
    return {"status": "ok", "service": "GenSecNet API", "version": "1.0.0"}
"""

with open("backend/app/main.py", "w") as f:
    f.write(main_content)

print("DB models and main.py updated.")
