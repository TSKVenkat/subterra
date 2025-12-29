import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:fl_chart/fl_chart.dart';
import '../../core/theme/app_themes.dart';
import '../../core/constants/app_constants.dart';
import '../../data/providers/water_providers.dart';
import '../../data/models/water_models.dart';

class HomeScreen extends ConsumerStatefulWidget {
  const HomeScreen({super.key});

  @override
  ConsumerState<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends ConsumerState<HomeScreen> {
  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final selectedState = ref.watch(selectedStateProvider);
    final stationsAsync = ref.watch(stationsProvider(StationsQuery(state: selectedState.isEmpty ? null : selectedState)));
    
    // Use a default state for readings if none selected
    final readingsState = selectedState.isEmpty ? 'Maharashtra' : selectedState;
    final readingsAsync = ref.watch(latestReadingsProvider(LatestReadingsQuery(readingsState, district: 'Pune')));
    
    return Scaffold(
      appBar: AppBar(
        title: const Text('Subterra'),
        actions: [
          IconButton(
            icon: const Icon(Icons.refresh),
            onPressed: () {
              ref.invalidate(stationsProvider(StationsQuery(state: selectedState.isEmpty ? null : selectedState)));
              ref.invalidate(latestReadingsProvider(LatestReadingsQuery(readingsState, district: 'Pune')));
            },
          ),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: () async {
          ref.invalidate(stationsProvider(StationsQuery(state: selectedState.isEmpty ? null : selectedState)));
          ref.invalidate(latestReadingsProvider(LatestReadingsQuery(readingsState, district: 'Pune')));
        },
        child: SingleChildScrollView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // State selector
              _buildStateSelector(theme),
              
              const SizedBox(height: 20),
              
              // Quick stats cards - from real readings API
              readingsAsync.when(
                loading: () => const Center(child: CircularProgressIndicator()),
                error: (error, stack) => Card(
                  child: Padding(
                    padding: const EdgeInsets.all(16),
                    child: Column(
                      children: [
                        const Icon(Icons.error_outline, color: AppColors.critical),
                        const SizedBox(height: 8),
                        Text('Failed to load readings: ${error.toString().substring(0, 50)}...', style: theme.textTheme.bodySmall),
                        const SizedBox(height: 8),
                        ElevatedButton(
                          onPressed: () => ref.invalidate(latestReadingsProvider(LatestReadingsQuery(readingsState))),
                          child: const Text('Retry'),
                        ),
                      ],
                    ),
                  ),
                ),
                data: (readings) => _buildQuickStatsFromReadings(theme, readings, stationsAsync),
              ),
              
              const SizedBox(height: 24),
              
              // Water level chart with real data
              readingsAsync.when(
                loading: () => const SizedBox.shrink(),
                error: (_, __) => const SizedBox.shrink(),
                data: (readings) => _buildWaterLevelChartWithData(theme, readings),
              ),
              
              const SizedBox(height: 24),
              
              // Station list summary
              stationsAsync.when(
                loading: () => const SizedBox.shrink(),
                error: (_, __) => const SizedBox.shrink(),
                data: (stations) => _buildStationSummary(theme, stations),
              ),
              
              const SizedBox(height: 24),
              
              // Quick actions
              _buildQuickActions(theme),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildStateSelector(ThemeData theme) {
    final selectedState = ref.watch(selectedStateProvider);
    
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
      decoration: BoxDecoration(
        color: theme.colorScheme.surfaceContainerHighest,
        borderRadius: BorderRadius.circular(12),
      ),
      child: DropdownButtonHideUnderline(
        child: DropdownButton<String>(
          value: selectedState.isEmpty ? 'ALL' : selectedState,
          isExpanded: true,
          icon: const Icon(Icons.keyboard_arrow_down),
          items: const [
            DropdownMenuItem(value: 'ALL', child: Text('All States')),
            DropdownMenuItem(value: 'Maharashtra', child: Text('Maharashtra')),
            DropdownMenuItem(value: 'Gujarat', child: Text('Gujarat')),
            DropdownMenuItem(value: 'Karnataka', child: Text('Karnataka')),
            DropdownMenuItem(value: 'Tamil Nadu', child: Text('Tamil Nadu')),
            DropdownMenuItem(value: 'Rajasthan', child: Text('Rajasthan')),
            DropdownMenuItem(value: 'Uttar Pradesh', child: Text('Uttar Pradesh')),
            DropdownMenuItem(value: 'Madhya Pradesh', child: Text('Madhya Pradesh')),
            DropdownMenuItem(value: 'West Bengal', child: Text('West Bengal')),
            DropdownMenuItem(value: 'Andhra Pradesh', child: Text('Andhra Pradesh')),
            DropdownMenuItem(value: 'Kerala', child: Text('Kerala')),
          ],
          onChanged: (value) {
            if (value != null) {
              ref.read(selectedStateProvider.notifier).state = value == 'ALL' ? '' : value;
            }
          },
        ),
      ),
    );
  }

  Widget _buildQuickStats(ThemeData theme, List<Station> stations) {
    // Calculate real stats from stations
    final totalStations = stations.length;
    final criticalStations = stations.where((s) => 
      s.currentLevel != null && s.currentLevel! < AppConstants.criticalLevel
    ).length;
    
    final levelsWithData = stations.where((s) => s.currentLevel != null).toList();
    final avgLevel = levelsWithData.isEmpty 
        ? 0.0 
        : levelsWithData.map((s) => s.currentLevel!).reduce((a, b) => a + b) / levelsWithData.length;
    
    return Row(
      children: [
        Expanded(
          child: _StatCard(
            title: 'Stations',
            value: '$totalStations',
            icon: Icons.sensors,
            color: AppColors.primary,
          ),
        ),
        const SizedBox(width: 12),
        Expanded(
          child: _StatCard(
            title: 'Critical',
            value: '$criticalStations',
            icon: Icons.warning_amber,
            color: criticalStations > 0 ? AppColors.critical : AppColors.safe,
          ),
        ),
        const SizedBox(width: 12),
        Expanded(
          child: _StatCard(
            title: 'Avg Depth',
            value: levelsWithData.isEmpty ? 'N/A' : '${avgLevel.toStringAsFixed(1)}m',
            icon: Icons.water_drop,
            color: AppColors.primary,
          ),
        ),
      ],
    );
  }

  Widget _buildQuickStatsFromReadings(ThemeData theme, List<WaterReading> readings, AsyncValue<List<Station>> stationsAsync) {
    // Calculate real stats from water readings
    final uniqueStations = readings.map((r) => r.stationCode).toSet().length;
    final totalReadings = readings.length;
    
    // Calculate average depth from readings
    final avgLevel = readings.isEmpty 
        ? 0.0 
        : readings.map((r) => r.level.abs()).reduce((a, b) => a + b) / readings.length;
    
    // Count critical (very shallow or very deep water levels)
    final criticalCount = readings.where((r) => r.level.abs() > 10).length;
    
    final stationCount = stationsAsync.when(
      data: (s) => s.length,
      loading: () => uniqueStations,
      error: (_, __) => uniqueStations,
    );
    
    return Row(
      children: [
        Expanded(
          child: _StatCard(
            title: 'Stations',
            value: '$stationCount',
            icon: Icons.sensors,
            color: AppColors.primary,
          ),
        ),
        const SizedBox(width: 12),
        Expanded(
          child: _StatCard(
            title: 'Readings',
            value: '$totalReadings',
            icon: Icons.data_usage,
            color: AppColors.safe,
          ),
        ),
        const SizedBox(width: 12),
        Expanded(
          child: _StatCard(
            title: 'Avg Level',
            value: readings.isEmpty ? 'N/A' : '${avgLevel.toStringAsFixed(1)}m',
            icon: Icons.water_drop,
            color: AppColors.primary,
          ),
        ),
      ],
    );
  }

  Widget _buildWaterLevelChart(ThemeData theme) {
    // Fallback chart when no data
    return _buildWaterLevelChartWithData(theme, []);
  }

  Widget _buildWaterLevelChartWithData(ThemeData theme, List<WaterReading> readings) {
    // Group readings by timestamp (last 7 days of data)
    final sortedReadings = List<WaterReading>.from(readings)
      ..sort((a, b) => a.timestamp.compareTo(b.timestamp));
    
    // Take last 20 readings for the chart
    final chartData = sortedReadings.length > 20 
        ? sortedReadings.sublist(sortedReadings.length - 20)
        : sortedReadings;

    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'Water Level Trend',
              style: theme.textTheme.titleMedium?.copyWith(
                fontWeight: FontWeight.w600,
              ),
            ),
            const SizedBox(height: 8),
            Text(
              chartData.isEmpty 
                  ? 'Select a state to view data'
                  : '${chartData.length} readings over last 7 days',
              style: theme.textTheme.bodySmall?.copyWith(
                color: AppColors.textSecondary,
              ),
            ),
            const SizedBox(height: 16),
            SizedBox(
              height: 180,
              child: chartData.isEmpty
                  ? Center(
                      child: Column(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          Icon(Icons.show_chart, size: 48, color: AppColors.textSecondary.withOpacity(0.5)),
                          const SizedBox(height: 8),
                          Text(
                            'No readings available',
                            style: theme.textTheme.bodySmall?.copyWith(
                              color: AppColors.textSecondary,
                            ),
                          ),
                        ],
                      ),
                    )
                  : LineChart(
                      LineChartData(
                        gridData: FlGridData(
                          show: true,
                          drawVerticalLine: false,
                          horizontalInterval: 2,
                          getDrawingHorizontalLine: (value) => FlLine(
                            color: AppColors.textSecondary.withOpacity(0.2),
                            strokeWidth: 1,
                          ),
                        ),
                        titlesData: FlTitlesData(
                          bottomTitles: AxisTitles(
                            sideTitles: SideTitles(
                              showTitles: true,
                              reservedSize: 30,
                              interval: (chartData.length / 4).ceil().toDouble(),
                              getTitlesWidget: (value, meta) {
                                final index = value.toInt();
                                if (index < 0 || index >= chartData.length) return const Text('');
                                final date = chartData[index].timestamp;
                                return Text(
                                  '${date.day}/${date.month}',
                                  style: const TextStyle(fontSize: 10),
                                );
                              },
                            ),
                          ),
                          leftTitles: AxisTitles(
                            sideTitles: SideTitles(
                              showTitles: true,
                              reservedSize: 40,
                              getTitlesWidget: (value, meta) => Text(
                                '${value.toStringAsFixed(0)}m',
                                style: const TextStyle(fontSize: 10),
                              ),
                            ),
                          ),
                          rightTitles: const AxisTitles(sideTitles: SideTitles(showTitles: false)),
                          topTitles: const AxisTitles(sideTitles: SideTitles(showTitles: false)),
                        ),
                        borderData: FlBorderData(show: false),
                        lineBarsData: [
                          LineChartBarData(
                            spots: chartData.asMap().entries.map((e) => 
                              FlSpot(e.key.toDouble(), e.value.level.abs())
                            ).toList(),
                            isCurved: true,
                            color: AppColors.primary,
                            barWidth: 3,
                            isStrokeCapRound: true,
                            dotData: FlDotData(show: chartData.length < 10),
                            belowBarData: BarAreaData(
                              show: true,
                              color: AppColors.primary.withOpacity(0.1),
                            ),
                          ),
                        ],
                        lineTouchData: LineTouchData(
                          touchTooltipData: LineTouchTooltipData(
                            getTooltipItems: (touchedSpots) => touchedSpots.map((spot) {
                              final reading = chartData[spot.x.toInt()];
                              return LineTooltipItem(
                                '${reading.level.toStringAsFixed(2)}m\n${reading.stationName ?? reading.stationCode}',
                                const TextStyle(color: Colors.white, fontSize: 12),
                              );
                            }).toList(),
                          ),
                        ),
                      ),
                    ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildStationSummary(ThemeData theme, List<Station> stations) {
    if (stations.isEmpty) {
      return Card(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Center(
            child: Column(
              children: [
                Icon(Icons.info_outline, size: 48, color: AppColors.textSecondary),
                const SizedBox(height: 12),
                Text(
                  'No stations found for selected state',
                  style: theme.textTheme.bodyMedium?.copyWith(
                    color: AppColors.textSecondary,
                  ),
                ),
              ],
            ),
          ),
        ),
      );
    }
    
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          'Stations (${stations.length})',
          style: theme.textTheme.titleMedium?.copyWith(
            fontWeight: FontWeight.w600,
          ),
        ),
        const SizedBox(height: 8),
        ...stations.take(5).map((station) => Card(
          margin: const EdgeInsets.only(bottom: 8),
          child: ListTile(
            leading: CircleAvatar(
              backgroundColor: AppColors.primary.withOpacity(0.1),
              child: const Icon(Icons.water_drop, color: AppColors.primary),
            ),
            title: Text(station.name),
            subtitle: Text('${station.state} • ${station.district}'),
            trailing: Text(
              station.wellType ?? 'N/A',
              style: theme.textTheme.bodySmall,
            ),
          ),
        )),
        if (stations.length > 5)
          Center(
            child: TextButton(
              onPressed: () {
                // Navigate to map to see all stations
              },
              child: Text('View all ${stations.length} stations'),
            ),
          ),
      ],
    );
  }

  Widget _buildQuickActions(ThemeData theme) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          'Quick Actions',
          style: theme.textTheme.titleMedium?.copyWith(
            fontWeight: FontWeight.w600,
          ),
        ),
        const SizedBox(height: 12),
        Row(
          children: [
            Expanded(
              child: _ActionButton(
                icon: Icons.add_alert,
                label: 'Set Alert',
                onTap: () {},
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: _ActionButton(
                icon: Icons.report,
                label: 'Report',
                onTap: () {},
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: _ActionButton(
                icon: Icons.download,
                label: 'Export',
                onTap: () {},
              ),
            ),
          ],
        ),
      ],
    );
  }
}

class _StatCard extends StatelessWidget {
  final String title;
  final String value;
  final IconData icon;
  final Color color;

  const _StatCard({
    required this.title,
    required this.value,
    required this.icon,
    required this.color,
  });

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          children: [
            Icon(icon, color: color, size: 28),
            const SizedBox(height: 8),
            Text(
              value,
              style: Theme.of(context).textTheme.titleLarge?.copyWith(
                fontWeight: FontWeight.bold,
                color: color,
              ),
            ),
            const SizedBox(height: 4),
            Text(
              title,
              style: Theme.of(context).textTheme.bodySmall?.copyWith(
                color: AppColors.textSecondary,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _ActionButton extends StatelessWidget {
  final IconData icon;
  final String label;
  final VoidCallback onTap;

  const _ActionButton({
    required this.icon,
    required this.label,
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
          color: Theme.of(context).colorScheme.surfaceContainerHighest,
          borderRadius: BorderRadius.circular(12),
        ),
        child: Column(
          children: [
            Icon(icon, color: AppColors.primary),
            const SizedBox(height: 8),
            Text(
              label,
              style: Theme.of(context).textTheme.bodySmall?.copyWith(
                fontWeight: FontWeight.w500,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
