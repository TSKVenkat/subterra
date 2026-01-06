# 🏗️ System Architecture

A deep dive into how Subterra is built.

---

## High-Level Overview

```mermaid
flowchart TB
    subgraph Clients["📱 Client Layer"]
        A[Flutter Mobile App]
        B[React Web PWA]
        C[SMS Gateway]
    end

    subgraph API["🔗 API Layer"]
        D[GraphQL Server]
        E[REST Endpoints]
    end

    subgraph Services["⚙️ Service Layer"]
        F[Water Controller]
        G[Irrigation Controller]
        H[Policy Controller]
        I[Research Controller]
    end

    subgraph External["🌐 External Services"]
        J[India-WRIS API]
        K[NASA POWER API]
        L[Gemini AI API]
        M[MSG91 SMS]
    end

    subgraph ML["🧠 ML Layer"]
        N[TFT Inference Service]
        O[LangGraph Agents]
    end

    subgraph Storage["💾 Storage Layer"]
        P[(Firestore)]
        Q[(Redis)]
    end

    A --> D
    B --> D
    D --> F
    D --> G
    D --> H
    D --> I
    F --> J
    F --> K
    F --> P
    F --> Q
    G --> N
    H --> L
    H --> O
    I --> L
    N --> P
    C --> M
```

---

## Component Details

### 1. Client Layer

#### Flutter Mobile App (`lib/`)

Cross-platform mobile application for Android, iOS, and Web.

```
lib/
├── core/
│   ├── theme/           # App theme and colors
│   ├── routes/          # Navigation configuration
│   └── constants/       # App-wide constants
├── data/
│   ├── api/             # GraphQL client
│   ├── models/          # Data models
│   └── providers/       # State management
└── features/
    ├── home/            # Home screen
    ├── map/             # Station map
    ├── alerts/          # Alert management
    ├── crop_planner/    # Irrigation planning
    └── expert/          # Policy/Research portals
```

**Key Technologies:**
- **State Management:** Riverpod
- **API Client:** graphql_flutter
- **Maps:** flutter_map + OpenStreetMap
- **Offline:** Hive local storage

#### React Web PWA (`frontend/`)

Progressive Web App for desktop and mobile browsers.

```
frontend/src/
├── pages/              # Route components
│   ├── HomePage.tsx
│   ├── MapPage.tsx
│   ├── CropPlannerPage.tsx
│   ├── WaterBudgetPage.tsx
│   └── PolicyDashboard.tsx
├── components/         # Reusable UI
├── hooks/              # Custom React hooks
├── lib/                # Utilities
│   └── graphql.ts      # Query definitions
└── store/              # Global state (Zustand)
```

**Key Technologies:**
- **Framework:** React 18 + Vite
- **State:** Zustand + React Query
- **Charts:** Recharts
- **Maps:** Leaflet

---

### 2. API Layer

#### GraphQL Server (`backend/src/graphql/`)

Single endpoint for all client data needs.

```mermaid
flowchart LR
    subgraph Client
        A[Query]
        B[Mutation]
    end
    
    subgraph Server["GraphQL Server"]
        C[Schema]
        D[Resolvers]
    end
    
    subgraph Controllers
        E[waterController]
        F[irrigationController]
        G[policyController]
    end
    
    A --> C
    B --> C
    C --> D
    D --> E
    D --> F
    D --> G
```

**Schema Examples:**

```graphql
type Query {
    # Stations
    stations(state: String, district: String, limit: Int): [Station!]!
    stationByCode(code: String!): Station
    
    # Readings
    readings(stationCode: String!, days: Int): [Reading!]!
    
    # Predictions
    predictions(stationCode: String!, horizon: Int): [Prediction!]!
    
    # AI Features
    insight(stateCode: String!, language: String): Insight
    cropRecommendations(stationCode: String!, season: String!): [CropRecommendation!]!
    waterBudget(stationCode: String!, dailyUsage: Float!): WaterBudget
}

type Mutation {
    createAlert(userId: String!, input: AlertInput!): Alert
    submitReport(userId: String!, input: ReportInput!): Report
    runScenario(input: ScenarioInput!): ScenarioResult
}
```

---

### 3. Service Layer

Each service handles a specific domain:

| Service | Purpose | External APIs |
|---------|---------|---------------|
| `wrisService` | Fetch DWLR water levels | India-WRIS |
| `nasaService` | Get weather data | NASA POWER |
| `geminiService` | AI insights & chat | Google Gemini |
| `cropService` | Crop recommendations | TFT predictions |
| `waterBudgetService` | Sustainability calculations | TFT predictions |
| `communityService` | Nearby wells discovery | WRIS + Firestore |
| `smsService` | Send alert SMS | MSG91 |
| `fcmService` | Push notifications | Firebase |

**Service Interaction:**

```mermaid
sequenceDiagram
    participant Client
    participant GraphQL
    participant IrrigationController
    participant TFT as TFT Service
    participant Gemini
    participant CropService

    Client->>GraphQL: cropRecommendations(station, season)
    GraphQL->>IrrigationController: getCropRecommendations()
    IrrigationController->>TFT: POST /predict
    TFT-->>IrrigationController: 30-day water predictions
    IrrigationController->>CropService: rankCropsBySuitability()
    CropService-->>IrrigationController: Ranked crop list
    IrrigationController->>Gemini: Generate recommendations
    Gemini-->>IrrigationController: AI text suggestions
    IrrigationController-->>GraphQL: Combined response
    GraphQL-->>Client: CropRecommendation[]
```

---

### 4. ML Layer

#### TFT Inference Service (`backend/ml/inference/`)

FastAPI service for water level predictions.

```mermaid
flowchart LR
    subgraph Request
        A[station_code]
        B[historical_levels]
        C[rainfall_data]
        D[temperature_data]
    end
    
    subgraph Model["TFT Model"]
        E[Input Processing]
        F[Normalization]
        G[Model Forward Pass]
        H[Denormalization]
    end
    
    subgraph Response
        I[30-day predictions]
        J[confidence intervals]
        K[key factors]
    end
    
    A & B & C & D --> E
    E --> F
    F --> G
    G --> H
    H --> I & J & K
```

**Endpoints:**

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/health` | GET | Health check |
| `/predict` | POST | Single station prediction |
| `/batch` | POST | Multiple stations |
| `/interpret` | POST | Feature importance |
| `/info` | GET | Model metadata |

#### LangGraph Agents (`backend/ml/langgraph/`)

For complex AI workflows (policy briefs, research chat).

```mermaid
flowchart TD
    subgraph Agent["Policy Agent"]
        A[User Message] --> B{Intent Classification}
        B -->|Data Query| C[Fetch Data Tool]
        B -->|Analysis| D[Run Scenario Tool]
        B -->|General| E[Direct Response]
        C --> F[Synthesize Answer]
        D --> F
        E --> F
        F --> G[Response to User]
    end
```

---

### 5. Storage Layer

#### Firestore Schema

```
firestore/
├── stations/          # Station metadata
│   └── {stationId}/
│       ├── code
│       ├── name
│       ├── location: { lat, lng }
│       ├── state
│       ├── district
│       └── wellType
│
├── readings/          # Time-series water levels
│   └── {readingId}/
│       ├── stationCode
│       ├── level
│       ├── timestamp
│       └── source
│
├── users/             # User profiles
│   └── {userId}/
│       ├── name
│       ├── role: FARMER | POLICYMAKER | RESEARCHER
│       ├── state
│       └── fcmToken
│
├── alerts/            # Alert configurations
│   └── {alertId}/
│       ├── userId
│       ├── stationCode
│       ├── threshold
│       └── active
│
└── reports/           # User-submitted reports
    └── {reportId}/
        ├── userId
        ├── location
        ├── type
        └── photos
```

#### Redis Cache Strategy

```javascript
// Cache keys and TTL
const CACHE_CONFIG = {
    stations: {
        key: 'stations:{state}:{district}',
        ttl: 3600  // 1 hour
    },
    readings: {
        key: 'readings:{stationCode}',
        ttl: 1800  // 30 minutes
    },
    predictions: {
        key: 'predictions:{stationCode}:{horizon}',
        ttl: 21600  // 6 hours
    }
};
```

---

## Request Flow Example

A complete request from user to response:

```mermaid
sequenceDiagram
    participant User
    participant React as React PWA
    participant GraphQL
    participant Redis
    participant Controller
    participant TFT
    participant Firestore

    User->>React: Click "Get Predictions"
    React->>GraphQL: query { predictions(station, horizon) }
    GraphQL->>Redis: Check cache
    alt Cache Hit
        Redis-->>GraphQL: Return cached
    else Cache Miss
        GraphQL->>Controller: getPredictions()
        Controller->>Firestore: Get historical readings
        Firestore-->>Controller: 90 days of data
        Controller->>TFT: POST /predict
        TFT-->>Controller: 30-day forecast
        Controller->>Redis: Cache result (6h)
        Controller-->>GraphQL: Formatted predictions
    end
    GraphQL-->>React: Prediction data
    React-->>User: Display chart
```

---

## Deployment

### Docker Compose Setup

```yaml
# docker-compose.yml
services:
  backend:
    build: ./backend
    ports:
      - "5000:5000"
    environment:
      - REDIS_URL=redis://redis:6379
      - ML_SERVICE_URL=http://ml:8000
    depends_on:
      - redis
      - ml

  ml:
    build: ./backend/ml
    ports:
      - "8000:8000"
    volumes:
      - ./backend/ml/checkpoints:/app/checkpoints

  redis:
    image: redis:alpine
    ports:
      - "6379:6379"

  frontend:
    build: ./frontend
    ports:
      - "3000:3000"
```

### Scaling Considerations

```mermaid
flowchart TB
    subgraph LB["Load Balancer"]
        A[Nginx]
    end
    
    subgraph Backend["Backend (Auto-scaling)"]
        B[Node 1]
        C[Node 2]
        D[Node N]
    end
    
    subgraph ML["ML Service (GPU)"]
        E[TFT-1]
        F[TFT-2]
    end
    
    subgraph Cache["Cache Layer"]
        G[Redis Primary]
        H[Redis Replica]
    end
    
    A --> B & C & D
    B & C & D --> E & F
    B & C & D --> G
    G --> H
```

---

## Security

| Layer | Protection |
|-------|------------|
| **API** | JWT authentication, rate limiting |
| **Data** | Firestore security rules |
| **Transit** | HTTPS everywhere |
| **Secrets** | Environment variables, not in code |

---

## Monitoring

- **Logs:** Winston logger → Cloud Logging
- **Metrics:** Custom counters for API calls, cache hits
- **Errors:** Error middleware → Cloud Error Reporting

---

<p align="center">
  <i>For API details, see <a href="./API_REFERENCE.md">API_REFERENCE.md</a></i>
</p>
