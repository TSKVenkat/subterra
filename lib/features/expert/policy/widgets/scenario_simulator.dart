import 'package:flutter/material.dart';
import 'package:subterra/data/services/expert_service.dart';

/// Scenario Simulator Widget - What-if analysis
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
  int _horizonMonths = 12;
  bool _isLoading = false;
  Map<String, dynamic>? _result;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        // Controls Panel
        SizedBox(
          width: 380,
          child: Card(
            margin: const EdgeInsets.all(16),
            child: Padding(
              padding: const EdgeInsets.all(24),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Intervention Parameters',
                    style: Theme.of(context).textTheme.titleLarge,
                  ),
                  const SizedBox(height: 8),
                  Text(
                    'Adjust parameters to simulate policy interventions',
                    style: Theme.of(context).textTheme.bodySmall?.copyWith(color: Colors.grey),
                  ),
                  const SizedBox(height: 32),

                  _SliderControl(
                    label: 'Extraction Reduction',
                    value: _extractionReduction,
                    suffix: '%',
                    description: 'Reduce groundwater extraction through regulations',
                    onChanged: (v) => setState(() => _extractionReduction = v),
                  ),
                  const SizedBox(height: 24),

                  _SliderControl(
                    label: 'Recharge Increase',
                    value: _rechargeIncrease,
                    suffix: '%',
                    description: 'Increase through rainwater harvesting structures',
                    onChanged: (v) => setState(() => _rechargeIncrease = v),
                  ),
                  const SizedBox(height: 24),

                  _SliderControl(
                    label: 'Crop Water Reduction',
                    value: _cropWaterReduction,
                    suffix: '%',
                    description: 'Shift to less water-intensive crops',
                    onChanged: (v) => setState(() => _cropWaterReduction = v),
                  ),
                  const SizedBox(height: 24),

                  // Horizon Selector
                  Row(
                    children: [
                      const Text('Forecast Horizon:'),
                      const Spacer(),
                      SegmentedButton<int>(
                        segments: const [
                          ButtonSegment(value: 6, label: Text('6mo')),
                          ButtonSegment(value: 12, label: Text('1yr')),
                          ButtonSegment(value: 24, label: Text('2yr')),
                        ],
                        selected: {_horizonMonths},
                        onSelectionChanged: (values) {
                          setState(() => _horizonMonths = values.first);
                        },
                      ),
                    ],
                  ),

                  const Spacer(),

                  // Run Button
                  SizedBox(
                    width: double.infinity,
                    child: ElevatedButton.icon(
                      onPressed: _isLoading ? null : _runSimulation,
                      icon: _isLoading
                          ? const SizedBox(
                              width: 20,
                              height: 20,
                              child: CircularProgressIndicator(strokeWidth: 2),
                            )
                          : const Icon(Icons.play_arrow),
                      label: Text(_isLoading ? 'Simulating...' : 'Run Simulation'),
                      style: ElevatedButton.styleFrom(
                        padding: const EdgeInsets.symmetric(vertical: 16),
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
          child: Card(
            margin: const EdgeInsets.all(16),
            child: _result == null
                ? _buildEmptyState()
                : _buildResultsView(),
          ),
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

    return Padding(
      padding: const EdgeInsets.all(24),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Text(
                'Simulation Results',
                style: Theme.of(context).textTheme.titleLarge,
              ),
              const Spacer(),
              Text(
                'Generated: ${runScenario['generatedAt'] ?? 'N/A'}',
                style: Theme.of(context).textTheme.bodySmall,
              ),
            ],
          ),
          const SizedBox(height: 24),

          // Impact Cards
          Row(
            children: [
              _ImpactCard(
                title: 'Level Change',
                value: '${(impact['levelChange'] ?? 0).toStringAsFixed(2)}m',
                icon: Icons.trending_up,
                color: (impact['levelChange'] ?? 0) > 0 ? Colors.green : Colors.red,
              ),
              const SizedBox(width: 16),
              _ImpactCard(
                title: 'Improvement',
                value: '${(impact['percentImprovement'] ?? 0).toStringAsFixed(1)}%',
                icon: Icons.arrow_upward,
                color: Colors.blue,
              ),
              const SizedBox(width: 16),
              _ImpactCard(
                title: 'Sustainability',
                value: '${impact['sustainabilityScore'] ?? 0}/100',
                icon: Icons.eco,
                color: Colors.green,
              ),
            ],
          ),
          const SizedBox(height: 24),

          // Message
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: Colors.blue.shade50,
              borderRadius: BorderRadius.circular(8),
            ),
            child: Row(
              children: [
                const Icon(Icons.info_outline, color: Colors.blue),
                const SizedBox(width: 12),
                Expanded(
                  child: Text(impact['message'] ?? 'No message'),
                ),
              ],
            ),
          ),
          const SizedBox(height: 24),

          // Chart placeholder
          Expanded(
            child: Container(
              decoration: BoxDecoration(
                border: Border.all(color: Colors.grey.shade300),
                borderRadius: BorderRadius.circular(8),
              ),
              child: Center(
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    Icon(Icons.show_chart, size: 48, color: Colors.grey.shade400),
                    const SizedBox(height: 8),
                    Text(
                      'Baseline vs Scenario Comparison',
                      style: Theme.of(context).textTheme.bodyMedium?.copyWith(color: Colors.grey),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      '${(runScenario['baseline'] as List?)?.length ?? 0} data points',
                      style: Theme.of(context).textTheme.bodySmall?.copyWith(color: Colors.grey),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ],
      ),
    );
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
        const SizedBox(height: 4),
        Text(
          description,
          style: Theme.of(context).textTheme.bodySmall?.copyWith(color: Colors.grey),
        ),
        Slider(
          value: value,
          min: 0,
          max: 100,
          divisions: 20,
          onChanged: onChanged,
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
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(
          color: color.withOpacity(0.1),
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: color.withOpacity(0.3)),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Icon(icon, color: color),
            const SizedBox(height: 8),
            Text(title, style: Theme.of(context).textTheme.bodySmall),
            const SizedBox(height: 4),
            Text(
              value,
              style: Theme.of(context).textTheme.headlineSmall?.copyWith(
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
