import os
import joblib
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import accuracy_score, precision_score, recall_score, f1_score, confusion_matrix
from preprocess import load_data, preprocess_data, get_train_test_split

def main():
    dataset_path = os.path.abspath(os.path.join(os.path.dirname(__file__), "../../../../CIC-IDS2017 Dataset/MachineLearningCVE"))
    model_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "../../../../models"))
    
    print(f"Loading data from {dataset_path}...")
    # Load 5% of the data to keep it fast for the first run
    df = load_data(dataset_path, sample_frac=0.05)
    print(f"Loaded {len(df)} rows.")
    
    print("Preprocessing data...")
    X, y, label_encoder = preprocess_data(df)
    print(f"Features shape: {X.shape}, Labels shape: {y.shape}")
    
    X_train, X_test, y_train, y_test = get_train_test_split(X, y)
    print(f"Train set: {X_train.shape}, Test set: {X_test.shape}")
    
    print("Training Random Forest model...")
    model = RandomForestClassifier(n_estimators=50, random_state=42, n_jobs=-1)
    model.fit(X_train, y_train)
    
    print("Evaluating model...")
    y_pred = model.predict(X_test)
    
    acc = accuracy_score(y_test, y_pred)
    prec = precision_score(y_test, y_pred)
    rec = recall_score(y_test, y_pred)
    f1 = f1_score(y_test, y_pred)
    cm = confusion_matrix(y_test, y_pred)
    
    print(f"Accuracy:  {acc:.4f}")
    print(f"Precision: {prec:.4f}")
    print(f"Recall:    {rec:.4f}")
    print(f"F1-Score:  {f1:.4f}")
    print(f"Confusion Matrix:\n{cm}")
    
    print("Saving model and preprocessors...")
    os.makedirs(model_dir, exist_ok=True)
    joblib.dump(model, os.path.join(model_dir, "rf_baseline_model.pkl"))
    joblib.dump(label_encoder, os.path.join(model_dir, "label_encoder.pkl"))
    
    # Save feature names to ensure the API uses the correct order
    joblib.dump(list(X.columns), os.path.join(model_dir, "feature_names.pkl"))
    print("Done!")

if __name__ == "__main__":
    main()
