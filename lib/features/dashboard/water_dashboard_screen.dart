import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/theme/app_themes.dart';
import '../../data/providers/water_providers.dart';
import '../../data/models/water_models.dart';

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

class _SourceTabContent extends ConsumerWidget {
  final WaterSource source;

  const _SourceTabContent({required this.source});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final theme = Theme.of(context);
    final selectedState = ref.watch(selectedStateProvider);
    final state = selectedState.isEmpty ? 'Maharashtra' : selectedState;
    
    // Fetch readings for this source type
    final readingsAsync = ref.watch(readingsBySourceProvider(
      SourceReadingsQuery(state: state, source: source.id, days: 7),
    ));

    return SingleChildScrollView(
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Header card with stats
          readingsAsync.when(
            loading: () => _buildHeaderCard(theme, null, 0),
            error: (_, __) => _buildHeaderCard(theme, null, 0),
            data: (readings) => _buildHeaderCard(theme, readings, readings.length),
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
          
          readingsAsync.when(
            loading: () => _buildLoadingState(theme),
            error: (error, _) => _buildErrorState(theme, error.toString(), ref, state),
            data: (readings) => _buildReadingsList(theme, readings),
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
                  label: 'Refresh',
                  color: source.color,
                  onTap: () {
                    ref.invalidate(readingsBySourceProvider(
                      SourceReadingsQuery(state: state, source: source.id, days: 7),
                    ));
                    ScaffoldMessenger.of(context).showSnackBar(
                      SnackBar(content: Text('Refreshing ${source.name}...')),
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
                    // Navigate to map - can implement source filter later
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

  Widget _buildHeaderCard(ThemeData theme, List<WaterReading>? readings, int stationCount) {
    final uniqueStations = readings?.map((r) => r.stationCode).toSet().length ?? 0;
    final avgLevel = readings != null && readings.isNotEmpty
        ? readings.map((r) => r.level.abs()).reduce((a, b) => a + b) / readings.length
        : 0.0;
    
    return Container(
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
              _StatItem(
                label: 'Stations',
                value: '$uniqueStations',
                color: Colors.white,
              ),
              _StatItem(
                label: 'Readings',
                value: '${readings?.length ?? 0}',
                color: Colors.white,
              ),
              _StatItem(
                label: 'Avg Level',
                value: readings != null && readings.isNotEmpty 
                    ? '${avgLevel.toStringAsFixed(1)}m'
                    : '--',
                color: Colors.white,
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildLoadingState(ThemeData theme) {
    return Container(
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
    );
  }

  Widget _buildErrorState(ThemeData theme, String error, WidgetRef ref, String state) {
    return Container(
      height: 200,
      decoration: BoxDecoration(
        color: theme.colorScheme.surfaceContainerHighest,
        borderRadius: BorderRadius.circular(12),
      ),
      child: Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(Icons.error_outline, size: 48, color: AppColors.critical.withOpacity(0.7)),
            const SizedBox(height: 12),
            Text(
              'Failed to load data',
              style: theme.textTheme.bodyMedium?.copyWith(
                color: AppColors.textSecondary,
              ),
            ),
            const SizedBox(height: 8),
            Text(
              error.length > 50 ? '${error.substring(0, 50)}...' : error,
              style: theme.textTheme.bodySmall?.copyWith(
                color: AppColors.textSecondary,
              ),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 12),
            ElevatedButton(
              onPressed: () => ref.invalidate(readingsBySourceProvider(
                SourceReadingsQuery(state: state, source: source.id, days: 7),
              )),
              child: const Text('Retry'),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildReadingsList(ThemeData theme, List<WaterReading> readings) {
    if (readings.isEmpty) {
      return Container(
        height: 150,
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
                'No ${source.name.toLowerCase()} data available',
                style: theme.textTheme.bodyMedium?.copyWith(
                  color: AppColors.textSecondary,
                ),
              ),
            ],
          ),
        ),
      );
    }

    // Group by station and show latest per station
    final Map<String, WaterReading> uniqueStations = {};
    for (final reading in readings) {
      if (!uniqueStations.containsKey(reading.stationCode) ||
          reading.timestamp.isAfter(uniqueStations[reading.stationCode]!.timestamp)) {
        uniqueStations[reading.stationCode] = reading;
      }
    }

    final stationList = uniqueStations.values.toList()
      ..sort((a, b) => (a.stationName ?? a.stationCode).compareTo(b.stationName ?? b.stationCode));

    return Column(
      children: stationList.take(8).map((reading) => Card(
        margin: const EdgeInsets.only(bottom: 8),
        child: ListTile(
          leading: CircleAvatar(
            backgroundColor: source.color.withOpacity(0.1),
            child: Icon(source.icon, color: source.color, size: 20),
          ),
          title: Text(
            reading.stationName ?? reading.stationCode,
            style: const TextStyle(fontWeight: FontWeight.w500),
          ),
          subtitle: Text(
            'Code: ${reading.stationCode}',
            style: TextStyle(fontSize: 12, color: AppColors.textSecondary),
          ),
          trailing: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            crossAxisAlignment: CrossAxisAlignment.end,
            children: [
              Text(
                '${reading.level.toStringAsFixed(1)}m',
                style: theme.textTheme.bodyMedium?.copyWith(
                  fontWeight: FontWeight.bold,
                  color: source.color,
                ),
              ),
              const SizedBox(height: 2),
              Text(
                '${reading.timestamp.day}/${reading.timestamp.month} ${reading.timestamp.hour.toString().padLeft(2, '0')}:${reading.timestamp.minute.toString().padLeft(2, '0')}',
                style: TextStyle(fontSize: 10, color: AppColors.textSecondary),
              ),
            ],
          ),
        ),
      )).toList(),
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
