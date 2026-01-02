import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:hive_flutter/hive_flutter.dart';
import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:graphql_flutter/graphql_flutter.dart';
import 'firebase_options.dart';
import 'app/app.dart';
import 'core/constants/app_constants.dart';
import 'core/config/env_config.dart';
import 'data/services/auth_service.dart';
import 'data/services/location_service.dart';
import 'data/models/water_models.dart';
import 'data/providers/role_provider.dart';
import 'features/station/station_details_screen.dart';
import 'features/onboarding/splash_screen.dart';

void main() async {
  WidgetsFlutterBinding.ensureInitialized();
  
  // Step 0: Load environment variables (with fallback)
  try {
    await EnvConfig.init();
    debugPrint('✅ Environment loaded');
  } catch (e) {
    debugPrint('⚠️ Failed to load .env file: $e (using defaults)');
  }
  
  // Step 1: Initialize Firebase
  await Firebase.initializeApp(
    options: DefaultFirebaseOptions.currentPlatform,
  );
  
  // Step 2: Initialize Hive for offline storage
  await Hive.initFlutter();
  await initHiveForFlutter();
  await Hive.openBox(AppConstants.cacheBoxName);
  await Hive.openBox(AppConstants.settingsBoxName);
  
  // Step 3: Anonymous auth (silent, no UI)
  await _ensureAuthenticated();
  
  runApp(
    const ProviderScope(
      child: SubterraApp(),
    ),
  );
}

/// Ensure user is authenticated (anonymous if not signed in)
Future<void> _ensureAuthenticated() async {
  final auth = FirebaseAuth.instance;
  if (auth.currentUser == null) {
    try {
      await auth.signInAnonymously();
      debugPrint('✅ Signed in anonymously');
    } catch (e) {
      debugPrint('⚠️ Anonymous auth failed: $e (continuing as guest)');
    }
  } else {
    debugPrint('✅ User already signed in: ${auth.currentUser!.uid}');
  }
}

class SubterraApp extends ConsumerStatefulWidget {
  const SubterraApp({super.key});

  @override
  ConsumerState<SubterraApp> createState() => _SubterraAppState();
}

class _SubterraAppState extends ConsumerState<SubterraApp> {
  bool _locationRequested = false;

  @override
  void initState() {
    super.initState();
    // Request location permission after first frame
    WidgetsBinding.instance.addPostFrameCallback((_) {
      _requestLocationPermission();
    });
  }

  Future<void> _requestLocationPermission() async {
    if (_locationRequested) return;
    _locationRequested = true;
    
    final locationNotifier = ref.read(locationProvider.notifier);
    await locationNotifier.checkAndRequestPermission();
    
    // Try to get current position (non-blocking)
    locationNotifier.getCurrentPosition();
  }

  @override
  Widget build(BuildContext context) {
    return ScreenUtilInit(
      designSize: const Size(375, 812),
      minTextAdapt: true,
      splitScreenMode: true,
      builder: (context, child) {
        return MaterialApp(
          title: 'Subterra',
          debugShowCheckedModeBanner: false,
          theme: AppThemes.lightTheme,
          darkTheme: AppThemes.darkTheme,
          themeMode: ThemeMode.system,
          home: const SplashScreen(),
          onGenerateRoute: (settings) {
            if (settings.name == '/station') {
              final station = settings.arguments as Station;
              return MaterialPageRoute(
                builder: (context) => StationDetailsScreen(station: station),
              );
            }
            return null;
          },
        );
      },
    );
  }
}
