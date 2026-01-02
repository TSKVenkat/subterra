#!/bin/bash
# Run the TFT inference service locally

# Ensure we are in the correct directory
cd "$(dirname "$0")"

# Check if model exists
if [ ! -f "../checkpoints/tft_final.keras" ]; then
    echo "⚠️  Model file not found at ../checkpoints/tft_final.keras"
    echo "Please download 'tft_final.keras' from your VM and place it in 'backend/ml/checkpoints/'"
    echo ""
fi

# Create venv if it doesn't exist
if [ ! -d "venv" ]; then
    echo "Creating virtual environment..."
    python3 -m venv venv
fi

# Activate venv
source venv/bin/activate

# Install dependencies (will skip if already satisfied)
echo "Checking dependencies..."
pip install -r requirements_train.txt
pip install fastapi uvicorn

# Run the service using the venv python explicitly
echo "Starting Inference Service..."
echo "Swagger UI will be available at http://localhost:8000/docs"
./venv/bin/python3 -m inference.service
