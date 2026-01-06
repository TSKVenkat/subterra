# 📡 API Reference

Complete GraphQL API documentation for Subterra.

---

## Endpoint

```
POST /graphql
Content-Type: application/json
```

**Base URL:**
- **Local:** `http://localhost:5000/graphql`
- **Production:** `https://api.subterra.in/graphql`

---

## Queries

### Stations

#### `stations`

Get list of water monitoring stations.

```graphql
query GetStations($state: String, $district: String, $limit: Int) {
    stations(state: $state, district: $district, limit: $limit) {
        id
        code
        name
        location { latitude longitude }
        state
        district
        wellType
        wellDepth
        currentLevel
        lastUpdated
        source
    }
}
```

**Variables:**
| Name | Type | Required | Description |
|------|------|----------|-------------|
| `state` | String | No | Filter by state name |
| `district` | String | No | Filter by district |
| `limit` | Int | No | Max results (default: 100) |

---

#### `stationByCode`

Get single station by code.

```graphql
query GetStation($code: String!) {
    stationByCode(code: $code) {
        id
        code
        name
        location { latitude longitude }
        state
        district
        wellType
        wellDepth
        currentLevel
        lastUpdated
    }
}
```

---

### Readings

#### `readings`

Get water level readings for a station.

```graphql
query GetReadings($stationCode: String!, $days: Int) {
    readings(stationCode: $stationCode, days: $days) {
        id
        level
        timestamp
        source
        rainfall
        temperature
    }
}
```

**Variables:**
| Name | Type | Required | Description |
|------|------|----------|-------------|
| `stationCode` | String | Yes | Station code |
| `days` | Int | No | Days of history (default: 30) |

---

### Predictions

#### `predictions`

Get ML-powered water level predictions.

```graphql
query GetPredictions($stationCode: String!, $horizon: Int) {
    predictions(stationCode: $stationCode, horizon: $horizon) {
        date
        predictedLevel
        confidenceLow
        confidenceHigh
        keyFactors
    }
}
```

**Variables:**
| Name | Type | Required | Description |
|------|------|----------|-------------|
| `stationCode` | String | Yes | Station code |
| `horizon` | Int | No | Days to predict (default: 30, max: 30) |

---

### AI Insights

#### `insight`

Get AI-generated water management insight.

```graphql
query GetInsight($stateCode: String!, $language: String) {
    insight(stateCode: $stateCode, language: $language) {
        id
        summary
        severity
        recommendations
        generatedAt
    }
}
```

**Languages:** `en`, `hi`, `te`, `ta`, `kn`, `mr`, `gu`, `bn`, `ml`, `pa`

---

#### `cropRecommendations`

Get ML-based crop recommendations.

```graphql
query GetCropRecommendations(
    $stationCode: String!
    $season: String!
    $state: String
    $district: String
) {
    cropRecommendations(
        stationCode: $stationCode
        season: $season
        state: $state
        district: $district
    ) {
        cropId
        cropName
        icon
        waterNeed
        availableWater
        suitabilityScore
        canGrow
        isLowWater
        recommendation
    }
}
```

---

#### `waterBudget`

Get water budget analysis.

```graphql
query GetWaterBudget(
    $state: String!
    $stationCode: String!
    $dailyUsage: Float!
) {
    waterBudget(
        state: $state
        stationCode: $stationCode
        dailyUsage: $dailyUsage
    ) {
        sustainabilityScore
        dailyLimit
        monthlyLimit
        currentUsagePercent
        predictions {
            date
            level
            trend
        }
        alerts {
            type
            message
            severity
        }
    }
}
```

---

### Community

#### `nearbyWells`

Find wells near a location.

```graphql
query GetNearbyWells(
    $lat: Float!
    $lng: Float!
    $radiusKm: Float
    $state: String
    $district: String
) {
    nearbyWells(
        lat: $lat
        lng: $lng
        radiusKm: $radiusKm
        state: $state
        district: $district
    ) {
        stationCode
        name
        distance
        currentLevel
        trend
        coordinates
    }
}
```

---

#### `collectiveUsage`

Get aggregate stats for multiple wells.

```graphql
query GetCollectiveUsage($stationCodes: [String!]!) {
    collectiveUsage(stationCodes: $stationCodes) {
        totalStations
        avgLevel
        criticalCount
        safeCount
    }
}
```

---

## Mutations

### Alerts

#### `createAlert`

Create a new alert subscription.

```graphql
mutation CreateAlert($userId: String!, $input: AlertInput!) {
    createAlert(userId: $userId, input: $input) {
        id
        stationCode
        threshold
        type
        active
        createdAt
    }
}

# Input type
input AlertInput {
    stationCode: String!
    threshold: Float!
    type: AlertType!  # CRITICAL | WARNING | INFO
    enableSMS: Boolean
    enablePush: Boolean
}
```

---

#### `updateAlert`

Update alert status.

```graphql
mutation UpdateAlert($id: String!, $active: Boolean!) {
    updateAlert(id: $id, active: $active) {
        id
        active
    }
}
```

---

#### `deleteAlert`

Delete an alert.

```graphql
mutation DeleteAlert($id: String!) {
    deleteAlert(id: $id)
}
```

---

### Reports

#### `submitReport`

Submit a user observation report.

```graphql
mutation SubmitReport($userId: String!, $input: ReportInput!) {
    submitReport(userId: $userId, input: $input) {
        id
        status
        submittedAt
    }
}

input ReportInput {
    type: ReportType!  # WATER_LEVEL | RAINFALL | ISSUE
    latitude: Float!
    longitude: Float!
    waterLevel: Float
    rainfall: Float
    description: String
    photoUrl: String
}
```

---

### Irrigation Plans

#### `generateIrrigationPlan`

Generate a crop-specific irrigation plan.

```graphql
mutation GenerateIrrigationPlan($input: IrrigationPlanInput!) {
    generatePlan(input: $input) {
        id
        cropName
        sowDate
        harvestDate
        totalWaterNeed
        schedule {
            week
            date
            waterAmount
            description
            critical
        }
        recommendations
    }
}

input IrrigationPlanInput {
    cropId: String!
    farmSizeHa: Float!
    soilType: String!
    sowDate: String!
    stationCode: String!
}
```

---

### Policy Tools

#### `runScenario`

Run a what-if scenario analysis.

```graphql
mutation RunScenario($input: ScenarioInput!) {
    runScenario(input: $input) {
        baselineLevel
        projectedLevel
        impactPercent
        riskLevel
        recommendations
    }
}

input ScenarioInput {
    regionCode: String!
    consumptionChange: Float!  # -0.5 to 0.5
    rainfallChange: Float!     # -0.5 to 0.5
    temperatureChange: Float!  # -5 to 5 degrees
}
```

---

#### `policyAgentChat`

Chat with the policy AI assistant.

```graphql
mutation PolicyAgentChat($message: String!, $context: String) {
    policyAgentChat(message: $message, context: $context) {
        response
        suggestions
        dataSources
    }
}
```

---

## Types Reference

### Station

```graphql
type Station {
    id: ID!
    code: String!
    name: String!
    location: Location
    state: String!
    district: String!
    wellType: String
    wellDepth: Float
    aquiferType: String
    currentLevel: Float
    lastUpdated: String
    source: String
}
```

### Location

```graphql
type Location {
    latitude: Float!
    longitude: Float!
}
```

### Reading

```graphql
type Reading {
    id: ID!
    stationCode: String!
    level: Float!
    timestamp: String!
    source: String
    rainfall: Float
    temperature: Float
}
```

### Prediction

```graphql
type Prediction {
    date: String!
    predictedLevel: Float!
    confidenceLow: Float!
    confidenceHigh: Float!
    keyFactors: [String!]
}
```

---

## Error Handling

Errors are returned in the standard GraphQL format:

```json
{
    "errors": [
        {
            "message": "Station not found",
            "locations": [{ "line": 2, "column": 3 }],
            "path": ["stationByCode"],
            "extensions": {
                "code": "NOT_FOUND",
                "statusCode": 404
            }
        }
    ],
    "data": null
}
```

### Error Codes

| Code | Description |
|------|-------------|
| `NOT_FOUND` | Resource doesn't exist |
| `INVALID_INPUT` | Bad request parameters |
| `UNAUTHENTICATED` | Missing or invalid auth |
| `FORBIDDEN` | Permission denied |
| `INTERNAL_ERROR` | Server error |

---

## Rate Limiting

| Tier | Limit |
|------|-------|
| **Anonymous** | 100 requests/hour |
| **Authenticated** | 1000 requests/hour |
| **Researcher API Key** | 10000 requests/hour |

---

## Examples

### cURL

```bash
curl -X POST http://localhost:5000/graphql \
  -H "Content-Type: application/json" \
  -d '{
    "query": "query { stations(state: \"Karnataka\", limit: 10) { code name currentLevel } }"
  }'
```

### JavaScript

```javascript
import { GraphQLClient } from 'graphql-request';

const client = new GraphQLClient('http://localhost:5000/graphql');

const data = await client.request(`
    query GetStations($state: String!) {
        stations(state: $state) {
            code
            name
            currentLevel
        }
    }
`, { state: 'Karnataka' });
```

### Python

```python
import requests

response = requests.post(
    'http://localhost:5000/graphql',
    json={
        'query': '''
            query GetStations($state: String!) {
                stations(state: $state) {
                    code
                    name
                    currentLevel
                }
            }
        ''',
        'variables': {'state': 'Karnataka'}
    }
)
print(response.json())
```

---

<p align="center">
  <i>See <a href="./ARCHITECTURE.md">ARCHITECTURE.md</a> for system design details</i>
</p>
