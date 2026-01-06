# 📊 Data Pipeline

How we collect, process, and use groundwater data in Subterra.

---

## Overview

```mermaid
flowchart LR
    subgraph Sources
        A[India-WRIS API]
        B[NASA POWER API]
        C[User Contributions]
    end

    subgraph Processing
        D[Data Normalization]
        E[Feature Engineering]
        F[Sequence Creation]
    end

    subgraph Storage
        G[Firestore]
        H[Redis Cache]
        I[CSV for Training]
    end

    subgraph Consumption
        J[GraphQL API]
        K[ML Inference]
        L[AI Insights]
    end

    A --> D
    B --> D
    C --> D
    D --> E
    E --> G
    E --> H
    E --> F
    F --> I
    G --> J
    H --> J
    I --> K
    J --> L
```

---

## Data Sources

### 1. India-WRIS (Water Resources Information System)

**What it provides:**
- Real-time water levels from 5,260+ DWLR stations
- Station metadata (location, well type, aquifer)
- Historical readings (up to 365 days)

**How we access it:**

```javascript
// From wrisService.js
const NWIC_STATIONS_URL = 'https://gis.nwic.in/server/rest/services/NWIC/Groundwater_Stations/MapServer/0/query';
const WRIS_DATA_URL = 'https://indiawris.gov.in/wris-gwl-api';
```

**API Call Example:**

```javascript
// Fetch stations for Karnataka
const response = await axios.get(NWIC_STATIONS_URL, {
    params: {
        where: "state_name LIKE '%KARNATAKA%'",
        outFields: '*',
        f: 'json',
        resultRecordCount: 100
    }
});
```

**Data Fields:**

| Field | Description | Example |
|-------|-------------|---------|
| `station_code` | Unique identifier | `KA-TUMKUR-001` |
| `state_name` | State | `Karnataka` |
| `district_name` | District | `Tumkur` |
| `latitude` | Location | `13.3407` |
| `longitude` | Location | `77.1031` |
| `well_type` | Bore/Dug/Tube | `Bore Well` |
| `depth_of_w` | Well depth (m) | `120` |
| `waterlevel` | Current level (m) | `8.45` |
| `measuremen` | Measurement date | `2024-01-14` |

---

### 2. NASA POWER API

**What it provides:**
- Daily weather data
- Rainfall, temperature, humidity
- Solar radiation

**How we access it:**

```javascript
// From nasaService.js
const NASA_POWER_URL = 'https://power.larc.nasa.gov/api/temporal/daily/point';

const params = {
    start: '20230101',
    end: '20240114',
    latitude: 13.34,
    longitude: 77.10,
    community: 'AG',
    parameters: 'PRECTOTCORR,T2M,T2M_MAX,T2M_MIN,RH2M'
};
```

**Weather Parameters:**

| Parameter | Description | Unit |
|-----------|-------------|------|
| `PRECTOTCORR` | Precipitation | mm/day |
| `T2M` | Temperature at 2m | °C |
| `T2M_MAX` | Max temperature | °C |
| `T2M_MIN` | Min temperature | °C |
| `RH2M` | Relative humidity | % |

---

### 3. User Contributions

Farmers and field workers can submit:
- Water level observations
- Well photos
- Local rainfall measurements

This data is validated and stored in Firestore.

---

## Data Normalization

Raw data from APIs is messy. We clean it:

```javascript
// From waterController.js
function normalizeStation(data) {
    return {
        code: data.code || data.station_code,
        name: data.name || 'Unknown Station',
        location: {
            latitude: data.latitude || data.location?.latitude || 0,
            longitude: data.longitude || data.location?.longitude || 0
        },
        state: data.state || 'Unknown',
        district: data.district || 'Unknown',
        wellType: data.wellType || data.well_type || null,
        wellDepth: data.wellDepth || data.depth_of_w || null,
        currentLevel: data.currentLevel || data.waterlevel || null,
        lastUpdated: parseDate(data.measuremen) || new Date()
    };
}
```

---

## Feature Engineering

For ML training, we create these features:

### Temporal Features

```python
# From train_tft.py
temporal_features = [
    'target',      # Water level (what we predict)
    'rainfall',    # Daily rainfall
    't2m',         # Average temperature
    't2m_max',     # Max temperature
    't2m_min',     # Min temperature
    'month'        # For seasonality
]
```

### Static Features

```python
static_features = [
    'latitude',                   # Geographic location
    'longitude',                  # Geographic location
    'wellDepth',                  # Physical well property
    'wellAquiferType_encoded'     # Geology (one-hot encoded)
]
```

### Normalization

All features are z-score normalized:

```python
for col in temporal_features:
    mean = df[col].mean()
    std = df[col].std() + 1e-8  # Avoid division by zero
    df[f'{col}_norm'] = (df[col] - mean) / std

# Save stats for inference
normalization_stats = {
    'target': {'mean': 12.5, 'std': 5.2},
    'rainfall': {'mean': 2.3, 'std': 8.1},
    ...
}
```

---

## Sequence Creation

TFT needs sequences. We create sliding windows:

```mermaid
gantt
    title Sequence Creation (90 + 30 days)
    dateFormat  YYYY-MM-DD
    section Historical
    Day 1-90 (Input) :a1, 2024-01-01, 90d
    section Future
    Day 91-120 (Target) :a2, after a1, 30d
```

```python
# From train_tft.py
ENCODER_STEPS = 90   # Days of history
DECODER_STEPS = 30   # Days to predict

for i in range(0, len(group) - total_length, 7):  # Step by 7 days
    # Historical: all features
    hist = temporal_data[i:i + encoder_steps]
    
    # Future: weather features only (no target - that's what we predict!)
    fut = temporal_data[i + encoder_steps:i + total_length, 1:]
    
    # Target: groundwater levels we want to predict
    tgt = temporal_data[i + encoder_steps:i + total_length, 0]
```

---

## Storage

### Firestore (Primary Storage)

Collections:
- `stations` - Station metadata
- `readings` - Historical water levels
- `users` - User profiles
- `alerts` - Alert configurations

### Redis (Cache)

Used for frequently accessed data:

```javascript
// Cache stations for 1 hour
await cacheSet(`stations:${state}:${district}`, stations, 3600);

// Cache readings for 30 minutes
await cacheSet(`readings:${stationCode}`, readings, 1800);
```

### CSV for Training

The training dataset is stored as:
- **Location:** `backend/ml/data/tft_groundwater_india.csv`
- **Size:** ~35 MB
- **Rows:** ~500,000 daily observations
- **Stations:** ~1,000 unique wells

---

## Data Flow: Real-Time Example

When a user opens the app:

```mermaid
sequenceDiagram
    participant User
    participant Frontend as React/Flutter
    participant Backend as GraphQL API
    participant Redis
    participant Firestore
    participant WRIS as India-WRIS

    User->>Frontend: Open Map Page
    Frontend->>Backend: query { stations(state: "Karnataka") }
    Backend->>Redis: Check cache
    alt Cache Hit
        Redis-->>Backend: Return cached stations
    else Cache Miss
        Backend->>Firestore: Query stations collection
        alt Firestore has data
            Firestore-->>Backend: Return stations
        else Firestore empty
            Backend->>WRIS: Fetch from API
            WRIS-->>Backend: Raw station data
            Backend->>Firestore: Store normalized data
        end
        Backend->>Redis: Update cache
    end
    Backend-->>Frontend: Station list
    Frontend-->>User: Display on map
```

---

## Data Quality

We handle bad data:

1. **Missing values** → Fill with median
2. **Outliers** → Cap at 3 standard deviations
3. **Duplicate readings** → Keep most recent
4. **Invalid coordinates** → Skip station

```python
# Quality checks in training
for col in temporal_features:
    df[col] = df[col].fillna(df[col].median())

# Remove stations without location
df = df[df['latitude'].notna() & df['longitude'].notna()]
```

---

## Updating Data

### Automatic Updates

A cron job runs every 6 hours:

```javascript
// From cronManager.js
cron.schedule('0 */6 * * *', async () => {
    logger.info('Starting water data sync...');
    
    for (const state of STATES) {
        await wrisService.fetchAndStoreToFirestore('groundwater', state, '', 7);
    }
    
    logger.info('Water data sync complete');
});
```

### Manual Retraining

When you have new data:

```bash
cd backend/ml

# 1. Prepare new CSV
python prepare_data.py  # (if you have this script)

# 2. Train model
python train_tft.py

# 3. Restart inference service
python inference/service.py
```

---

## Summary

| Aspect | Details |
|--------|---------|
| **Primary Source** | India-WRIS DWLR network |
| **Weather Source** | NASA POWER API |
| **Update Frequency** | Every 6 hours |
| **Cache Duration** | 30 min (readings), 1 hour (stations) |
| **Training Data Size** | 35 MB, ~500K rows |
| **Features** | 6 temporal, 4 static |

---

<p align="center">
  <i>See <a href="./ML_MODEL.md">ML_MODEL.md</a> for how this data trains the TFT model</i>
</p>
