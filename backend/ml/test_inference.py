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
    # Generate dummy historical data (90 days)
    historical_levels = np.random.normal(20.0, 0.5, 90).tolist()
    
    payload = {
        "station_code": "TEST_STATION_001",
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
