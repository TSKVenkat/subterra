import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:hive_flutter/hive_flutter.dart';
import 'package:firebase_core/firebase_core.dart';
import 'package:graphql_flutter/graphql_flutter.dart';
import 'firebase_options.dart';
import 'app/app.dart';
import 'core/constants/app_constants.dart';

void main() async {
  WidgetsFlutterBinding.ensureInitialized();
  
  // Initialize Firebase
  await Firebase.initializeApp(
    options: DefaultFirebaseOptions.currentPlatform,
  );
  
  // Initialize Hive for offline storage
  await Hive.initFlutter();
  
  // Initialize GraphQL Hive store (must be after Hive.initFlutter)
  await initHiveForFlutter();
  
  // Open app-specific boxes
  await Hive.openBox(AppConstants.cacheBoxName);
  await Hive.openBox(AppConstants.settingsBoxName);
  
  runApp(
    const ProviderScope(
      child: SubterraApp(),
    ),
  );
}


class SubterraApp extends ConsumerWidget {
  const SubterraApp({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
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
          home: const MainNavigationScreen(),
        );
      },
    );
  }
}
