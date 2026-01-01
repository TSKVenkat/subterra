import 'package:flutter_dotenv/flutter_dotenv.dart';

/// Environment configuration - loads from .env file
class EnvConfig {
  static String get backendUrl => 
      dotenv.env['BACKEND_URL'] ?? 'http://localhost:5000';
  
  static String get graphqlEndpoint => '$backendUrl/graphql';
  
  static String get mlInferenceUrl => 
      dotenv.env['ML_INFERENCE_URL'] ?? 'http://localhost:8000';
  
  static String get environment => 
      dotenv.env['ENVIRONMENT'] ?? 'development';
  
  static bool get isProduction => environment == 'production';
  
  /// Initialize dotenv - call in main.dart before runApp
  static Future<void> init() async {
    await dotenv.load(fileName: '.env');
  }
}
