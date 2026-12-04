import os
import glob
import pandas as pd
import json
import joblib
import time
import numpy as np
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler
from sklearn.metrics import accuracy_score, precision_score, recall_score, f1_score, confusion_matrix

def train_and_evaluate():
    print("Starting ML pipeline with mixed dataset...")
    dataset_dir = r"C:\Users\senth\OneDrive\Documents\Projects\GenSecNet\CIC-IDS2017 Dataset\MachineLearningCVE"
    models_dir = r"C:\Users\senth\OneDrive\Documents\Projects\GenSecNet\backend\models"
    os.makedirs(models_dir, exist_ok=True)
    
    csv_files = glob.glob(os.path.join(dataset_dir, "*.csv"))
    if not csv_files:
        print("No CSV files found.")
        return
    
    target_file = None
    for f in csv_files:
        if "Friday-WorkingHours-Afternoon-DDos" in f:
            target_file = f
            break
    if not target_file:
        target_file = csv_files[0]
        
    print(f"Reading subset from {target_file}")
    df = pd.read_csv(target_file)
    df.columns = df.columns.str.strip()
    df = df.replace([np.inf, -np.inf], np.nan).dropna()
    
    if 'Label' not in df.columns:
        print("Label column not found!")
        return
        
    # Sample up to 5000 BENIGN and 5000 ATTACK (DDoS)
    benign_df = df[df['Label'] == 'BENIGN']
    attack_df = df[df['Label'] != 'BENIGN']
    
    benign_sample = benign_df.sample(n=min(5000, len(benign_df)), random_state=42)
    attack_sample = attack_df.sample(n=min(5000, len(attack_df)), random_state=42)
    
    sampled_df = pd.concat([benign_sample, attack_sample]).sample(frac=1, random_state=42).reset_index(drop=True)
    
    X = sampled_df.drop(columns=['Label']).select_dtypes(include=[np.number])
    y = sampled_df['Label']
    
    features = list(X.columns)
    joblib.dump(features, os.path.join(models_dir, "features.joblib"))
    
    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42, stratify=y)
    
    scaler = StandardScaler()
    X_train_scaled = scaler.fit_transform(X_train)
    X_test_scaled = scaler.transform(X_test)
    joblib.dump(scaler, os.path.join(models_dir, "scaler.joblib"))
    
    # Random Forest
    print("Training Random Forest...")
    start_time = time.time()
    rf = RandomForestClassifier(n_estimators=50, random_state=42)
    rf.fit(X_train_scaled, y_train)
    rf_latency = (time.time() - start_time) * 1000 / len(X_train)
    
    y_pred_rf = rf.predict(X_test_scaled)
    rf_acc = accuracy_score(y_test, y_pred_rf)
    rf_prec = precision_score(y_test, y_pred_rf, average='weighted', zero_division=0)
    rf_rec = recall_score(y_test, y_pred_rf, average='weighted', zero_division=0)
    rf_f1 = f1_score(y_test, y_pred_rf, average='weighted', zero_division=0)
    rf_macro = f1_score(y_test, y_pred_rf, average='macro', zero_division=0)
    rf_cm = confusion_matrix(y_test, y_pred_rf).tolist()
    
    joblib.dump(rf, os.path.join(models_dir, "rf_model.joblib"))
    
    # Logistic Regression Baseline
    print("Training Logistic Regression...")
    lr = LogisticRegression(max_iter=1000, random_state=42)
    lr.fit(X_train_scaled, y_train)
    
    y_pred_lr = lr.predict(X_test_scaled)
    lr_acc = accuracy_score(y_test, y_pred_lr)
    
    joblib.dump(lr, os.path.join(models_dir, "lr_model.joblib"))
    
    metrics = {
        "dataset_mode": "cicids2017_subset_mixed",
        "dataset_size": len(sampled_df),
        "random_forest": {
            "accuracy": rf_acc,
            "precision": rf_prec,
            "recall": rf_rec,
            "f1": rf_f1,
            "macro_f1": rf_macro,
            "confusion_matrix": rf_cm,
            "prediction_latency_ms": rf_latency
        },
        "logistic_regression": {
            "accuracy": lr_acc
        },
        "class_distribution": y.value_counts().to_dict()
    }
    
    with open(os.path.join(models_dir, "metrics.json"), "w") as f:
        json.dump(metrics, f, indent=4)
        
    metadata = {
        "model_version": "rf-v1.1.0",
        "training_date": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "dataset_mode": "cicids2017_subset_mixed",
        "source_file": target_file,
        "seed": 42
    }
    with open(os.path.join(models_dir, "metadata.json"), "w") as f:
        json.dump(metadata, f, indent=4)

    print("ML pipeline completed with actual mixed classification.")

if __name__ == "__main__":
    train_and_evaluate()
