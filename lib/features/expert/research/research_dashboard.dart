import 'package:flutter/material.dart';

import 'package:subterra/data/services/expert_service.dart';
import 'widgets/data_explorer.dart';
import 'widgets/correlation_chart.dart';
import 'widgets/anomaly_table.dart';
import 'widgets/trend_line_chart.dart';
import 'widgets/district_bar_chart.dart';
import 'widgets/research_map.dart';
import 'widgets/api_key_manager.dart';
import 'widgets/research_chat_widget.dart';

/// Research Dashboard - Redesigned with professional UI
class ResearchDashboard extends StatefulWidget {
  const ResearchDashboard({super.key});

  @override
  State<ResearchDashboard> createState() => _ResearchDashboardState();
}

class _ResearchDashboardState extends State<ResearchDashboard> {
  int _selectedIndex = 0;
  String _selectedState = 'Karnataka';
  final ExpertService _expertService = ExpertService();
  bool _isChatOpen = false;

  final List<String> _states = [
    'Karnataka', 'Tamil Nadu', 'Maharashtra', 'Gujarat', 'Rajasthan',
    'Punjab', 'Haryana', 'Andhra Pradesh', 'Telangana', 'Madhya Pradesh',
  ];

  // Professional Teal Theme for Research
  static const _primaryColor = Color(0xFF00695C); // Teal 800
  static const _accentColor = Color(0xFF004D40); // Teal 900

  @override
  Widget build(BuildContext context) {
    final isWide = MediaQuery.of(context).size.width > 800;

    return Scaffold(
      backgroundColor: Colors.grey[50], // Light background for contrast
      floatingActionButton: FloatingActionButton.extended(
        onPressed: () => setState(() => _isChatOpen = !_isChatOpen),
        icon: Icon(_isChatOpen ? Icons.close : Icons.science),
        label: Text(_isChatOpen ? 'Close' : 'Ask AI'),
        backgroundColor: _primaryColor,
        foregroundColor: Colors.white,
      ),
      body: Stack(
        children: [
          Row(
            children: [
              if (isWide) _buildSideNav(),
              Expanded(
                child: Column(
                  children: [
                    // Top Bar
                    _buildTopBar(isWide),
                    
                    // Main Content
                    Expanded(
                      child: _buildPageContent(),
                    ),
                  ],
                ),
              ),
            ],
          ),
          
          // Chat Overlay
          if (_isChatOpen)
            Positioned(
              right: 16,
              bottom: 80,
              width: isWide ? 400 : MediaQuery.of(context).size.width - 32,
              height: 500,
              child: ResearchChatWidget(
                expertService: _expertService,
                dataContext: {'states': [_selectedState], 'totalRecords': 0},
              ),
            ),
        ],
      ),
      bottomNavigationBar: isWide ? null : _buildBottomNav(),
    );
  }

  Widget _buildSideNav() {
    return NavigationRail(
      selectedIndex: _selectedIndex,
      onDestinationSelected: (index) => setState(() => _selectedIndex = index),
      labelType: NavigationRailLabelType.all,
      backgroundColor: Colors.white,
      elevation: 1,
      leading: Padding(
        padding: const EdgeInsets.symmetric(vertical: 24),
        child: Column(
          children: [
            const Icon(Icons.water_drop, color: _primaryColor, size: 32),
            const SizedBox(height: 8),
            Text(
              'SUBTERRA',
              style: Theme.of(context).textTheme.labelSmall?.copyWith(
                fontWeight: FontWeight.bold,
                color: _primaryColor,
                letterSpacing: 1.2,
              ),
            ),
            Text(
              'RESEARCH',
              style: Theme.of(context).textTheme.labelSmall?.copyWith(
                fontSize: 8,
                color: Colors.grey[600],
                letterSpacing: 1.5,
              ),
            ),
          ],
        ),
      ),
      destinations: const [
        NavigationRailDestination(
          icon: Icon(Icons.table_chart_outlined),
          selectedIcon: Icon(Icons.table_chart, color: _primaryColor),
          label: Text('Data'),
        ),
        NavigationRailDestination(
          icon: Icon(Icons.analytics_outlined),
          selectedIcon: Icon(Icons.analytics, color: _primaryColor),
          label: Text('Analytics'),
        ),
        NavigationRailDestination(
          icon: Icon(Icons.warning_amber_outlined),
          selectedIcon: Icon(Icons.warning, color: _primaryColor),
          label: Text('Anomalies'),
        ),
        NavigationRailDestination(
          icon: Icon(Icons.vpn_key_outlined),
          selectedIcon: Icon(Icons.vpn_key, color: _primaryColor),
          label: Text('API Access'),
        ),
      ],
    );
  }

  Widget _buildBottomNav() {
    return NavigationBar(
      selectedIndex: _selectedIndex,
      onDestinationSelected: (index) => setState(() => _selectedIndex = index),
      backgroundColor: Colors.white,
      indicatorColor: _primaryColor.withOpacity(0.1),
      destinations: const [
        NavigationDestination(
          icon: Icon(Icons.table_chart_outlined),
          selectedIcon: Icon(Icons.table_chart, color: _primaryColor),
          label: 'Data',
        ),
        NavigationDestination(
          icon: Icon(Icons.analytics_outlined),
          selectedIcon: Icon(Icons.analytics, color: _primaryColor),
          label: 'Analytics',
        ),
        NavigationDestination(
          icon: Icon(Icons.warning_amber_outlined),
          selectedIcon: Icon(Icons.warning, color: _primaryColor),
          label: 'Anomalies',
        ),
        NavigationDestination(
          icon: Icon(Icons.vpn_key_outlined),
          selectedIcon: Icon(Icons.vpn_key, color: _primaryColor),
          label: 'API',
        ),
      ],
    );
  }

  Widget _buildTopBar(bool isWide) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 16),
      decoration: BoxDecoration(
        color: Colors.white,
        border: Border(
          bottom: BorderSide(color: Colors.grey.shade200),
        ),
      ),
      child: Row(
        children: [
          if (!isWide) ...[
            const Icon(Icons.science, color: _primaryColor),
            const SizedBox(width: 12),
          ],
          Text(
            _getPageTitle(),
            style: Theme.of(context).textTheme.headlineSmall?.copyWith(
              color: Colors.grey[900],
              fontWeight: FontWeight.w600,
            ),
          ),
          const Spacer(),
          
          // State Selector
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 12),
            decoration: BoxDecoration(
              color: Colors.grey[50],
              borderRadius: BorderRadius.circular(8),
              border: Border.all(color: Colors.grey.shade300),
            ),
            child: DropdownButtonHideUnderline(
              child: DropdownButton<String>(
                value: _selectedState,
                icon: const Icon(Icons.arrow_drop_down, color: _primaryColor),
                style: const TextStyle(
                  color: Color(0xFF263238),
                  fontWeight: FontWeight.w600,
                ),
                items: _states.map((state) {
                  return DropdownMenuItem(
                    value: state,
                    child: Text(state),
                  );
                }).toList(),
                onChanged: (value) {
                  if (value != null) {
                    setState(() => _selectedState = value);
                  }
                },
              ),
            ),
          ),
          const SizedBox(width: 16),

          IconButton(
            icon: const Icon(Icons.help_outline),
            onPressed: _showApiDocs,
            tooltip: 'Documentation',
          ),
        ],
      ),
    );
  }

  String _getPageTitle() {
    switch (_selectedIndex) {
      case 0: return 'Data Explorer';
      case 1: return 'Analytics Dashboard';
      case 2: return 'Anomaly Detection';
      case 3: return 'API Management';
      default: return 'Research Portal';
    }
  }

  Widget _buildPageContent() {
    switch (_selectedIndex) {
      case 0:
        return DataExplorer(
          expertService: _expertService,
          stateCode: _selectedState,
        );
      case 1:
        return _buildAnalyticsPage();
      case 2:
        return AnomalyTable(
          expertService: _expertService,
          stateCode: _selectedState,
        );
      case 3:
        return ApiKeyManager(expertService: _expertService);
      default:
        return const Center(child: Text('Select a page'));
    }
  }

  Widget _buildAnalyticsPage() {
    return SingleChildScrollView(
      padding: const EdgeInsets.all(24),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // 1. Key Metrics & Trends
          FutureBuilder<Map<String, dynamic>>(
            key: ValueKey('stats_$_selectedState'),
            future: _expertService.getDataStats(states: [_selectedState]),
            builder: (context, snapshot) {
              if (snapshot.connectionState == ConnectionState.waiting) {
                return const Center(child: CircularProgressIndicator(color: _primaryColor));
              }
              if (snapshot.hasError) {
                return Text('Error: ${snapshot.error}');
              }

              final stats = snapshot.data?['dataStats'] ?? {};
              final trendData = List<Map<String, dynamic>>.from(stats['trendData'] ?? []);
              final districtStats = List<Map<String, dynamic>>.from(stats['districtStats'] ?? []);

              return Column(
                children: [
                  // Key Metrics Cards
                  _buildStatsGrid(stats),
                  const SizedBox(height: 24),

                  // Trend Line Chart
                  _buildChartCard(
                    title: 'Groundwater Trends (30 Days)',
                    icon: Icons.show_chart,
                    child: SizedBox(
                      height: 300,
                      child: TrendLineChart(trendData: trendData),
                    ),
                  ),
                  const SizedBox(height: 24),

                  // District Comparison
                  _buildChartCard(
                    title: 'District-wise Average Levels',
                    icon: Icons.bar_chart,
                    child: SizedBox(
                      height: 300,
                      child: DistrictBarChart(districtStats: districtStats),
                    ),
                  ),
                ],
              );
            },
          ),
          const SizedBox(height: 24),

          // 2. Interactive Map & Anomalies
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // Map (Takes 60% width on wide screens)
              Expanded(
                flex: 3,
                child: FutureBuilder<List<Map<String, dynamic>>>(
                  key: ValueKey('map_$_selectedState'),
                  future: _expertService.getDataset(states: [_selectedState], limit: 500),
                  builder: (context, snapshot) {
                    if (!snapshot.hasData) return const SizedBox();
                    return _buildChartCard(
                      title: 'Station Map',
                      icon: Icons.map,
                      child: SizedBox(
                        height: 400,
                        child: ResearchMap(stations: snapshot.data!),
                      ),
                    );
                  },
                ),
              ),
              const SizedBox(width: 24),

              // Anomalies (Takes 40% width)
              Expanded(
                flex: 2,
                child: Column(
                  children: [
                     _buildChartCard(
                      title: 'Recent Anomalies',
                      icon: Icons.warning_amber,
                      child: SizedBox(
                        height: 400,
                        child: AnomalyTable(
                          expertService: _expertService,
                          stateCode: _selectedState,
                        ),
                      ),
                    ),
                    const SizedBox(height: 24),
                    _buildChartCard(
                      title: 'Correlations',
                      icon: Icons.insights,
                      child: SizedBox(
                        height: 400,
                        child: CorrelationChart(
                          expertService: _expertService,
                          stateCode: _selectedState,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildStatsGrid(Map<String, dynamic> stats) {
    return Row(
      children: [
        _buildStatCard('Total Records', '${stats['totalRecords'] ?? 0}', Icons.list),
        const SizedBox(width: 16),
        _buildStatCard('Stations', '${stats['uniqueStations'] ?? 0}', Icons.location_on),
        const SizedBox(width: 16),
        _buildStatCard('Avg Level', '${stats['levelStats']?['mean'] ?? 0}m', Icons.water_drop),
        const SizedBox(width: 16),
        _buildStatCard('Districts', '${stats['districtStats']?.length ?? 0}', Icons.map),
      ],
    );
  }

  Widget _buildStatCard(String label, String value, IconData icon) {
    return Expanded(
      child: Container(
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: Colors.grey.shade200),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Icon(icon, color: _primaryColor, size: 20),
            const SizedBox(height: 8),
            Text(value, style: const TextStyle(fontSize: 24, fontWeight: FontWeight.bold)),
            Text(label, style: TextStyle(color: Colors.grey.shade600, fontSize: 12)),
          ],
        ),
      ),
    );
  }

  Widget _buildChartCard({required String title, required IconData icon, required Widget child}) {
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: Colors.grey.shade200),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(icon, color: _primaryColor, size: 20),
              const SizedBox(width: 8),
              Text(title, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w600)),
            ],
          ),
          const SizedBox(height: 20),
          child,
        ],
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
          TextButton(
            onPressed: () => Navigator.pop(context), 
            child: const Text('Close', style: TextStyle(color: _primaryColor)),
          ),
        ],
      ),
    );
  }
}


