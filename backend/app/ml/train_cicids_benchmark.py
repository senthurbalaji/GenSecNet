"""Reproducible, multi-class CICIDS2017 benchmark with leakage-aware comparisons."""

from __future__ import annotations

import argparse
import json
import re
import time
import unicodedata
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix
from sklearn.model_selection import GroupShuffleSplit, train_test_split
from sklearn.preprocessing import LabelEncoder, StandardScaler
from sklearn.base import clone

PROJECT_ROOT = Path(__file__).resolve().parents[3]
DEFAULT_DATASET_DIR = PROJECT_ROOT / "CIC-IDS2017 Dataset" / "TrafficLabelling"
DEFAULT_ARTIFACTS_DIR = Path(__file__).resolve().parents[2] / "models"
RANDOM_SEED = 42
IGNORED_COLUMNS = {
    "flowid",
    "sourceip",
    "destinationip",
    "timestamp",
    "sourceport",
    "label",
}


def _normalize_label(value: Any) -> str:
    if pd.isna(value):
        return ""
    label = unicodedata.normalize("NFKC", str(value)).strip()
    label = label.replace("\u0096", "-").replace("\u2013", "-").replace("\u2014", "-")
    label = re.sub(r"\s+", " ", label)
    return label


def _feature_columns(columns: list[str]) -> list[str]:
    selected = []
    for column in columns:
        normalized = re.sub(r"[^a-z0-9]", "", column.lower())
        if normalized in IGNORED_COLUMNS or normalized.startswith("unnamed"):
            continue
        selected.append(column)
    return selected


def load_cicids_subset(
    dataset_dir: Path,
    per_class_cap: int,
    chunksize: int = 100_000,
    feature_schema: list[str] | None = None,
) -> tuple[pd.DataFrame, dict[str, int], list[str]]:
    csv_files = sorted(dataset_dir.glob("*.csv"))
    if not csv_files:
        raise FileNotFoundError(f"No CICIDS2017 CSV files found in {dataset_dir}")

    natural_counts: Counter[str] = Counter()
    sampled_parts: dict[str, list[pd.DataFrame]] = {}
    features: list[str] | None = None

    for file_index, path in enumerate(csv_files):
        file_parts: dict[str, list[pd.DataFrame]] = {}
        for chunk_index, chunk in enumerate(pd.read_csv(
            path,
            chunksize=chunksize,
            encoding="cp1252",
            low_memory=False,
        )):
            chunk.columns = [str(column).strip() for column in chunk.columns]
            if "Label" not in chunk.columns:
                raise ValueError(f"Label column is missing from {path.name}")
            if features is None:
                features = feature_schema or _feature_columns(list(chunk.columns))
            missing = set(features).difference(chunk.columns)
            if missing:
                raise ValueError(f"{path.name} is missing feature columns: {sorted(missing)}")

            labels = chunk["Label"].map(_normalize_label)
            counts = labels[labels.ne("")].value_counts()
            natural_counts.update(counts.to_dict())
            numeric = chunk.loc[:, features].apply(pd.to_numeric, errors="coerce")
            numeric = numeric.replace([np.inf, -np.inf], np.nan)
            valid = numeric.notna().all(axis=1)
            valid &= labels.ne("")
            numeric = numeric.loc[valid].copy()
            numeric["Label"] = labels.loc[valid]

            for label, group in numeric.groupby("Label", sort=True):
                seed = RANDOM_SEED + file_index * 1_000_003 + chunk_index * 101 + sum(label.encode())
                current = pd.concat(file_parts.get(label, []) + [group], ignore_index=True)
                if len(current) > per_class_cap:
                    current = current.sample(n=per_class_cap, random_state=seed)
                file_parts[label] = [current]

        for label, parts in file_parts.items():
            sampled_parts.setdefault(label, []).extend(parts)

    if not features:
        raise ValueError("No numeric CICIDS2017 features were found")

    balanced_parts = []
    for label, parts in sorted(sampled_parts.items()):
        category = pd.concat(parts, ignore_index=True)
        if len(category) > per_class_cap:
            seed = RANDOM_SEED + sum(label.encode())
            category = category.sample(n=per_class_cap, random_state=seed)
        balanced_parts.append(category)
    result = pd.concat(balanced_parts, ignore_index=True).sample(
        frac=1, random_state=RANDOM_SEED
    ).reset_index(drop=True)
    return result, dict(sorted(natural_counts.items())), features


def _exact_feature_groups(features: pd.DataFrame) -> np.ndarray:
    hashes = pd.util.hash_pandas_object(features, index=False, categorize=True)
    return hashes.to_numpy(dtype=np.uint64)


def _build_splits(
    features: pd.DataFrame,
    labels: pd.Series,
    seed: int,
) -> dict[str, tuple[np.ndarray, np.ndarray]]:
    all_indices = np.arange(len(labels))
    train_random, test_random = train_test_split(
        all_indices,
        test_size=0.2,
        random_state=seed,
        stratify=labels,
    )
    splits = {"stratified_random": (train_random, test_random)}

    groups = _exact_feature_groups(features)
    splitter = GroupShuffleSplit(n_splits=50, test_size=0.2, random_state=seed)
    required_classes = set(labels.value_counts()[lambda counts: counts >= 2].index)
    for train_indices, test_indices in splitter.split(features, labels, groups):
        train_classes = set(labels.iloc[train_indices])
        test_classes = set(labels.iloc[test_indices])
        if required_classes.issubset(train_classes) and required_classes.issubset(test_classes):
            splits["exact_duplicate_grouped"] = (train_indices, test_indices)
            break
    if "exact_duplicate_grouped" not in splits:
        raise ValueError(
            "Could not construct an exact-duplicate-grouped split containing every "
            "class in both train and test after 50 deterministic attempts."
        )
    return splits


def _one_vs_rest_rates(matrix: np.ndarray, labels: list[str]) -> dict[str, dict[str, float | None]]:
    total = int(matrix.sum())
    results = {}
    for index, label in enumerate(labels):
        tp = int(matrix[index, index])
        fn = int(matrix[index, :].sum() - tp)
        fp = int(matrix[:, index].sum() - tp)
        tn = total - tp - fn - fp
        results[label] = {
            "false_positive_rate": fp / (fp + tn) if fp + tn else None,
            "false_negative_rate": fn / (fn + tp) if fn + tp else None,
        }
    return results


def _evaluate(
    estimator: Any,
    x_train: np.ndarray,
    y_train: pd.Series,
    x_test: np.ndarray,
    y_test: pd.Series,
    labels: list[str],
    scale: bool,
    label_encoder: LabelEncoder | None = None,
) -> tuple[dict[str, Any], Any, StandardScaler | None]:
    scaler = StandardScaler() if scale else None
    if scaler is not None:
        x_train = scaler.fit_transform(x_train)
        x_test = scaler.transform(x_test)
    train_targets = label_encoder.transform(y_train) if label_encoder else y_train
    estimator.fit(x_train, train_targets)
    start = time.perf_counter()
    predictions = estimator.predict(x_test)
    elapsed = (time.perf_counter() - start) * 1000
    if label_encoder:
        predictions = label_encoder.inverse_transform(predictions.astype(int))
    matrix = confusion_matrix(y_test, predictions, labels=labels)
    report = classification_report(
        y_test, predictions, labels=labels, output_dict=True, zero_division=0
    )
    metrics = {
        "accuracy": accuracy_score(y_test, predictions),
        "macro_precision": report["macro avg"]["precision"],
        "macro_recall": report["macro avg"]["recall"],
        "macro_f1": report["macro avg"]["f1-score"],
        "weighted_precision": report["weighted avg"]["precision"],
        "weighted_recall": report["weighted avg"]["recall"],
        "weighted_f1": report["weighted avg"]["f1-score"],
        "per_class": {
            label: {
                key: report[label][key]
                for key in ("precision", "recall", "f1-score", "support")
            }
            for label in labels
        },
        "confusion_matrix": matrix.tolist(),
        "confusion_matrix_labels": labels,
        "one_vs_rest_rates": _one_vs_rest_rates(matrix, labels),
        "mean_inference_latency_ms_per_row": elapsed / max(len(x_test), 1),
        "test_rows": len(y_test),
    }
    return metrics, estimator, scaler


def train_benchmark(
    dataset_dir: Path,
    artifacts_dir: Path,
    per_class_cap: int,
    seed: int,
    activate: bool,
    model_version: str = "rf-v2.0.0-multiclass",
) -> dict[str, Any]:
    if not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9._-]*", model_version):
        raise ValueError("Model version may contain only letters, digits, periods, underscores, and hyphens.")
    legacy_schema_path = artifacts_dir / "features.joblib"
    feature_schema = joblib.load(legacy_schema_path) if legacy_schema_path.exists() else None
    sampled, natural_counts, features = load_cicids_subset(
        dataset_dir, per_class_cap, feature_schema=feature_schema
    )
    feature_frame = sampled.loc[:, features]
    labels = sampled["Label"].astype(str)
    sampled_counts = labels.value_counts().sort_index().to_dict()
    classes = sorted(sampled_counts)
    if len(classes) < 3:
        raise ValueError(f"Expected multi-class data; observed only {len(classes)} classes.")
    splits = _build_splits(feature_frame, labels, seed)

    try:
        from xgboost import XGBClassifier
    except ImportError:
        XGBClassifier = None

    estimators = {
        "logistic_regression": (LogisticRegression(max_iter=1500, random_state=seed), True),
        "random_forest": (
            RandomForestClassifier(
                n_estimators=100,
                random_state=seed,
                n_jobs=-1,
                class_weight="balanced_subsample",
            ),
            False,
        ),
    }
    if XGBClassifier is not None:
        estimators["xgboost"] = (
            XGBClassifier(
                n_estimators=150,
                max_depth=8,
                learning_rate=0.1,
                subsample=0.8,
                colsample_bytree=0.8,
                objective="multi:softprob",
                num_class=len(classes),
                eval_metric="mlogloss",
                random_state=seed,
                n_jobs=-1,
            ),
            False,
        )

    metrics: dict[str, Any] = {
        "evaluation_name": "Multi-file CICIDS2017 multiclass sampled evaluation",
        "dataset_mode": "cicids2017_multiclass_sampled",
        "dataset_files": [path.name for path in sorted(dataset_dir.glob("*.csv"))],
        "dataset_directory": str(dataset_dir.resolve()),
        "natural_class_distribution": natural_counts,
        "sampled_class_distribution": sampled_counts,
        "sampled_rows": len(sampled),
        "feature_count": len(features),
        "seed": seed,
        "per_class_cap": per_class_cap,
        "duplicate_feature_rows": int(feature_frame.duplicated().sum()),
        "xgboost_available": XGBClassifier is not None,
        "splits": {},
    }
    for split_name, (train_indices, test_indices) in splits.items():
        x_train = feature_frame.iloc[train_indices].to_numpy(dtype=np.float64)
        x_test = feature_frame.iloc[test_indices].to_numpy(dtype=np.float64)
        y_train = labels.iloc[train_indices]
        y_test = labels.iloc[test_indices]
        split_result: dict[str, Any] = {
            "train_rows": len(train_indices),
            "test_rows": len(test_indices),
            "train_class_distribution": y_train.value_counts().sort_index().to_dict(),
            "test_class_distribution": y_test.value_counts().sort_index().to_dict(),
            "duplicate_group_overlap": int(
                len(
                    set(_exact_feature_groups(feature_frame.iloc[train_indices]))
                    & set(_exact_feature_groups(feature_frame.iloc[test_indices]))
                )
            ),
            "models": {},
        }
        for model_name, (prototype, scale) in estimators.items():
            estimator = clone(prototype)
            result, _, _ = _evaluate(
                estimator,
                x_train,
                y_train,
                x_test,
                y_test,
                classes,
                scale,
                LabelEncoder().fit(labels) if model_name == "xgboost" else None,
            )
            split_result["models"][model_name] = result
        metrics["splits"][split_name] = split_result

    # Train the deployable Random Forest on the complete sampled training corpus only
    # after both held-out evaluations are complete.
    final_scaler = StandardScaler()
    full_features = final_scaler.fit_transform(feature_frame.to_numpy(dtype=np.float64))
    final_model = RandomForestClassifier(
        n_estimators=100,
        random_state=seed,
        n_jobs=-1,
        class_weight="balanced_subsample",
    ).fit(full_features, labels)

    version = model_version
    version_dir = artifacts_dir / version
    if version_dir.exists():
        raise FileExistsError(f"Refusing to overwrite existing model version: {version_dir}")
    version_dir.mkdir(parents=True)
    joblib.dump(final_model, version_dir / "model.joblib")
    joblib.dump(final_scaler, version_dir / "scaler.joblib")
    joblib.dump(features, version_dir / "features.joblib")
    joblib.dump(classes, version_dir / "classes.joblib")

    metadata = {
        "model_version": version,
        "model_name": "Random Forest",
        "training_date": datetime.now(timezone.utc).isoformat(),
        "dataset_mode": "cicids2017_multiclass_sampled",
        "dataset_files": metrics["dataset_files"],
        "dataset_rows_scanned_by_label": natural_counts,
        "sampled_rows": len(sampled),
        "class_distribution": sampled_counts,
        "classes": classes,
        "feature_count": len(features),
        "features": features,
        "preprocessing": {
            "numeric_only": True,
            "drop_columns": sorted(IGNORED_COLUMNS),
            "missing_and_infinite_rows": "dropped",
            "scaler": "StandardScaler fitted on the full sampled corpus after held-out evaluation",
        },
        "random_seed": seed,
        "evaluation_split_methods": list(splits),
        "deployment_training": "final model refit on full sampled corpus after evaluation",
        "parameters": {
            "n_estimators": 100,
            "class_weight": "balanced_subsample",
            "n_jobs": -1,
        },
    }
    with (version_dir / "metadata.json").open("w", encoding="utf-8") as output:
        json.dump(metadata, output, indent=2, ensure_ascii=False)
    with (version_dir / "metrics.json").open("w", encoding="utf-8") as output:
        json.dump(metrics, output, indent=2, ensure_ascii=False)
    with (version_dir / "feature_schema.json").open("w", encoding="utf-8") as output:
        json.dump({"features": features, "feature_count": len(features)}, output, indent=2)
    for split_name, split_result in metrics["splits"].items():
        for model_name, model_result in split_result["models"].items():
            output_path = version_dir / f"confusion_matrix_{split_name}_{model_name}.json"
            with output_path.open("w", encoding="utf-8") as output:
                json.dump({
                    "labels": model_result["confusion_matrix_labels"],
                    "matrix": model_result["confusion_matrix"],
                }, output, indent=2, ensure_ascii=False)

    if activate:
        pointer = artifacts_dir / "active_model.json"
        temp_pointer = pointer.with_suffix(".json.tmp")
        with temp_pointer.open("w", encoding="utf-8") as output:
            json.dump({"model_version": version, "path": version}, output, indent=2)
        temp_pointer.replace(pointer)

    return {"artifact_directory": str(version_dir), "activated": activate, **metrics}


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--dataset-dir", type=Path, default=DEFAULT_DATASET_DIR)
    parser.add_argument("--artifacts-dir", type=Path, default=DEFAULT_ARTIFACTS_DIR)
    parser.add_argument("--per-class-cap", type=int, default=2000)
    parser.add_argument("--seed", type=int, default=RANDOM_SEED)
    parser.add_argument("--model-version", default="rf-v2.0.0-multiclass")
    parser.add_argument("--activate", action="store_true")
    args = parser.parse_args()
    if args.per_class_cap < 2:
        parser.error("--per-class-cap must be at least 2")
    result = train_benchmark(
        args.dataset_dir,
        args.artifacts_dir,
        args.per_class_cap,
        args.seed,
        args.activate,
        args.model_version,
    )
    summary = {
        key: value for key, value in result.items() if key != "splits"
    }
    summary["split_summaries"] = {
        split_name: {
            "train_rows": split_data["train_rows"],
            "test_rows": split_data["test_rows"],
            "duplicate_group_overlap": split_data["duplicate_group_overlap"],
            "models": {
                model_name: {
                    "accuracy": model_metrics["accuracy"],
                    "macro_f1": model_metrics["macro_f1"],
                    "weighted_f1": model_metrics["weighted_f1"],
                    "mean_inference_latency_ms_per_row": model_metrics["mean_inference_latency_ms_per_row"],
                }
                for model_name, model_metrics in split_data["models"].items()
            },
        }
        for split_name, split_data in result["splits"].items()
    }
    print(json.dumps(summary, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
