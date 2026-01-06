import { buildSchema } from 'graphql';

export const schema = buildSchema(`
  # Geographic point
  type GeoPoint {
    latitude: Float!
    longitude: Float!
  }

  input GeoPointInput {
    latitude: Float!
    longitude: Float!
  }

  # DWLR Station
  type Station {
    id: ID!
    code: String!
    name: String!
    location: GeoPoint!
    state: String!
    district: String!
    tehsil: String
    block: String
    village: String
    wellType: String
    wellDepth: Float
    aquiferType: String
    agencyName: String
    status: String
    currentLevel: Float
    lastUpdated: String
    source: DataSource!
  }

  # Water level reading
  type WaterReading {
    id: ID!
    stationCode: String!
    stationName: String
    level: Float!
    unit: String
    timestamp: String!
    source: DataSource!
  }

  # AI Prediction
  type Prediction {
    stationCode: String!
    date: String!
    predictedLevel: Float!
    confidenceLow: Float!
    confidenceHigh: Float!
    keyFactors: [String!]!
    modelVersion: String
  }

  # Alert subscription
  type Alert {
    id: ID!
    userId: ID!
    stationCode: String
    state: String
    district: String
    threshold: Float!
    alertType: AlertType!
    active: Boolean!
    smsEnabled: Boolean!
    createdAt: String!
    lastTriggered: String
  }

  input AlertInput {
    stationCode: String
    state: String
    district: String
    threshold: Float!
    alertType: AlertType!
    smsEnabled: Boolean
  }

  # User contribution report
  type UserReport {
    id: ID!
    userId: ID!
    location: GeoPoint!
    state: String!
    district: String!
    reportType: ReportType!
    description: String
    photoUrl: String
    status: ReportStatus!
    createdAt: String!
    updatedAt: String
  }

  input ReportInput {
    location: GeoPointInput!
    state: String!
    district: String!
    reportType: ReportType!
    description: String
    photoUrl: String
  }

  # AI-generated insight
  type AIInsight {
    stateCode: String!
    content: String!
    summary: String!
    recommendations: [String!]!
    riskLevel: RiskLevel!
    generatedAt: String!
    language: String!
  }

  # Weather data from NASA POWER API
  type WeatherData {
    date: String!
    precipitation: Float
    temperature: Float
    humidity: Float
    latitude: Float!
    longitude: Float!
  }

  # SMS Subscription
  type SMSSubscription {
    id: ID!
    phoneNumber: String!
    state: String!
    district: String
    active: Boolean!
    createdAt: String!
  }

  # Fetch result for data sync
  type FetchResult {
    source: String!
    inserted: Int!
    updated: Int!
    errors: Int!
    timestamp: String!
  }

  # User profile
  type User {
    id: ID!
    email: String
    phoneNumber: String
    displayName: String
    role: UserRole!
    state: String
    district: String
    language: String!
    createdAt: String!
    lastLogin: String
  }

  # Enums
  enum DataSource {
    DWLR
    RIVER
    RESERVOIR
    MANUAL
    NASA
    NWIC
    GROUNDWATER
  }

  enum AlertType {
    LOW_LEVEL
    RAPID_DECLINE
    PREDICTION_CRITICAL
    RECHARGE_OPPORTUNITY
  }

  enum ReportType {
    WELL_DRY
    WELL_LOW
    WELL_NORMAL
    FLOODING
    CONTAMINATION
    OTHER
  }

  enum ReportStatus {
    PENDING
    VERIFIED
    REJECTED
  }

  enum RiskLevel {
    LOW
    MODERATE
    HIGH
    CRITICAL
  }

  enum UserRole {
    GUEST
    USER
    OFFICER
    ADMIN
    POLICY_MAKER
    RESEARCHER
  }

  # Policy Maker - Region Stats
  type RegionStats {
    total: Int!
    critical: Int!
    overExploited: Int!
    semiCritical: Int!
    safe: Int!
    avgLevel: Float
    minLevel: Float
    maxLevel: Float
    trend: String!
    riskScore: Float!
    lastUpdated: String!
  }

  # Policy Maker - Heatmap Point
  type HeatmapPoint {
    lat: Float!
    lng: Float!
    intensity: Float!
    level: Float
    district: String!
    stationCode: String!
  }

  # Policy Maker - District Summary
  type DistrictSummary {
    name: String!
    totalStations: Int!
    critical: Int!
    safe: Int!
    avgLevel: Float
    riskScore: Float!
  }

  # Policy Maker - Scenario Result
  type ScenarioResult {
    regionCode: String!
    baseline: [Prediction!]!
    scenario: [Prediction!]!
    impact: ScenarioImpact!
    generatedAt: String!
  }

  type ScenarioImpact {
    levelChange: Float!
    percentImprovement: Float!
    sustainabilityScore: Int!
    message: String!
  }

  input ScenarioInput {
    regionCode: String!
    interventions: InterventionsInput!
    horizonMonths: Int
  }

  input InterventionsInput {
    extractionReduction: Float
    rechargeIncrease: Float
    cropWaterReduction: Float
  }

  # Policy Maker - Bulk Alert
  type BulkAlert {
    id: ID!
    type: String!
    level: String!
    title: String!
    message: String!
    regionCode: String!
    stationCount: Int!
    createdAt: String!
    createdBy: String!
    status: String!
    acknowledgements: Int!
  }

  type BulkAlertTracking {
    alert: BulkAlert!
    tracking: TrackingStats!
    stationDetails: [StationAlert!]!
  }

  type TrackingStats {
    total: Int!
    acknowledged: Int!
    pending: Int!
    percentComplete: Int!
  }

  type StationAlert {
    id: ID!
    stationId: String!
    acknowledged: Boolean!
    acknowledgedAt: String
    acknowledgedBy: String
  }

  input BulkAlertInput {
    regionCode: String!
    level: String!
    title: String!
    message: String!
  }

  # Researcher - Data Stats
  type DataStats {
    totalRecords: Int!
    uniqueStations: Int!
    uniqueStates: Int!
    dateRange: DateRange
    levelStats: LevelStats
    trendData: [TrendPoint!]!
    districtStats: [DistrictStat!]!
  }

  type TrendPoint {
    date: String!
    level: Float!
  }

  type DistrictStat {
    district: String!
    avgLevel: Float!
    stationCount: Int!
  }

  type DateRange {
    from: String
    to: String
  }

  type LevelStats {
    count: Int!
    mean: Float
    min: Float
    max: Float
    std: Float
  }

  # Researcher - Correlations
  type Correlations {
    level_rainfall: Float!
    level_temperature: Float!
    level_month: Float!
    rainfall_temperature: Float!
  }

  # Researcher - Anomaly
  type Anomaly {
    stationCode: String!
    timestamp: String!
    level: Float!
    zScore: Float!
    severity: String!
    deviation: Float!
  }

  # Chat Response for Policy Agent
  type ChatResponse {
    response: String!
    toolsCalled: [String!]!
    error: Boolean!
  }

  # API Key
  type APIKey {
    key: String!
    userId: ID!
    role: String!
    dailyLimit: Int!
    createdAt: String!
  }

  # Crop Irrigation Planner Types
  type Crop {
    id: ID!
    name: String!
    nameHi: String
    icon: String!
    waterNeed: Float!
    growthDays: Int!
    seasons: [String!]!
    isHighWater: Boolean!
  }

  type SoilType {
    id: ID!
    name: String!
    waterRetention: String!
    description: String!
  }

  type SoilDetection {
    detected: String!
    all: [SoilType!]!
  }

  type IrrigationEvent {
    week: Int!
    date: String!
    stageName: String!
    waterAmount: Float!
    waterM3: Float!
    description: String!
    critical: Boolean!
  }

  type IrrigationPlan {
    id: ID!
    cropId: String!
    cropName: String!
    farmSizeHa: Float!
    soilType: String!
    sowDate: String!
    harvestDate: String!
    stationCode: String
    state: String
    district: String
    schedule: [IrrigationEvent!]!
    totalWaterNeed: Float!
    totalWaterM3: Float!
    pumpingHours: Int!
    waterSavings: Float!
    totalWeeks: Int!
    irrigationCount: Int!
    recommendations: [String!]!
    generatedAt: String!
  }

  input IrrigationPlanInput {
    cropId: String!
    farmSizeHa: Float!
    soilType: String
    stationCode: String!
    sowDate: String!
    state: String
    district: String
  }

  type CropRecommendation {
    cropId: String!
    cropName: String!
    icon: String!
    waterNeed: Float!
    availableWater: Float!
    suitabilityScore: Int!
    canGrow: Boolean!
    isLowWater: Boolean!
    recommendation: String!
  }

  # Queries
  type Query {
    # Stations
    stations(state: String, district: String, limit: Int): [Station!]!
    stationById(id: ID!): Station
    stationByCode(code: String!): Station
    
    # Readings
    readings(stationCode: String!, days: Int): [WaterReading!]!
    latestReadings(state: String!, district: String): [WaterReading!]!
    readingsBySource(state: String!, district: String, source: String!, days: Int): [WaterReading!]!
    
    # Predictions
    predictions(stationCode: String!, horizon: Int): [Prediction!]!
    
    # Insights
    insight(stateCode: String!, language: String): AIInsight
    seasonalReport(stateCode: String!, language: String): AIInsight
    policyRecommendations(stateCode: String!, language: String): AIInsight
    
    # Alerts
    alerts(userId: ID!): [Alert!]!
    
    # Reports
    reports(state: String, status: ReportStatus, userId: ID): [UserReport!]!
    reportById(id: ID!): UserReport
    
    # Weather
    weather(latitude: Float!, longitude: Float!, days: Int): [WeatherData!]!
    
    # User
    user(id: ID!): User
    
    # Stats
    stateStats(stateCode: String!): StateStats

    # Policy Maker Queries
    regionStats(level: String!, code: String!): RegionStats!
    heatmapData(stateCode: String!): [HeatmapPoint!]!
    districtComparison(stateCode: String!): [DistrictSummary!]!
    bulkAlerts(regionCode: String, status: String): [BulkAlert!]!
    bulkAlertTracking(alertId: ID!): BulkAlertTracking

    # Researcher Queries
    dataset(states: [String!], districts: [String!], dateFrom: String, dateTo: String, limit: Int): [WaterReading!]!
    dataStats(states: [String!], dateFrom: String, dateTo: String): DataStats!
    correlations(state: String): Correlations!
    anomalies(state: String, threshold: Float): [Anomaly!]!

    # Crop Planner Queries
    crops: [Crop!]!
    cropById(id: ID!): Crop
    soilTypes: [SoilType!]!
    detectSoilType(state: String!, district: String): SoilDetection!
    cropRecommendations(stationCode: String!, season: String!, state: String!, district: String): [CropRecommendation!]!

    # Water Budget Queries
    waterBudget(stationCode: String!, dailyUsageLiters: Float!, state: String!, district: String): WaterBudget!

    # Community Water Sharing Queries
    nearbyWells(lat: Float!, lng: Float!, radiusKm: Float!, state: String!, district: String): [NearbyWell!]!
    collectiveUsage(stationCodes: [String!]!): CollectiveUsage!
  }

  # Water Budget Types
  type WaterBudget {
    stationCode: String!
    monthlyBudgetM3: Float!
    currentUsageM3: Float!
    usagePercentage: Float!
    sustainabilityScore: Int!
    predictions: [WaterPrediction!]!
    alerts: [SustainabilityAlert!]!
    calculatedAt: String!
  }

  type WaterPrediction {
    date: String!
    predictedLevel: Float!
    confidenceLow: Float!
    confidenceHigh: Float!
  }

  type SustainabilityAlert {
    type: String!
    message: String!
    actionRequired: String
  }

  # Community Water Sharing Types
  type NearbyWell {
    stationCode: String!
    name: String!
    distance: Float!
    currentLevel: Float
    trend: String!
    coordinates: [Float!]!
  }

  type CollectiveUsage {
    totalStations: Int!
    avgLevel: Float!
    criticalCount: Int!
    safeCount: Int!
  }

  type StateStats {
    stateCode: String!
    totalStations: Int!
    criticalStations: Int!
    averageLevel: Float
    trend: String
    lastUpdated: String!
  }

  # Mutations
  type Mutation {
    # Alerts
    createAlert(userId: ID!, input: AlertInput!): Alert!
    updateAlert(id: ID!, active: Boolean!): Alert!
    deleteAlert(id: ID!): Boolean!
    
    # Reports
    submitReport(userId: ID!, input: ReportInput!): UserReport!
    updateReportStatus(id: ID!, status: ReportStatus!): UserReport!
    
    # SMS
    subscribeToSMS(phoneNumber: String!, state: String!, district: String): SMSSubscription!
    unsubscribeFromSMS(phoneNumber: String!): Boolean!
    
    # Data sync (admin only)
    syncWRISData(state: String!, district: String!, source: String, days: Int): FetchResult!
    syncNASAData(latitude: Float!, longitude: Float!, days: Int): FetchResult!

    # Policy Maker Mutations
    runScenario(input: ScenarioInput!): ScenarioResult!
    createBulkAlert(userId: ID!, input: BulkAlertInput!): BulkAlert!
    updateBulkAlertStatus(alertId: ID!, status: String!): Boolean!
    acknowledgeStationAlert(stationAlertId: ID!, userId: ID!): Boolean!
    generatePolicyBrief(regionCode: String!): String!
    policyAgentChat(message: String!, context: String): ChatResponse!

    # Researcher Mutations
    generateAPIKey(userId: ID!): APIKey!
    revokeAPIKey(apiKey: String!, userId: ID!): Boolean!
    researchAgentChat(message: String!, context: String): ChatResponse!

    # Crop Planner Mutations
    generateIrrigationPlan(input: IrrigationPlanInput!): IrrigationPlan!
  }
`);

