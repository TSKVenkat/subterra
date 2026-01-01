import 'package:flutter/material.dart';
import 'package:subterra/data/services/expert_service.dart';

/// Heatmap View Widget - Placeholder for map integration
class HeatmapView extends StatelessWidget {
  final String stateCode;
  final ExpertService expertService;

  const HeatmapView({
    super.key,
    required this.stateCode,
    required this.expertService,
  });

  @override
  Widget build(BuildContext context) {
    return FutureBuilder<List<Map<String, dynamic>>>(
      future: expertService.getHeatmapData(stateCode),
      builder: (context, snapshot) {
        if (snapshot.connectionState == ConnectionState.waiting) {
          return const Center(child: CircularProgressIndicator());
        }

        if (snapshot.hasError) {
          return Center(
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                const Icon(Icons.error_outline, size: 48, color: Colors.red),
                const SizedBox(height: 16),
                Text('Error loading heatmap: ${snapshot.error}'),
              ],
            ),
          );
        }

        final points = snapshot.data ?? [];

        if (points.isEmpty) {
          return Center(
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Icon(Icons.map_outlined, size: 64, color: Colors.grey.shade400),
                const SizedBox(height: 16),
                Text(
                  'No heatmap data for $stateCode',
                  style: Theme.of(context).textTheme.bodyLarge,
                ),
              ],
            ),
          );
        }

        return Stack(
          children: [
            // Simulated Map Background
            Container(
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                  colors: [
                    Colors.blue.shade50,
                    Colors.green.shade50,
                  ],
                ),
              ),
            ),
            // Heatmap Points Grid
            Padding(
              padding: const EdgeInsets.all(24),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  // Legend
                  Row(
                    children: [
                      _LegendItem(color: Colors.green, label: 'Safe'),
                      const SizedBox(width: 16),
                      _LegendItem(color: Colors.yellow, label: 'Moderate'),
                      const SizedBox(width: 16),
                      _LegendItem(color: Colors.orange, label: 'Warning'),
                      const SizedBox(width: 16),
                      _LegendItem(color: Colors.red, label: 'Critical'),
                    ],
                  ),
                  const SizedBox(height: 16),
                  Expanded(
                    child: GridView.builder(
                      gridDelegate: const SliverGridDelegateWithMaxCrossAxisExtent(
                        maxCrossAxisExtent: 100,
                        mainAxisSpacing: 8,
                        crossAxisSpacing: 8,
                      ),
                      itemCount: points.length,
                      itemBuilder: (context, index) {
                        final point = points[index];
                        return _HeatmapPoint(
                          intensity: (point['intensity'] as num?)?.toDouble() ?? 0.5,
                          level: (point['level'] as num?)?.toDouble(),
                          district: point['district'] ?? 'Unknown',
                          stationCode: point['stationCode'] ?? '',
                        );
                      },
                    ),
                  ),
                ],
              ),
            ),
            // Info Overlay
            Positioned(
              right: 16,
              bottom: 16,
              child: Card(
                child: Padding(
                  padding: const EdgeInsets.all(12),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Text(
                        '$stateCode',
                        style: Theme.of(context).textTheme.titleMedium,
                      ),
                      Text(
                        '${points.length} monitoring points',
                        style: Theme.of(context).textTheme.bodySmall,
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ],
        );
      },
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
          width: 16,
          height: 16,
          decoration: BoxDecoration(
            color: color,
            borderRadius: BorderRadius.circular(4),
          ),
        ),
        const SizedBox(width: 4),
        Text(label, style: Theme.of(context).textTheme.bodySmall),
      ],
    );
  }
}

class _HeatmapPoint extends StatelessWidget {
  final double intensity;
  final double? level;
  final String district;
  final String stationCode;

  const _HeatmapPoint({
    required this.intensity,
    this.level,
    required this.district,
    required this.stationCode,
  });

  @override
  Widget build(BuildContext context) {
    return Tooltip(
      message: '$district\n$stationCode\nLevel: ${level?.toStringAsFixed(2) ?? "N/A"}m',
      child: Container(
        decoration: BoxDecoration(
          color: _getColor().withOpacity(0.7),
          borderRadius: BorderRadius.circular(8),
          border: Border.all(
            color: _getColor(),
            width: 2,
          ),
        ),
        child: Center(
          child: level != null
              ? Text(
                  '${level!.toStringAsFixed(1)}',
                  style: const TextStyle(
                    color: Colors.white,
                    fontWeight: FontWeight.bold,
                    fontSize: 12,
                  ),
                )
              : const Icon(Icons.location_on, color: Colors.white, size: 20),
        ),
      ),
    );
  }

  Color _getColor() {
    if (intensity >= 0.8) return Colors.red;
    if (intensity >= 0.6) return Colors.orange;
    if (intensity >= 0.4) return Colors.yellow.shade700;
    return Colors.green;
  }
}
