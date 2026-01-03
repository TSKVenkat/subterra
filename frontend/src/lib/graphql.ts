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

  // New: Get readings by source type (groundwater/reservoir/river)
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

  // New: Get readings for map (from multiple states)
  getMapReadings: `
    query GetMapReadings($states: [String!]!) {
      mapReadings(states: $states) {
        stationCode
        stationName
        level
        timestamp
        state
        district
        latitude
        longitude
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
    query GetInsight($stateCode: String!, $language: String, $type: String) {
      insight(stateCode: $stateCode, language: $language, type: $type) {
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
        reportType
        description
        status
        createdAt
      }
    }
  `,
};
