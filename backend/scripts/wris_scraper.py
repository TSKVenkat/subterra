import requests
import pandas as pd
import time
import os
import json
from urllib.parse import quote
from datetime import datetime, timedelta

# Configuration
BASE_URL = "https://indiawris.gov.in/Dataset/Ground Water Level"
INITIAL_START_DATE = "1994-01-05"
INITIAL_END_DATE = "2025-09-27"
OUTPUT_FILE = "groundwater_all_india.csv"
PAGE_SIZE = 1000
STATE_JSON_URL = "https://raw.githubusercontent.com/sab99r/Indian-States-And-Districts/master/states-and-districts.json"

# Fallback list if fetch fails
FALLBACK_STATE_MAP = {
    'Andhra Pradesh': ['Visakhapatnam', 'Vijayawada', 'Guntur'],
    'Telangana': ['Hyderabad', 'Warangal', 'Nizamabad'],
    'Tamil Nadu': ['Chennai', 'Coimbatore', 'Madurai', 'Salem'],
    'Karnataka': ['Bangalore Urban', 'Mysore', 'Hubli'],
    'Kerala': ['Thiruvananthapuram', 'Kochi', 'Kozhikode'],
    'Maharashtra': ['Mumbai', 'Pune', 'Nagpur', 'Nashik'],
    'Gujarat': ['Ahmedabad', 'Surat', 'Vadodara'],
    'Rajasthan': ['Jaipur', 'Jodhpur', 'Udaipur'],
    'Uttar Pradesh': ['Lucknow', 'Kanpur', 'Varanasi'],
    'West Bengal': ['Kolkata', 'Howrah', 'Darjeeling'],
    'Delhi': ['New Delhi', 'North Delhi', 'South Delhi'],
    # Add more as needed or rely on fetch
}

# Headers from User's Curl
HEADERS = {
    'Accept-Language': 'en-GB,en-US;q=0.9,en;q=0.8,hi;q=0.7,ta;q=0.6',
    'Connection': 'keep-alive',
    'Content-Length': '0',
    'Origin': 'https://indiawris.gov.in',
    'Referer': 'https://indiawris.gov.in/swagger-ui/index.html',
    'Sec-Fetch-Dest': 'empty',
    'Sec-Fetch-Mode': 'cors',
    'Sec-Fetch-Site': 'same-origin',
    'User-Agent': 'Mozilla/5.0 (Linux; Android 6.0; Nexus 5 Build/MRA58N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Mobile Safari/537.36',
    'accept': 'application/json',
    'sec-ch-ua': '"Chromium";v="142", "Google Chrome";v="142", "Not_A Brand";v="99"',
    'sec-ch-ua-mobile': '?1',
    'sec-ch-ua-platform': '"Android"'
}

def get_all_districts():
    """Fetch all states and districts from GitHub"""
    try:
        print(f"Fetching state and district list from {STATE_JSON_URL}...")
        response = requests.get(STATE_JSON_URL)
        if response.status_code == 200:
            data = response.json()
            state_map = {}
            # Format: {"states": [{"state": "AN", "districts": [...]}]} or similar
            # The sab99r structure is: {"states": [{"state": "...", "districts": [...]}]}
            if 'states' in data:
                for item in data['states']:
                    state_name = item.get('state')
                    districts = item.get('districts', [])
                    if state_name and districts:
                        state_map[state_name] = districts
            return state_map
        else:
            print(f"Failed to fetch states: {response.status_code}. Using fallback.")
            return FALLBACK_STATE_MAP
    except Exception as e:
        print(f"Error fetching states: {e}. Using fallback.")
        return FALLBACK_STATE_MAP

def fetch_batch(state, district, start_date, end_date):
    """Fetch a batch of data"""
    params = {
        'stateName': state,
        'districtName': district,
        'agencyName': 'CGWB',
        'startdate': start_date,
        'enddate': end_date,
        'download': 'true',
        'page': 1, 
        'size': PAGE_SIZE
    }
    
    query_string = "&".join([f"{k}={quote(str(v))}" for k, v in params.items()])
    url = f"{BASE_URL}?{query_string}"
    
    try:
        # print(f"  Fetching {start_date} to {end_date}...")
        response = requests.post(url, headers=HEADERS, timeout=30)
        
        if response.status_code == 200:
            try:
                return response.json()
            except json.JSONDecodeError:
                return None
        else:
            print(f"  Error {response.status_code}")
            return None
    except Exception as e:
        print(f"  Request failed: {e}")
        return None

def get_oldest_date(records):
    """Find the oldest date in the records to update end_date"""
    min_dt = None
    
    for record in records:
        # The date is in 'dataTime' as a dict: {'year': 2023, 'monthValue': 7, 'dayOfMonth': 12, ...}
        date_obj = record.get('dataTime')
        
        if not date_obj:
            continue
        
        try:
            # Handle dict format
            if isinstance(date_obj, dict):
                year = date_obj.get('year')
                month = date_obj.get('monthValue')
                day = date_obj.get('dayOfMonth')
                if year and month and day:
                    current_dt = datetime(int(year), int(month), int(day))
                else:
                    continue
            # Handle string format (fallback)
            elif isinstance(date_obj, str):
                # Try ISO format
                if '-' in date_obj:
                    parts = date_obj.split(' ')[0].split('-')
                    if len(parts[0]) == 4:
                        current_dt = datetime.strptime(date_obj.split(' ')[0], "%Y-%m-%d")
                    else:
                        current_dt = datetime.strptime(date_obj.split(' ')[0], "%d-%m-%Y")
                else:
                    continue
            else:
                continue
                
            if min_dt is None or current_dt < min_dt:
                min_dt = current_dt
        except Exception:
            continue
                
    return min_dt

def main():
    # Get full list
    state_district_map = get_all_districts()
    if not state_district_map:
        print("No states found. Exiting.")
        return

    # Initialize CSV
    if not os.path.exists(OUTPUT_FILE):
        pass

    total_records_all = 0
    
    # Iterate States
    for state, districts in state_district_map.items():
        print(f"Processing State: {state} ({len(districts)} districts)")
        
        for district in districts:
            print(f"  District: {district}")
            
            current_end_date = INITIAL_END_DATE
            hard_start_dt = datetime.strptime(INITIAL_START_DATE, "%Y-%m-%d")
            
            district_records = 0
            
            while True:
                # Check if we reached the start
                try:
                    curr_end_dt = datetime.strptime(current_end_date, "%Y-%m-%d")
                    if curr_end_dt < hard_start_dt:
                        break
                except:
                    break

                data = fetch_batch(state, district, INITIAL_START_DATE, current_end_date)
                
                if not data:
                    break
                    
                records = data if isinstance(data, list) else data.get('content', [])
                
                if not records:
                    # No data in this range, we are done for this district
                    break
                
                # Save
                df = pd.DataFrame(records)
                df['State'] = state
                df['District'] = district
                
                mode = 'a' if os.path.exists(OUTPUT_FILE) else 'w'
                header = not os.path.exists(OUTPUT_FILE)
                df.to_csv(OUTPUT_FILE, mode=mode, header=header, index=False)
                
                count = len(records)
                district_records += count
                total_records_all += count
                
                # Find oldest date to step back
                oldest_dt = get_oldest_date(records)
                
                if not oldest_dt:
                    print("    Could not parse dates. Stopping district.")
                    break
                
                print(f"    Fetched {count} records. Oldest: {oldest_dt.strftime('%Y-%m-%d')}. Total: {district_records}")

                # If we got fewer than PAGE_SIZE, we likely have everything in this range
                # BUT, since we are fetching *everything* from 1994 to EndDate, 
                # if count < 1000, it means we got all records from 1994 to EndDate.
                # So we are done!
                if count < PAGE_SIZE:
                    break
                
                # If we got 1000, we need to fetch before the oldest date
                # New End Date = Oldest Date - 1 Day
                next_end_dt = oldest_dt - timedelta(days=1)
                
                if next_end_dt < hard_start_dt:
                    break
                    
                current_end_date = next_end_dt.strftime("%Y-%m-%d")
                
                # Safety break to prevent infinite loops if date doesn't change
                if current_end_date == oldest_dt.strftime("%Y-%m-%d"):
                     # Should not happen with -1 day, but good to be safe
                     break
                
                time.sleep(0.2) # Fast but polite
            
            print(f"  Finished {district}: {district_records} records.")

    print(f"Done! Total records collected: {total_records_all}")

if __name__ == "__main__":
    main()
