// This is a basic Flutter widget test for Subterra app.

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'package:subterra/main.dart';

void main() {
  testWidgets('App starts and shows home screen', (WidgetTester tester) async {
    // Build our app and trigger a frame.
    await tester.pumpWidget(
      const ProviderScope(
        child: SubterraApp(),
      ),
    );

    // Verify app starts (may need to wait for initialization)
    await tester.pump();
    
    // Check that a basic widget exists (navigation bar)
    expect(find.byType(NavigationBar), findsOneWidget);
  });
}
