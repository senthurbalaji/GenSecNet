# Machine Learning Methodology

> **Dataset Transparency Notice**
> This document separates three distinct experiment types:
> - **Synthetic Dev Mode** — used during development when CICIDS-2017 is unavailable
> - **CICIDS-2017 Benchmark** — the target evaluation dataset
> - **Custom APT Simulation** — a planned extension requiring its own documented methodology
>
> Results from synthetic data **must not** be presented as CICIDS-2017 benchmark results.

---

## 1. Dataset

### Primary Benchmark: CICIDS-2017

| Property | Detail |
|---|---|
| Source | Canadian Institute for Cybersecurity, University of New Brunswick |
| URL | https://www.unb.ca/cic/datasets/ids-2017.html |
| Files used | `Monday-WorkingHours.pcap_ISCX.csv` through `Friday-AfternoonDDoS.pcap_ISCX.csv` |
| Total records | ~2.8 million flows |
| Attack categories | DDoS, PortScan, DoS Hulk, DoS GoldenEye, Bot, Infiltration, Web Attacks, Brute Force, Heartbleed |
| Benign traffic | Included in each daily file |
| Download method | Manual download only — do not download from unofficial sources |

> **Status:** CICIDS-2017 CSV files found in `CIC-IDS2017 Dataset/MachineLearningCSV/`. Training pipeline not yet run against this data.

### Development Fallback: Synthetic Data

When CICIDS-2017 is not available, `backend/app/ml/synthetic_data.py` generates a clearly labelled synthetic dataset.

| Property | Detail |
|---|---|
| Labels | `BENIGN`, `DDoS`, `PortScan` |
| Distribution | 70% BENIGN, 20% DDoS, 10% PortScan |
| Features | 7 numerical features mimicking CICIDS-2017 schema |
| Seed | `np.random.seed(42)` for reproducibility |
| File | `datasets/synthetic_cicids2017.csv` |

**Synthetic data is for development and demonstration only. Any metrics computed on synthetic data must be explicitly labelled as such.**

---

## 2. Preprocessing Pipeline

Implemented in `backend/app/ml/train_model.py`.

| Step | Method | Notes |
|---|---|---|
| Load CSVs | `pd.read_csv()` | Strip leading/trailing spaces from column names |
| Infinity handling | `df.replace([np.inf, -np.inf], np.nan)` | CICIDS-2017 contains infinity values |
| Missing value handling | `df.dropna()` | Drop rows with any NaN after inf replacement |
| Duplicate removal | `df.drop_duplicates()` | Applied before splitting |
| Feature selection | Numerical columns only | Exclude label column and non-numeric metadata |
| Target encoding | Map label strings to integers | `BENIGN=0`, attacks mapped to 1 (binary) or category index (multiclass) |
| Train/test split | `train_test_split(test_size=0.2, random_state=42)` | Stratified by label |
| Normalisation | `StandardScaler` | Fit on train set only, transform test set — **no data leakage** |

### Data Leakage Prevention
- The `StandardScaler` is fit **only on training data**. The fitted scaler is applied to test data.
- No features derived from the test set are used during training.
- Train/test split uses a fixed `random_state=42` for reproducibility.
- For CICIDS-2017: consider a day-aware split (train on Mon–Thu, test on Fri) to simulate temporal generalisation.

---

## 3. Models

### Model Selection Rationale

| Model | Role | Rationale |
|---|---|---|
| Logistic Regression | Baseline | Simple, interpretable, fast to train; sets the performance floor |
| Random Forest | **Current dev/prototype model** | Robust, handles class imbalance, provides feature importance |
| XGBoost | **Planned production model** | Higher performance on tabular data; requires hyperparameter tuning |
| Isolation Forest | Optional extension | Unsupervised anomaly detection for zero-day scenarios |

> **Current implementation status:** Only **Random Forest** is implemented in `train_model.py`.  
> XGBoost will be added after the Random Forest baseline is validated.  
> The architecture diagram and methodology will be updated when XGBoost training is complete.

### Hyperparameters (Random Forest — current defaults)

```python
RandomForestClassifier(
    n_estimators=50,
    random_state=42,
    n_jobs=-1
)
```

---

## 4. Evaluation Metrics

All metrics are reported **separately per dataset mode** (synthetic vs CICIDS-2017).

### Required Metrics

| Metric | Formula | Why It Matters |
|---|---|---|
| Accuracy | (TP+TN)/(TP+TN+FP+FN) | Baseline — misleading on imbalanced data |
| Precision (per class) | TP/(TP+FP) | Measures false alarm rate |
| Recall / TPR (per class) | TP/(TP+FN) | Measures missed detections |
| F1-Score (per class) | 2·P·R/(P+R) | Harmonic mean — primary metric |
| False Positive Rate | FP/(FP+TN) | Critical for SOC usability |
| False Negative Rate | FN/(FN+TP) | Missed threats |
| Confusion Matrix | Per-class breakdown | Required for multiclass analysis |
| Prediction Latency (ms) | `time.time()` before/after `predict()` | System responsiveness |

### Reporting Rules
- Report **per-class** precision, recall, F1 for multiclass experiments — do not aggregate only.
- Report **macro-averaged** and **weighted-averaged** F1 for overall summary.
- Report FPR explicitly — this is a primary concern for analyst workload.
- Never present synthetic-data metrics as CICIDS-2017 benchmark results.
- All reported numbers must be from actual experiment runs.

---

## 5. Artefacts Saved

| File | Contents |
|---|---|
| `models/rf_model.joblib` | Trained Random Forest model |
| `models/scaler.joblib` | Fitted StandardScaler (train-set only) |
| `models/features.joblib` | Ordered list of feature names |
| `models/metrics.json` | Evaluation results with dataset mode label |
| `models/metadata.json` | Model version, training date, dataset mode, hyperparameters |

---

## 6. Inference Service

The inference service (`backend/app/routers/detection.py`):
1. Loads `rf_model.joblib`, `scaler.joblib`, and `features.joblib` at startup.
2. Validates that the incoming feature dictionary contains exactly the expected feature names.
3. Applies the scaler transform.
4. Calls `model.predict()` and `model.predict_proba()`.
5. Returns prediction label, confidence, and latency.

> **Current status:** Inference endpoint exists but returns **mock predictions** until `train_model.py` is run and model artefacts are placed in `models/`.

---

## 7. Setup Instructions

```bash
# Option A: Use synthetic data (no download required)
cd backend
venv\Scripts\python.exe app/ml/train_model.py

# Option B: Use CICIDS-2017 (after manual download)
# Place CSV files in: datasets/cicids2017/
# Then run:
venv\Scripts\python.exe app/ml/train_model.py --dataset cicids2017
```
