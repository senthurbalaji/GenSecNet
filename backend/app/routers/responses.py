from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel
from app.core.database import get_db
from app.models.all_models import Incident, ResponseAction, AuditLog, User
from app.security.auth import get_current_user, require_role

router = APIRouter()

class RecommendationCreate(BaseModel):
    incident_id: str
    action_type: str
    action_description: str
    reason: str
    priority: str

@router.post("/")
def create_recommendation(
    recommendation: RecommendationCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["admin", "analyst"]))
):
    incident = db.query(Incident).filter(Incident.id == recommendation.incident_id).first()
    if not incident:
        raise HTTPException(status_code=404, detail="Incident not found")

    action = ResponseAction(
        incident_id=incident.id,
        requested_by=current_user.id,
        action_type=recommendation.action_type,
        action_description=recommendation.action_description,
        reason=recommendation.reason,
        priority=recommendation.priority,
        is_real_execution=False
    )
    db.add(action)
    db.commit()
    db.refresh(action)
    return action

@router.post("/{action_id}/approve")
def approve_action(action_id: str, db: Session = Depends(get_db), current_user: User = Depends(require_role(["admin", "analyst"]))):
    action = db.query(ResponseAction).filter(ResponseAction.id == action_id).first()
    if not action:
        raise HTTPException(status_code=404, detail="Action not found")
    
    action.approval_status = "approved"
    action.approved_by = current_user.id
    
    audit = AuditLog(
        user_id=current_user.id,
        action="approve_response",
        resource_type="ResponseAction",
        resource_id=action.id,
        details={"approval_status": action.approval_status, "reason": action.reason}
    )
    db.add(audit)
    db.commit()
    
    return {"status": "success", "message": "Action approved"}

@router.post("/{action_id}/simulate")
def simulate_action(action_id: str, db: Session = Depends(get_db), current_user: User = Depends(require_role(["admin", "analyst"]))):
    action = db.query(ResponseAction).filter(ResponseAction.id == action_id).first()
    if not action:
        raise HTTPException(status_code=404, detail="Action not found")
        
    if action.approval_status != "approved":
        raise HTTPException(status_code=400, detail="Action must be approved before simulation")
        
    action.execution_status = "simulated"
    action.simulation_result = f"Simulated {action.action_type} successfully. NO REAL COMMAND EXECUTED."
    
    audit = AuditLog(
        user_id=current_user.id,
        action="simulate_response",
        resource_type="ResponseAction",
        resource_id=action.id,
        details={
            "execution_status": action.execution_status,
            "reason": action.reason,
            "result": action.simulation_result,
        }
    )
    db.add(audit)
    db.commit()
    
    return {"status": "success", "simulation_result": action.simulation_result}

@router.get("/")
def get_actions(
    incident_id: str | None = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    query = db.query(ResponseAction)
    if incident_id:
        query = query.filter(ResponseAction.incident_id == incident_id)
    return query.all()
