import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:graphql_flutter/graphql_flutter.dart';
import 'package:hive_flutter/hive_flutter.dart';
import '../models/water_models.dart';
import '../services/graphql_client.dart';
import '../../core/constants/app_constants.dart';

/// Repository for water data operations
/// Handles both online and offline data access
class WaterRepository {
  final GraphQLClient _client;
  final Box _cacheBox;

  WaterRepository(this._client, this._cacheBox);

  /// Get stations with optional filters
  Future<List<Station>> getStations({
    String? state,
    String? district,
    int limit = 100,
  }) async {
    final cacheKey = 'stations_${state ?? 'all'}_${district ?? 'all'}_$limit';
    
    try {
      final result = await _client.query(
        QueryOptions(
          document: gql(GraphQLQueries.getStations),
          variables: {
            'state': state,
            'district': district,
            'limit': limit,
          },
          fetchPolicy: FetchPolicy.networkOnly,
        ),
      );

      if (result.hasException) {
        throw result.exception!;
      }

      final stations = (result.data?['stations'] as List?)
          ?.map((json) => Station.fromJson(json))
          .toList() ?? [];

      // Cache the result
      await _cacheBox.put(cacheKey, result.data?['stations']);
      
      return stations;
    } catch (e) {
      // Try to get from cache
      final cached = _cacheBox.get(cacheKey);
      if (cached != null) {
        return (cached as List)
            .map((json) => Station.fromJson(Map<String, dynamic>.from(json)))
            .toList();
      }
      rethrow;
    }
  }

  /// Get cached stations (offline-first)
  Future<List<Station>> getCachedStations() async {
    final cacheKey = 'stations_all_all_50';
    final cached = _cacheBox.get(cacheKey);
    if (cached != null) {
      return (cached as List)
          .map((json) => Station.fromJson(Map<String, dynamic>.from(json)))
          .toList();
    }
    return [];
  }

  /// Get water readings for a station
  Future<List<WaterReading>> getReadings(String stationCode, {int days = 30}) async {
    final cacheKey = 'readings_${stationCode}_$days';
    
    try {
      final result = await _client.query(
        QueryOptions(
          document: gql(GraphQLQueries.getReadings),
          variables: {
            'stationCode': stationCode,
            'days': days,
          },
          fetchPolicy: FetchPolicy.networkOnly,
        ),
      );

      if (result.hasException) {
        throw result.exception!;
      }

      final readings = (result.data?['readings'] as List?)
          ?.map((json) => WaterReading.fromJson(json))
          .toList() ?? [];

      await _cacheBox.put(cacheKey, result.data?['readings']);
      
      return readings;
    } catch (e) {
      final cached = _cacheBox.get(cacheKey);
      if (cached != null) {
        return (cached as List)
            .map((json) => WaterReading.fromJson(Map<String, dynamic>.from(json)))
            .toList();
      }
      rethrow;
    }
  }

  /// Get latest water readings for a state/district
  Future<List<WaterReading>> getLatestReadings({
    required String state,
    String? district,
  }) async {
    final cacheKey = 'latestReadings_${state}_${district ?? 'all'}';
    
    try {
      final result = await _client.query(
        QueryOptions(
          document: gql(GraphQLQueries.getLatestReadings),
          variables: {
            'state': state,
            'district': district ?? '',
          },
          fetchPolicy: FetchPolicy.networkOnly,
        ),
      );

      if (result.hasException) {
        throw result.exception!;
      }

      final readings = (result.data?['latestReadings'] as List?)
          ?.map((json) => WaterReading.fromJson(json))
          .toList() ?? [];

      await _cacheBox.put(cacheKey, result.data?['latestReadings']);
      
      return readings;
    } catch (e) {
      final cached = _cacheBox.get(cacheKey);
      if (cached != null) {
        return (cached as List)
            .map((json) => WaterReading.fromJson(Map<String, dynamic>.from(json)))
            .toList();
      }
      rethrow;
    }
  }

  /// Get water readings by source type (groundwater, reservoir, river)
  Future<List<WaterReading>> getReadingsBySource({
    required String state,
    String? district,
    required String source,
    int days = 30,
  }) async {
    final cacheKey = 'readingsBySource_${state}_${district ?? 'all'}_${source}_$days';
    
    try {
      final result = await _client.query(
        QueryOptions(
          document: gql(GraphQLQueries.getReadingsBySource),
          variables: {
            'state': state,
            'district': district ?? '',
            'source': source.toUpperCase(),
            'days': days,
          },
          fetchPolicy: FetchPolicy.networkOnly,
        ),
      );

      if (result.hasException) {
        throw result.exception!;
      }

      final readings = (result.data?['readingsBySource'] as List?)
          ?.map((json) => WaterReading.fromJson(json))
          .toList() ?? [];

      await _cacheBox.put(cacheKey, result.data?['readingsBySource']);
      
      return readings;
    } catch (e) {
      final cached = _cacheBox.get(cacheKey);
      if (cached != null) {
        return (cached as List)
            .map((json) => WaterReading.fromJson(Map<String, dynamic>.from(json)))
            .toList();
      }
      rethrow;
    }
  }

  /// Get predictions for a station
  Future<List<Prediction>> getPredictions(String stationCode, {int horizon = 7}) async {
    final cacheKey = 'predictions_${stationCode}_$horizon';
    
    try {
      final result = await _client.query(
        QueryOptions(
          document: gql(GraphQLQueries.getPredictions),
          variables: {
            'stationCode': stationCode,
            'horizon': horizon,
          },
          fetchPolicy: FetchPolicy.networkOnly,
        ),
      );

      if (result.hasException) {
        throw result.exception!;
      }

      final predictions = (result.data?['predictions'] as List?)
          ?.map((json) => Prediction.fromJson(json))
          .toList() ?? [];

      await _cacheBox.put(cacheKey, result.data?['predictions']);
      
      return predictions;
    } catch (e) {
      final cached = _cacheBox.get(cacheKey);
      if (cached != null) {
        return (cached as List)
            .map((json) => Prediction.fromJson(Map<String, dynamic>.from(json)))
            .toList();
      }
      rethrow;
    }
  }

  /// Get AI insight for a state
  Future<AIInsight> getInsight(String stateCode, {String language = 'en'}) async {
    final cacheKey = 'insight_${stateCode}_$language';
    
    try {
      final result = await _client.query(
        QueryOptions(
          document: gql(GraphQLQueries.getInsight),
          variables: {
            'stateCode': stateCode,
            'language': language,
          },
          fetchPolicy: FetchPolicy.networkOnly,
        ),
      );

      if (result.hasException) {
        throw result.exception!;
      }

      final insight = AIInsight.fromJson(result.data?['insight']);
      await _cacheBox.put(cacheKey, result.data?['insight']);
      
      return insight;
    } catch (e) {
      final cached = _cacheBox.get(cacheKey);
      if (cached != null) {
        return AIInsight.fromJson(Map<String, dynamic>.from(cached));
      }
      rethrow;
    }
  }

  /// Get seasonal report
  Future<AIInsight> getSeasonalReport(String stateCode, {String language = 'en'}) async {
    final cacheKey = 'seasonal_${stateCode}_$language';
    
    try {
      final result = await _client.query(
        QueryOptions(
          document: gql(GraphQLQueries.getSeasonalReport),
          variables: {
            'stateCode': stateCode,
            'language': language,
          },
          fetchPolicy: FetchPolicy.networkOnly,
        ),
      );

      if (result.hasException) {
        throw result.exception!;
      }

      final insight = AIInsight.fromJson(result.data?['seasonalReport']);
      await _cacheBox.put(cacheKey, result.data?['seasonalReport']);
      
      return insight;
    } catch (e) {
      final cached = _cacheBox.get(cacheKey);
      if (cached != null) {
        return AIInsight.fromJson(Map<String, dynamic>.from(cached));
      }
      rethrow;
    }
  }

  /// Get policy recommendations
  Future<AIInsight> getPolicyRecommendations(String stateCode, {String language = 'en'}) async {
    final cacheKey = 'policy_${stateCode}_$language';
    
    try {
      final result = await _client.query(
        QueryOptions(
          document: gql(GraphQLQueries.getPolicyRecommendations),
          variables: {
            'stateCode': stateCode,
            'language': language,
          },
          fetchPolicy: FetchPolicy.networkOnly,
        ),
      );

      if (result.hasException) {
        throw result.exception!;
      }

      final insight = AIInsight.fromJson(result.data?['policyRecommendations']);
      await _cacheBox.put(cacheKey, result.data?['policyRecommendations']);
      
      return insight;
    } catch (e) {
      final cached = _cacheBox.get(cacheKey);
      if (cached != null) {
        return AIInsight.fromJson(Map<String, dynamic>.from(cached));
      }
      rethrow;
    }
  }

  /// Get state statistics
  Future<StateStats> getStateStats(String stateCode) async {
    final cacheKey = 'stats_$stateCode';
    
    try {
      final result = await _client.query(
        QueryOptions(
          document: gql(GraphQLQueries.getStateStats),
          variables: {'stateCode': stateCode},
          fetchPolicy: FetchPolicy.networkOnly,
        ),
      );

      if (result.hasException) {
        throw result.exception!;
      }

      final stats = StateStats.fromJson(result.data?['stateStats']);
      await _cacheBox.put(cacheKey, result.data?['stateStats']);
      
      return stats;
    } catch (e) {
      final cached = _cacheBox.get(cacheKey);
      if (cached != null) {
        return StateStats.fromJson(Map<String, dynamic>.from(cached));
      }
      rethrow;
    }
  }

  /// Check if data is available offline
  bool hasOfflineData(String key) {
    return _cacheBox.containsKey(key);
  }

  /// Clear all cached data
  Future<void> clearCache() async {
    await _cacheBox.clear();
  }

  /// Get cache size
  int getCacheSize() {
    return _cacheBox.length;
  }
}

/// Alert repository for managing user alerts
class AlertRepository {
  final GraphQLClient _client;
  final Box _cacheBox;

  AlertRepository(this._client, this._cacheBox);

  /// Get user's alerts
  Future<List<Alert>> getAlerts(String userId) async {
    final cacheKey = 'alerts_$userId';
    
    try {
      final result = await _client.query(
        QueryOptions(
          document: gql(GraphQLQueries.getAlerts),
          variables: {'userId': userId},
          fetchPolicy: FetchPolicy.networkOnly,
        ),
      );

      if (result.hasException) {
        throw result.exception!;
      }

      final alerts = (result.data?['alerts'] as List?)
          ?.map((json) => Alert.fromJson(json))
          .toList() ?? [];

      await _cacheBox.put(cacheKey, result.data?['alerts']);
      
      return alerts;
    } catch (e) {
      final cached = _cacheBox.get(cacheKey);
      if (cached != null) {
        return (cached as List)
            .map((json) => Alert.fromJson(Map<String, dynamic>.from(json)))
            .toList();
      }
      rethrow;
    }
  }

  /// Create a new alert
  Future<Alert> createAlert(String userId, Map<String, dynamic> input) async {
    final result = await _client.mutate(
      MutationOptions(
        document: gql(GraphQLMutations.createAlert),
        variables: {
          'userId': userId,
          'input': input,
        },
      ),
    );

    if (result.hasException) {
      throw result.exception!;
    }

    return Alert.fromJson(result.data?['createAlert']);
  }

  /// Update alert status
  Future<Alert> updateAlert(String alertId, bool active) async {
    final result = await _client.mutate(
      MutationOptions(
        document: gql(GraphQLMutations.updateAlert),
        variables: {
          'id': alertId,
          'active': active,
        },
      ),
    );

    if (result.hasException) {
      throw result.exception!;
    }

    return Alert.fromJson(result.data?['updateAlert']);
  }

  /// Delete an alert
  Future<bool> deleteAlert(String alertId) async {
    final result = await _client.mutate(
      MutationOptions(
        document: gql(GraphQLMutations.deleteAlert),
        variables: {'id': alertId},
      ),
    );

    if (result.hasException) {
      throw result.exception!;
    }

    return result.data?['deleteAlert'] == true;
  }
}

/// Report repository for community contributions
class ReportRepository {
  final GraphQLClient _client;

  ReportRepository(this._client);

  /// Get reports for a state
  Future<List<UserReport>> getReports(String state, {String? status}) async {
    final result = await _client.query(
      QueryOptions(
        document: gql(GraphQLQueries.getReports),
        variables: {
          'state': state,
          'status': status,
        },
      ),
    );

    if (result.hasException) {
      throw result.exception!;
    }

    return (result.data?['reports'] as List?)
        ?.map((json) => UserReport.fromJson(json))
        .toList() ?? [];
  }

  /// Get reports for a user
  Future<List<UserReport>> getUserReports(String userId) async {
    final result = await _client.query(
      QueryOptions(
        document: gql(GraphQLQueries.getUserReports),
        variables: {
          'userId': userId,
        },
      ),
    );

    if (result.hasException) {
      throw result.exception!;
    }

    return (result.data?['reports'] as List?)
        ?.map((json) => UserReport.fromJson(json))
        .toList() ?? [];
  }

  /// Submit a new report
  Future<UserReport> submitReport(String userId, Map<String, dynamic> input) async {
    final result = await _client.mutate(
      MutationOptions(
        document: gql(GraphQLMutations.submitReport),
        variables: {
          'userId': userId,
          'input': input,
        },
      ),
    );

    if (result.hasException) {
      throw result.exception!;
    }

    return UserReport.fromJson(result.data?['submitReport']);
  }
}

// Providers
final cacheBoxProvider = Provider<Box>((ref) {
  return Hive.box(AppConstants.cacheBoxName);
});

final waterRepositoryProvider = Provider<WaterRepository>((ref) {
  final client = ref.watch(graphqlClientProvider);
  final cacheBox = ref.watch(cacheBoxProvider);
  return WaterRepository(client, cacheBox);
});

final alertRepositoryProvider = Provider<AlertRepository>((ref) {
  final client = ref.watch(graphqlClientProvider);
  final cacheBox = ref.watch(cacheBoxProvider);
  return AlertRepository(client, cacheBox);
});

final reportRepositoryProvider = Provider<ReportRepository>((ref) {
  final client = ref.watch(graphqlClientProvider);
  return ReportRepository(client);
});
