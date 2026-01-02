import 'package:flutter/material.dart';
import 'package:subterra/data/services/expert_service.dart';

/// Anomaly Table Widget - Display detected anomalies
class AnomalyTable extends StatefulWidget {
  final ExpertService expertService;
  final String? stateCode;

  const AnomalyTable({
    super.key, 
    required this.expertService,
    this.stateCode,
  });

  @override
  State<AnomalyTable> createState() => _AnomalyTableState();
}

class _AnomalyTableState extends State<AnomalyTable> {
  double _threshold = 2.5;

  @override
  Widget build(BuildContext context) {
    // Compact layout for embedded dashboard use
    return FutureBuilder<List<Map<String, dynamic>>>(
      future: widget.expertService.getAnomalies(
        state: widget.stateCode,
        threshold: _threshold,
      ),
      builder: (context, snapshot) {
        if (snapshot.connectionState == ConnectionState.waiting) {
          return const Center(child: CircularProgressIndicator());
        }

        if (snapshot.hasError) {
          return Center(
            child: Text(
              'Error loading anomalies',
              style: TextStyle(color: Colors.grey.shade600),
            ),
          );
        }

        final anomalies = snapshot.data ?? [];

        if (anomalies.isEmpty) {
          return Center(
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Icon(Icons.check_circle_outline, size: 48, color: Colors.green.shade400),
                const SizedBox(height: 12),
                Text(
                  'No anomalies detected',
                  style: TextStyle(
                    color: Colors.grey.shade700,
                    fontWeight: FontWeight.w600,
                    fontSize: 14,
                  ),
                ),
              ],
            ),
          );
        }

        // Use ListView for compact display
        return ListView.separated(
          padding: const EdgeInsets.all(8),
          itemCount: anomalies.take(10).length, // Limit to 10 for compact view
          separatorBuilder: (_, __) => const Divider(height: 1),
          itemBuilder: (context, index) {
            final a = anomalies[index];
            return _buildAnomalyTile(a);
          },
        );
      },
    );
  }

  Widget _buildAnomalyTile(Map<String, dynamic> anomaly) {
    final severity = anomaly['severity'] ?? 'WARNING';
    final isCritical = severity == 'CRITICAL';
    final color = isCritical ? Colors.red.shade700 : Colors.orange.shade700;

    return ListTile(
      dense: true,
      contentPadding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
      leading: Container(
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
        decoration: BoxDecoration(
          color: color.withOpacity(0.1),
          borderRadius: BorderRadius.circular(12),
        ),
        child: Text(
          severity,
          style: TextStyle(color: color, fontWeight: FontWeight.bold, fontSize: 9),
        ),
      ),
      title: Text(
        anomaly['stationCode'] ?? 'Unknown',
        style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 12),
      ),
      subtitle: Text(
        'Level: ${(anomaly['level'] as num?)?.toStringAsFixed(2) ?? "N/A"}m  •  Z: ${(anomaly['zScore'] as num?)?.toStringAsFixed(1) ?? "N/A"}',
        style: TextStyle(color: Colors.grey.shade600, fontSize: 10),
      ),
      trailing: Text(
        '${(anomaly['deviation'] as num?)?.toStringAsFixed(1) ?? "?"}m',
        style: TextStyle(color: color, fontWeight: FontWeight.bold, fontSize: 11),
      ),
    );
  }
}
