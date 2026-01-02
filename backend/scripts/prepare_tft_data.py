#!/usr/bin/env python3
"""
Prepare groundwater data for Temporal Fusion Transformer training.
Processes 8M+ rows, fetches NASA POWER data, and outputs TFT-ready format.
"""

import pandas as pd
import numpy as np
import requests
import time
import os
import json
import ast
import sqlite3
from datetime import datetime, timedelta
from io import StringIO
from sklearn.preprocessing import LabelEncoder
import warnings
warnings.filterwarnings('ignore')

# Configuration
INPUT_FILE = "./groundwater_all_india.csv"
OUTPUT_FILE = "tft_groundwater_india.parquet"
NASA_CACHE_DB = "./nasa_power_cache.db"  # Single SQLite DB
CHUNK_SIZE = 500_000  # Process CSV in chunks
NASA_START = "19940101"
NASA_END = "20251231"


def init_nasa_cache_db():
    """Initialize SQLite database for NASA POWER cache."""
    conn = sqlite3.connect(NASA_CACHE_DB)
    conn.execute('''
        CREATE TABLE IF NOT EXISTS nasa_power (
            station_code TEXT,
            date TEXT,
            rainfall REAL,
            t2m REAL,
            t2m_max REAL,
            t2m_min REAL,
            PRIMARY KEY (station_code, date)
        )
    ''')
    conn.execute('CREATE INDEX IF NOT EXISTS idx_station ON nasa_power(station_code)')
    conn.commit()
    return conn


def get_cached_nasa_data(conn, station_code):
    """Get NASA data from SQLite cache."""
    df = pd.read_sql_query(
        "SELECT date, rainfall, t2m, t2m_max, t2m_min FROM nasa_power WHERE station_code = ?",
        conn, params=(station_code,)
    )
    if len(df) > 0:
        df['date'] = pd.to_datetime(df['date'])
    return df if len(df) > 0 else None


def save_nasa_to_cache(conn, station_code, df):
    """Save NASA data to SQLite cache."""
    df_to_save = df.copy()
    df_to_save['station_code'] = station_code
    df_to_save['date'] = df_to_save['date'].dt.strftime('%Y-%m-%d')
    df_to_save.to_sql('nasa_power', conn, if_exists='append', index=False)
    conn.commit()


def parse_datatime(dt_str):
    """Parse WRIS dataTime dict string to datetime."""
    if pd.isna(dt_str):
        return None
    try:
        # Handle dict object
        if isinstance(dt_str, dict):
            return datetime(
                int(dt_str.get('year', 1994)),
                int(dt_str.get('monthValue', 1)),
                int(dt_str.get('dayOfMonth', 1)),
                int(dt_str.get('hour', 0)),
                int(dt_str.get('minute', 0))
            )
        # Handle string representation of dict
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
        # Try standard datetime parsing
        return pd.to_datetime(dt_str)
    except Exception:
        return None


def fetch_nasa_power(conn, lat, lon, station_code):
    """Fetch NASA POWER daily data for a station (with SQLite caching)."""
    # Check cache first
    cached = get_cached_nasa_data(conn, station_code)
    if cached is not None:
        return cached
    
    url = (
        f"https://power.larc.nasa.gov/api/temporal/daily/point?"
        f"parameters=PRECTOTCORR,T2M,T2M_MAX,T2M_MIN&community=AG"
        f"&longitude={lon}&latitude={lat}"
        f"&start={NASA_START}&end={NASA_END}&format=CSV"
    )
    
    try:
        response = requests.get(url, timeout=60)
        
        if response.status_code == 200:
            # Skip header lines (usually ends with "-END HEADER-")
            lines = response.text.split('\n')
            data_start = 0
            for i, line in enumerate(lines):
                if 'YEAR' in line and 'DOY' in line:
                    data_start = i
                    break
            
            csv_data = '\n'.join(lines[data_start:])
            df = pd.read_csv(StringIO(csv_data))
            
            # Convert YEAR + DOY to date
            df['date'] = pd.to_datetime(
                df['YEAR'].astype(str) + df['DOY'].astype(str).str.zfill(3),
                format='%Y%j'
            )
            
            df = df[['date', 'PRECTOTCORR', 'T2M', 'T2M_MAX', 'T2M_MIN']]
            df.columns = ['date', 'rainfall', 't2m', 't2m_max', 't2m_min']
            
            # Replace fill values with NaN
            df = df.replace(-999, np.nan)
            
            # Save to SQLite cache
            save_nasa_to_cache(conn, station_code, df)
            return df
        else:
            print(f"    NASA API error {response.status_code} for {station_code}")
            return None
    except Exception as e:
        print(f"    NASA fetch failed for {station_code}: {e}")
        return None


def process_station(station_df, station_code, nasa_df, label_encoders):
    """Process a single station's data."""
    # Parse datetime
    station_df['datetime'] = station_df['dataTime'].apply(parse_datatime)
    station_df = station_df.dropna(subset=['datetime'])
    
    if len(station_df) == 0:
        return None
    
    # Convert dataValue to numeric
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
    
    # Add time_idx (sequential integer per station)
    daily_df['time_idx'] = range(len(daily_df))
    
    # Add station_id
    daily_df['station_id'] = station_code
    
    # Add month feature
    daily_df['month'] = daily_df['date'].dt.month
    
    # Merge NASA weather data
    if nasa_df is not None:
        daily_df = daily_df.merge(nasa_df, on='date', how='left')
    else:
        daily_df['rainfall'] = np.nan
        daily_df['t2m'] = np.nan
        daily_df['t2m_max'] = np.nan
        daily_df['t2m_min'] = np.nan
    
    # Forward fill missing values per station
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
                # Handle unseen labels
                known_classes = set(label_encoders[col].classes_)
                daily_df[col] = daily_df[col].apply(
                    lambda x: x if x in known_classes else 'Unknown'
                )
                if 'Unknown' not in known_classes:
                    label_encoders[col].classes_ = np.append(
                        label_encoders[col].classes_, 'Unknown'
                    )
                daily_df[f'{col}_encoded'] = label_encoders[col].transform(daily_df[col])
    
    # Ensure wellDepth is numeric
    daily_df['wellDepth'] = pd.to_numeric(daily_df['wellDepth'], errors='coerce').fillna(0)
    
    # Rename target column
    daily_df = daily_df.rename(columns={'dataValue': 'target', 'date': 'datetime'})
    
    # Select final columns
    final_cols = [
        'time_idx', 'station_id', 'datetime', 'target',
        'rainfall', 't2m', 't2m_max', 't2m_min', 'month',
        'latitude', 'longitude', 'wellDepth',
        'wellAquiferType_encoded', 'State_encoded', 'District_encoded'
    ]
    
    return daily_df[[c for c in final_cols if c in daily_df.columns]]


def main():
    print("=" * 60)
    print("TFT Data Preparation Pipeline")
    print("=" * 60)
    
    # Initialize SQLite cache
    print(f"\nUsing NASA cache database: {NASA_CACHE_DB}")
    nasa_conn = init_nasa_cache_db()
    
    # Step 1: Load data in chunks and extract unique stations
    print("\n[1/5] Scanning CSV for unique stations...")
    station_info = {}
    total_rows = 0
    
    for chunk in pd.read_csv(INPUT_FILE, chunksize=CHUNK_SIZE, low_memory=False):
        total_rows += len(chunk)
        for _, row in chunk.drop_duplicates('stationCode').iterrows():
            code = row['stationCode']
            if code not in station_info:
                station_info[code] = {
                    'latitude': row.get('latitude'),
                    'longitude': row.get('longitude')
                }
        print(f"  Scanned {total_rows:,} rows, found {len(station_info)} unique stations")
    
    print(f"\nTotal: {total_rows:,} rows, {len(station_info)} unique stations")
    
    # Step 2: Fetch NASA POWER data for each station
    print("\n[2/5] Fetching NASA POWER weather data...")
    nasa_data = {}
    station_list = list(station_info.keys())
    
    for i, code in enumerate(station_list):
        info = station_info[code]
        lat, lon = info.get('latitude'), info.get('longitude')
        
        if pd.isna(lat) or pd.isna(lon):
            print(f"  [{i+1}/{len(station_list)}] {code}: No coordinates, skipping")
            nasa_data[code] = None
            continue
        
        print(f"  [{i+1}/{len(station_list)}] {code}: Fetching ({lat:.4f}, {lon:.4f})...", end=" ")
        nasa_df = fetch_nasa_power(nasa_conn, lat, lon, code)
        
        if nasa_df is not None:
            nasa_data[code] = nasa_df
            print(f"OK ({len(nasa_df)} days)")
        else:
            nasa_data[code] = None
            print("FAILED")
        
        # Rate limiting (only if not cached)
        time.sleep(0.5)
    
    # Step 3: Process stations one by one
    print("\n[3/5] Processing stations and aggregating daily...")
    label_encoders = {}
    all_results = []
    processed_count = 0
    
    for chunk_num, chunk in enumerate(pd.read_csv(INPUT_FILE, chunksize=CHUNK_SIZE, low_memory=False)):
        print(f"  Processing chunk {chunk_num + 1}...")
        
        for code in chunk['stationCode'].unique():
            station_chunk = chunk[chunk['stationCode'] == code].copy()
            nasa_df = nasa_data.get(code)
            
            result = process_station(station_chunk, code, nasa_df, label_encoders)
            if result is not None and len(result) > 0:
                all_results.append(result)
                processed_count += 1
        
        print(f"    Processed {processed_count} stations so far")
    
    # Step 4: Combine all results
    print("\n[4/5] Combining all station data...")
    if not all_results:
        print("ERROR: No valid data processed!")
        return
    
    final_df = pd.concat(all_results, ignore_index=True)
    
    # Handle any remaining NaN values
    final_df = final_df.dropna(subset=['target'])
    
    # Step 5: Save output
    print("\n[5/5] Saving output...")
    
    if len(final_df) > 10_000_000:
        # Use Parquet for very large files
        final_df.to_parquet(OUTPUT_FILE, index=False, compression='snappy')
        print(f"Saved to {OUTPUT_FILE} (Parquet format)")
    else:
        # CSV for smaller files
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


if __name__ == "__main__":
    main()
