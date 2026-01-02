import '../config/env_config.dart';

/// App-wide constants
class AppConstants {
  // API endpoints - loaded from environment
  static String get backendUrl => EnvConfig.backendUrl;
  static String get graphqlEndpoint => EnvConfig.graphqlEndpoint;
  static String get mlInferenceUrl => EnvConfig.mlInferenceUrl;
  
  // Cache settings
  static const String cacheBoxName = 'subterra_cache';
  static const String settingsBoxName = 'subterra_settings';
  static const int cacheExpiryDays = 30;
  
  // Map settings
  static const double defaultLatitude = 20.5937;  // India center
  static const double defaultLongitude = 78.9629;
  static const double defaultZoom = 5.0;
  
  // Water level thresholds (meters below ground level)
  static const double criticalLevel = -15.0;
  static const double warningLevel = -10.0;
  static const double safeLevel = -5.0;
  
  // Sync intervals
  static const Duration dataSyncInterval = Duration(hours: 6);
  static const Duration alertCheckInterval = Duration(hours: 1);
  
  // Supported languages
  static const List<String> supportedLanguages = [
    'en', 'hi', 'ta', 'te', 'kn', 'ml', 'bn', 'gu', 'mr', 'pa', 'or'
  ];
  
  // Language names
  static const Map<String, String> languageNames = {
    'en': 'English',
    'hi': 'हिन्दी',
    'ta': 'தமிழ்',
    'te': 'తెలుగు',
    'kn': 'ಕನ್ನಡ',
    'ml': 'മലയാളം',
    'bn': 'বাংলা',
    'gu': 'ગુજરાતી',
    'mr': 'मराठी',
    'pa': 'ਪੰਜਾਬੀ',
    'or': 'ଓଡ଼ିଆ',
  };

  // Map states to their main districts for water data (all Indian states & UTs)
  static const Map<String, String> stateDistrictMap = {
    // States
    'Andhra Pradesh': 'Visakhapatnam',
    'Arunachal Pradesh': 'Papum Pare',
    'Assam': 'Kamrup Metropolitan',
    'Bihar': 'Patna',
    'Chhattisgarh': 'Raipur',
    'Goa': 'North Goa',
    'Gujarat': 'Ahmedabad',
    'Haryana': 'Gurugram',
    'Himachal Pradesh': 'Shimla',
    'Jharkhand': 'Ranchi',
    'Karnataka': 'Bangalore Urban',
    'Kerala': 'Thiruvananthapuram',
    'Madhya Pradesh': 'Indore',
    'Maharashtra': 'Pune',
    'Manipur': 'Imphal West',
    'Meghalaya': 'East Khasi Hills',
    'Mizoram': 'Aizawl',
    'Nagaland': 'Kohima',
    'Odisha': 'Khordha',
    'Punjab': 'Ludhiana',
    'Rajasthan': 'Jaipur',
    'Sikkim': 'East Sikkim',
    'Tamil Nadu': 'Chennai',
    'Telangana': 'Hyderabad',
    'Tripura': 'West Tripura',
    'Uttar Pradesh': 'Lucknow',
    'Uttarakhand': 'Dehradun',
    'West Bengal': 'Kolkata',
    // Union Territories
    'Delhi': 'New Delhi',
    'Chandigarh': 'Chandigarh',
    'Puducherry': 'Puducherry',
    'Jammu and Kashmir': 'Srinagar',
    'Ladakh': 'Leh',
  };
}

/// Water level status
enum WaterLevelStatus {
  critical,
  warning,
  normal,
  good,
  unknown;
  
  static WaterLevelStatus fromLevel(double? level) {
    if (level == null) return WaterLevelStatus.unknown;
    if (level < AppConstants.criticalLevel) return WaterLevelStatus.critical;
    if (level < AppConstants.warningLevel) return WaterLevelStatus.warning;
    if (level < AppConstants.safeLevel) return WaterLevelStatus.normal;
    return WaterLevelStatus.good;
  }
}

/// User roles
enum UserRole {
  guest,
  user,
  officer,
  admin;
  
  static UserRole fromString(String? role) {
    switch (role?.toLowerCase()) {
      case 'admin': return UserRole.admin;
      case 'officer': return UserRole.officer;
      case 'user': return UserRole.user;
      default: return UserRole.guest;
    }
  }
}
