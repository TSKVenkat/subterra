import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/legacy.dart';
import 'package:geolocator/geolocator.dart';
import 'package:hive_flutter/hive_flutter.dart';

/// Location state
class LocationState {
  final Position? position;
  final String? stateName;
  final String? district;
  final bool hasPermission;
  final bool isLoading;
  final String? error;

  const LocationState({
    this.position,
    this.stateName,
    this.district,
    this.hasPermission = false,
    this.isLoading = false,
    this.error,
  });

  LocationState copyWith({
    Position? position,
    String? stateName,
    String? district,
    bool? hasPermission,
    bool? isLoading,
    String? error,
  }) {
    return LocationState(
      position: position ?? this.position,
      stateName: stateName ?? this.stateName,
      district: district ?? this.district,
      hasPermission: hasPermission ?? this.hasPermission,
      isLoading: isLoading ?? this.isLoading,
      error: error,
    );
  }
}

/// Location provider with permission handling
final locationProvider = StateNotifierProvider<LocationNotifier, LocationState>((ref) {
  return LocationNotifier();
});

class LocationNotifier extends StateNotifier<LocationState> {
  static const String _settingsBox = 'settings';
  
  LocationNotifier() : super(const LocationState());

  /// Load cached location from Hive
  Future<void> loadCachedLocation() async {
    try {
      final box = Hive.box(_settingsBox);
      final cachedState = box.get('user_state') as String?;
      final cachedDistrict = box.get('user_district') as String?;

      if (cachedState != null) {
        state = state.copyWith(
          stateName: cachedState,
          district: cachedDistrict,
          hasPermission: true,
        );
      }
    } catch (e) {
      debugPrint('Error loading cached location: $e');
    }
  }

  /// Check and request location permission
  Future<bool> checkAndRequestPermission() async {
    state = state.copyWith(isLoading: true);

    try {
      bool serviceEnabled = await Geolocator.isLocationServiceEnabled();
      if (!serviceEnabled) {
        state = state.copyWith(
          isLoading: false,
          error: 'Location services are disabled',
          hasPermission: false,
        );
        return false;
      }

      LocationPermission permission = await Geolocator.checkPermission();
      if (permission == LocationPermission.denied) {
        permission = await Geolocator.requestPermission();
        if (permission == LocationPermission.denied) {
          state = state.copyWith(
            isLoading: false,
            error: 'Location permission denied',
            hasPermission: false,
          );
          return false;
        }
      }

      if (permission == LocationPermission.deniedForever) {
        state = state.copyWith(
          isLoading: false,
          error: 'Location permission permanently denied',
          hasPermission: false,
        );
        return false;
      }

      state = state.copyWith(hasPermission: true, isLoading: false, error: null);
      return true;
    } catch (e) {
      state = state.copyWith(isLoading: false, error: e.toString());
      return false;
    }
  }

  /// Get current position
  Future<Position?> getCurrentPosition() async {
    if (!state.hasPermission) {
      final granted = await checkAndRequestPermission();
      if (!granted) return null;
    }

    state = state.copyWith(isLoading: true);

    try {
      final position = await Geolocator.getCurrentPosition(
        locationSettings: const LocationSettings(
          accuracy: LocationAccuracy.medium,
          timeLimit: Duration(seconds: 10),
        ),
      );

      // Cache the position
      final box = Hive.box(_settingsBox);
      await box.put('user_lat', position.latitude);
      await box.put('user_lng', position.longitude);

      state = state.copyWith(
        position: position,
        isLoading: false,
        error: null,
      );

      return position;
    } catch (e) {
      state = state.copyWith(isLoading: false, error: e.toString());
      return null;
    }
  }

  /// Set manual location (state/district)
  Future<void> setManualLocation(String stateName, String district) async {
    final box = Hive.box(_settingsBox);
    await box.put('user_state', stateName);
    await box.put('user_district', district);

    state = state.copyWith(
      stateName: stateName,
      district: district,
      hasPermission: true,
    );
  }
}
