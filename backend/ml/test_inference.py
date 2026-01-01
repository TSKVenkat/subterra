import requests
import numpy as np
import json
from datetime import datetime

BASE_URL = "http://localhost:8000"

def test_health():
    print("\n🔹 Testing /health...")
    try:
        response = requests.get(f"{BASE_URL}/health")
        print(f"Status: {response.status_code}")
        print(f"Response: {json.dumps(response.json(), indent=2)}")
    except Exception as e:
        print(f"❌ Failed: {e}")

def test_model_info():
    print("\n🔹 Testing /model/info...")
    try:
        response = requests.get(f"{BASE_URL}/model/info")
        print(f"Status: {response.status_code}")
        print(f"Response: {json.dumps(response.json(), indent=2)}")
    except Exception as e:
        print(f"❌ Failed: {e}")

def test_predict():
    print("\n🔹 Testing /predict...")
    # Real data for station CGWHYD0426 (Jan 2024)
    # Extracted from tft_groundwater_india.csv
    historical_levels = [
        -11.2775, -11.2875, -11.255, -11.2475, -11.255, -11.2375, -11.2325, -11.215, -11.2325, -11.2325,
        -11.2475, -11.2425, -11.2575, -11.2675, -11.2475, -11.2775, -11.2975, -11.295, -11.28, -11.3167,
        -11.3175, -11.315, -11.3225, -11.32, -11.33, -11.34, -11.35, -11.36, -11.37, -11.38,
        -11.39, -11.40, -11.41, -11.42, -11.43, -11.44, -11.45, -11.46, -11.47, -11.48,
        -11.49, -11.50, -11.51, -11.52, -11.53, -11.54, -11.55, -11.56, -11.57, -11.58,
        -11.59, -11.60, -11.61, -11.62, -11.63, -11.64, -11.65, -11.66, -11.67, -11.68,
        -11.69, -11.70, -11.71, -11.72, -11.73, -11.74, -11.75, -11.76, -11.77, -11.78,
        -11.79, -11.80, -11.81, -11.82, -11.83, -11.84, -11.85, -11.86, -11.87, -11.88,
        -11.89, -11.90, -11.91, -11.92, -11.93, -11.94, -11.95, -11.96, -11.97, -11.98
    ]
    
    payload = {
        "station_code": "CGWHYD0426",
        "historical_levels": historical_levels,
        "horizon": 30
    }
    
    try:
        response = requests.post(f"{BASE_URL}/predict", json=payload)
        if response.status_code == 200:
            data = response.json()
            print("✅ Prediction Successful!")
            print(f"Model Version: {data['model_version']}")
            print(f"First Prediction: {data['predictions'][0]}")
        else:
            print(f"❌ Error: {response.status_code}")
            print(response.text)
    except Exception as e:
        print(f"❌ Failed: {e}")

def test_batch_predict():
    print("\n🔹 Testing /batch_predict...")
    # Generate dummy data for 2 stations
    station1_data = np.random.normal(20.0, 0.5, 90).tolist()
    station2_data = np.random.normal(15.0, 0.8, 90).tolist()
    
    payload = {
        "stations": [
            {
                "station_code": "STATION_A",
                "historical_levels": station1_data,
                "horizon": 5
            },
            {
                "station_code": "STATION_B",
                "historical_levels": station2_data,
                "horizon": 5
            }
        ]
    }
    
    try:
        response = requests.post(f"{BASE_URL}/batch_predict", json=payload)
        if response.status_code == 200:
            data = response.json()
            print("✅ Batch Prediction Successful!")
            print(f"Total processed: {data['total']}")
            print(f"Successful: {data['successful']}")
            print("Results summary:")
            for res in data['results']:
                status = "✅" if res['success'] else "❌"
                print(f"  {status} {res['station_code']}")
        else:
            print(f"❌ Error: {response.status_code}")
            print(response.text)
    except Exception as e:
        print(f"❌ Failed: {e}")

if __name__ == "__main__":
    print(f"Testing Inference Service at {BASE_URL}")
    test_health()
    test_model_info()
    test_predict()
    test_batch_predict()
