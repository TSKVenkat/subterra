import { GraphQLClient } from 'graphql-request';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/graphql';

export const graphqlClient = new GraphQLClient(API_URL, {
  headers: {},
});

// Queries
export const queries = {
  getStations: `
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
  `,

  getStationByCode: `
    query GetStationByCode($code: String!) {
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
        source
      }
    }
  `,

  getReadings: `
    query GetReadings($stationCode: String!, $days: Int) {
      readings(stationCode: $stationCode, days: $days) {
        id
        stationCode
        stationName
        level
        unit
        timestamp
        source
      }
    }
  `,

  getReadingsBySource: `
    query GetReadingsBySource($state: String!, $district: String, $source: String!, $days: Int) {
      readingsBySource(state: $state, district: $district, source: $source, days: $days) {
        id
        stationCode
        stationName
        level
        unit
        timestamp
        source
      }
    }
  `,

  getPredictions: `
    query GetPredictions($stationCode: String!, $horizon: Int) {
      predictions(stationCode: $stationCode, horizon: $horizon) {
        stationCode
        date
        predictedLevel
        confidenceLow
        confidenceHigh
        keyFactors
        modelVersion
      }
    }
  `,

  getInsight: `
    query GetInsight($stateCode: String!, $language: String) {
      insight(stateCode: $stateCode, language: $language) {
        stateCode
        content
        summary
        recommendations
        riskLevel
        generatedAt
        language
      }
    }
  `,

  getSeasonalReport: `
    query GetSeasonalReport($stateCode: String!, $language: String) {
      seasonalReport(stateCode: $stateCode, language: $language) {
        stateCode
        content
        summary
        recommendations
        riskLevel
        generatedAt
        language
      }
    }
  `,

  getPolicyRecommendations: `
    query GetPolicyRecommendations($stateCode: String!, $language: String) {
      policyRecommendations(stateCode: $stateCode, language: $language) {
        stateCode
        content
        summary
        recommendations
        riskLevel
        generatedAt
        language
      }
    }
  `,

  getStateStats: `
    query GetStateStats($stateCode: String!) {
      stateStats(stateCode: $stateCode) {
        stateCode
        totalStations
        criticalStations
        averageLevel
        trend
        lastUpdated
      }
    }
  `,

  getAlerts: `
    query GetAlerts($userId: ID!) {
      alerts(userId: $userId) {
        id
        userId
        stationCode
        state
        district
        threshold
        alertType
        active
        smsEnabled
        createdAt
        lastTriggered
      }
    }
  `,

  // Policy Maker Queries
  getRegionStats: `
    query GetRegionStats($level: String!, $code: String!) {
      regionStats(level: $level, code: $code) {
        total
        critical
        overExploited
        semiCritical
        safe
        avgLevel
        minLevel
        maxLevel
        trend
        riskScore
        lastUpdated
      }
    }
  `,

  getHeatmapData: `
    query GetHeatmapData($stateCode: String!) {
      heatmapData(stateCode: $stateCode) {
        lat
        lng
        intensity
        level
        district
        stationCode
      }
    }
  `,

  getDistrictComparison: `
    query GetDistrictComparison($stateCode: String!) {
      districtComparison(stateCode: $stateCode) {
        name
        totalStations
        critical
        safe
        avgLevel
        riskScore
      }
    }
  `,

  getBulkAlerts: `
    query GetBulkAlerts($regionCode: String, $status: String) {
      bulkAlerts(regionCode: $regionCode, status: $status) {
        id
        type
        level
        title
        message
        regionCode
        stationCount
        createdAt
        createdBy
        status
        acknowledgements
      }
    }
  `,

  getReports: `
    query GetReports($state: String, $status: ReportStatus, $userId: ID) {
      reports(state: $state, status: $status, userId: $userId) {
        id
        userId
        location { latitude longitude }
        state
        district
        reportType
        description
        photoUrl
        status
        createdAt
      }
    }
  `,

  // Research Queries
  getDataset: `
    query GetDataset($states: [String!], $districts: [String!], $dateFrom: String, $dateTo: String, $limit: Int) {
      dataset(states: $states, districts: $districts, dateFrom: $dateFrom, dateTo: $dateTo, limit: $limit) {
        id
        stationCode
        stationName
        level
        unit
        timestamp
        source
      }
    }
  `,

  getDataStats: `
    query GetDataStats($states: [String!], $dateFrom: String, $dateTo: String) {
      dataStats(states: $states, dateFrom: $dateFrom, dateTo: $dateTo) {
        totalRecords
        uniqueStations
        uniqueStates
        dateRange { from to }
        levelStats { count min max mean std }
        districtStats { district avgLevel stationCount }
        trendData { date level }
      }
    }
  `,

  getCorrelations: `
    query GetCorrelations($state: String) {
      correlations(state: $state) {
        level_rainfall
        level_temperature
        level_month
        rainfall_temperature
      }
    }
  `,

  getAnomalies: `
    query GetAnomalies($state: String, $threshold: Float) {
      anomalies(state: $state, threshold: $threshold) {
        stationCode
        timestamp
        level
        zScore
        severity
        deviation
      }
    }
  `,

  // Crop Planner Queries
  getCrops: `
    query GetCrops {
      crops {
        id
        name
        nameHi
        icon
        waterNeed
        growthDays
        seasons
        isHighWater
      }
    }
  `,

  getSoilTypes: `
    query GetSoilTypes {
      soilTypes {
        id
        name
        waterRetention
        description
      }
    }
  `,

  detectSoilType: `
    query DetectSoilType($state: String!, $district: String) {
      detectSoilType(state: $state, district: $district) {
        detected
        all {
          id
          name
          waterRetention
          description
        }
      }
    }
  `,

  // Water Budget Queries
  getWaterBudget: `
    query GetWaterBudget($stationCode: String!, $dailyUsageLiters: Float!, $state: String!, $district: String) {
      waterBudget(stationCode: $stationCode, dailyUsageLiters: $dailyUsageLiters, state: $state, district: $district) {
        stationCode
        monthlyBudgetM3
        currentUsageM3
        usagePercentage
        sustainabilityScore
        predictions {
          date
          predictedLevel
          confidenceLow
          confidenceHigh
        }
        alerts {
          type
          message
          actionRequired
        }
        calculatedAt
      }
    }
  `,

  // Crop Recommendation Query (ML-based)
  getCropRecommendations: `
    query GetCropRecommendations($stationCode: String!, $season: String!, $state: String!, $district: String) {
      cropRecommendations(stationCode: $stationCode, season: $season, state: $state, district: $district) {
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
  `,

  // Community Water Sharing Queries
  getNearbyWells: `
    query GetNearbyWells($lat: Float!, $lng: Float!, $radiusKm: Float!, $state: String!, $district: String) {
      nearbyWells(lat: $lat, lng: $lng, radiusKm: $radiusKm, state: $state, district: $district) {
        stationCode
        name
        distance
        currentLevel
        trend
        coordinates
      }
    }
  `,

  getCollectiveUsage: `
    query GetCollectiveUsage($stationCodes: [String!]!) {
      collectiveUsage(stationCodes: $stationCodes) {
        totalStations
        avgLevel
        criticalCount
        safeCount
      }
    }
  `,
};

// Mutations
export const mutations = {
  createAlert: `
    mutation CreateAlert($userId: ID!, $input: AlertInput!) {
      createAlert(userId: $userId, input: $input) {
        id
        userId
        stationCode
        state
        district
        threshold
        alertType
        active
        smsEnabled
        createdAt
      }
    }
  `,

  updateAlert: `
    mutation UpdateAlert($id: ID!, $active: Boolean!) {
      updateAlert(id: $id, active: $active) {
        id
        active
      }
    }
  `,

  deleteAlert: `
    mutation DeleteAlert($id: ID!) {
      deleteAlert(id: $id)
    }
  `,

  submitReport: `
    mutation SubmitReport($userId: ID!, $input: ReportInput!) {
      submitReport(userId: $userId, input: $input) {
        id
        userId
        location { latitude longitude }
        state
        district
        reportType
        description
        photoUrl
        status
        createdAt
      }
    }
  `,

  // Policy Mutations
  runScenario: `
    mutation RunScenario($input: ScenarioInput!) {
      runScenario(input: $input) {
        regionCode
        baseline {
          date
          predictedLevel
        }
        scenario {
          date
          predictedLevel
        }
        impact {
          levelChange
          percentImprovement
          sustainabilityScore
          message
        }
        generatedAt
      }
    }
  `,

  createBulkAlert: `
    mutation CreateBulkAlert($userId: ID!, $input: BulkAlertInput!) {
      createBulkAlert(userId: $userId, input: $input) {
        id
        regionCode
        level
        title
        message
        status
        affectedStations
        createdAt
      }
    }
  `,

  generatePolicyBrief: `
    mutation GeneratePolicyBrief($regionCode: String!) {
      generatePolicyBrief(regionCode: $regionCode)
    }
  `,

  policyAgentChat: `
    mutation PolicyAgentChat($message: String!, $context: String) {
      policyAgentChat(message: $message, context: $context) {
        response
        toolsCalled
        error
      }
    }
  `,

  // Research Mutations
  generateAPIKey: `
    mutation GenerateAPIKey($userId: ID!) {
      generateAPIKey(userId: $userId) {
        key
        userId
        role
        dailyLimit
        createdAt
      }
    }
  `,

  revokeAPIKey: `
    mutation RevokeAPIKey($apiKey: String!, $userId: ID!) {
      revokeAPIKey(apiKey: $apiKey, userId: $userId)
    }
  `,

  researchAgentChat: `
    mutation ResearchAgentChat($message: String!, $context: String) {
      researchAgentChat(message: $message, context: $context) {
        response
        toolsCalled
        error
      }
    }
  `,

  // Crop Planner Mutations
  generateIrrigationPlan: `
    mutation GenerateIrrigationPlan($input: IrrigationPlanInput!) {
      generateIrrigationPlan(input: $input) {
        id
        cropId
        cropName
        farmSizeHa
        soilType
        sowDate
        harvestDate
        stationCode
        state
        district
        schedule {
          week
          date
          stageName
          waterAmount
          waterM3
          description
          critical
        }
        totalWaterNeed
        totalWaterM3
        pumpingHours
        waterSavings
        totalWeeks
        irrigationCount
        recommendations
        generatedAt
      }
    }
  `,
};
