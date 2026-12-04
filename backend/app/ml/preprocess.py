import pandas as pd
import numpy as np
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import LabelEncoder
import os
import glob

def load_data(data_dir: str, sample_frac: float = 0.1) -> pd.DataFrame:
    """
    Loads and samples CSV files from the CIC-IDS2017 dataset.
    """
    all_files = glob.glob(os.path.join(data_dir, "*.csv"))
    df_list = []
    
    for filename in all_files:
        df = pd.read_csv(filename)
        # Sample the data to speed up initial development
        if sample_frac < 1.0:
            df = df.sample(frac=sample_frac, random_state=42)
        df_list.append(df)
        
    if not df_list:
        raise ValueError(f"No CSV files found in {data_dir}")
        
    return pd.concat(df_list, axis=0, ignore_index=True)

def preprocess_data(df: pd.DataFrame):
    """
    Cleans and preprocesses the dataset.
    Returns X (features), y (labels), and the label encoder.
    """
    # Normalize column names: remove leading/trailing spaces
    df.columns = df.columns.str.strip()
    
    # Remove duplicates
    df.drop_duplicates(inplace=True)
    
    # Replace infinity with NaN
    df.replace([np.inf, -np.inf], np.nan, inplace=True)
    
    # Drop rows with NaN values
    df.dropna(inplace=True)
    
    # Separate features and target
    y_raw = df['Label']
    X_raw = df.drop(columns=['Label'])
    
    # Convert labels to binary: BENIGN vs Attack
    # Or we can keep multiclass. Let's do binary for the first milestone as recommended.
    y_binary = y_raw.apply(lambda x: 0 if x == 'BENIGN' else 1)
    
    # Encode target labels (even for binary, it's good practice)
    le = LabelEncoder()
    y = le.fit_transform(y_binary)
    
    # Select numerical features only for the baseline
    X = X_raw.select_dtypes(include=[np.number])
    
    return X, y, le

def get_train_test_split(X, y, test_size=0.2):
    return train_test_split(X, y, test_size=test_size, random_state=42, stratify=y)
