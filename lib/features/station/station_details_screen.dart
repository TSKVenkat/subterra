import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:fl_chart/fl_chart.dart';
import '../../core/theme/app_themes.dart';
import '../../data/models/water_models.dart';
import '../../data/providers/water_providers.dart';

class StationDetailsScreen extends ConsumerWidget {
  final String stationCode;
  final String stationName;

  const StationDetailsScreen({
    super.key,
    required this.stationCode,
    required this.stationName,
  });

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final theme = Theme.of(context);
    final readingsAsync = ref.watch(readingsProvider(ReadingsQuery(stationCode, days: 30)));
    final predictionsAsync = ref.watch(predictionsProvider(PredictionsQuery(stationCode, horizon: 14)));
    
    return Scaffold(
      appBar: AppBar(
        title: Text(stationName),
        actions: [
          IconButton(
            icon: const Icon(Icons.share),
            onPressed: () {},
          ),
          IconButton(
            icon: const Icon(Icons.notifications_add),
            onPressed: () => _showAlertDialog(context),
          ),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: () async {
          ref.invalidate(readingsProvider(ReadingsQuery(stationCode, days: 30)));
          ref.invalidate(predictionsProvider(PredictionsQuery(stationCode, horizon: 14)));
        },
        child: ListView(
          padding: const EdgeInsets.all(16),
          children: [
            // Current status card
            _buildCurrentStatusCard(theme, readingsAsync),
            
            const SizedBox(height: 16),
            
            // Historical chart
            _buildHistoricalChart(theme, readingsAsync),
            
            const SizedBox(height: 16),
            
            // Predictions
            _buildPredictionsCard(theme, predictionsAsync),
            
            const SizedBox(height: 16),
            
            // Station info
            _buildStationInfoCard(theme),
          ],
        ),
      ),
    );
  }

  Widget _buildCurrentStatusCard(ThemeData theme, AsyncValue<List<WaterReading>> readingsAsync) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: readingsAsync.when(
          data: (readings) {
            if (readings.isEmpty) {
              return const Center(child: Text('No data available'));
            }
            
            final latest = readings.first;
            final color = _getLevelColor(latest.level);
            
            return Column(
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    Container(
                      padding: const EdgeInsets.all(16),
                      decoration: BoxDecoration(
                        color: color.withOpacity(0.1),
                        shape: BoxShape.circle,
                      ),
                      child: Icon(Icons.water_drop, color: color, size: 40),
                    ),
                  ],
                ),
                const SizedBox(height: 16),
                Text(
                  '${latest.level}m',
                  style: theme.textTheme.headlineLarge?.copyWith(
                    fontWeight: FontWeight.bold,
                    color: color,
                  ),
                ),
                Text(
                  'Current Water Level',
                  style: theme.textTheme.bodyMedium?.copyWith(
                    color: AppColors.textSecondary,
                  ),
                ),
                const SizedBox(height: 16),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                  decoration: BoxDecoration(
                    color: color.withOpacity(0.1),
                    borderRadius: BorderRadius.circular(20),
                  ),
                  child: Text(
                    _getLevelStatus(latest.level),
                    style: theme.textTheme.labelMedium?.copyWith(
                      color: color,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ),
                const SizedBox(height: 8),
                Text(
                  'Last updated: ${_formatDate(latest.timestamp)}',
                  style: theme.textTheme.bodySmall?.copyWith(
                    color: AppColors.textSecondary,
                  ),
                ),
              ],
            );
          },
          loading: () => const Center(
            child: Padding(
              padding: EdgeInsets.all(32),
              child: CircularProgressIndicator(),
            ),
          ),
          error: (error, _) => Center(
            child: Text('Error: $error'),
          ),
        ),
      ),
    );
  }

  Widget _buildHistoricalChart(ThemeData theme, AsyncValue<List<WaterReading>> readingsAsync) {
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
              'Last 30 days',
              style: theme.textTheme.bodySmall?.copyWith(
                color: AppColors.textSecondary,
              ),
            ),
            const SizedBox(height: 16),
            SizedBox(
              height: 200,
              child: readingsAsync.when(
                data: (readings) {
                  if (readings.length < 2) {
                    return const Center(child: Text('Not enough data'));
                  }
                  
                  final spots = readings.asMap().entries.map((e) {
                    return FlSpot(
                      (readings.length - 1 - e.key).toDouble(),
                      e.value.level,
                    );
                  }).toList();
                  
                  return LineChart(
                    LineChartData(
                      gridData: FlGridData(show: false),
                      titlesData: FlTitlesData(show: false),
                      borderData: FlBorderData(show: false),
                      lineBarsData: [
                        LineChartBarData(
                          spots: spots,
                          isCurved: true,
                          color: AppColors.primary,
                          barWidth: 3,
                          dotData: FlDotData(show: false),
                          belowBarData: BarAreaData(
                            show: true,
                            color: AppColors.primary.withOpacity(0.1),
                          ),
                        ),
                      ],
                    ),
                  );
                },
                loading: () => const Center(child: CircularProgressIndicator()),
                error: (_, __) => const Center(child: Text('Chart unavailable')),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildPredictionsCard(ThemeData theme, AsyncValue<List<Prediction>> predictionsAsync) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Icon(Icons.auto_awesome, color: AppColors.primary, size: 20),
                const SizedBox(width: 8),
                Text(
                  'AI Predictions',
                  style: theme.textTheme.titleMedium?.copyWith(
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 16),
            predictionsAsync.when(
              data: (predictions) {
                if (predictions.isEmpty) {
                  return const Center(
                    child: Padding(
                      padding: EdgeInsets.all(16),
                      child: Text('No predictions available'),
                    ),
                  );
                }
                
                return Column(
                  children: predictions.take(7).map((p) {
                    final color = _getLevelColor(p.predictedLevel);
                    return Padding(
                      padding: const EdgeInsets.symmetric(vertical: 4),
                      child: Row(
                        children: [
                          Text(
                            _formatShortDate(p.date),
                            style: theme.textTheme.bodySmall?.copyWith(
                              color: AppColors.textSecondary,
                            ),
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: LinearProgressIndicator(
                              value: ((-p.predictedLevel) / 20).clamp(0, 1),
                              backgroundColor: Colors.grey[200],
                              valueColor: AlwaysStoppedAnimation(color),
                            ),
                          ),
                          const SizedBox(width: 12),
                          Text(
                            '${p.predictedLevel.toStringAsFixed(1)}m',
                            style: theme.textTheme.bodySmall?.copyWith(
                              fontWeight: FontWeight.w600,
                              color: color,
                            ),
                          ),
                        ],
                      ),
                    );
                  }).toList(),
                );
              },
              loading: () => const Center(
                child: Padding(
                  padding: EdgeInsets.all(16),
                  child: CircularProgressIndicator(),
                ),
              ),
              error: (_, __) => const Center(
                child: Padding(
                  padding: EdgeInsets.all(16),
                  child: Text('Predictions unavailable'),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildStationInfoCard(ThemeData theme) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'Station Information',
              style: theme.textTheme.titleMedium?.copyWith(
                fontWeight: FontWeight.w600,
              ),
            ),
            const SizedBox(height: 16),
            _InfoRow(label: 'Station Code', value: stationCode),
            _InfoRow(label: 'Station Name', value: stationName),
            _InfoRow(label: 'Data Source', value: 'India-WRIS DWLR'),
            _InfoRow(label: 'Update Frequency', value: 'Every 6 hours'),
          ],
        ),
      ),
    );
  }

  Color _getLevelColor(double level) {
    if (level < -15) return AppColors.critical;
    if (level < -10) return AppColors.warning;
    if (level < -5) return AppColors.safe;
    return AppColors.good;
  }

  String _getLevelStatus(double level) {
    if (level < -15) return 'CRITICAL';
    if (level < -10) return 'WARNING';
    if (level < -5) return 'NORMAL';
    return 'GOOD';
  }

  String _formatDate(DateTime date) {
    return '${date.day}/${date.month}/${date.year} ${date.hour}:${date.minute.toString().padLeft(2, '0')}';
  }

  String _formatShortDate(DateTime date) {
    return '${date.day}/${date.month}';
  }

  void _showAlertDialog(BuildContext context) {
    showDialog(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Set Alert'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text('Set an alert for $stationName'),
            const SizedBox(height: 16),
            TextFormField(
              decoration: const InputDecoration(
                labelText: 'Threshold (meters)',
                hintText: 'e.g., -10',
              ),
              keyboardType: TextInputType.number,
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: const Text('Cancel'),
          ),
          ElevatedButton(
            onPressed: () {
              Navigator.pop(context);
              ScaffoldMessenger.of(context).showSnackBar(
                const SnackBar(content: Text('Alert created successfully')),
              );
            },
            child: const Text('Create'),
          ),
        ],
      ),
    );
  }
}

class _InfoRow extends StatelessWidget {
  final String label;
  final String value;

  const _InfoRow({required this.label, required this.value});

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(
            label,
            style: Theme.of(context).textTheme.bodyMedium?.copyWith(
              color: AppColors.textSecondary,
            ),
          ),
          Text(
            value,
            style: Theme.of(context).textTheme.bodyMedium?.copyWith(
              fontWeight: FontWeight.w500,
            ),
          ),
        ],
      ),
    );
  }
}
