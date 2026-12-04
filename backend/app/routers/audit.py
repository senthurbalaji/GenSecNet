from datetime import datetime

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.all_models import AuditLog, User
from app.security.auth import get_current_user

router = APIRouter()


@router.get("/")
def list_audit_logs(
    search: str | None = None,
    action: str | None = None,
    resource_type: str | None = None,
    user_id: str | None = None,
    since: datetime | None = None,
    until: datetime | None = None,
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = db.query(AuditLog, User).outerjoin(User, AuditLog.user_id == User.id)
    if search:
        term = f"%{search.strip()}%"
        query = query.filter(
            AuditLog.action.ilike(term)
            | AuditLog.resource_type.ilike(term)
            | AuditLog.resource_id.ilike(term)
            | User.email.ilike(term)
        )
    if action:
        query = query.filter(AuditLog.action == action)
    if resource_type:
        query = query.filter(AuditLog.resource_type == resource_type)
    if user_id:
        query = query.filter(AuditLog.user_id == user_id)
    if since:
        query = query.filter(AuditLog.timestamp >= since)
    if until:
        query = query.filter(AuditLog.timestamp <= until)

    total = query.count()
    rows = query.order_by(AuditLog.timestamp.desc()).offset(offset).limit(limit).all()
    return {
        "items": [
            {
                "id": entry.id,
                "timestamp": entry.timestamp.isoformat() if entry.timestamp else None,
                "user_id": entry.user_id,
                "user_email": user.email if user else None,
                "user_role": user.role if user else None,
                "action": entry.action,
                "resource_type": entry.resource_type,
                "resource_id": entry.resource_id,
                "details": entry.details,
                "ip_address": entry.ip_address,
            }
            for entry, user in rows
        ],
        "total": total,
        "limit": limit,
        "offset": offset,
    }
