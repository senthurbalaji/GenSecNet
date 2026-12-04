from __future__ import annotations

import json
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import joblib

MODELS_DIR = Path(__file__).resolve().parents[2] / "models"


@dataclass(frozen=True)
class ModelArtifacts:
    model: Any
    scaler: Any
    features: list[str]
    metadata: dict[str, Any]
    directory: Path


def active_model_directory() -> Path:
    pointer = MODELS_DIR / "active_model.json"
    if not pointer.exists():
        return MODELS_DIR
    with pointer.open(encoding="utf-8") as source:
        configuration = json.load(source)
    relative_path = configuration.get("path")
    if not isinstance(relative_path, str) or not relative_path:
        raise ValueError("Active model pointer must contain a relative model path.")
    directory = (MODELS_DIR / relative_path).resolve()
    if directory.parent != MODELS_DIR.resolve() or not directory.is_dir():
        raise ValueError("Active model pointer must reference a model directory.")
    return directory


def load_model_artifacts() -> ModelArtifacts:
    directory = active_model_directory()
    model_name = "model.joblib" if (directory / "model.joblib").exists() else "rf_model.joblib"
    with (directory / "metadata.json").open(encoding="utf-8") as source:
        metadata = json.load(source)
    return ModelArtifacts(
        model=joblib.load(directory / model_name),
        scaler=joblib.load(directory / "scaler.joblib"),
        features=joblib.load(directory / "features.joblib"),
        metadata=metadata,
        directory=directory,
    )


def load_active_metrics() -> dict[str, Any]:
    with (active_model_directory() / "metrics.json").open(encoding="utf-8") as source:
        return json.load(source)
