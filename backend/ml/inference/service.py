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
import tensorflow as tf

# Import our models
from models.tft_model import create_tft_model, TFTTrainer

app = FastAPI(
    title="Subterra ML Inference API",
    description="Water level predictions using Temporal Fusion Transformer",
    version="1.0.0"
)

from fastapi.middleware.cors import CORSMiddleware

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Global model instance
model = None
trainer = None
norm_stats = None  # Normalization statistics for denormalization


class PredictionRequest(BaseModel):
    station_code: str
    historical_levels: List[float]  # Last 90 days
    rainfall_data: Optional[List[float]] = None  # Optional covariate
    temperature_data: Optional[List[float]] = None
    humidity_data: Optional[List[float]] = None
    horizon: int = 30  # Days to predict


class PredictionItem(BaseModel):
    date: str
    predicted_level: float
    confidence_low: float
    confidence_high: float


class PredictionResponse(BaseModel):
    station_code: str
    predictions: List[PredictionItem]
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
    
    # Build model with dummy data to initialize weights
    print("Building model...")
    # Training used: 
    # Historical: (batch, 90, 6) -> [target, rain, t2m, t2m_max, t2m_min, month]
    # Future: (batch, 30, 5) -> [rain, t2m, t2m_max, t2m_min, month]
    # Static: (batch, 4) -> [lat, lon, depth, aquifer]
    dummy_inputs = {
        'historical': tf.zeros((1, 90, 6)),
        'future': tf.zeros((1, 30, 5)),
        'static': tf.zeros((1, 4))
    }
    model(dummy_inputs)
    
    # Try to load saved weights
    possible_paths = [
        os.getenv("MODEL_PATH"),
        "saved_models/tft_latest",
        "../checkpoints/tft_final.keras",  # Training output
        "checkpoints/tft_final.keras",
        "tft_final.keras"
    ]
    
    model_path = None
    for path in possible_paths:
        if path and os.path.exists(path):
            model_path = path
            break
            
    if model_path:
        try:
            model.load_weights(model_path)
            print(f"✅ Loaded model weights from {model_path}")
        except Exception as e:
            print(f"⚠️ Could not load weights from {model_path}: {e}")
            print("Using untrained model - predictions may be inaccurate")
    else:
        print("⚠️ No saved model found in expected paths. Using untrained model.")
        print(f"Checked: {[p for p in possible_paths if p]}")
    
    # Load normalization stats
    global norm_stats
    import json
    stats_paths = [
        "../checkpoints/normalization_stats.json",
        "checkpoints/normalization_stats.json",
        "normalization_stats.json"
    ]
    for path in stats_paths:
        if os.path.exists(path):
            with open(path, 'r') as f:
                norm_stats = json.load(f)
            print(f"✅ Loaded normalization stats from {path}")
            break
    if norm_stats is None:
        print("⚠️ No normalization stats found. Predictions will be normalized.")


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
            
        # Normalize inputs if stats are available
        if norm_stats:
            if 'target' in norm_stats:
                historical = (historical - norm_stats['target']['mean']) / norm_stats['target']['std']
            
            if 'rainfall' in norm_stats:
                rainfall = (rainfall - norm_stats['rainfall']['mean']) / norm_stats['rainfall']['std']
                
            if 't2m' in norm_stats:
                temp = (temp - norm_stats['t2m']['mean']) / norm_stats['t2m']['std']
        
        # Derived features to match training
        t2m_max = temp + 5.0
        t2m_min = temp - 5.0
        
        # Month feature (approximate based on current date backwards)
        current_date = datetime.now()
        dates = [current_date - timedelta(days=i) for i in range(90, 0, -1)]
        months = np.array([d.month for d in dates], dtype=float)
        
        # Stack features (6 features: target, rain, t2m, t2m_max, t2m_min, month)
        historical_input = np.stack([
            historical, rainfall, temp, t2m_max, t2m_min, months
        ], axis=-1)
        historical_input = np.expand_dims(historical_input, 0)  # Add batch dim
        
        # Future features
        future_horizon = request.horizon
        future_dates = [current_date + timedelta(days=i) for i in range(1, future_horizon + 1)]
        future_months = np.array([d.month for d in future_dates], dtype=float)
        
        future_rain = np.zeros(future_horizon) # Placeholder
        future_temp = np.full(future_horizon, 25.0)
        future_max = future_temp + 5.0
        future_min = future_temp - 5.0
        
        # Stack future features (5 features: rain, t2m, t2m_max, t2m_min, month)
        future_input = np.stack([
            future_rain, future_temp, future_max, future_min, future_months
        ], axis=-1)
        future_input = np.expand_dims(future_input, 0)
        
        # Static features (placeholder for now, should come from request or DB)
        static_input = np.zeros((1, 4))
        
        # Run prediction
        result = trainer.predict(historical_input, future_input, static_input)
        
        # Format output
        predictions = []
        base_date = datetime.now()
        
        def sanitize_float(val, default=0.0):
            """Replace NaN/Inf with default value"""
            import math
            if math.isnan(val) or math.isinf(val):
                return default
            return val
        
        for i in range(min(request.horizon, result['median'].shape[1])):
            pred_date = base_date + timedelta(days=i + 1)
            
            # Denormalize predictions if stats available
            median = float(result['median'][0, i])
            lower = float(result['lower'][0, i])
            upper = float(result['upper'][0, i])
            
            if norm_stats and 'target' in norm_stats:
                target_mean = norm_stats['target']['mean']
                target_std = norm_stats['target']['std']
                median = median * target_std + target_mean
                lower = lower * target_std + target_mean
                upper = upper * target_std + target_mean
            
            # Sanitize to avoid JSON serialization errors
            median = sanitize_float(median, -10.0)
            lower = sanitize_float(lower, median - 2.0)
            upper = sanitize_float(upper, median + 2.0)
            
            predictions.append({
                "date": pred_date.strftime("%Y-%m-%d"),
                "predicted_level": float(round(median, 2)),
                "confidence_low": float(round(lower, 2)),
                "confidence_high": float(round(upper, 2))
            })
        
        # Extract key factors (simplified since we removed attention for now)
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


class InterpretRequest(BaseModel):
    station_code: str
    historical_levels: List[float]


class InterpretResponse(BaseModel):
    station_code: str
    feature_importance: Dict[str, float]
    temporal_importance: List[float]
    top_features: List[Dict[str, float]]
    top_days: List[Dict[str, float]]
    interpretation: str


@app.post("/interpret", response_model=InterpretResponse)
async def interpret_prediction(request: InterpretRequest):
    """Get model interpretability data - which features and time steps matter most"""
    global model, norm_stats
    
    if model is None:
        raise HTTPException(status_code=503, detail="Model not loaded")
    
    if len(request.historical_levels) < 90:
        raise HTTPException(
            status_code=400, 
            detail=f"Need at least 90 days of historical data, got {len(request.historical_levels)}"
        )
    
    try:
        historical = np.array(request.historical_levels[-90:])
        
        if norm_stats and 'target' in norm_stats:
            historical = (historical - norm_stats['target']['mean']) / norm_stats['target']['std']
        
        historical_input = tf.constant(historical.reshape(1, 90, 1), dtype=tf.float32)
        
        full_historical = tf.concat([
            historical_input,
            tf.zeros((1, 90, 5), dtype=tf.float32)
        ], axis=-1)
        
        inputs = {
            'historical': full_historical,
            'future': tf.zeros((1, 30, 5), dtype=tf.float32),
            'static': tf.zeros((1, 4), dtype=tf.float32)
        }
        
        with tf.GradientTape() as tape:
            tape.watch(inputs['historical'])
            predictions = model(inputs, training=False)
        
        gradients = tape.gradient(predictions, inputs['historical'])
        
        feature_names = ['level', 'rainfall', 'temp', 't2m_max', 't2m_min', 'month']
        feature_importance_raw = tf.reduce_mean(tf.abs(gradients), axis=[0, 1]).numpy()
        
        total_importance = feature_importance_raw.sum()
        if total_importance > 0:
            feature_importance_raw = feature_importance_raw / total_importance
        
        feature_importance = {
            name: float(round(imp, 4)) 
            for name, imp in zip(feature_names, feature_importance_raw)
        }
        
        temporal_importance_raw = tf.reduce_mean(tf.abs(gradients), axis=[0, 2]).numpy()
        temporal_max = temporal_importance_raw.max()
        if temporal_max > 0:
            temporal_importance_raw = temporal_importance_raw / temporal_max
        temporal_importance = [float(round(t, 4)) for t in temporal_importance_raw]
        
        sorted_features = sorted(feature_importance.items(), key=lambda x: x[1], reverse=True)
        top_features = [{"name": f[0], "importance": f[1]} for f in sorted_features[:3]]
        
        sorted_days = sorted(enumerate(temporal_importance), key=lambda x: x[1], reverse=True)
        top_days = [{"day": d[0] + 1, "importance": d[1]} for d in sorted_days[:10]]
        
        interpretation = f"The model relies most heavily on {top_features[0]['name']} data. "
        interpretation += f"Recent days (particularly day {top_days[0]['day']}) have the strongest influence on forecasts. "
        if feature_importance.get('rainfall', 0) > 0.15:
            interpretation += "Rainfall patterns significantly affect predictions."
        
        return InterpretResponse(
            station_code=request.station_code,
            feature_importance=feature_importance,
            temporal_importance=temporal_importance,
            top_features=top_features,
            top_days=top_days,
            interpretation=interpretation
        )
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
