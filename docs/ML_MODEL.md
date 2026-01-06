# 🧠 ML Model: Temporal Fusion Transformer (TFT)

This document explains our machine learning model in simple terms. No PhD required!

---

## Why TFT? (The Short Version)

Predicting groundwater levels is tricky because:

1. **Multiple factors matter** - Rainfall, temperature, season, location, well depth
2. **Patterns are complex** - Water levels behave differently in monsoon vs summer
3. **We need uncertainty** - "15 meters ± 2 meters" is more useful than just "15 meters"

Traditional models like ARIMA or simple neural networks can't handle all this. TFT can.

---

## How TFT Works (Visual Explanation)

```mermaid
flowchart TD
    subgraph Inputs
        A[📊 Last 90 Days Data] --> B[Water Levels]
        A --> C[Rainfall]
        A --> D[Temperature]
        E[🗺️ Static Features] --> F[Location lat/lng]
        E --> G[Well Depth]
        E --> H[Aquifer Type]
    end

    subgraph Model["🧠 TFT Model"]
        B & C & D --> I[Variable Selection]
        F & G & H --> J[Static Encoder]
        I --> K[LSTM Encoder]
        K --> L[Multi-Head Attention]
        J --> L
        L --> M[Gated Residual Network]
        M --> N[Quantile Output]
    end

    N --> O[📈 10th Percentile - Worst Case]
    N --> P[📊 50th Percentile - Expected]
    N --> Q[📉 90th Percentile - Best Case]
```

---

## The Architecture in Detail

### 1. Input Processing

We feed the model three types of data:

| Input Type | What It Contains | Shape |
|------------|------------------|-------|
| **Historical** | Past 90 days of water levels, rainfall, temperature | (90, 6) |
| **Future** | Weather forecast for next 30 days | (30, 5) |
| **Static** | Location, well depth, aquifer type | (4,) |

### 2. Variable Selection Network

The model learns **which variables matter most** for each prediction. This is important because:
- In monsoon, rainfall matters more
- In summer, temperature matters more
- Deep wells respond differently than shallow wells

```mermaid
flowchart LR
    A[All Variables] --> B[Softmax Attention]
    B --> C[Weighted Importance]
    C --> D[Selected Features]
    
    style B fill:#e1f5fe
```

### 3. LSTM Encoder-Decoder

This is the "memory" of the model:

```
┌─────────────────────────────────────────────────────────────────┐
│                        LSTM ENCODER                             │
│  Day 1 → Day 2 → Day 3 → ... → Day 90                          │
│    ↓        ↓       ↓              ↓                            │
│  [h₁]    [h₂]    [h₃]           [h₉₀]  ← Hidden states         │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                        LSTM DECODER                             │
│  Day 91 → Day 92 → Day 93 → ... → Day 120                      │
│    ↓        ↓        ↓               ↓                          │
│  [p₁]    [p₂]     [p₃]           [p₃₀]  ← Predictions          │
└─────────────────────────────────────────────────────────────────┘
```

### 4. Multi-Head Attention

This lets the model focus on the **most important past days**. For example:
- Recent days matter for short-term predictions
- Same season last year matters for seasonal patterns

### 5. Gated Residual Network (GRN)

```mermaid
flowchart LR
    subgraph GRN
        A[Input] --> B[Dense + ELU]
        B --> C[Dense]
        C --> D[GLU Gate]
        A --> E[Skip Connection]
        D --> F((+))
        E --> F
        F --> G[Layer Norm]
    end
    G --> H[Output]
```

The "gate" decides how much information to let through. This prevents the model from getting confused by noisy data.

### 6. Quantile Output

Instead of predicting a single number, we predict three:

| Quantile | Meaning | Use Case |
|----------|---------|----------|
| **10th** | Water level will be *above* this 90% of the time | Worst case planning |
| **50th** | Most likely water level | General use |
| **90th** | Water level will be *below* this 90% of the time | Best case |

---

## Training Details

### Dataset

We trained on **35MB of groundwater data** containing:

| Field | Description |
|-------|-------------|
| `station_id` | Unique well identifier |
| `time_idx` | Day index for ordering |
| `target` | Water level (meters below ground) |
| `rainfall` | Daily rainfall (mm) |
| `t2m` | Temperature at 2m height (°C) |
| `t2m_max` | Daily max temperature |
| `t2m_min` | Daily min temperature |
| `month` | Month for seasonality |
| `latitude` | Well location |
| `longitude` | Well location |
| `wellDepth` | How deep the well is |
| `wellAquiferType_encoded` | Type of underground rock |

### Hyperparameters

```python
ENCODER_STEPS = 90      # Days of history
DECODER_STEPS = 30      # Days to predict
HIDDEN_UNITS = 64       # Model size
NUM_HEADS = 4           # Attention heads
DROPOUT = 0.1           # Regularization
BATCH_SIZE = 64
EPOCHS = 50
LEARNING_RATE = 0.001
```

### Loss Function

We use **Quantile Loss** instead of simple MSE:

```python
def quantile_loss(y_true, y_pred):
    quantiles = [0.1, 0.5, 0.9]
    losses = []
    for i, q in enumerate(quantiles):
        errors = y_true - y_pred[:, :, i]
        losses.append(mean(max(q * errors, (q-1) * errors)))
    return mean(losses)
```

This trains the model to produce well-calibrated uncertainty estimates.

---

## Model Performance

### Accuracy Metrics

| Metric | Value |
|--------|-------|
| **MAE** (Median prediction) | ~1.2 meters |
| **RMSE** | ~1.8 meters |
| **Coverage** (90% interval) | 87% |

### Prediction Example

```
Station: KA-TUMKUR-001
Actual Level: 12.3m

Prediction:
├── 10th percentile: 10.5m (worst case)
├── 50th percentile: 12.1m (expected) ← within 0.2m!
└── 90th percentile: 14.2m (best case)
```

---

## Inference Service

The trained model is served via a FastAPI service:

```mermaid
sequenceDiagram
    participant Client
    participant Backend
    participant ML Service
    participant Model

    Client->>Backend: GraphQL: getPredictions(station)
    Backend->>ML Service: POST /predict
    ML Service->>Model: Load checkpoint
    Model-->>ML Service: 30-day predictions
    ML Service-->>Backend: JSON response
    Backend-->>Client: Formatted predictions
```

### API Endpoint

```bash
POST http://localhost:8000/predict

{
  "station_code": "KA-TUMKUR-001",
  "historical_levels": [12.1, 12.3, ...],  # 90 values
  "rainfall_data": [0, 0, 5.2, ...],       # 90 values
  "temperature_data": [28.5, 29.1, ...],   # 90 values
  "horizon": 30
}
```

### Response

```json
{
  "station_code": "KA-TUMKUR-001",
  "predictions": [
    {
      "date": "2024-01-15",
      "predicted_level": 12.5,
      "confidence_low": 10.8,
      "confidence_high": 14.2
    },
    ...
  ],
  "key_factors": ["Recent rainfall", "Seasonal pattern"],
  "model_version": "tft_v1.0",
  "generated_at": "2024-01-14T10:30:00Z"
}
```

---

## Why Not Other Models?

| Model | Why Not |
|-------|---------|
| **ARIMA** | Can't handle multiple variables, poor at uncertainty |
| **Prophet** | Designed for business metrics, not physical systems |
| **Simple LSTM** | No attention, no uncertainty, poor interpretability |
| **XGBoost** | Point predictions only, needs manual feature engineering |
| **DeepAR** | Good, but TFT has better interpretability |

TFT gives us:
- ✅ Multi-horizon forecasting
- ✅ Quantile uncertainty
- ✅ Variable selection (we know what matters)
- ✅ Temporal attention (we know which days matter)
- ✅ Static covariates (location-aware predictions)

---

## Retraining the Model

If you have new data:

```bash
cd backend/ml

# 1. Prepare your data as tft_groundwater_india.csv
# Required columns: station_id, time_idx, target, rainfall, t2m, ...

# 2. Run training
python train_tft.py

# 3. Model saved to checkpoints/tft_best.keras
```

---

## Next Steps

- [ ] Add attention visualization for interpretability
- [ ] Implement online learning for real-time adaptation
- [ ] Ensemble with other models for better coverage
- [ ] Add groundwater recharge as a feature

---

<p align="center">
  <i>Questions? Open an issue or check the main <a href="../README.md">README</a></i>
</p>
