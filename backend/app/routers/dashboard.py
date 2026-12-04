from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from datetime import datetime, timedelta, timezone
from sqlalchemy import func
from app.core.database import get_db
from app.models.all_models import LogEvent, Alert, Incident, Prediction, ResponseAction
from app.models.all_models import User
from app.security.auth import get_current_user

router = APIRouter()

@router.get("/summary")
def get_summary(db: Session = Depends(get_db), _user: User = Depends(get_current_user)):
    total_events = db.query(LogEvent).count()
    total_alerts = db.query(Alert).count()
    high_severity = db.query(Alert).filter(Alert.severity.in_(["High", "Critical"])).count()
    open_incidents = db.query(Incident).filter(Incident.status == "open").count()
    resolved_incidents = db.query(Incident).filter(Incident.status == "resolved").count()
    active_alerts = db.query(Alert).filter(Alert.status == "open").count()
    total_predictions = db.query(Prediction).count()
    malicious_predictions = db.query(Prediction).filter(Prediction.predicted_label != "BENIGN").count()
    detection_rate = malicious_predictions / total_predictions if total_predictions else None
    recent_actions = db.query(ResponseAction).filter(
        ResponseAction.created_at >= datetime.now(timezone.utc) - timedelta(days=1)
    ).count()
    
    predictions = db.query(Prediction.latency_ms).filter(Prediction.latency_ms != None).all()
    if predictions:
        avg_latency = sum(p[0] for p in predictions) / len(predictions)
    else:
        avg_latency = 0.0

    return {
        "total_events": total_events,
        "total_alerts": total_alerts,
        "active_alerts": active_alerts,
        "high_severity": high_severity,
        "open_incidents": open_incidents,
        "resolved_incidents": resolved_incidents,
        "avg_latency_ms": round(avg_latency, 2),
        "detection_rate": detection_rate,
        "recent_response_actions": recent_actions,
        "generated_at": datetime.utcnow().isoformat()
    }

@router.get("/trends")
def get_trends(db: Session = Depends(get_db), _user: User = Depends(get_current_user)):
    today = datetime.now(timezone.utc).date()
    start = today - timedelta(days=6)
    rows = db.query(
        func.date(Alert.timestamp).label("day"),
        func.count(Alert.id).label("alerts")
    ).filter(Alert.timestamp >= datetime.combine(start, datetime.min.time())).group_by(
        func.date(Alert.timestamp)
    ).all()
    counts = {str(row.day): row.alerts for row in rows}
    return [
        {
            "day": (start + timedelta(days=offset)).isoformat(),
            "alerts": counts.get((start + timedelta(days=offset)).isoformat(), 0)
        }
        for offset in range(7)
    ]

@router.get("/threat-distribution")
def get_threat_distribution(db: Session = Depends(get_db), _user: User = Depends(get_current_user)):
    # Group by threat_category in Alerts
    from sqlalchemy import func
    results = db.query(Alert.threat_category, func.count(Alert.id)).group_by(Alert.threat_category).all()
    return [{"name": cat, "value": count} for cat, count in results]
