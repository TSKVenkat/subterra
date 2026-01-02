import 'package:flutter/material.dart';
import 'package:subterra/data/services/expert_service.dart';

/// Correlation Chart Widget
class CorrelationChart extends StatelessWidget {
  final ExpertService expertService;
  final String? stateCode;

  const CorrelationChart({
    super.key,
    required this.expertService,
    this.stateCode,
  });

  @override
  Widget build(BuildContext context) {
    return FutureBuilder<Map<String, dynamic>>(
      future: expertService.getCorrelations(stateCode),
      builder: (context, snapshot) {
        if (snapshot.connectionState == ConnectionState.waiting) {
          return const Center(child: CircularProgressIndicator());
        }

        if (snapshot.hasError) {
          return Center(child: Text('Error: ${snapshot.error}'));
        }

        final correlations = snapshot.data?['correlations'] ?? {};

        return Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'Feature Correlations',
              style: Theme.of(context).textTheme.titleLarge,
            ),
            const SizedBox(height: 8),
            Text(
              'Pearson correlation coefficients between water level and environmental factors',
              style: Theme.of(context).textTheme.bodySmall?.copyWith(color: Colors.grey),
            ),
            const SizedBox(height: 24),
            Expanded(
              child: ListView(
                children: [
                  _CorrelationBar(
                    label: 'Rainfall',
                    value: (correlations['level_rainfall'] as num?)?.toDouble() ?? 0,
                    description: 'Water level ↔ Precipitation',
                  ),
                  const SizedBox(height: 16),
                  _CorrelationBar(
                    label: 'Temperature',
                    value: (correlations['level_temperature'] as num?)?.toDouble() ?? 0,
                    description: 'Water level ↔ Temperature',
                  ),
                  const SizedBox(height: 16),
                  _CorrelationBar(
                    label: 'Seasonality',
                    value: (correlations['level_month'] as num?)?.toDouble() ?? 0,
                    description: 'Water level ↔ Month of year',
                  ),
                  const SizedBox(height: 16),
                  _CorrelationBar(
                    label: 'Rain-Temp Interaction',
                    value: (correlations['rainfall_temperature'] as num?)?.toDouble() ?? 0,
                    description: 'Precipitation ↔ Temperature',
                  ),
                ],
              ),
            ),
            const Divider(),
            const SizedBox(height: 8),
            Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                _LegendItem(color: Colors.red, label: 'Strong Negative'),
                const SizedBox(width: 16),
                _LegendItem(color: Colors.grey, label: 'Weak'),
                const SizedBox(width: 16),
                _LegendItem(color: Colors.green, label: 'Strong Positive'),
              ],
            ),
          ],
        );
      },
    );
  }
}

class _CorrelationBar extends StatelessWidget {
  final String label;
  final double value;
  final String description;

  const _CorrelationBar({
    required this.label,
    required this.value,
    required this.description,
  });

  @override
  Widget build(BuildContext context) {
    final absValue = value.abs();
    final color = value > 0.3
        ? Colors.green
        : value < -0.3
            ? Colors.red
            : Colors.grey;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            Expanded(
              child: Text(
                label,
                style: Theme.of(context).textTheme.titleSmall,
              ),
            ),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
              decoration: BoxDecoration(
                color: color.withOpacity(0.1),
                borderRadius: BorderRadius.circular(4),
              ),
              child: Text(
                value.toStringAsFixed(3),
                style: TextStyle(
                  color: color,
                  fontWeight: FontWeight.bold,
                  fontFamily: 'monospace',
                ),
              ),
            ),
          ],
        ),
        const SizedBox(height: 4),
        Text(
          description,
          style: Theme.of(context).textTheme.bodySmall?.copyWith(color: Colors.grey),
        ),
        const SizedBox(height: 8),
        Stack(
          children: [
            Container(
              height: 8,
              decoration: BoxDecoration(
                color: Colors.grey.shade200,
                borderRadius: BorderRadius.circular(4),
              ),
            ),
            FractionallySizedBox(
              widthFactor: absValue.clamp(0, 1),
              alignment: value >= 0 ? Alignment.centerLeft : Alignment.centerRight,
              child: Container(
                height: 8,
                decoration: BoxDecoration(
                  color: color,
                  borderRadius: BorderRadius.circular(4),
                ),
              ),
            ),
          ],
        ),
      ],
    );
  }
}

class _LegendItem extends StatelessWidget {
  final Color color;
  final String label;

  const _LegendItem({required this.color, required this.label});

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Container(
          width: 12,
          height: 12,
          decoration: BoxDecoration(
            color: color,
            borderRadius: BorderRadius.circular(2),
          ),
        ),
        const SizedBox(width: 4),
        Text(label, style: Theme.of(context).textTheme.bodySmall),
      ],
    );
  }
}
