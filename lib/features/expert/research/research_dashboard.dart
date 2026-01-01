import 'package:flutter/material.dart';

import 'package:subterra/data/services/expert_service.dart';
import 'widgets/data_explorer.dart';
import 'widgets/correlation_chart.dart';
import 'widgets/anomaly_table.dart';
import 'widgets/api_key_manager.dart';

/// Research Dashboard - Main screen for researchers
class ResearchDashboard extends StatefulWidget {
  const ResearchDashboard({super.key});

  @override
  State<ResearchDashboard> createState() => _ResearchDashboardState();
}

class _ResearchDashboardState extends State<ResearchDashboard> {
  int _selectedIndex = 0;
  final ExpertService _expertService = ExpertService();

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: Row(
        children: [
          // Side Navigation
          NavigationRail(
            selectedIndex: _selectedIndex,
            onDestinationSelected: (index) {
              setState(() => _selectedIndex = index);
            },
            labelType: NavigationRailLabelType.all,
            leading: Padding(
              padding: const EdgeInsets.symmetric(vertical: 16),
              child: Column(
                children: [
                  const Icon(Icons.science, color: Color(0xFF6A0DAD), size: 32),
                  const SizedBox(height: 8),
                  Text(
                    'RESEARCH',
                    style: Theme.of(context).textTheme.labelSmall?.copyWith(
                      fontWeight: FontWeight.bold,
                      color: const Color(0xFF6A0DAD),
                    ),
                  ),
                ],
              ),
            ),
            destinations: const [
              NavigationRailDestination(
                icon: Icon(Icons.table_chart_outlined),
                selectedIcon: Icon(Icons.table_chart),
                label: Text('Data'),
              ),
              NavigationRailDestination(
                icon: Icon(Icons.analytics_outlined),
                selectedIcon: Icon(Icons.analytics),
                label: Text('Analytics'),
              ),
              NavigationRailDestination(
                icon: Icon(Icons.warning_outlined),
                selectedIcon: Icon(Icons.warning),
                label: Text('Anomalies'),
              ),
              NavigationRailDestination(
                icon: Icon(Icons.key_outlined),
                selectedIcon: Icon(Icons.key),
                label: Text('API'),
              ),
            ],
          ),
          const VerticalDivider(thickness: 1, width: 1),

          // Main Content
          Expanded(
            child: Column(
              children: [
                // App Bar
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 16),
                  decoration: BoxDecoration(
                    color: Theme.of(context).colorScheme.surface,
                    border: Border(
                      bottom: BorderSide(
                        color: Theme.of(context).dividerColor,
                      ),
                    ),
                  ),
                  child: Row(
                    children: [
                      Text(
                        _getPageTitle(),
                        style: Theme.of(context).textTheme.headlineSmall,
                      ),
                      const Spacer(),
                      IconButton(
                        icon: const Icon(Icons.help_outline),
                        onPressed: _showApiDocs,
                      ),
                      IconButton(
                        icon: const Icon(Icons.account_circle_outlined),
                        onPressed: () {},
                      ),
                    ],
                  ),
                ),

                // Page Content
                Expanded(
                  child: _buildPageContent(),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  String _getPageTitle() {
    switch (_selectedIndex) {
      case 0:
        return 'Data Explorer';
      case 1:
        return 'Statistical Analytics';
      case 2:
        return 'Anomaly Detection';
      case 3:
        return 'API Access';
      default:
        return 'Research Dashboard';
    }
  }

  Widget _buildPageContent() {
    switch (_selectedIndex) {
      case 0:
        return DataExplorer(expertService: _expertService);
      case 1:
        return _buildAnalyticsPage();
      case 2:
        return AnomalyTable(expertService: _expertService);
      case 3:
        return ApiKeyManager(expertService: _expertService);
      default:
        return const Center(child: Text('Select a page'));
    }
  }

  Widget _buildAnalyticsPage() {
    return Padding(
      padding: const EdgeInsets.all(24),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Stats Overview
          Expanded(
            flex: 1,
            child: Card(
              child: Padding(
                padding: const EdgeInsets.all(24),
                child: _buildDataStatsCard(),
              ),
            ),
          ),
          const SizedBox(width: 24),
          // Correlations
          Expanded(
            flex: 2,
            child: Card(
              child: Padding(
                padding: const EdgeInsets.all(24),
                child: CorrelationChart(expertService: _expertService),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildDataStatsCard() {
    return FutureBuilder<Map<String, dynamic>>(
      future: _expertService.getDataStats(),
      builder: (context, snapshot) {
        if (snapshot.connectionState == ConnectionState.waiting) {
          return const Center(child: CircularProgressIndicator());
        }

        if (snapshot.hasError) {
          return Center(child: Text('Error: ${snapshot.error}'));
        }

        final stats = snapshot.data?['dataStats'] ?? {};

        return Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'Dataset Overview',
              style: Theme.of(context).textTheme.titleLarge,
            ),
            const SizedBox(height: 24),
            _StatRow(
              label: 'Total Records',
              value: '${stats['totalRecords'] ?? 0}',
              icon: Icons.data_array,
            ),
            const Divider(),
            _StatRow(
              label: 'Unique Stations',
              value: '${stats['uniqueStations'] ?? 0}',
              icon: Icons.location_on,
            ),
            const Divider(),
            _StatRow(
              label: 'States Covered',
              value: '${stats['uniqueStates'] ?? 0}',
              icon: Icons.map,
            ),
            const Divider(),
            if (stats['levelStats'] != null) ...[
              _StatRow(
                label: 'Mean Level',
                value: '${(stats['levelStats']['mean'] ?? 0).toStringAsFixed(2)}m',
                icon: Icons.trending_flat,
              ),
              const Divider(),
              _StatRow(
                label: 'Std Deviation',
                value: '${(stats['levelStats']['std'] ?? 0).toStringAsFixed(2)}',
                icon: Icons.show_chart,
              ),
            ],
          ],
        );
      },
    );
  }

  void _showApiDocs() {
    showDialog(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('API Documentation'),
        content: const SingleChildScrollView(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: [
              Text('Base URL: /api/v1', style: TextStyle(fontFamily: 'monospace')),
              SizedBox(height: 16),
              Text('Endpoints:', style: TextStyle(fontWeight: FontWeight.bold)),
              Text('GET /stations'),
              Text('GET /readings/:stationCode'),
              Text('GET /predictions/:stationCode'),
              Text('POST /export'),
              Text('GET /analytics/correlations'),
              Text('GET /analytics/anomalies'),
              SizedBox(height: 16),
              Text('Include your API key in the x-api-key header.'),
            ],
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: const Text('Close'),
          ),
        ],
      ),
    );
  }
}

class _StatRow extends StatelessWidget {
  final String label;
  final String value;
  final IconData icon;

  const _StatRow({
    required this.label,
    required this.value,
    required this.icon,
  });

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 12),
      child: Row(
        children: [
          Icon(icon, size: 20, color: Colors.grey),
          const SizedBox(width: 12),
          Text(label, style: Theme.of(context).textTheme.bodyMedium),
          const Spacer(),
          Text(
            value,
            style: Theme.of(context).textTheme.titleMedium?.copyWith(
              fontWeight: FontWeight.bold,
            ),
          ),
        ],
      ),
    );
  }
}
