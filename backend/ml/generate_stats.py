import pandas as pd
import json
import os

DATA_FILE = "./data/tft_groundwater_india.csv"
STATS_FILE = "./checkpoints/normalization_stats.json"

def generate_stats():
    print(f"Loading data from {DATA_FILE}...")
    if not os.path.exists(DATA_FILE):
        print("❌ Data file not found!")
        return

    df = pd.read_csv(DATA_FILE)
    print(f"Loaded {len(df):,} rows.")

    temporal_features = ['target', 'rainfall', 't2m', 't2m_max', 't2m_min', 'month']
    
    # Fill missing values (same logic as training)
    for col in temporal_features:
        if col in df.columns:
            df[col] = df[col].fillna(df[col].median())

    stats = {}
    print("Calculating statistics...")
    for col in temporal_features:
        if col in df.columns:
            mean = df[col].mean()
            std = df[col].std() + 1e-8
            stats[col] = {
                'mean': float(mean),
                'std': float(std)
            }
            print(f"  {col}: mean={mean:.2f}, std={std:.2f}")

    os.makedirs(os.path.dirname(STATS_FILE), exist_ok=True)
    with open(STATS_FILE, 'w') as f:
        json.dump(stats, f, indent=2)
    
    print(f"\n✅ Saved normalization stats to {STATS_FILE}")

if __name__ == "__main__":
    generate_stats()
