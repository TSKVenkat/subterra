import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../data/providers/role_provider.dart';
import '../../core/constants/app_constants.dart';

import 'policy/policy_dashboard.dart';
import 'research/research_dashboard.dart';

/// Expert Mode Router - Routes users based on their selected role
class ExpertRouter extends ConsumerWidget {
  const ExpertRouter({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final role = ref.watch(userRoleProvider);
    
    // Policy Maker = admin role
    if (role == UserRole.admin) {
      return const PolicyDashboard();
    }
    
    // Technical User = officer role (researcher)
    if (role == UserRole.officer) {
      return const ResearchDashboard();
    }
    
    // Other users - show info about how to access
    return const _AccessInfoScreen();
  }
}

class _AccessInfoScreen extends StatelessWidget {
  const _AccessInfoScreen();

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Expert Mode'),
      ),
      body: Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              const Icon(Icons.info_outline, size: 64, color: Colors.blue),
              const SizedBox(height: 24),
              Text(
                'Expert Mode Access',
                style: Theme.of(context).textTheme.headlineSmall,
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: 16),
              const Text(
                'To access Expert Mode features, please select your role in Profile settings:',
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: 24),
              const Card(
                child: Padding(
                  padding: EdgeInsets.all(16),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Row(
                        children: [
                          Icon(Icons.policy, color: Colors.indigo),
                          SizedBox(width: 8),
                          Expanded(
                            child: Text(
                              'Policy Maker',
                              style: TextStyle(fontWeight: FontWeight.bold),
                            ),
                          ),
                        ],
                      ),
                      Padding(
                        padding: EdgeInsets.only(left: 32),
                        child: Text(
                          'Risk heatmaps, what-if scenarios, bulk alerts',
                          style: TextStyle(fontSize: 12),
                        ),
                      ),
                      SizedBox(height: 16),
                      Row(
                        children: [
                          Icon(Icons.science, color: Colors.purple),
                          SizedBox(width: 8),
                          Expanded(
                            child: Text(
                              'Technical User',
                              style: TextStyle(fontWeight: FontWeight.bold),
                            ),
                          ),
                        ],
                      ),
                      Padding(
                        padding: EdgeInsets.only(left: 32),
                        child: Text(
                          'Data exports, analytics, API access',
                          style: TextStyle(fontSize: 12),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 24),
              ElevatedButton.icon(
                onPressed: () => Navigator.of(context).pop(),
                icon: const Icon(Icons.settings),
                label: const Text('Go to Profile'),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

