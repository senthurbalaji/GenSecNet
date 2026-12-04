from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel
from typing import Dict
import time
import numpy as np
import logging

from app.core.database import get_db
from app.models.all_models import Prediction, User
from app.security.auth import require_role
from app.ml.artifacts import load_active_metrics, load_model_artifacts

router = APIRouter()
logger = logging.getLogger(__name__)

class PredictionRequest(BaseModel):
    features: Dict[str, float]

class PredictionResponse(BaseModel):
    prediction: str
    confidence: float
    latency_ms: float
    model_version: str
    dataset_mode: str

@router.post("/predict", response_model=PredictionResponse)
def predict(
    req: PredictionRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["admin", "analyst"]))
):
    try:
        artifacts = load_model_artifacts()
    except (OSError, ValueError, TypeError, KeyError, EOFError) as exc:
        logger.exception("Active detection model artifacts could not be loaded.")
        raise HTTPException(status_code=503, detail="Model artifacts not available")

    # Validate exact expected feature names
    missing_features = [f for f in artifacts.features if f not in req.features]
    if missing_features:
        raise HTTPException(status_code=400, detail=f"Missing required features: {missing_features}")
    
    # reject invalid values
    for v in req.features.values():
        if not isinstance(v, (int, float)) or np.isnan(v) or np.isinf(v):
            raise HTTPException(status_code=400, detail="Invalid feature values")

    feature_array = np.array([req.features[f] for f in artifacts.features]).reshape(1, -1)
    
    start = time.time()
    feature_scaled = artifacts.scaler.transform(feature_array)
    pred_idx = artifacts.model.predict(feature_scaled)[0]
    probs = artifacts.model.predict_proba(feature_scaled)[0]
    latency = (time.time() - start) * 1000

    confidence = float(np.max(probs))
    prediction_label = str(pred_idx)
    
    # Store prediction in DB
    new_pred = Prediction(
        model_version=artifacts.metadata.get("model_version", "unknown"),
        dataset_mode=artifacts.metadata.get("dataset_mode", "unknown"),
        predicted_label=prediction_label,
        confidence=confidence,
        latency_ms=latency,
        feature_vector=req.features
    )
    db.add(new_pred)
    db.commit()
    db.refresh(new_pred)

    return PredictionResponse(
        prediction=prediction_label,
        confidence=confidence,
        latency_ms=latency,
        model_version=artifacts.metadata.get("model_version", "unknown"),
        dataset_mode=artifacts.metadata.get("dataset_mode", "unknown")
    )

@router.get("/metrics")
def get_metrics():
    try:
        return load_active_metrics()
    except (OSError, ValueError, TypeError) as exc:
        logger.exception("Active model metrics could not be loaded.")
        raise HTTPException(status_code=404, detail="Metrics not found")

@router.get("/model-info")
def get_model_info():
    try:
        artifacts = load_model_artifacts()
        return {
            **artifacts.metadata,
            "feature_count": len(artifacts.features),
            "features": artifacts.features,
            "model_name": artifacts.metadata.get("model_name", "Random Forest"),
        }
    except (OSError, ValueError, TypeError, KeyError, EOFError) as exc:
        logger.exception("Active model information could not be loaded.")
        raise HTTPException(status_code=404, detail="Model info not found")
