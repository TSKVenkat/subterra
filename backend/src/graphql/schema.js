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
  }
`);
