# CICIDS2017 Model Training and Evaluation

## Active model

- **Version:** `rf-v2.0.0-multiclass`
- **Estimator:** Random Forest, 100 trees, `class_weight=balanced_subsample`, `random_state=42`
- **Mode:** `cicids2017_multiclass_sampled`
- **Features:** the exact ordered 78-feature inference schema retained from the existing API contract
- **Labels:** BENIGN plus 14 CICIDS2017 attack labels
- **Active pointer:** `backend/models/active_model.json`
- **Versioned artifacts:** `backend/models/rf-v2.0.0-multiclass/`

The original root-level binary artifacts were preserved. The active API loads the selected version through `backend/app/ml/artifacts.py`; without an active pointer it falls back to the original artifact layout.

**RF remains the active production model; XGBoost is an evaluated alternative.** The version directory contains a serialized Random Forest and no XGBoost deployment artifact, so no automatic model switch is made.

## Reproduce

From the repository root in PowerShell:

```powershell
Set-Location .\backend
$env:PYTHONPATH = '.'
.\venv\Scripts\python.exe -m app.ml.train_cicids_benchmark --per-class-cap 1000
```

This reads the eight CSV files in `CIC-IDS2017 Dataset/TrafficLabelling`, avoiding a second pass over its mirrored copy. Input is streamed in 100,000-row chunks with deterministic sampling (seed 42). Labels are normalized, non-finite/missing feature rows dropped, and the `Label`, flow ID, IP address, timestamp, and source-port fields are excluded. The feature schema defaults to the existing model's ordered features when available.

The command writes a versioned bundle only after evaluation completes. By default, the run does not activate a model. Add `--activate` only after reviewing the generated metrics and confirming the feature schema and expected inference behavior.

Model version directories are never overwritten. For a subsequent run, provide a new safe version identifier, for example `--model-version rf-v2.0.1-multiclass`.

The active run used `--per-class-cap 1000`:

- 11,720 sampled flows across 15 labels; rare labels remain at their observed support.
- 847 exact duplicate feature rows remained; they were not silently removed.
- Stratified random comparison: 20% held out; exact-vector duplicate groups overlapped across sides.
- Exact-vector `GroupShuffleSplit`: 20% held out; duplicate-group overlap was zero.
- Evaluation preprocessing was fitted on training partitions only. The deployable scaler and RF were refit on the full sampled corpus after held-out evaluation.
- Logistic Regression and XGBoost were measured alongside Random Forest.

## Measured subset results

| Split / classifier | Accuracy | Macro F1 | Weighted F1 |
|---|---:|---:|---:|
| Stratified random / Logistic Regression | 0.892065 | 0.803749 | 0.873545 |
| Stratified random / Random Forest | 0.948379 | 0.921831 | 0.947627 |
| Stratified random / XGBoost | 0.951365 | 0.930736 | 0.951138 |
| Exact-vector grouped / Logistic Regression | 0.903346 | 0.815748 | 0.885879 |
| Exact-vector grouped / Random Forest | 0.946716 | 0.913427 | 0.945351 |
| Exact-vector grouped / XGBoost | 0.954977 | 0.942827 | 0.953918 |

The version directory contains split/model confusion matrices and `metrics.json` with per-class precision, recall, F1, support, one-vs-rest false-positive/false-negative rates, and inference latency.

## Interpretation

These are **multi-file CICIDS2017 multiclass sampled benchmark** results. They are not full-dataset metrics. The per-class cap intentionally changes the natural class distribution, and rare classes (for example Heartbleed and SQL injection) have very low support. Exact duplicate grouping addresses exact feature-vector overlap only; it does not address near-duplicates or temporal/capture correlation.

The historical **10,000-flow CICIDS2017 DDoS-vs-BENIGN subset evaluation** is a separate binary evaluation and remains documented separately. Its stored metrics are not replaced or relabeled by the new multiclass evaluation. A prior 1.0 duplicate-grouped result was an in-memory verification experiment, not the saved binary model's training methodology.
