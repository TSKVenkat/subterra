import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../data/providers/water_providers.dart';
import '../services/graphql_client.dart';

/// FCM Service for handling push notifications
class FCMService {
  static final FCMService _instance = FCMService._internal();
  factory FCMService() => _instance;
  FCMService._internal();

  final FirebaseMessaging _messaging = FirebaseMessaging.instance;
  
  /// Initialize FCM and request permissions
  Future<void> initialize(WidgetRef ref) async {
    // Request permission
    final settings = await _messaging.requestPermission(
      alert: true,
      badge: true,
      sound: true,
    );
    
    if (settings.authorizationStatus == AuthorizationStatus.authorized) {
      // Get FCM token
      final token = await _messaging.getToken();
      if (token != null) {
        await _saveTokenToServer(ref, token);
      }
      
      // Listen for token refresh
      _messaging.onTokenRefresh.listen((newToken) {
        _saveTokenToServer(ref, newToken);
      });
      
      // Configure message handlers
      FirebaseMessaging.onMessage.listen(_handleForegroundMessage);
      FirebaseMessaging.onMessageOpenedApp.listen(_handleMessageOpenedApp);
    }
  }
  
  /// Save FCM token to backend
  Future<void> _saveTokenToServer(WidgetRef ref, String token) async {
    try {
      final client = ref.read(graphqlClientProvider);
      final userId = ref.read(userIdProvider);
      
      await client.mutate(
        mutation: '''
          mutation UpdateFCMToken(\$userId: ID!, \$token: String!) {
            updateFCMToken(userId: \$userId, token: \$token)
          }
        ''',
        variables: {'userId': userId, 'token': token},
      );
    } catch (e) {
      // Silently fail - token will be saved on next app launch
    }
  }
  
  /// Handle foreground messages
  void _handleForegroundMessage(RemoteMessage message) {
    // Show local notification or update UI
    print('Foreground message: ${message.notification?.title}');
  }
  
  /// Handle when app is opened from notification
  void _handleMessageOpenedApp(RemoteMessage message) {
    // Navigate to appropriate screen based on message data
    print('Message opened app: ${message.data}');
  }
  
  /// Get current FCM token
  Future<String?> getToken() async {
    return await _messaging.getToken();
  }
}

/// Provider for FCM service
final fcmServiceProvider = Provider<FCMService>((ref) => FCMService());
