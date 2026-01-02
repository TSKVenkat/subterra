import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/legacy.dart'; // For StateProvider in Riverpod 3.x
import 'package:connectivity_plus/connectivity_plus.dart';
import 'package:firebase_auth/firebase_auth.dart';
import '../models/water_models.dart';
import '../repositories/water_repository.dart';
import '../services/location_service.dart';

/// Selected state provider - empty means all states
final selectedStateProvider = StateProvider<String>((ref) => '');

/// Selected language provider
final selectedLanguageProvider = StateProvider<String>((ref) => 'en');

/// Connectivity provider
final connectivityProvider = StreamProvider<ConnectivityResult>((ref) {
  return Connectivity().onConnectivityChanged.map((list) => 
    list.isNotEmpty ? list.first : ConnectivityResult.none
  );
});

/// Is online provider
final isOnlineProvider = Provider<bool>((ref) {
  final connectivity = ref.watch(connectivityProvider);
  return connectivity.when(
    data: (result) => result != ConnectivityResult.none,
    loading: () => true,
    error: (_, __) => false,
  );
});

/// Nearby stations based on user location (offline-first)
final nearbyStationsProvider = FutureProvider<List<Station>>((ref) async {
  final location = ref.watch(locationProvider);
  final repository = ref.watch(waterRepositoryProvider);
  final isOnline = ref.watch(isOnlineProvider);
  
  // Try to get cached stations first (offline-first)
  final cached = await repository.getCachedStations();
  
  // If offline and have cache, return cached
  if (!isOnline && cached.isNotEmpty) {
    return cached;
  }
  
  // If we have location, fetch nearby
  if (location.stateName != null) {
    return repository.getStations(state: location.stateName, limit: 50);
  }
  
  // Default: fetch without location filter
  return repository.getStations(limit: 50);
});

/// Stations provider
final stationsProvider = FutureProvider.family<List<Station>, StationsQuery>((ref, query) async {
  final repository = ref.watch(waterRepositoryProvider);
  return repository.getStations(
    state: query.state,
    district: query.district,
    limit: query.limit,
  );
});

class StationsQuery {
  final String? state;
  final String? district;
  final int limit;

  const StationsQuery({this.state, this.district, this.limit = 100});

  @override
  bool operator ==(Object other) =>
      other is StationsQuery &&
      other.state == state &&
      other.district == district &&
      other.limit == limit;

  @override
  int get hashCode => Object.hash(state, district, limit);
}

/// Stations for selected state
final selectedStateStationsProvider = FutureProvider<List<Station>>((ref) async {
  final state = ref.watch(selectedStateProvider);
  final repository = ref.watch(waterRepositoryProvider);
  return repository.getStations(state: state);
});

/// State statistics provider
final stateStatsProvider = FutureProvider.family<StateStats, String>((ref, stateCode) async {
  final repository = ref.watch(waterRepositoryProvider);
  return repository.getStateStats(stateCode);
});

/// Selected state stats
final selectedStateStatsProvider = FutureProvider<StateStats>((ref) async {
  final state = ref.watch(selectedStateProvider);
  final repository = ref.watch(waterRepositoryProvider);
  return repository.getStateStats(state);
});

/// Water readings provider
final readingsProvider = FutureProvider.family<List<WaterReading>, ReadingsQuery>((ref, query) async {
  final repository = ref.watch(waterRepositoryProvider);
  return repository.getReadings(query.stationCode, days: query.days);
});

class ReadingsQuery {
  final String stationCode;
  final int days;

  ReadingsQuery(this.stationCode, {this.days = 30});

  @override
  bool operator ==(Object other) =>
      other is ReadingsQuery &&
      other.stationCode == stationCode &&
      other.days == days;

  @override
  int get hashCode => Object.hash(stationCode, days);
}

/// Latest readings for a state/district (real water levels)
final latestReadingsProvider = FutureProvider.family<List<WaterReading>, LatestReadingsQuery>((ref, query) async {
  final repository = ref.watch(waterRepositoryProvider);
  return repository.getLatestReadings(state: query.state, district: query.district);
});

class LatestReadingsQuery {
  final String state;
  final String? district;

  LatestReadingsQuery(this.state, {this.district});

  @override
  bool operator ==(Object other) =>
      other is LatestReadingsQuery &&
      other.state == state &&
      other.district == district;

  @override
  int get hashCode => Object.hash(state, district);
}

/// Readings by source type (groundwater, reservoir, river)
final readingsBySourceProvider = FutureProvider.family<List<WaterReading>, SourceReadingsQuery>((ref, query) async {
  final repository = ref.watch(waterRepositoryProvider);
  return repository.getReadingsBySource(
    state: query.state,
    district: query.district,
    source: query.source,
    days: query.days,
  );
});

class SourceReadingsQuery {
  final String state;
  final String? district;
  final String source; // 'groundwater', 'reservoir', 'river'
  final int days;

  SourceReadingsQuery({
    required this.state,
    this.district,
    required this.source,
    this.days = 30,
  });

  @override
  bool operator ==(Object other) =>
      other is SourceReadingsQuery &&
      other.state == state &&
      other.district == district &&
      other.source == source &&
      other.days == days;

  @override
  int get hashCode => Object.hash(state, district, source, days);
}

/// Selected water source for filtering
final selectedSourceProvider = StateProvider<String>((ref) => 'groundwater');

/// Predictions provider
final predictionsProvider = FutureProvider.family<List<Prediction>, PredictionsQuery>((ref, query) async {
  final repository = ref.watch(waterRepositoryProvider);
  return repository.getPredictions(query.stationCode, horizon: query.horizon);
});

class PredictionsQuery {
  final String stationCode;
  final int horizon;

  PredictionsQuery(this.stationCode, {this.horizon = 7});

  @override
  bool operator ==(Object other) =>
      other is PredictionsQuery &&
      other.stationCode == stationCode &&
      other.horizon == horizon;

  @override
  int get hashCode => Object.hash(stationCode, horizon);
}

/// AI Insight provider
final insightProvider = FutureProvider.family<AIInsight, InsightQuery>((ref, query) async {
  final repository = ref.watch(waterRepositoryProvider);
  
  switch (query.type) {
    case 'seasonal':
      return repository.getSeasonalReport(query.stateCode, language: query.language);
    case 'policy':
      return repository.getPolicyRecommendations(query.stateCode, language: query.language);
    case 'state':
    default:
      return repository.getInsight(query.stateCode, language: query.language);
  }
});

class InsightQuery {
  final String stateCode;
  final String language;
  final String type; // 'state', 'seasonal', 'policy'

  InsightQuery(this.stateCode, {this.language = 'en', this.type = 'state'});

  @override
  bool operator ==(Object other) =>
      other is InsightQuery &&
      other.stateCode == stateCode &&
      other.language == language &&
      other.type == type;

  @override
  int get hashCode => Object.hash(stateCode, language, type);
}

/// Selected state insight
final selectedStateInsightProvider = FutureProvider<AIInsight>((ref) async {
  final state = ref.watch(selectedStateProvider);
  final language = ref.watch(selectedLanguageProvider);
  final repository = ref.watch(waterRepositoryProvider);
  return repository.getInsight(state, language: language);
});

/// Alerts provider
final alertsProvider = FutureProvider.family<List<Alert>, String>((ref, userId) async {
  final repository = ref.watch(alertRepositoryProvider);
  return repository.getAlerts(userId);
});

/// User ID provider (will be set after authentication)
final userIdProvider = StateProvider<String?>((ref) => FirebaseAuth.instance.currentUser?.uid);

/// Current user alerts
final currentUserAlertsProvider = FutureProvider<List<Alert>>((ref) async {
  final userId = ref.watch(userIdProvider);
  if (userId == null) return [];
  
  final repository = ref.watch(alertRepositoryProvider);

  return repository.getAlerts(userId);
});

/// Current user reports
final currentUserReportsProvider = FutureProvider<List<UserReport>>((ref) async {
  final userId = ref.watch(userIdProvider);
  if (userId == null) return [];
  
  final repository = ref.watch(reportRepositoryProvider);
  return repository.getUserReports(userId);
});

/// Offline mode provider
final offlineModeProvider = StateProvider<bool>((ref) => true);

/// Cache stats provider
final cacheStatsProvider = Provider<CacheStats>((ref) {
  final repository = ref.watch(waterRepositoryProvider);
  return CacheStats(
    itemCount: repository.getCacheSize(),
    estimatedSize: repository.getCacheSize() * 50, // Rough estimate in KB
  );
});

class CacheStats {
  final int itemCount;
  final int estimatedSize;

  CacheStats({required this.itemCount, required this.estimatedSize});
}
