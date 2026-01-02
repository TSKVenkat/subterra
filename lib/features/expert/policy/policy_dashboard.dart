import 'package:flutter/material.dart';

import 'package:subterra/data/services/expert_service.dart';
import 'widgets/heatmap_view.dart';
import 'widgets/scenario_simulator.dart';
import 'widgets/region_stats_card.dart';
import 'widgets/district_ranking.dart';
import 'widgets/bulk_alert_panel.dart';
import 'widgets/user_reports_view.dart';
import 'widgets/policy_chat_widget.dart';

/// Policy Maker Dashboard - Main screen for government officials
class PolicyDashboard extends StatefulWidget {
  const PolicyDashboard({super.key});

  @override
  State<PolicyDashboard> createState() => _PolicyDashboardState();
}

class _PolicyDashboardState extends State<PolicyDashboard> {
  int _selectedIndex = 0;
  String _selectedState = 'Karnataka';
  final ExpertService _expertService = ExpertService();
  bool _isChatOpen = false;

  final List<String> _states = [
    'Karnataka',
    'Tamil Nadu',
    'Maharashtra',
    'Gujarat',
    'Rajasthan',
    'Punjab',
    'Haryana',
    'Andhra Pradesh',
    'Telangana',
    'Madhya Pradesh',
  ];

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      floatingActionButton: FloatingActionButton.extended(
        onPressed: () => setState(() => _isChatOpen = !_isChatOpen),
        icon: Icon(_isChatOpen ? Icons.close : Icons.smart_toy),
        label: Text(_isChatOpen ? 'Close' : 'Ask AI'),
        backgroundColor: Theme.of(context).colorScheme.primary,
      ),
      body: Stack(
        children: [
          Row(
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
                      const Icon(Icons.water_drop, color: Color(0xFF0077B6), size: 32),
                      const SizedBox(height: 8),
                      Text(
                        'SUBTERRA',
                        style: Theme.of(context).textTheme.labelSmall?.copyWith(
                          fontWeight: FontWeight.bold,
                          color: const Color(0xFF0077B6),
                        ),
                      ),
                    ],
                  ),
                ),
                destinations: const [
                  NavigationRailDestination(
                    icon: Icon(Icons.map_outlined),
                    selectedIcon: Icon(Icons.map),
                    label: Text('Heatmap'),
                  ),
                  NavigationRailDestination(
                    icon: Icon(Icons.science_outlined),
                    selectedIcon: Icon(Icons.science),
                    label: Text('Simulator'),
                  ),
                  NavigationRailDestination(
                    icon: Icon(Icons.warning_outlined),
                    selectedIcon: Icon(Icons.warning),
                    label: Text('Alerts'),
                  ),
                  NavigationRailDestination(
                    icon: Icon(Icons.assignment_outlined),
                    selectedIcon: Icon(Icons.assignment),
                    label: Text('User Reports'),
                  ),
                  NavigationRailDestination(
                    icon: Icon(Icons.description_outlined),
                    selectedIcon: Icon(Icons.description),
                    label: Text('Policy Briefs'),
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
                          // State Selector
                          DropdownButton<String>(
                            value: _selectedState,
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
                          const SizedBox(width: 16),
                          IconButton(
                            icon: const Icon(Icons.notifications_outlined),
                            onPressed: () {},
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
          // Chat Overlay
          if (_isChatOpen)
            Positioned(
              right: 16,
              bottom: 80,
              width: 400,
              height: 500,
              child: PolicyChatWidget(
                regionCode: _selectedState,
                expertService: _expertService,
              ),
            ),
        ],
      ),
    );
  }

  String _getPageTitle() {
    switch (_selectedIndex) {
      case 0:
        return 'Risk Heatmap';
      case 1:
        return 'Scenario Simulator';
      case 2:
        return 'Bulk Alerts';
      case 3:
        return 'User Reports';
      case 4:
        return 'Policy Briefs';
      default:
        return 'Dashboard';
    }
  }

  Widget _buildPageContent() {
    switch (_selectedIndex) {
      case 0:
        return _buildHeatmapPage();
      case 1:
        return ScenarioSimulator(
          regionCode: _selectedState,
          expertService: _expertService,
        );
      case 2:
        return BulkAlertPanel(
          regionCode: _selectedState,
          expertService: _expertService,
        );
      case 3:
        return UserReportsView(
          stateCode: _selectedState,
        );
      case 4:
        return _buildReportsPage();
      default:
        return const Center(child: Text('Select a page'));
    }
  }

  Widget _buildHeatmapPage() {
    return Row(
      children: [
        // Stats Panel
        SizedBox(
          width: 320,
          child: Card(
            margin: const EdgeInsets.all(16),
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  RegionStatsCard(
                    stateCode: _selectedState,
                    expertService: _expertService,
                  ),
                  const SizedBox(height: 16),
                  const Divider(),
                  const SizedBox(height: 16),
                  Expanded(
                    child: DistrictRanking(
                      stateCode: _selectedState,
                      expertService: _expertService,
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
        // Map
        Expanded(
          child: Card(
            margin: const EdgeInsets.all(16),
            child: HeatmapView(
              stateCode: _selectedState,
              expertService: _expertService,
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildReportsPage() {
    return Padding(
      padding: const EdgeInsets.all(24),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Card(
            child: Padding(
              padding: const EdgeInsets.all(24),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Generate Policy Brief',
                    style: Theme.of(context).textTheme.titleLarge,
                  ),
                  const SizedBox(height: 8),
                  Text(
                    'Generate an AI-powered policy brief for $_selectedState with current statistics, risk assessment, and recommendations.',
                    style: Theme.of(context).textTheme.bodyMedium,
                  ),
                  const SizedBox(height: 16),
                  ElevatedButton.icon(
                    onPressed: _generatePolicyBrief,
                    icon: const Icon(Icons.description),
                    label: const Text('Generate PDF Report'),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 24),
          Text(
            'Export Data',
            style: Theme.of(context).textTheme.titleMedium,
          ),
          const SizedBox(height: 16),
          Wrap(
            spacing: 16,
            runSpacing: 16,
            children: [
              OutlinedButton.icon(
                onPressed: () => _exportData('cgwb'),
                icon: const Icon(Icons.table_chart),
                label: const Text('CGWB Format (CSV)'),
              ),
              OutlinedButton.icon(
                onPressed: () => _exportData('jalshakti'),
                icon: const Icon(Icons.code),
                label: const Text('Jal Shakti Format (JSON)'),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Future<void> _generatePolicyBrief() async {
    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(content: Text('Generating policy brief...')),
    );
    // Implementation would call expertService.generatePolicyBrief
  }

  void _exportData(String format) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text('Exporting data in $format format...')),
    );
  }
}
