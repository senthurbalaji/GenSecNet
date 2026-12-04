import uuid
from sqlalchemy import Column, String, Integer, Float, Boolean, DateTime, Text, JSON, ForeignKey, func
from sqlalchemy.orm import relationship
from app.core.database import Base

def generate_uuid():
    return str(uuid.uuid4())

class User(Base):
    __tablename__ = "users"
    id = Column(String, primary_key=True, default=generate_uuid)
    email = Column(String(255), unique=True, nullable=False, index=True)
    hashed_password = Column(String, nullable=False)
    role = Column(String, nullable=False, default="viewer")
    is_active = Column(Boolean, nullable=False, default=True)
    created_at = Column(DateTime, nullable=False, default=func.now())
    updated_at = Column(DateTime, nullable=False, default=func.now(), onupdate=func.now())

    log_events = relationship("LogEvent", back_populates="uploader")
    alerts_assigned = relationship("Alert", back_populates="assignee")
    ai_reports_generated = relationship("AIReport", back_populates="generator")
    knowledge_documents = relationship("KnowledgeDocument", back_populates="uploader")
    response_actions_requested = relationship("ResponseAction", foreign_keys="ResponseAction.requested_by", back_populates="requester")
    response_actions_approved = relationship("ResponseAction", foreign_keys="ResponseAction.approved_by", back_populates="approver")
    audit_logs = relationship("AuditLog", back_populates="user")


class LogEvent(Base):
    __tablename__ = "log_events"
    id = Column(String, primary_key=True, default=generate_uuid)
    uploaded_by = Column(String, ForeignKey("users.id"))
    filename = Column(String, nullable=False)
    source_ip = Column(String(45), nullable=True)
    destination_ip = Column(String(45), nullable=True)
    protocol = Column(String(20), nullable=True)
    timestamp = Column(DateTime, nullable=True)
    raw_features = Column(JSON, nullable=True)
    status = Column(String, nullable=False, default="pending", index=True)
    created_at = Column(DateTime, nullable=False, default=func.now(), index=True)

    uploader = relationship("User", back_populates="log_events")
    predictions = relationship("Prediction", back_populates="log_event")
    alerts = relationship("Alert", back_populates="log_event")


class Prediction(Base):
    __tablename__ = "predictions"
    id = Column(String, primary_key=True, default=generate_uuid)
    log_event_id = Column(String, ForeignKey("log_events.id"), index=True)
    model_version = Column(String, nullable=False)
    dataset_mode = Column(String, nullable=False)
    predicted_label = Column(String, nullable=False)
    confidence = Column(Float, nullable=False)
    latency_ms = Column(Float, nullable=True)
    feature_vector = Column(JSON, nullable=True)
    created_at = Column(DateTime, nullable=False, default=func.now())

    log_event = relationship("LogEvent", back_populates="predictions")
    alerts = relationship("Alert", back_populates="prediction")


class Alert(Base):
    __tablename__ = "alerts"
    id = Column(String, primary_key=True, default=generate_uuid)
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
    created_at = Column(DateTime, nullable=False, default=func.now())
    updated_at = Column(DateTime, nullable=False, default=func.now(), onupdate=func.now())

    log_event = relationship("LogEvent", back_populates="alerts")
    prediction = relationship("Prediction", back_populates="alerts")
    incident = relationship("Incident", back_populates="alerts")
    assignee = relationship("User", back_populates="alerts_assigned")


class Incident(Base):
    __tablename__ = "incidents"
    id = Column(String, primary_key=True, default=generate_uuid)
    title = Column(String, nullable=False)
    summary = Column(Text, nullable=True)
    threat_category = Column(String, nullable=False)
    severity = Column(String, nullable=False)
    status = Column(String, nullable=False, default="open", index=True)
    correlation_rule = Column(Text, nullable=True)
    created_at = Column(DateTime, nullable=False, default=func.now(), index=True)
    updated_at = Column(DateTime, nullable=False, default=func.now(), onupdate=func.now())

    alerts = relationship("Alert", back_populates="incident")
    events = relationship("IncidentEvent", back_populates="incident")
    ai_reports = relationship("AIReport", back_populates="incident")
    response_actions = relationship("ResponseAction", back_populates="incident")


class IncidentEvent(Base):
    __tablename__ = "incident_events"
    id = Column(String, primary_key=True, default=generate_uuid)
    incident_id = Column(String, ForeignKey("incidents.id"), index=True)
    event_type = Column(String, nullable=False)
    description = Column(Text, nullable=False)
    actor = Column(String, nullable=True)
    timestamp = Column(DateTime, nullable=False, default=func.now())

    incident = relationship("Incident", back_populates="events")


class AIReport(Base):
    __tablename__ = "ai_reports"
    id = Column(String, primary_key=True, default=generate_uuid)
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
    created_at = Column(DateTime, nullable=False, default=func.now())

    incident = relationship("Incident", back_populates="ai_reports")
    generator = relationship("User", back_populates="ai_reports_generated")


class KnowledgeDocument(Base):
    __tablename__ = "knowledge_documents"
    id = Column(String, primary_key=True, default=generate_uuid)
    uploaded_by = Column(String, ForeignKey("users.id"))
    title = Column(String, nullable=False)
    source_url = Column(String, nullable=True)
    file_type = Column(String, nullable=False)
    version = Column(String, nullable=True)
    is_indexed = Column(Boolean, nullable=False, default=False)
    chunk_count = Column(Integer, nullable=True)
    created_at = Column(DateTime, nullable=False, default=func.now())

    uploader = relationship("User", back_populates="knowledge_documents")
    chunks = relationship("KnowledgeChunk", back_populates="document")


class KnowledgeChunk(Base):
    __tablename__ = "knowledge_chunks"
    id = Column(String, primary_key=True, default=generate_uuid)
    document_id = Column(String, ForeignKey("knowledge_documents.id"), index=True)
    chunk_index = Column(Integer, nullable=False)
    content = Column(Text, nullable=False)
    chroma_id = Column(String, unique=True, nullable=True)
    embedding_model = Column(String, nullable=True)
    created_at = Column(DateTime, nullable=False, default=func.now())

    document = relationship("KnowledgeDocument", back_populates="chunks")


class ResponseAction(Base):
    __tablename__ = "response_actions"
    id = Column(String, primary_key=True, default=generate_uuid)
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
    created_at = Column(DateTime, nullable=False, default=func.now())
    updated_at = Column(DateTime, nullable=False, default=func.now(), onupdate=func.now())

    incident = relationship("Incident", back_populates="response_actions")
    requester = relationship("User", foreign_keys=[requested_by], back_populates="response_actions_requested")
    approver = relationship("User", foreign_keys=[approved_by], back_populates="response_actions_approved")


class AuditLog(Base):
    __tablename__ = "audit_logs"
    id = Column(String, primary_key=True, default=generate_uuid)
    user_id = Column(String, ForeignKey("users.id"), nullable=True, index=True)
    action = Column(String, nullable=False, index=True)
    resource_type = Column(String, nullable=True)
    resource_id = Column(String, nullable=True)
    details = Column(JSON, nullable=True)
    ip_address = Column(String(45), nullable=True)
    timestamp = Column(DateTime, nullable=False, default=func.now(), index=True)

    user = relationship("User", back_populates="audit_logs")
