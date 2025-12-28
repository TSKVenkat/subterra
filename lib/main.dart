import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_screenutil/flutter_screenutil.dart';
import 'package:hive_flutter/hive_flutter.dart';
import 'app/app.dart';
import 'core/constants/app_constants.dart';

void main() async {
  WidgetsFlutterBinding.ensureInitialized();
  
  // Initialize Hive for offline storage
  await Hive.initFlutter();
  await Hive.openBox(AppConstants.cacheBoxName);
  await Hive.openBox(AppConstants.settingsBoxName);
  
  // TODO: Initialize Firebase when google-services.json is added
  // await Firebase.initializeApp();
  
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
