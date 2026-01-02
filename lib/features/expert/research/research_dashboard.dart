import 'package:flutter/material.dart';

import 'package:subterra/data/services/expert_service.dart';
import 'widgets/data_explorer.dart';
import 'widgets/correlation_chart.dart';
import 'widgets/anomaly_table.dart';
import 'widgets/api_key_manager.dart';
import 'widgets/research_chat_widget.dart';

/// Research Dashboard - Mobile-first responsive design
class ResearchDashboard extends StatefulWidget {
  const ResearchDashboard({super.key});

  @override
  State<ResearchDashboard> createState() => _ResearchDashboardState();
}

class _ResearchDashboardState extends State<ResearchDashboard> {
  int _selectedIndex = 0;
  final ExpertService _expertService = ExpertService();
  bool _isChatOpen = false;

  @override
  Widget build(BuildContext context) {
    final isWide = MediaQuery.of(context).size.width > 600;

    return Scaffold(
      appBar: AppBar(
        title: Text(_getPageTitle()),
        backgroundColor: const Color(0xFF6A0DAD),
        foregroundColor: Colors.white,
        actions: [
          IconButton(
            icon: const Icon(Icons.help_outline),
            onPressed: _showApiDocs,
          ),
        ],
      ),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: () => setState(() => _isChatOpen = !_isChatOpen),
        icon: Icon(_isChatOpen ? Icons.close : Icons.science),
        label: Text(_isChatOpen ? 'Close' : 'Ask AI'),
        backgroundColor: const Color(0xFF6A0DAD),
      ),
      body: Stack(
        children: [
          _buildPageContent(),
          if (_isChatOpen)
            Positioned(
              right: 16,
              bottom: 80,
              width: MediaQuery.of(context).size.width > 600 ? 400 : MediaQuery.of(context).size.width - 32,
              height: 500,
              child: ResearchChatWidget(
                expertService: _expertService,
                dataContext: {'states': [], 'totalRecords': 0},
              ),
            ),
        ],
      ),
      bottomNavigationBar: isWide ? null : NavigationBar(
        selectedIndex: _selectedIndex,
        onDestinationSelected: (index) => setState(() => _selectedIndex = index),
        destinations: const [
          NavigationDestination(
            icon: Icon(Icons.table_chart_outlined),
            selectedIcon: Icon(Icons.table_chart),
            label: 'Data',
          ),
          NavigationDestination(
            icon: Icon(Icons.analytics_outlined),
            selectedIcon: Icon(Icons.analytics),
            label: 'Analytics',
          ),
          NavigationDestination(
            icon: Icon(Icons.warning_outlined),
            selectedIcon: Icon(Icons.warning),
            label: 'Anomalies',
          ),
          NavigationDestination(
            icon: Icon(Icons.key_outlined),
            selectedIcon: Icon(Icons.key),
            label: 'API',
          ),
        ],
      ),
      drawer: isWide ? Drawer(
        child: ListView(
          children: [
            DrawerHeader(
              decoration: const BoxDecoration(color: Color(0xFF6A0DAD)),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisAlignment: MainAxisAlignment.end,
                children: [
                  const Icon(Icons.science, color: Colors.white, size: 40),
                  const SizedBox(height: 8),
                  Text('Research Portal',
                      style: Theme.of(context).textTheme.titleLarge?.copyWith(color: Colors.white)),
                ],
              ),
            ),
            _buildDrawerItem(0, Icons.table_chart, 'Data Explorer'),
            _buildDrawerItem(1, Icons.analytics, 'Analytics'),
            _buildDrawerItem(2, Icons.warning, 'Anomalies'),
            _buildDrawerItem(3, Icons.key, 'API Access'),
          ],
        ),
      ) : null,
    );
  }

  Widget _buildDrawerItem(int index, IconData icon, String title) {
    final isSelected = _selectedIndex == index;
    return ListTile(
      leading: Icon(icon, color: isSelected ? const Color(0xFF6A0DAD) : null),
      title: Text(title),
      selected: isSelected,
      onTap: () {
        setState(() => _selectedIndex = index);
        Navigator.pop(context);
      },
    );
  }

  String _getPageTitle() {
    switch (_selectedIndex) {
      case 0: return 'Data Explorer';
      case 1: return 'Analytics';
      case 2: return 'Anomalies';
      case 3: return 'API Access';
      default: return 'Research';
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
    final isWide = MediaQuery.of(context).size.width > 900;
    
    return SingleChildScrollView(
      padding: const EdgeInsets.all(16),
      child: isWide
          ? Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Expanded(child: _buildDataStatsCard()),
                const SizedBox(width: 16),
                Expanded(flex: 2, child: CorrelationChart(expertService: _expertService)),
              ],
            )
          : Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                _buildDataStatsCard(),
                const SizedBox(height: 16),
                CorrelationChart(expertService: _expertService),
              ],
            ),
    );
  }

  Widget _buildDataStatsCard() {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: FutureBuilder<Map<String, dynamic>>(
          future: _expertService.getDataStats(),
          builder: (context, snapshot) {
            if (snapshot.connectionState == ConnectionState.waiting) {
              return const Center(
                child: Padding(
                  padding: EdgeInsets.all(32),
                  child: CircularProgressIndicator(),
                ),
              );
            }

            if (snapshot.hasError) {
              return Padding(
                padding: const EdgeInsets.all(16),
                child: Text('Error: ${snapshot.error}', style: TextStyle(color: Colors.red.shade700)),
              );
            }

            final stats = snapshot.data?['dataStats'] ?? {};

            return Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: [
                Text('Dataset Overview', style: Theme.of(context).textTheme.titleMedium),
                const SizedBox(height: 16),
                _StatRow(label: 'Total Records', value: '${stats['totalRecords'] ?? 0}', icon: Icons.data_array),
                const Divider(height: 24),
                _StatRow(label: 'Unique Stations', value: '${stats['uniqueStations'] ?? 0}', icon: Icons.location_on),
                const Divider(height: 24),
                _StatRow(label: 'States Covered', value: '${stats['uniqueStates'] ?? 0}', icon: Icons.map),
                if (stats['levelStats'] != null) ...[
                  const Divider(height: 24),
                  _StatRow(
                    label: 'Mean Level',
                    value: '${(stats['levelStats']['mean'] ?? 0).toStringAsFixed(2)}m',
                    icon: Icons.trending_flat,
                  ),
                ],
              ],
            );
          },
        ),
      ),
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
              Text('GET /readings/:code'),
              Text('GET /predictions/:code'),
              Text('POST /export'),
              SizedBox(height: 16),
              Text('Include your API key in the x-api-key header.'),
            ],
          ),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(context), child: const Text('Close')),
        ],
      ),
    );
  }
}

class _StatRow extends StatelessWidget {
  final String label;
  final String value;
  final IconData icon;

  const _StatRow({required this.label, required this.value, required this.icon});

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        Icon(icon, size: 18, color: Colors.grey),
        const SizedBox(width: 8),
        Text(label),
        const Spacer(),
        Text(value, style: const TextStyle(fontWeight: FontWeight.bold)),
      ],
    );
  }
}
