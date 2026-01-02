#!/usr/bin/env python3
"""
Process groundwater data for TFT using pre-cached NASA POWER data.
Skips NASA fetching - uses existing nasa_power_cache.db.
"""

import pandas as pd
import numpy as np
import os
import json
import ast
import sqlite3
from datetime import datetime
from sklearn.preprocessing import LabelEncoder
import warnings
warnings.filterwarnings('ignore')

# Configuration
INPUT_FILE = "./groundwater_all_india.csv"
OUTPUT_FILE = "tft_groundwater_india.parquet"
NASA_CACHE_DB = "./nasa_power_cache.db"
CHUNK_SIZE = 500_000


def get_cached_nasa_data(conn, station_code):
    """Get NASA data from SQLite cache."""
    df = pd.read_sql_query(
        "SELECT date, rainfall, t2m, t2m_max, t2m_min FROM nasa_power WHERE station_code = ?",
        conn, params=(station_code,)
    )
    if len(df) > 0:
        df['date'] = pd.to_datetime(df['date'])
    return df if len(df) > 0 else None


def parse_datatime(dt_str):
    """Parse WRIS dataTime dict string to datetime."""
    if pd.isna(dt_str):
        return None
    try:
        if isinstance(dt_str, dict):
            return datetime(
                int(dt_str.get('year', 1994)),
                int(dt_str.get('monthValue', 1)),
                int(dt_str.get('dayOfMonth', 1)),
                int(dt_str.get('hour', 0)),
                int(dt_str.get('minute', 0))
            )
        dt_str = str(dt_str).strip()
        if dt_str.startswith('{'):
            dt_dict = ast.literal_eval(dt_str)
            return datetime(
                int(dt_dict.get('year', 1994)),
                int(dt_dict.get('monthValue', 1)),
                int(dt_dict.get('dayOfMonth', 1)),
                int(dt_dict.get('hour', 0)),
                int(dt_dict.get('minute', 0))
            )
        return pd.to_datetime(dt_str)
    except Exception:
        return None


def process_station(station_df, station_code, nasa_df, label_encoders):
    """Process a single station's data."""
    station_df['datetime'] = station_df['dataTime'].apply(parse_datatime)
    station_df = station_df.dropna(subset=['datetime'])
    
    if len(station_df) == 0:
        return None
    
    station_df['dataValue'] = pd.to_numeric(station_df['dataValue'], errors='coerce')
    station_df = station_df.dropna(subset=['dataValue'])
    
    if len(station_df) == 0:
        return None
    
    # Aggregate to daily mean
    station_df['date'] = station_df['datetime'].dt.date
    daily_df = station_df.groupby('date').agg({
        'dataValue': 'mean',
        'latitude': 'first',
        'longitude': 'first',
        'wellDepth': 'first',
        'wellAquiferType': 'first',
        'State': 'first',
        'District': 'first'
    }).reset_index()
    
    daily_df['date'] = pd.to_datetime(daily_df['date'])
    daily_df = daily_df.sort_values('date').reset_index(drop=True)
    
    daily_df['time_idx'] = range(len(daily_df))
    daily_df['station_id'] = station_code
    daily_df['month'] = daily_df['date'].dt.month
    
    # Merge NASA weather data
    if nasa_df is not None:
        daily_df = daily_df.merge(nasa_df, on='date', how='left')
    else:
        daily_df['rainfall'] = np.nan
        daily_df['t2m'] = np.nan
        daily_df['t2m_max'] = np.nan
        daily_df['t2m_min'] = np.nan
    
    # Forward fill missing values
    daily_df['dataValue'] = daily_df['dataValue'].ffill().bfill()
    daily_df['rainfall'] = daily_df['rainfall'].ffill().bfill().fillna(0)
    daily_df['t2m'] = daily_df['t2m'].ffill().bfill()
    daily_df['t2m_max'] = daily_df['t2m_max'].ffill().bfill()
    daily_df['t2m_min'] = daily_df['t2m_min'].ffill().bfill()
    
    # Encode categorical features
    for col in ['wellAquiferType', 'State', 'District']:
        if col in daily_df.columns:
            daily_df[col] = daily_df[col].fillna('Unknown').astype(str)
            if col not in label_encoders:
                label_encoders[col] = LabelEncoder()
                daily_df[f'{col}_encoded'] = label_encoders[col].fit_transform(daily_df[col])
            else:
                known_classes = set(label_encoders[col].classes_)
                daily_df[col] = daily_df[col].apply(
                    lambda x: x if x in known_classes else 'Unknown'
                )
                if 'Unknown' not in known_classes:
                    label_encoders[col].classes_ = np.append(
                        label_encoders[col].classes_, 'Unknown'
                    )
                daily_df[f'{col}_encoded'] = label_encoders[col].transform(daily_df[col])
    
    daily_df['wellDepth'] = pd.to_numeric(daily_df['wellDepth'], errors='coerce').fillna(0)
    daily_df = daily_df.rename(columns={'dataValue': 'target', 'date': 'datetime'})
    
    final_cols = [
        'time_idx', 'station_id', 'datetime', 'target',
        'rainfall', 't2m', 't2m_max', 't2m_min', 'month',
        'latitude', 'longitude', 'wellDepth',
        'wellAquiferType_encoded', 'State_encoded', 'District_encoded'
    ]
    
    return daily_df[[c for c in final_cols if c in daily_df.columns]]


def main():
    print("=" * 60)
    print("TFT Data Processing (Using Cached NASA Data)")
    print("=" * 60)
    
    # Check cache exists
    if not os.path.exists(NASA_CACHE_DB):
        print(f"ERROR: NASA cache database not found: {NASA_CACHE_DB}")
        return
    
    print(f"\nUsing NASA cache: {NASA_CACHE_DB}")
    nasa_conn = sqlite3.connect(NASA_CACHE_DB)
    
    # Get cached station count
    cached_stations = pd.read_sql_query(
        "SELECT DISTINCT station_code FROM nasa_power", nasa_conn
    )['station_code'].tolist()
    print(f"Found {len(cached_stations)} stations in NASA cache")
    
    # Process stations
    print("\n[1/3] Processing stations...")
    label_encoders = {}
    all_results = []
    processed_count = 0
    
    for chunk_num, chunk in enumerate(pd.read_csv(INPUT_FILE, chunksize=CHUNK_SIZE, low_memory=False)):
        print(f"  Processing chunk {chunk_num + 1}...")
        
        for code in chunk['stationCode'].unique():
            station_chunk = chunk[chunk['stationCode'] == code].copy()
            nasa_df = get_cached_nasa_data(nasa_conn, code)
            
            result = process_station(station_chunk, code, nasa_df, label_encoders)
            if result is not None and len(result) > 0:
                all_results.append(result)
                processed_count += 1
        
        print(f"    Processed {processed_count} stations so far")
    
    # Combine results
    print("\n[2/3] Combining all station data...")
    if not all_results:
        print("ERROR: No valid data processed!")
        return
    
    final_df = pd.concat(all_results, ignore_index=True)
    final_df = final_df.dropna(subset=['target'])
    
    # Save output
    print("\n[3/3] Saving output...")
    
    if len(final_df) > 10_000_000:
        final_df.to_parquet(OUTPUT_FILE, index=False, compression='snappy')
        print(f"Saved to {OUTPUT_FILE} (Parquet format)")
    else:
        csv_output = OUTPUT_FILE.replace('.parquet', '.csv')
        final_df.to_csv(csv_output, index=False)
        print(f"Saved to {csv_output}")
    
    # Save label encoders
    encoder_info = {col: list(enc.classes_) for col, enc in label_encoders.items()}
    with open('label_encoders.json', 'w') as f:
        json.dump(encoder_info, f, indent=2)
    print("Saved label encoders to label_encoders.json")
    
    # Print stats
    print("\n" + "=" * 60)
    print("FINAL STATISTICS")
    print("=" * 60)
    print(f"Total rows:        {len(final_df):,}")
    print(f"Unique stations:   {final_df['station_id'].nunique():,}")
    print(f"Date range:        {final_df['datetime'].min()} to {final_df['datetime'].max()}")
    print(f"Columns:           {list(final_df.columns)}")
    print(f"Memory usage:      {final_df.memory_usage(deep=True).sum() / 1e6:.2f} MB")
    print("\nSample data:")
    print(final_df.head(10).to_string())
    print("\n" + "=" * 60)
    print("Done!")
    
    nasa_conn.close()


if __name__ == "__main__":
    main()
