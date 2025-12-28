import { GraphQLClient } from 'graphql-request';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/graphql';

export const graphqlClient = new GraphQLClient(API_URL, {
    headers: {
        // Authorization header will be added when user logs in
    },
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
        createdAt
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
