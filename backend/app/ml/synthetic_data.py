import pandas as pd
import numpy as np
import os

def generate_synthetic_data(num_samples=1000):
    """
    Generates synthetic dataset resembling CICIDS2017 for development.
    """
    np.random.seed(42)
    
    data = {
        'Flow Duration': np.random.randint(100, 100000000, num_samples),
        'Total Fwd Packets': np.random.randint(1, 1000, num_samples),
        'Total Backward Packets': np.random.randint(0, 1000, num_samples),
        'Fwd Packet Length Max': np.random.randint(0, 5000, num_samples),
        'Bwd Packet Length Max': np.random.randint(0, 5000, num_samples),
        'Flow Bytes/s': np.random.uniform(0.0, 100000.0, num_samples),
        'Flow Packets/s': np.random.uniform(0.0, 50000.0, num_samples),
    }
    
    df = pd.DataFrame(data)
    
    # Introduce labels
    labels = np.random.choice(['BENIGN', 'DDoS', 'PortScan'], size=num_samples, p=[0.7, 0.2, 0.1])
    
    # Add patterns for malicious traffic
    mask_ddos = labels == 'DDoS'
    df.loc[mask_ddos, 'Flow Packets/s'] = df.loc[mask_ddos, 'Flow Packets/s'] * 10
    df.loc[mask_ddos, 'Flow Duration'] = df.loc[mask_ddos, 'Flow Duration'] / 10
    
    mask_portscan = labels == 'PortScan'
    df.loc[mask_portscan, 'Total Fwd Packets'] = np.random.randint(1, 10, mask_portscan.sum())
    
    df['Label'] = labels
    return df

if __name__ == "__main__":
    df = generate_synthetic_data(5000)
    os.makedirs("../../datasets", exist_ok=True)
    path = "../../datasets/synthetic_cicids2017.csv"
    df.to_csv(path, index=False)
    print(f"Generated synthetic dataset at {path}")
