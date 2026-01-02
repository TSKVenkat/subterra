import 'package:flutter/material.dart';
import 'package:fl_chart/fl_chart.dart';
import 'package:subterra/data/services/expert_service.dart';

/// Scenario Simulator Widget - What-if analysis with charts
class ScenarioSimulator extends StatefulWidget {
  final String regionCode;
  final ExpertService expertService;

  const ScenarioSimulator({
    super.key,
    required this.regionCode,
    required this.expertService,
  });

  @override
  State<ScenarioSimulator> createState() => _ScenarioSimulatorState();
}

class _ScenarioSimulatorState extends State<ScenarioSimulator> {
  double _extractionReduction = 0;
  double _rechargeIncrease = 0;
  double _cropWaterReduction = 0;
  int _horizonMonths = 6;
  bool _isLoading = false;
  Map<String, dynamic>? _result;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        // Controls Panel
        SizedBox(
          width: 320,
          child: Card(
            margin: const EdgeInsets.all(16),
            child: Padding(
              padding: const EdgeInsets.all(20),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Intervention Parameters',
                    style: Theme.of(context).textTheme.titleMedium?.copyWith(
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    'Adjust parameters to simulate policy interventions',
                    style: Theme.of(context).textTheme.bodySmall?.copyWith(color: Colors.grey),
                  ),
                  const SizedBox(height: 24),

                  _SliderControl(
                    label: 'Extraction Reduction',
                    value: _extractionReduction,
                    suffix: '%',
                    description: 'Reduce groundwater extraction',
                    onChanged: (v) => setState(() => _extractionReduction = v),
                  ),
                  const SizedBox(height: 16),

                  _SliderControl(
                    label: 'Recharge Increase',
                    value: _rechargeIncrease,
                    suffix: '%',
                    description: 'Rainwater harvesting structures',
                    onChanged: (v) => setState(() => _rechargeIncrease = v),
                  ),
                  const SizedBox(height: 16),

                  _SliderControl(
                    label: 'Crop Water Reduction',
                    value: _cropWaterReduction,
                    suffix: '%',
                    description: 'Shift to less water-intensive crops',
                    onChanged: (v) => setState(() => _cropWaterReduction = v),
                  ),
                  const SizedBox(height: 16),

                  // Horizon Selector
                  Text('Forecast Horizon', style: Theme.of(context).textTheme.titleSmall),
                  const SizedBox(height: 8),
                  SegmentedButton<int>(
                    segments: const [
                      ButtonSegment(value: 6, label: Text('6m')),
                      ButtonSegment(value: 12, label: Text('1yr')),
                      ButtonSegment(value: 24, label: Text('2yr')),
                    ],
                    selected: {_horizonMonths},
                    onSelectionChanged: (values) {
                      setState(() => _horizonMonths = values.first);
                    },
                  ),

                  const Spacer(),

                  // Run Button
                  SizedBox(
                    width: double.infinity,
                    child: ElevatedButton.icon(
                      onPressed: _isLoading ? null : _runSimulation,
                      icon: _isLoading
                          ? const SizedBox(
                              width: 18,
                              height: 18,
                              child: CircularProgressIndicator(strokeWidth: 2),
                            )
                          : const Icon(Icons.play_arrow),
                      label: Text(_isLoading ? 'Running...' : 'Run Simulation'),
                      style: ElevatedButton.styleFrom(
                        padding: const EdgeInsets.symmetric(vertical: 14),
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),

        // Results Panel
        Expanded(
          child: _result == null ? _buildEmptyState() : _buildResultsView(),
        ),
      ],
    );
  }

  Widget _buildEmptyState() {
    return Center(
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Icon(Icons.science_outlined, size: 64, color: Colors.grey.shade400),
          const SizedBox(height: 16),
          Text(
            'Configure scenario parameters and run simulation',
            style: Theme.of(context).textTheme.bodyLarge?.copyWith(color: Colors.grey),
          ),
        ],
      ),
    );
  }

  Widget _buildResultsView() {
    final runScenario = _result?['runScenario'] ?? {};
    final impact = runScenario['impact'] ?? {};
    final baseline = (runScenario['baseline'] as List?) ?? [];
    final scenario = (runScenario['scenario'] as List?) ?? [];

    return Padding(
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Header
          Row(
            children: [
              Text(
                'Simulation Results',
                style: Theme.of(context).textTheme.titleLarge?.copyWith(
                  fontWeight: FontWeight.bold,
                ),
              ),
              const Spacer(),
              Text(
                'Generated: ${_formatDate(runScenario['generatedAt'])}',
                style: Theme.of(context).textTheme.bodySmall?.copyWith(color: Colors.grey),
              ),
            ],
          ),
          const SizedBox(height: 16),

          // Impact Cards
          Row(
            children: [
              _ImpactCard(
                title: 'Level Change',
                value: '${(impact['levelChange'] ?? 0).toStringAsFixed(2)}m',
                icon: Icons.trending_up,
                color: (impact['levelChange'] ?? 0) > 0 ? Colors.green : Colors.red,
              ),
              const SizedBox(width: 12),
              _ImpactCard(
                title: 'Improvement',
                value: '${(impact['percentImprovement'] ?? 0).toStringAsFixed(1)}%',
                icon: Icons.arrow_upward,
                color: Colors.blue,
              ),
              const SizedBox(width: 12),
              _ImpactCard(
                title: 'Sustainability',
                value: '${impact['sustainabilityScore'] ?? 0}/100',
                icon: Icons.eco,
                color: Colors.teal,
              ),
            ],
          ),
          const SizedBox(height: 16),

          // Message Banner
          Container(
            width: double.infinity,
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: Colors.blue.shade50,
              borderRadius: BorderRadius.circular(8),
              border: Border.all(color: Colors.blue.shade100),
            ),
            child: Row(
              children: [
                Icon(Icons.info_outline, color: Colors.blue.shade700, size: 20),
                const SizedBox(width: 12),
                Expanded(
                  child: Text(
                    impact['message'] ?? 'No analysis message',
                    style: TextStyle(color: Colors.blue.shade800),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),

          // Chart Section
          Expanded(
            child: Card(
              elevation: 0,
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(12),
                side: BorderSide(color: Colors.grey.shade200),
              ),
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Text(
                          'Baseline vs Scenario Comparison',
                          style: Theme.of(context).textTheme.titleSmall?.copyWith(
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                        const Spacer(),
                        _ChartLegend(color: Colors.blue, label: 'Baseline'),
                        const SizedBox(width: 16),
                        _ChartLegend(color: Colors.green, label: 'With Intervention'),
                      ],
                    ),
                    const SizedBox(height: 16),
                    Expanded(
                      child: baseline.isEmpty || scenario.isEmpty
                          ? Center(
                              child: Text(
                                'Insufficient data for chart (${baseline.length} baseline, ${scenario.length} scenario points)',
                                style: TextStyle(color: Colors.grey),
                              ),
                            )
                          : _buildComparisonChart(baseline, scenario),
                    ),
                  ],
                ),
              ),
            ),
          ),
          const SizedBox(height: 12),

          // Statistics Row
          if (baseline.isNotEmpty && scenario.isNotEmpty)
            Row(
              children: [
                Expanded(child: _StatCard(
                  title: 'Baseline Avg',
                  value: '${_calculateAvg(baseline).toStringAsFixed(2)}m',
                  color: Colors.blue,
                )),
                const SizedBox(width: 8),
                Expanded(child: _StatCard(
                  title: 'Scenario Avg',
                  value: '${_calculateAvg(scenario).toStringAsFixed(2)}m',
                  color: Colors.green,
                )),
                const SizedBox(width: 8),
                Expanded(child: _StatCard(
                  title: 'Peak Improvement',
                  value: '${_calculateMaxImprovement(baseline, scenario).toStringAsFixed(2)}m',
                  color: Colors.teal,
                )),
                const SizedBox(width: 8),
                Expanded(child: _StatCard(
                  title: 'Data Points',
                  value: '${baseline.length}',
                  color: Colors.orange,
                )),
              ],
            ),
        ],
      ),
    );
  }

  Widget _buildComparisonChart(List baseline, List scenario) {
    final baselineSpots = <FlSpot>[];
    final scenarioSpots = <FlSpot>[];

    for (int i = 0; i < baseline.length && i < scenario.length; i++) {
      final bLevel = (baseline[i]['predictedLevel'] as num?)?.toDouble() ?? 0;
      final sLevel = (scenario[i]['predictedLevel'] as num?)?.toDouble() ?? 0;
      baselineSpots.add(FlSpot(i.toDouble(), bLevel));
      scenarioSpots.add(FlSpot(i.toDouble(), sLevel));
    }

    if (baselineSpots.isEmpty) {
      return const Center(child: Text('No valid data points'));
    }

    final allValues = [...baselineSpots.map((s) => s.y), ...scenarioSpots.map((s) => s.y)];
    final minY = allValues.reduce((a, b) => a < b ? a : b) - 2;
    final maxY = allValues.reduce((a, b) => a > b ? a : b) + 2;

    return LineChart(
      LineChartData(
        gridData: FlGridData(
          show: true,
          drawVerticalLine: false,
          horizontalInterval: 5,
          getDrawingHorizontalLine: (value) => FlLine(
            color: Colors.grey.shade200,
            strokeWidth: 1,
          ),
        ),
        titlesData: FlTitlesData(
          leftTitles: AxisTitles(
            sideTitles: SideTitles(
              showTitles: true,
              reservedSize: 40,
              getTitlesWidget: (value, meta) => Text(
                '${value.toInt()}m',
                style: TextStyle(fontSize: 10, color: Colors.grey.shade600),
              ),
            ),
          ),
          bottomTitles: AxisTitles(
            sideTitles: SideTitles(
              showTitles: true,
              interval: (baselineSpots.length / 5).ceilToDouble(),
              getTitlesWidget: (value, meta) => Text(
                'Day ${value.toInt() + 1}',
                style: TextStyle(fontSize: 10, color: Colors.grey.shade600),
              ),
            ),
          ),
          rightTitles: const AxisTitles(sideTitles: SideTitles(showTitles: false)),
          topTitles: const AxisTitles(sideTitles: SideTitles(showTitles: false)),
        ),
        borderData: FlBorderData(show: false),
        minY: minY,
        maxY: maxY,
        lineBarsData: [
          // Baseline line
          LineChartBarData(
            spots: baselineSpots,
            isCurved: true,
            color: Colors.blue,
            barWidth: 3,
            dotData: const FlDotData(show: false),
            belowBarData: BarAreaData(
              show: true,
              color: Colors.blue.withOpacity(0.1),
            ),
          ),
          // Scenario line
          LineChartBarData(
            spots: scenarioSpots,
            isCurved: true,
            color: Colors.green,
            barWidth: 3,
            dotData: const FlDotData(show: false),
            belowBarData: BarAreaData(
              show: true,
              color: Colors.green.withOpacity(0.1),
            ),
          ),
        ],
        lineTouchData: LineTouchData(
          touchTooltipData: LineTouchTooltipData(
            getTooltipItems: (spots) {
              return spots.map((spot) {
                final isBaseline = spot.barIndex == 0;
                return LineTooltipItem(
                  '${isBaseline ? "Baseline" : "Scenario"}: ${spot.y.toStringAsFixed(2)}m',
                  TextStyle(color: isBaseline ? Colors.blue : Colors.green, fontSize: 12),
                );
              }).toList();
            },
          ),
        ),
      ),
    );
  }

  double _calculateAvg(List data) {
    if (data.isEmpty) return 0;
    final values = data.map((d) => (d['predictedLevel'] as num?)?.toDouble() ?? 0).toList();
    return values.reduce((a, b) => a + b) / values.length;
  }

  double _calculateMaxImprovement(List baseline, List scenario) {
    double maxImprovement = 0;
    for (int i = 0; i < baseline.length && i < scenario.length; i++) {
      final bLevel = (baseline[i]['predictedLevel'] as num?)?.toDouble() ?? 0;
      final sLevel = (scenario[i]['predictedLevel'] as num?)?.toDouble() ?? 0;
      final improvement = sLevel - bLevel;
      if (improvement > maxImprovement) maxImprovement = improvement;
    }
    return maxImprovement;
  }

  String _formatDate(String? isoDate) {
    if (isoDate == null) return 'N/A';
    try {
      final date = DateTime.parse(isoDate);
      return '${date.day}/${date.month}/${date.year} ${date.hour}:${date.minute.toString().padLeft(2, '0')}';
    } catch (_) {
      return isoDate;
    }
  }

  Future<void> _runSimulation() async {
    setState(() => _isLoading = true);

    try {
      final result = await widget.expertService.runScenario(
        regionCode: widget.regionCode,
        interventions: {
          'extractionReduction': _extractionReduction,
          'rechargeIncrease': _rechargeIncrease,
          'cropWaterReduction': _cropWaterReduction,
        },
        horizonMonths: _horizonMonths,
      );

      setState(() {
        _result = result;
        _isLoading = false;
      });
    } catch (e) {
      setState(() => _isLoading = false);
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Simulation failed: $e')),
        );
      }
    }
  }
}

class _SliderControl extends StatelessWidget {
  final String label;
  final double value;
  final String suffix;
  final String description;
  final ValueChanged<double> onChanged;

  const _SliderControl({
    required this.label,
    required this.value,
    required this.suffix,
    required this.description,
    required this.onChanged,
  });

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            Text(label, style: Theme.of(context).textTheme.titleSmall),
            const Spacer(),
            Text(
              '${value.toInt()}$suffix',
              style: Theme.of(context).textTheme.titleMedium?.copyWith(
                fontWeight: FontWeight.bold,
                color: Theme.of(context).primaryColor,
              ),
            ),
          ],
        ),
        Text(
          description,
          style: Theme.of(context).textTheme.bodySmall?.copyWith(color: Colors.grey, fontSize: 11),
        ),
        SliderTheme(
          data: SliderTheme.of(context).copyWith(
            trackHeight: 4,
            thumbShape: const RoundSliderThumbShape(enabledThumbRadius: 8),
          ),
          child: Slider(
            value: value,
            min: 0,
            max: 50,
            divisions: 10,
            onChanged: onChanged,
          ),
        ),
      ],
    );
  }
}

class _ImpactCard extends StatelessWidget {
  final String title;
  final String value;
  final IconData icon;
  final Color color;

  const _ImpactCard({
    required this.title,
    required this.value,
    required this.icon,
    required this.color,
  });

  @override
  Widget build(BuildContext context) {
    return Expanded(
      child: Container(
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(
          color: color.withOpacity(0.1),
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: color.withOpacity(0.3)),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Icon(icon, color: color, size: 20),
            const SizedBox(height: 6),
            Text(title, style: Theme.of(context).textTheme.bodySmall),
            Text(
              value,
              style: Theme.of(context).textTheme.titleLarge?.copyWith(
                fontWeight: FontWeight.bold,
                color: color,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _ChartLegend extends StatelessWidget {
  final Color color;
  final String label;

  const _ChartLegend({required this.color, required this.label});

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Container(width: 12, height: 3, color: color),
        const SizedBox(width: 4),
        Text(label, style: Theme.of(context).textTheme.bodySmall),
      ],
    );
  }
}

class _StatCard extends StatelessWidget {
  final String title;
  final String value;
  final Color color;

  const _StatCard({required this.title, required this.value, required this.color});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: color.withOpacity(0.05),
        borderRadius: BorderRadius.circular(8),
        border: Border.all(color: color.withOpacity(0.2)),
      ),
      child: Column(
        children: [
          Text(title, style: Theme.of(context).textTheme.bodySmall?.copyWith(color: Colors.grey)),
          const SizedBox(height: 4),
          Text(
            value,
            style: Theme.of(context).textTheme.titleMedium?.copyWith(
              fontWeight: FontWeight.bold,
              color: color,
            ),
          ),
        ],
      ),
    );
  }
}
