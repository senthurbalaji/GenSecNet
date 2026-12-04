from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session, selectinload
from sqlalchemy.orm.attributes import set_committed_value
from app.core.database import get_db
from app.core.flow_metadata import extract_flow_metadata
from app.models.all_models import Alert, User
from app.security.auth import get_current_user

router = APIRouter()

def _fill_alert_network_metadata(alert: Alert) -> None:
    if not alert.log_event or not alert.log_event.raw_features:
        return
    metadata = extract_flow_metadata(alert.log_event.raw_features)
    if not alert.source_ip and metadata["source_ip"]:
        set_committed_value(alert, "source_ip", metadata["source_ip"])
    if not alert.destination_ip and metadata["destination_ip"]:
        set_committed_value(alert, "destination_ip", metadata["destination_ip"])


@router.get("/")
def get_alerts(
    search: str | None = None,
    severity: str | None = None,
    status: str | None = None,
    since: datetime | None = None,
    until: datetime | None = None,
    limit: int = Query(default=100, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    query = db.query(Alert)
    if search:
        term = f"%{search.strip()}%"
        query = query.filter(Alert.threat_category.ilike(term) | Alert.id.ilike(term))
    if severity:
        query = query.filter(Alert.severity == severity)
    if status:
        query = query.filter(Alert.status == status)
    if since:
        query = query.filter(Alert.timestamp >= since)
    if until:
        query = query.filter(Alert.timestamp <= until)
    alerts = query.options(selectinload(Alert.log_event)).order_by(Alert.timestamp.desc()).offset(offset).limit(limit).all()
    for alert in alerts:
        _fill_alert_network_metadata(alert)
    return alerts

@router.get("/{alert_id}")
def get_alert(alert_id: str, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    alert = db.query(Alert).options(selectinload(Alert.log_event)).filter(Alert.id == alert_id).first()
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found")
    _fill_alert_network_metadata(alert)
    return alert
