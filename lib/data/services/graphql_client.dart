import 'package:graphql_flutter/graphql_flutter.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:hive_flutter/hive_flutter.dart';
import '../../core/constants/app_constants.dart';

/// Initialize GraphQL Hive store - must be called after Hive.initFlutter()
Future<void> initGraphQLHive() async {
  await initHiveForFlutter();
}

/// GraphQL client provider
final graphqlClientProvider = Provider<GraphQLClient>((ref) {
  final httpLink = HttpLink(AppConstants.graphqlEndpoint);
  
  // TODO: Add auth link when authentication is implemented
  // final authLink = AuthLink(getToken: () => ...);
  
  return GraphQLClient(
    cache: GraphQLCache(store: HiveStore()),
    link: httpLink,
  );
});

/// GraphQL queries
class GraphQLQueries {
  static const String getStations = '''
    query GetStations(\$state: String, \$district: String, \$limit: Int) {
      stations(state: \$state, district: \$district, limit: \$limit) {
        id
        code
        name
        location {
          latitude
          longitude
        }
        state
        district
        wellType
        wellDepth
        currentLevel
        lastUpdated
        source
      }
    }
  ''';

  static const String getReadings = '''
    query GetReadings(\$stationCode: String!, \$days: Int) {
      readings(stationCode: \$stationCode, days: \$days) {
        id
        stationCode
        level
        unit
        timestamp
        source
      }
    }
  ''';

  static const String getLatestReadings = '''
    query GetLatestReadings(\$state: String!, \$district: String) {
      latestReadings(state: \$state, district: \$district) {
        id
        stationCode
        stationName
        level
        unit
        timestamp
      }
    }
  ''';

  static const String getPredictions = '''
    query GetPredictions(\$stationCode: String!, \$horizon: Int) {
      predictions(stationCode: \$stationCode, horizon: \$horizon) {
        stationCode
        date
        predictedLevel
        confidenceLow
        confidenceHigh
        keyFactors
        modelVersion
      }
    }
  ''';

  static const String getInsight = '''
    query GetInsight(\$stateCode: String!, \$language: String) {
      insight(stateCode: \$stateCode, language: \$language) {
        stateCode
        content
        summary
        recommendations
        riskLevel
        generatedAt
        language
      }
    }
  ''';

  static const String getSeasonalReport = '''
    query GetSeasonalReport(\$stateCode: String!, \$language: String) {
      seasonalReport(stateCode: \$stateCode, language: \$language) {
        stateCode
        content
        summary
        recommendations
        riskLevel
        generatedAt
        language
      }
    }
  ''';

  static const String getPolicyRecommendations = '''
    query GetPolicyRecommendations(\$stateCode: String!, \$language: String) {
      policyRecommendations(stateCode: \$stateCode, language: \$language) {
        stateCode
        content
        summary
        recommendations
        riskLevel
        generatedAt
        language
      }
    }
  ''';

  static const String getStateStats = '''
    query GetStateStats(\$stateCode: String!) {
      stateStats(stateCode: \$stateCode) {
        stateCode
        totalStations
        criticalStations
        averageLevel
        trend
        lastUpdated
      }
    }
  ''';

  /// Query readings by source type (groundwater, reservoir, river)
  static const String getReadingsBySource = '''
    query GetReadingsBySource(\$state: String!, \$district: String, \$source: String!, \$days: Int) {
      readingsBySource(state: \$state, district: \$district, source: \$source, days: \$days) {
        id
        stationCode
        stationName
        level
        unit
        timestamp
        source
      }
    }
  ''';

  static const String getAlerts = '''
    query GetAlerts(\$userId: ID!) {
      alerts(userId: \$userId) {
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
  ''';

  static const String getReports = '''
    query GetReports(\$state: String!, \$status: ReportStatus) {
      reports(state: \$state, status: \$status) {
        id
        userId
        location {
          latitude
          longitude
        }
        state
        district
        reportType
        description
        photoUrl
        status
        createdAt
      }
    }
  ''';

  static const String getUserReports = '''
    query GetUserReports(\$userId: ID!) {
      reports(userId: \$userId) {
        id
        userId
        location {
          latitude
          longitude
        }
        state
        district
        reportType
        description
        photoUrl
        status
        createdAt
      }
    }
  ''';

  static const String getWeather = '''
    query GetWeather(\$latitude: Float!, \$longitude: Float!, \$days: Int!) {
      weather(latitude: \$latitude, longitude: \$longitude, days: \$days) {
        date
        precipitation
        temperature
        humidity
      }
    }
  ''';
}

/// GraphQL mutations
class GraphQLMutations {
  static const String createAlert = '''
    mutation CreateAlert(\$userId: ID!, \$input: AlertInput!) {
      createAlert(userId: \$userId, input: \$input) {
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
  ''';

  static const String updateAlert = '''
    mutation UpdateAlert(\$id: ID!, \$active: Boolean!) {
      updateAlert(id: \$id, active: \$active) {
        id
        active
      }
    }
  ''';

  static const String deleteAlert = '''
    mutation DeleteAlert(\$id: ID!) {
      deleteAlert(id: \$id)
    }
  ''';

  static const String submitReport = '''
    mutation SubmitReport(\$userId: ID!, \$input: ReportInput!) {
      submitReport(userId: \$userId, input: \$input) {
        id
        userId
        location {
          latitude
          longitude
        }
        reportType
        description
        status
        createdAt
      }
    }
  ''';

  static const String subscribeToSMS = '''
    mutation SubscribeToSMS(\$phoneNumber: String!, \$state: String!, \$district: String) {
      subscribeToSMS(phoneNumber: \$phoneNumber, state: \$state, district: \$district) {
        id
        phoneNumber
        state
        district
        active
        createdAt
      }
    }
  ''';
}
