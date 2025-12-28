"""
FastAPI Inference Service for TFT Model
Provides REST endpoints for water level predictions
"""

import os
from typing import Dict, List, Optional
from datetime import datetime, timedelta

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
import numpy as np

# Import our models
from models.tft_model import create_tft_model, TFTTrainer

app = FastAPI(
    title="Subterra ML Inference API",
    description="Water level predictions using Temporal Fusion Transformer",
    version="1.0.0"
)

# Global model instance
model = None
trainer = None


class PredictionRequest(BaseModel):
    station_code: str
    historical_levels: List[float]  # Last 90 days
    rainfall_data: Optional[List[float]] = None  # Optional covariate
    temperature_data: Optional[List[float]] = None
    humidity_data: Optional[List[float]] = None
    horizon: int = 30  # Days to predict


class PredictionResponse(BaseModel):
    station_code: str
    predictions: List[Dict[str, float]]
    key_factors: List[str]
    model_version: str
    generated_at: str


class BatchPredictionRequest(BaseModel):
    stations: List[PredictionRequest]


@app.on_event("startup")
async def load_model():
    """Load TFT model on startup"""
    global model, trainer
    
    model = create_tft_model(
        encoder_steps=90,
        decoder_steps=30,
        hidden_units=64
    )
    trainer = TFTTrainer(model)
    
    # Try to load saved weights
    model_path = os.getenv("MODEL_PATH", "saved_models/tft_latest")
    if os.path.exists(model_path):
        try:
            model.load_weights(model_path)
            print(f"✅ Loaded model weights from {model_path}")
        except Exception as e:
            print(f"⚠️ Could not load weights: {e}")
            print("Using untrained model - predictions may be inaccurate")
    else:
        print("⚠️ No saved model found - using untrained model")


@app.get("/health")
async def health_check():
    """Health check endpoint"""
    return {
        "status": "healthy",
        "model_loaded": model is not None,
        "timestamp": datetime.now().isoformat()
    }


@app.post("/predict", response_model=PredictionResponse)
async def predict(request: PredictionRequest):
    """Generate predictions for a single station"""
    global model, trainer
    
    if model is None:
        raise HTTPException(status_code=503, detail="Model not loaded")
    
    # Validate input length
    if len(request.historical_levels) < 90:
        raise HTTPException(
            status_code=400, 
            detail=f"Need at least 90 days of historical data, got {len(request.historical_levels)}"
        )
    
    try:
        # Prepare input data
        historical = np.array(request.historical_levels[-90:])
        
        # Add covariates if provided
        if request.rainfall_data:
            rainfall = np.array(request.rainfall_data[-90:])
        else:
            rainfall = np.zeros(90)
        
        if request.temperature_data:
            temp = np.array(request.temperature_data[-90:])
        else:
            temp = np.full(90, 25.0)  # Default temperature
        
        if request.humidity_data:
            humidity = np.array(request.humidity_data[-90:])
        else:
            humidity = np.full(90, 50.0)  # Default humidity
        
        # Stack features
        historical_input = np.stack([historical, rainfall, temp, humidity], axis=-1)
        historical_input = np.expand_dims(historical_input, 0)  # Add batch dim
        
        # Future weather (use last known values as placeholder)
        future_input = np.stack([
            rainfall[-request.horizon:] if len(rainfall) >= request.horizon else np.zeros(request.horizon),
            temp[-request.horizon:] if len(temp) >= request.horizon else np.full(request.horizon, 25.0),
            humidity[-request.horizon:] if len(humidity) >= request.horizon else np.full(request.horizon, 50.0)
        ], axis=-1)
        future_input = np.expand_dims(future_input, 0)
        
        # Run prediction
        result = trainer.predict(historical_input, future_input)
        
        # Format output
        predictions = []
        base_date = datetime.now()
        
        for i in range(min(request.horizon, result['median'].shape[1])):
            pred_date = base_date + timedelta(days=i + 1)
            predictions.append({
                "date": pred_date.strftime("%Y-%m-%d"),
                "predicted_level": float(round(result['median'][0, i], 2)),
                "confidence_low": float(round(result['lower'][0, i], 2)),
                "confidence_high": float(round(result['upper'][0, i], 2))
            })
        
        # Extract key factors from attention weights
        if 'attention_weights' in result:
            weights = result['attention_weights'][0]
            factors = []
            if np.mean(weights[:, :, 0]) > 0.3:
                factors.append("Historical water level trend")
            if np.mean(weights[:, :, 1]) > 0.2:
                factors.append("Rainfall patterns")
            if not factors:
                factors = ["Seasonal patterns", "Historical trend"]
        else:
            factors = ["Historical trend", "Seasonal patterns"]
        
        return PredictionResponse(
            station_code=request.station_code,
            predictions=predictions,
            key_factors=factors,
            model_version="TFT-v1.0",
            generated_at=datetime.now().isoformat()
        )
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/batch_predict")
async def batch_predict(request: BatchPredictionRequest):
    """Generate predictions for multiple stations"""
    results = []
    
    for station_request in request.stations:
        try:
            result = await predict(station_request)
            results.append({"station_code": station_request.station_code, "success": True, "data": result})
        except HTTPException as e:
            results.append({"station_code": station_request.station_code, "success": False, "error": e.detail})
    
    return {"results": results, "total": len(results), "successful": sum(1 for r in results if r["success"])}


@app.get("/model/info")
async def model_info():
    """Get model information"""
    if model is None:
        return {"loaded": False}
    
    config = model.get_config()
    return {
        "loaded": True,
        "config": config,
        "input_sequence_length": config.get("num_encoder_steps", 90),
        "output_sequence_length": config.get("num_decoder_steps", 30),
        "quantiles": ["lower_10", "median_50", "upper_90"]
    }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
