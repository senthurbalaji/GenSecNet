from fastapi import APIRouter, HTTPException, Depends
from sqlalchemy.orm import Session
from datetime import datetime, timezone
from app.core.database import get_db
from app.models.all_models import Incident, Alert, AIReport, IncidentEvent, ResponseAction, AuditLog
from app.models.all_models import User
from app.security.auth import get_current_user

router = APIRouter()

def _build_report(incident: Incident, db: Session) -> dict:
    alerts = db.query(Alert).filter(Alert.incident_id == incident.id).all()
    events = db.query(IncidentEvent).filter(IncidentEvent.incident_id == incident.id).order_by(IncidentEvent.timestamp).all()
    ai_report = db.query(AIReport).filter(AIReport.incident_id == incident.id).order_by(AIReport.created_at.desc()).first()
    actions = db.query(ResponseAction).filter(ResponseAction.incident_id == incident.id).order_by(ResponseAction.created_at).all()
    audit_logs = db.query(AuditLog).filter(
        AuditLog.resource_type == "ResponseAction",
        AuditLog.resource_id.in_([action.id for action in actions])
    ).order_by(AuditLog.timestamp).all() if actions else []

    timeline = [
        {"time": e.timestamp.isoformat() if e.timestamp else "N/A", "event": e.description, "actor": e.actor}
        for e in events
    ]

    ai_section = None
    if ai_report:
        ai_section = {
            "id": ai_report.id,
            "summary": ai_report.summary or "",
            "threat_category": ai_report.threat_category,
            "severity_recommendation": ai_report.severity_recommendation,
            "evidence": ai_report.evidence or [],
            "limitations": ai_report.limitations,
            "impact": ai_report.possible_impact or "",
            "recommendations": ai_report.recommended_steps or [],
            "rag_sources": ai_report.rag_sources_used or [],
            "rag_context_used": bool(ai_report.rag_sources_used),
            "is_llm_generated": ai_report.is_llm_generated,
            "created_at": ai_report.created_at.isoformat() if ai_report.created_at else None,
        }

    alert_details = []
    ml_evidence = []
    for alert in alerts:
        prediction = alert.prediction
        alert_details.append({
            "id": alert.id,
            "threat_category": alert.threat_category,
            "severity": alert.severity,
            "confidence": alert.confidence,
            "status": alert.status,
            "original_ml_label": alert.original_ml_label,
            "log_event_id": alert.log_event_id,
            "prediction_id": alert.prediction_id,
        })
        if prediction:
            ml_evidence.append({
                "alert_id": alert.id,
                "prediction_id": prediction.id,
                "predicted_label": prediction.predicted_label,
                "confidence": prediction.confidence,
                "model_version": prediction.model_version,
                "dataset_mode": prediction.dataset_mode,
                "latency_ms": prediction.latency_ms,
                "log_event_id": prediction.log_event_id,
            })

    response_details = [{
        "id": action.id,
        "action_type": action.action_type,
        "action_description": action.action_description,
        "reason": action.reason,
        "priority": action.priority,
        "approval_status": action.approval_status,
        "execution_status": action.execution_status,
        "simulation_result": action.simulation_result,
        "is_real_execution": action.is_real_execution,
        "requested_by": action.requested_by,
        "approved_by": action.approved_by,
        "created_at": action.created_at.isoformat() if action.created_at else None,
    } for action in actions]
    audit_details = [{
        "id": entry.id,
        "user_id": entry.user_id,
        "action": entry.action,
        "resource_type": entry.resource_type,
        "resource_id": entry.resource_id,
        "details": entry.details,
        "timestamp": entry.timestamp.isoformat() if entry.timestamp else None,
    } for entry in audit_logs]

    return {
        "id": str(incident.id),
        "title": incident.title,
        "severity": incident.severity,
        "status": incident.status,
        "threat_category": incident.threat_category,
        "alert_count": len(alerts),
        "alerts": alert_details,
        "ml_evidence": ml_evidence,
        "timeline": timeline,
        "ai_report": ai_section,
        "response_actions": response_details,
        "audit_logs": audit_details,
        "limitations": ai_report.limitations if ai_report and not ai_report.is_llm_generated else None,
        "generated_at": datetime.now(timezone.utc).isoformat(),
    }


@router.get("/")
def list_reports(db: Session = Depends(get_db), _user: User = Depends(get_current_user)):
    """List all incidents available as reports."""
    incidents = db.query(Incident).order_by(Incident.created_at.desc()).all()
    return [
        {
            "id": str(i.id),
            "title": i.title,
            "severity": i.severity,
            "status": i.status,
            "created_at": i.created_at.isoformat() if i.created_at else None,
        }
        for i in incidents
    ]


@router.get("/{incident_id}/json")
def get_report_json(incident_id: str, db: Session = Depends(get_db), _user: User = Depends(get_current_user)):
    incident = db.query(Incident).filter(Incident.id == incident_id).first()
    if not incident:
        raise HTTPException(status_code=404, detail=f"No incident found with id {incident_id}")
    return _build_report(incident, db)
