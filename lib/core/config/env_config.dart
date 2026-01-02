import 'package:flutter_dotenv/flutter_dotenv.dart';

/// Environment configuration - loads from .env file
class EnvConfig {
  static bool _isLoaded = false;

  /// Safely get env variable with fallback
  static String _getEnv(String key, String defaultValue) {
    if (!_isLoaded) return defaultValue;
    try {
      return dotenv.env[key] ?? defaultValue;
    } catch (_) {
      return defaultValue;
    }
  }

  static String get backendUrl => 
      _getEnv('BACKEND_URL', 'http://localhost:5000');
  
  static String get graphqlEndpoint => '$backendUrl/graphql';
  
  static String get mlInferenceUrl => 
      _getEnv('ML_INFERENCE_URL', 'http://localhost:8000');
  
  static String get environment => 
      _getEnv('ENVIRONMENT', 'development');
  
  static bool get isProduction => environment == 'production';
  
  /// Initialize dotenv - call in main.dart before runApp
  static Future<void> init() async {
    try {
      await dotenv.load(fileName: '.env');
      _isLoaded = true;
    } catch (e) {
      _isLoaded = false;
      rethrow;
    }
  }
}

