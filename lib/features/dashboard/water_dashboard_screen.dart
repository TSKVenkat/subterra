import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/theme/app_themes.dart';

/// Multi-source water dashboard with tabs for Groundwater, Reservoirs, and Rivers
class WaterDashboardScreen extends ConsumerStatefulWidget {
  const WaterDashboardScreen({super.key});

  @override
  ConsumerState<WaterDashboardScreen> createState() => _WaterDashboardScreenState();
}

class _WaterDashboardScreenState extends ConsumerState<WaterDashboardScreen>
    with SingleTickerProviderStateMixin {
  late TabController _tabController;
  
  final List<WaterSource> _sources = [
    WaterSource(
      id: 'groundwater',
      name: 'Groundwater',
      icon: Icons.water_drop,
      color: const Color(0xFF2196F3),
      description: 'DWLR well stations',
    ),
    WaterSource(
      id: 'reservoir',
      name: 'Reservoirs',
      icon: Icons.water,
      color: const Color(0xFF4CAF50),
      description: 'Dam storage levels',
    ),
    WaterSource(
      id: 'river',
      name: 'Rivers',
      icon: Icons.waves,
      color: const Color(0xFF00BCD4),
      description: 'River water levels',
    ),
  ];

  @override
  void initState() {
    super.initState();
    _tabController = TabController(length: _sources.length, vsync: this);
  }

  @override
  void dispose() {
    _tabController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    return Scaffold(
      appBar: AppBar(
        title: const Text('Water Dashboard'),
        bottom: TabBar(
          controller: _tabController,
          indicatorColor: AppColors.primary,
          labelColor: AppColors.primary,
          unselectedLabelColor: AppColors.textSecondary,
          tabs: _sources.map((source) => Tab(
            icon: Icon(source.icon, size: 20),
            text: source.name,
          )).toList(),
        ),
      ),
      body: TabBarView(
        controller: _tabController,
        children: _sources.map((source) => _SourceTabContent(source: source)).toList(),
      ),
    );
  }
}

class _SourceTabContent extends StatelessWidget {
  final WaterSource source;

  const _SourceTabContent({required this.source});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    return SingleChildScrollView(
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Header card
          Container(
            width: double.infinity,
            padding: const EdgeInsets.all(20),
            decoration: BoxDecoration(
              gradient: LinearGradient(
                colors: [source.color, source.color.withOpacity(0.7)],
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
              ),
              borderRadius: BorderRadius.circular(16),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Icon(source.icon, color: Colors.white, size: 32),
                    const SizedBox(width: 12),
                    Text(
                      source.name,
                      style: theme.textTheme.headlineSmall?.copyWith(
                        color: Colors.white,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 8),
                Text(
                  source.description,
                  style: theme.textTheme.bodyMedium?.copyWith(
                    color: Colors.white.withOpacity(0.9),
                  ),
                ),
                const SizedBox(height: 16),
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceAround,
                  children: [
                    _StatItem(label: 'Stations', value: '--', color: Colors.white),
                    _StatItem(label: 'Synced', value: '7 days', color: Colors.white),
                    _StatItem(label: 'Status', value: 'Active', color: Colors.white),
                  ],
                ),
              ],
            ),
          ),
          
          const SizedBox(height: 24),
          
          // Recent readings section
          Text(
            'Recent Readings',
            style: theme.textTheme.titleMedium?.copyWith(
              fontWeight: FontWeight.w600,
            ),
          ),
          const SizedBox(height: 12),
          
          // Placeholder for readings list
          Container(
            height: 200,
            decoration: BoxDecoration(
              color: theme.colorScheme.surfaceContainerHighest,
              borderRadius: BorderRadius.circular(12),
            ),
            child: Center(
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Icon(source.icon, size: 48, color: source.color.withOpacity(0.5)),
                  const SizedBox(height: 12),
                  Text(
                    'Loading ${source.name.toLowerCase()} data...',
                    style: theme.textTheme.bodyMedium?.copyWith(
                      color: AppColors.textSecondary,
                    ),
                  ),
                  const SizedBox(height: 8),
                  const SizedBox(
                    width: 20,
                    height: 20,
                    child: CircularProgressIndicator(strokeWidth: 2),
                  ),
                ],
              ),
            ),
          ),
          
          const SizedBox(height: 24),
          
          // Quick actions
          Text(
            'Actions',
            style: theme.textTheme.titleMedium?.copyWith(
              fontWeight: FontWeight.w600,
            ),
          ),
          const SizedBox(height: 12),
          
          Row(
            children: [
              Expanded(
                child: _ActionCard(
                  icon: Icons.refresh,
                  label: 'Sync Now',
                  color: source.color,
                  onTap: () {
                    ScaffoldMessenger.of(context).showSnackBar(
                      SnackBar(content: Text('Syncing ${source.name}...')),
                    );
                  },
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: _ActionCard(
                  icon: Icons.map,
                  label: 'View Map',
                  color: source.color,
                  onTap: () {
                    // Navigate to map
                  },
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: _ActionCard(
                  icon: Icons.download,
                  label: 'Export',
                  color: source.color,
                  onTap: () {
                    ScaffoldMessenger.of(context).showSnackBar(
                      const SnackBar(content: Text('Export coming soon')),
                    );
                  },
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _StatItem extends StatelessWidget {
  final String label;
  final String value;
  final Color color;

  const _StatItem({
    required this.label,
    required this.value,
    required this.color,
  });

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Text(
          value,
          style: TextStyle(
            color: color,
            fontSize: 20,
            fontWeight: FontWeight.bold,
          ),
        ),
        Text(
          label,
          style: TextStyle(
            color: color.withOpacity(0.8),
            fontSize: 12,
          ),
        ),
      ],
    );
  }
}

class _ActionCard extends StatelessWidget {
  final IconData icon;
  final String label;
  final Color color;
  final VoidCallback onTap;

  const _ActionCard({
    required this.icon,
    required this.label,
    required this.color,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(12),
      child: Container(
        padding: const EdgeInsets.symmetric(vertical: 16),
        decoration: BoxDecoration(
          color: color.withOpacity(0.1),
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: color.withOpacity(0.3)),
        ),
        child: Column(
          children: [
            Icon(icon, color: color),
            const SizedBox(height: 4),
            Text(
              label,
              style: TextStyle(
                color: color,
                fontSize: 12,
                fontWeight: FontWeight.w500,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class WaterSource {
  final String id;
  final String name;
  final IconData icon;
  final Color color;
  final String description;

  WaterSource({
    required this.id,
    required this.name,
    required this.icon,
    required this.color,
    required this.description,
  });
}
