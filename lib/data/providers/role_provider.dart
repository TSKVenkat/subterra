import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/legacy.dart';
import 'package:hive_flutter/hive_flutter.dart';
import '../../core/constants/app_constants.dart';

// Re-export UserRole with extensions for display
export '../../core/constants/app_constants.dart' show UserRole;

/// User role provider - persisted in Hive
final userRoleProvider = StateProvider<UserRole>((ref) {
  final settingsBox = Hive.box(AppConstants.settingsBoxName);
  final roleStr = settingsBox.get('user_role', defaultValue: 'guest') as String;
  return UserRole.fromString(roleStr);
});

/// Whether onboarding is complete
final onboardingCompleteProvider = Provider<bool>((ref) {
  final settingsBox = Hive.box(AppConstants.settingsBoxName);
  return settingsBox.get('onboarding_complete', defaultValue: false) as bool;
});

/// Role display name extension
extension UserRoleExtension on UserRole {
  String get displayName {
    switch (this) {
      case UserRole.guest:
        return 'Guest';
      case UserRole.user:
        return 'Citizen';
      case UserRole.officer:
        return 'Technical User';
      case UserRole.admin:
        return 'Policy Maker';
    }
  }

  String get description {
    switch (this) {
      case UserRole.guest:
        return 'View basic water data';
      case UserRole.user:
        return 'Basic water monitoring and alerts';
      case UserRole.officer:
        return 'Detailed data analysis and exports';
      case UserRole.admin:
        return 'Regional insights and policy tools';
    }
  }
}

/// Feature visibility based on role
class RoleFeatures {
  /// Whether to show detailed charts
  static bool showDetailedCharts(UserRole role) {
    return role == UserRole.officer || role == UserRole.admin;
  }

  /// Whether to show export features
  static bool showExportFeatures(UserRole role) {
    return role == UserRole.officer || role == UserRole.admin;
  }

  /// Whether to show policy recommendations
  static bool showPolicyRecommendations(UserRole role) {
    return role == UserRole.admin;
  }

  /// Whether to show advanced predictions
  static bool showAdvancedPredictions(UserRole role) {
    return role == UserRole.officer || role == UserRole.admin;
  }

  /// Whether to show admin features
  static bool showAdminFeatures(UserRole role) {
    return role == UserRole.admin;
  }
}
