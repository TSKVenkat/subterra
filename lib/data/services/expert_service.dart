import 'dart:convert';
import 'package:http/http.dart' as http;

/// Service for Expert Mode API calls
class ExpertService {
  final String baseUrl;
  final String? apiKey;

  ExpertService({
    this.baseUrl = 'http://localhost:5000',
    this.apiKey,
  });

  Map<String, String> get _headers => {
    'Content-Type': 'application/json',
    if (apiKey != null) 'x-api-key': apiKey!,
  };

  // ============ COMMON APIS ============

  /// Get stations with optional filters
  Future<List<Map<String, dynamic>>> getStations({
    String? state,
    String? district,
    int limit = 50,
  }) async {
    final query = '''
      query GetStations(\$state: String, \$district: String, \$limit: Int) {
        stations(state: \$state, district: \$district, limit: \$limit) {
          id
          code
          name
          state
          district
          location {
            latitude
            longitude
          }
          currentLevel
          lastUpdated
          status
        }
      }
    ''';

    final result = await _graphqlQuery(query, {
      'state': state,
      'district': district,
      'limit': limit,
    });
    
    // Flatten location for easier use in Flutter
    final stations = List<Map<String, dynamic>>.from(result['stations'] ?? []);
    return stations.map((s) {
      final location = s['location'] as Map<String, dynamic>?;
      return {
        ...s,
        'latitude': location?['latitude'],
        'longitude': location?['longitude'],
        'latestLevel': s['currentLevel'],
      };
    }).toList();
  }

  // ============ POLICY MAKER APIS ============

  /// Get region statistics
  Future<Map<String, dynamic>> getRegionStats(String level, String code) async {
    final query = '''
      query GetRegionStats(\$level: String!, \$code: String!) {
        regionStats(level: \$level, code: \$code) {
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
    ''';

    return await _graphqlQuery(query, {'level': level, 'code': code});
  }

  /// Get heatmap data for a state
  Future<List<Map<String, dynamic>>> getHeatmapData(String stateCode) async {
    final query = '''
      query GetHeatmapData(\$stateCode: String!) {
        heatmapData(stateCode: \$stateCode) {
          lat
          lng
          intensity
          level
          district
          stationCode
        }
      }
    ''';

    final result = await _graphqlQuery(query, {'stateCode': stateCode});
    return List<Map<String, dynamic>>.from(result['heatmapData'] ?? []);
  }

  /// Get district comparison for a state
  Future<List<Map<String, dynamic>>> getDistrictComparison(String stateCode) async {
    final query = '''
      query GetDistrictComparison(\$stateCode: String!) {
        districtComparison(stateCode: \$stateCode) {
          name
          totalStations
          critical
          safe
          avgLevel
          riskScore
        }
      }
    ''';

    final result = await _graphqlQuery(query, {'stateCode': stateCode});
    return List<Map<String, dynamic>>.from(result['districtComparison'] ?? []);
  }

  /// Run scenario simulation
  Future<Map<String, dynamic>> runScenario({
    required String regionCode,
    required Map<String, double> interventions,
    int horizonMonths = 12,
  }) async {
    final mutation = '''
      mutation RunScenario(\$input: ScenarioInput!) {
        runScenario(input: \$input) {
          regionCode
          baseline { date predictedLevel confidenceLow confidenceHigh }
          scenario { date predictedLevel confidenceLow confidenceHigh }
          impact {
            levelChange
            percentImprovement
            sustainabilityScore
            message
          }
          generatedAt
        }
      }
    ''';

    return await _graphqlQuery(mutation, {
      'input': {
        'regionCode': regionCode,
        'interventions': interventions,
        'horizonMonths': horizonMonths,
      }
    });
  }

  /// Create bulk alert
  Future<Map<String, dynamic>> createBulkAlert({
    required String userId,
    required String regionCode,
    required String level,
    required String title,
    required String message,
  }) async {
    final mutation = '''
      mutation CreateBulkAlert(\$userId: ID!, \$input: BulkAlertInput!) {
        createBulkAlert(userId: \$userId, input: \$input) {
          id
          type
          level
          title
          message
          regionCode
          stationCount
          createdAt
          status
        }
      }
    ''';

    return await _graphqlQuery(mutation, {
      'userId': userId,
      'input': {
        'regionCode': regionCode,
        'level': level,
        'title': title,
        'message': message,
      }
    });
  }

  /// Get bulk alerts for a region
  Future<List<Map<String, dynamic>>> getBulkAlerts({
    String? regionCode,
    String status = 'ACTIVE',
  }) async {
    final query = '''
      query GetBulkAlerts(\$regionCode: String, \$status: String) {
        bulkAlerts(regionCode: \$regionCode, status: \$status) {
          id
          type
          level
          title
          message
          regionCode
          stationCount
          createdAt
          status
          acknowledgements
        }
      }
    ''';

    final result = await _graphqlQuery(query, {
      'regionCode': regionCode,
      'status': status,
    });
    
    return List<Map<String, dynamic>>.from(result['bulkAlerts'] ?? []);
  }

  /// Send chat message to Policy Agent
  Future<Map<String, dynamic>> sendChatMessage(String message, String context) async {
    final mutation = '''
      mutation PolicyAgentChat(\$message: String!, \$context: String) {
        policyAgentChat(message: \$message, context: \$context) {
          response
          toolsCalled
          error
        }
      }
    ''';

    final result = await _graphqlQuery(mutation, {
      'message': message,
      'context': context,
    });
    
    return result['policyAgentChat'] ?? {'response': 'No response', 'toolsCalled': [], 'error': true};
  }

  /// Generate policy brief PDF (returns base64)
  Future<String> generatePolicyBrief(String regionCode) async {
    final mutation = '''
      mutation GeneratePolicyBrief(\$regionCode: String!) {
        generatePolicyBrief(regionCode: \$regionCode)
      }
    ''';

    final result = await _graphqlQuery(mutation, {'regionCode': regionCode});
    return result['generatePolicyBrief'] ?? '';
  }

  // ============ RESEARCHER APIS ============

  /// Get data statistics
  Future<Map<String, dynamic>> getDataStats({
    List<String>? states,
    String? dateFrom,
    String? dateTo,
  }) async {
    final query = '''
      query GetDataStats(\$states: [String!], \$dateFrom: String, \$dateTo: String) {
        dataStats(states: \$states, dateFrom: \$dateFrom, dateTo: \$dateTo) {
          totalRecords
          uniqueStations
          uniqueStates
          dateRange { from to }
          levelStats { count mean min max std }
          trendData { date level }
          districtStats { district avgLevel stationCount }
        }
      }
    ''';

    return await _graphqlQuery(query, {
      'states': states,
      'dateFrom': dateFrom,
      'dateTo': dateTo,
    });
  }

  /// Get dataset (Redis-First, from WRIS API)
  Future<List<Map<String, dynamic>>> getDataset({
    List<String>? states,
    List<String>? districts,
    String? dateFrom,
    String? dateTo,
    int limit = 1000,
  }) async {
    final query = '''
      query GetDataset(\$states: [String!], \$districts: [String!], \$dateFrom: String, \$dateTo: String, \$limit: Int) {
        dataset(states: \$states, districts: \$districts, dateFrom: \$dateFrom, dateTo: \$dateTo, limit: \$limit) {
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

    final result = await _graphqlQuery(query, {
      'states': states,
      'districts': districts,
      'dateFrom': dateFrom,
      'dateTo': dateTo,
      'limit': limit,
    });
    return List<Map<String, dynamic>>.from(result['dataset'] ?? []);
  }

  /// Get correlations
  Future<Map<String, dynamic>> getCorrelations(String? state) async {
    final query = '''
      query GetCorrelations(\$state: String) {
        correlations(state: \$state) {
          level_rainfall
          level_temperature
          level_month
          rainfall_temperature
        }
      }
    ''';

    return await _graphqlQuery(query, {'state': state});
  }

  /// Get anomalies
  Future<List<Map<String, dynamic>>> getAnomalies({
    String? state,
    double threshold = 2.5,
  }) async {
    final query = '''
      query GetAnomalies(\$state: String, \$threshold: Float) {
        anomalies(state: \$state, threshold: \$threshold) {
          stationCode
          timestamp
          level
          zScore
          severity
          deviation
        }
      }
    ''';

    final result = await _graphqlQuery(query, {
      'state': state,
      'threshold': threshold,
    });
    return List<Map<String, dynamic>>.from(result['anomalies'] ?? []);
  }

  /// Generate API key
  Future<Map<String, dynamic>> generateApiKey(String userId) async {
    final mutation = '''
      mutation GenerateAPIKey(\$userId: ID!) {
        generateAPIKey(userId: \$userId) {
          key
          userId
          role
          dailyLimit
          createdAt
        }
      }
    ''';

    return await _graphqlQuery(mutation, {'userId': userId});
  }

  /// Send chat message to Research Agent
  Future<Map<String, dynamic>> sendResearchChatMessage(String message, String context) async {
    final mutation = '''
      mutation ResearchAgentChat(\$message: String!, \$context: String) {
        researchAgentChat(message: \$message, context: \$context) {
          response
          toolsCalled
          error
        }
      }
    ''';

    final result = await _graphqlQuery(mutation, {
      'message': message,
      'context': context,
    });
    
    return result['researchAgentChat'] ?? {'response': 'No response', 'toolsCalled': [], 'error': true};
  }

  // ============ HELPER METHODS ============

  Future<Map<String, dynamic>> _graphqlQuery(
    String query,
    Map<String, dynamic> variables,
  ) async {
    final response = await http.post(
      Uri.parse('$baseUrl/graphql'),
      headers: _headers,
      body: jsonEncode({
        'query': query,
        'variables': variables,
      }),
    );

    if (response.statusCode != 200) {
      throw Exception('GraphQL request failed: ${response.statusCode}');
    }

    final data = jsonDecode(response.body);
    if (data['errors'] != null) {
      throw Exception('GraphQL error: ${data['errors']}');
    }

    return data['data'] ?? {};
  }
}
