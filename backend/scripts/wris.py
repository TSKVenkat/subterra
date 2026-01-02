import requests
import json
import pandas as pd
from time import sleep  # To avoid rate limiting

# Endpoint from portal network patterns
url = "https://indiawris.gov.in/wris/rest/Dataset/GroundWaterLevel"

# Headers (copy from your browser network tab; add User-Agent to mimic browser)
headers = {
    'Content-Type': 'application/json',
    'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    'Referer': 'https://indiawris.gov.in/wris/',
    # If cookie needed, add 'Cookie': 'JSESSIONID=your_id_here' from browser (refresh if expires)
}

# Hardcoded states to avoid external dependency failure
state_codes = ['AP', 'AR', 'AS', 'BR', 'CG', 'GA', 'GJ', 'HR', 'HP', 'JK', 'JH', 'KA', 'KL', 'MP', 'MH', 'MN', 'ML', 'MZ', 'NL', 'OR', 'PB', 'RJ', 'SK', 'TN', 'TG', 'TR', 'UP', 'UT', 'WB']

# Year ranges to split (1994-2025, 5 years each to avoid large responses)
year_ranges = [(start, min(start + 4, 2025)) for start in range(1994, 2026, 5)]

# Base payload (from your filters; adjust 'dataType' to 'daily' or 'sixhourly' if needed)
base_payload = {
    "stateCode": "",  # Will loop over this
    "districtCode": "",
    "blockCode": "",
    "villageCode": "",
    "month": "09",  # September; remove or set "" for all months
    "season": "",  # If seasonal, e.g., "pre-monsoon"
    "dataType": "monthly"  # Or "daily"
}

# List to collect all data
all_data = []

for state_code in state_codes:  # Or limit to ['TN'] for testing
    for start_year, end_year in year_ranges:
        payload = {**base_payload, "fromYear": str(start_year), "toYear": str(end_year)}
        payload["stateCode"] = state_code
        
        print(f"Fetching {state_code} from {start_year}-{end_year}...")
        
        try:
            response = requests.post(url, headers=headers, json=payload)
            if response.status_code == 200:
                data = response.json()
                records = data.get('records', [])  # Assume 'records' key; check network for exact
                all_data.extend(records)
                print(f"Got {len(records)} records")
            else:
                print(f"Error {response.status_code}: {response.text[:100]}")
        except Exception as e:
            print(f"Request failed: {e}")
        
        sleep(2)  # Pause to avoid 503 overload

# Save to JSON
with open('groundwater_full.json', 'w') as f:
    json.dump(all_data, f, indent=4)

# Save to CSV (better for analysis)
if all_data:
    df = pd.DataFrame(all_data)
    df.to_csv('groundwater_full.csv', index=False)
    print("Data saved to groundwater_full.csv and JSON")
else:
    print("No data fetched")

# Example output: Print first 5 records
print(all_data[:5])