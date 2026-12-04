from fastapi import APIRouter, UploadFile, File, HTTPException, Depends
from sqlalchemy.orm import Session, selectinload
from sqlalchemy.exc import SQLAlchemyError
from pydantic import BaseModel
import pandas as pd
import io
import os
import time
import numpy as np
import logging
from app.core.database import get_db
from app.core.flow_metadata import extract_flow_metadata
from app.models.all_models import LogEvent, Prediction, Alert, User
from app.security.auth import get_current_user, require_role
from datetime import datetime
from app.ml.artifacts import load_model_artifacts

router = APIRouter()
logger = logging.getLogger(__name__)

class LogUploadResponse(BaseModel):
    filename: str
    processed: int
    alerts_generated: int
    status: str

@router.post("/upload", response_model=LogUploadResponse)
async def upload_logs(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(["admin", "analyst"]))
):
    filename = file.filename or ""
    extension = os.path.splitext(filename)[1].lower()
    if extension not in {".csv", ".json"}:
        raise HTTPException(status_code=400, detail="Only CSV and JSON log files are supported.")
    
    try:
        content = await file.read(10 * 1024 * 1024 + 1)
        if len(content) > 10 * 1024 * 1024:
            raise HTTPException(status_code=400, detail="File too large. Maximum size is 10 MiB.")

        if extension == ".csv":
            df = pd.read_csv(io.BytesIO(content))
        else:
            df = pd.read_json(io.BytesIO(content))
            
        df.columns = df.columns.str.strip()
        df = df.replace([np.inf, -np.inf], np.nan).dropna()
        
        try:
            artifacts = load_model_artifacts()
        except (OSError, ValueError, TypeError, KeyError, EOFError) as exc:
            logger.exception("Active detection model artifacts could not be loaded for upload.")
            raise HTTPException(status_code=503, detail="Model artifacts are unavailable for log analysis.") from exc

        missing_features = [feature for feature in artifacts.features if feature not in df.columns]
        if missing_features:
            raise HTTPException(
                status_code=400,
                detail=f"Log file is missing required model features: {missing_features}",
            )
        if df.empty:
            raise HTTPException(status_code=400, detail="The log file contains no valid records to process.")

        safe_filename = filename.replace("\\", "/").rsplit("/", 1)[-1]

        alerts_generated = 0
        for _, row in df.iterrows():
            features_dict = row.to_dict()
            flow_metadata = extract_flow_metadata(features_dict)
            flow_timestamp = pd.to_datetime(flow_metadata["timestamp"], errors="coerce")
            log_event = LogEvent(
                uploaded_by=current_user.id,
                filename=safe_filename,
                source_ip=flow_metadata["source_ip"],
                destination_ip=flow_metadata["destination_ip"],
                protocol=flow_metadata["protocol"],
                timestamp=flow_timestamp.to_pydatetime() if not pd.isna(flow_timestamp) else datetime.utcnow(),
                raw_features=features_dict,
                status="processed"
            )
            db.add(log_event)
            db.flush()

            try:
                feat_array = np.asarray(
                    [[float(row[feature]) for feature in artifacts.features]], dtype=float
                )
                feature_scaled = artifacts.scaler.transform(feat_array)
                start = time.perf_counter()
                pred_idx = artifacts.model.predict(feature_scaled)[0]
                probs = artifacts.model.predict_proba(feature_scaled)[0]
                latency = (time.perf_counter() - start) * 1000
                confidence = float(np.max(probs))
            except (ValueError, TypeError, KeyError) as exc:
                raise HTTPException(status_code=400, detail="Log row contains invalid model feature values.") from exc

            prediction_label = str(pred_idx)
            prediction = Prediction(
                log_event_id=log_event.id,
                model_version=artifacts.metadata.get("model_version", "unknown"),
                dataset_mode=artifacts.metadata.get("dataset_mode", "unknown"),
                predicted_label=prediction_label,
                confidence=confidence,
                latency_ms=latency,
                feature_vector=features_dict
            )
            db.add(prediction)
            db.flush()

            if prediction_label.upper() != "BENIGN":
                db.add(Alert(
                    log_event_id=log_event.id,
                    prediction_id=prediction.id,
                    timestamp=datetime.utcnow(),
                    threat_category=prediction_label,
                    severity="High" if confidence > 0.8 else "Medium",
                    confidence=confidence,
                    source_ip=flow_metadata["source_ip"],
                    destination_ip=flow_metadata["destination_ip"],
                    original_ml_label=prediction_label,
                    status="open"
                ))
                alerts_generated += 1

        db.commit()

        return LogUploadResponse(
            filename=safe_filename,
            processed=len(df),
            alerts_generated=alerts_generated,
            status="success"
        )
        
    except HTTPException:
        db.rollback()
        raise
    except (pd.errors.ParserError, pd.errors.EmptyDataError, ValueError, UnicodeDecodeError) as exc:
        db.rollback()
        raise HTTPException(status_code=400, detail="The uploaded log file could not be parsed.") from exc
    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(status_code=500, detail="Failed to persist the uploaded log records.") from exc

@router.get("/")
def get_logs(
    search: str | None = None,
    limit: int = 100,
    offset: int = 0,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    query = db.query(LogEvent)
    if search:
        query = query.filter(LogEvent.filename.ilike(f"%{search.strip()}%"))
    logs = query.options(
        selectinload(LogEvent.predictions),
        selectinload(LogEvent.alerts),
    ).order_by(LogEvent.created_at.desc()).offset(offset).limit(min(max(limit, 1), 500)).all()
    return [
        {
            "id": log.id,
            "filename": log.filename,
            "timestamp": log.timestamp.isoformat() if log.timestamp else None,
            "created_at": log.created_at.isoformat() if log.created_at else None,
            "status": log.status,
            "source_ip": log.source_ip or extract_flow_metadata(log.raw_features).get("source_ip"),
            "destination_ip": log.destination_ip or extract_flow_metadata(log.raw_features).get("destination_ip"),
            "protocol": log.protocol or extract_flow_metadata(log.raw_features).get("protocol"),
            "uploaded_by": log.uploaded_by,
            "predictions": [{
                "id": prediction.id,
                "label": prediction.predicted_label,
                "confidence": prediction.confidence,
                "latency_ms": prediction.latency_ms,
                "model_version": prediction.model_version,
                "dataset_mode": prediction.dataset_mode,
            } for prediction in log.predictions],
            "alert_count": len(log.alerts),
        }
        for log in logs
    ]
