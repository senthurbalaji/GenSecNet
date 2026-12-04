import pandas as pd
import numpy as np
import os
import joblib
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import classification_report, accuracy_score, confusion_matrix
import time

def train_and_save_model():
    print("Loading data...")
    data_path = "../../datasets/synthetic_cicids2017.csv"
    if not os.path.exists(data_path):
        print("Data not found, generating synthetic data...")
        from synthetic_data import generate_synthetic_data
        df = generate_synthetic_data(10000)
    else:
        df = pd.read_csv(data_path)
    
    # Preprocessing
    df = df.replace([np.inf, -np.inf], np.nan)
    df = df.dropna()
    
    X = df.drop(columns=['Label'])
    y = df['Label']
    
    print("Splitting data...")
    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)
    
    scaler = StandardScaler()
    X_train_scaled = scaler.fit_transform(X_train)
    X_test_scaled = scaler.transform(X_test)
    
    print("Training Random Forest Classifier...")
    start_time = time.time()
    clf = RandomForestClassifier(n_estimators=50, random_state=42)
    clf.fit(X_train_scaled, y_train)
    training_time = time.time() - start_time
    print(f"Training completed in {training_time:.2f} seconds.")
    
    print("Evaluating Model...")
    y_pred = clf.predict(X_test_scaled)
    acc = accuracy_score(y_test, y_pred)
    print(f"Accuracy: {acc:.4f}")
    print("\nClassification Report:\n", classification_report(y_test, y_pred))
    
    # Save model and scaler
    model_dir = "../../models"
    os.makedirs(model_dir, exist_ok=True)
    joblib.dump(clf, os.path.join(model_dir, "rf_model.joblib"))
    joblib.dump(scaler, os.path.join(model_dir, "scaler.joblib"))
    
    # Save expected features
    joblib.dump(list(X.columns), os.path.join(model_dir, "features.joblib"))
    
    print("Model, scaler, and features saved successfully.")

if __name__ == "__main__":
    train_and_save_model()
