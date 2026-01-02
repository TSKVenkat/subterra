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
    return Padding(
      padding: const EdgeInsets.all(24),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Controls
          Row(
            children: [
              // Active Filter Display
              if (widget.stateCode != null) ...[
                Chip(
                  label: Text('State: ${widget.stateCode}'),
                  backgroundColor: Colors.teal.shade50,
                  labelStyle: TextStyle(color: Colors.teal.shade800, fontWeight: FontWeight.bold),
                  side: BorderSide.none,
                ),
                const SizedBox(width: 24),
              ],
              const SizedBox(width: 24),
              // Threshold slider
              Text('Threshold: ${_threshold.toStringAsFixed(1)}σ'),
              SizedBox(
                width: 200,
                child: Slider(
                  value: _threshold,
                  min: 1.5,
                  max: 4.0,
                  divisions: 5,
                  onChanged: (value) => setState(() => _threshold = value),
                ),
              ),
              const Spacer(),
              ElevatedButton.icon(
                onPressed: () => setState(() {}),
                icon: const Icon(Icons.refresh),
                label: const Text('Refresh'),
              ),
            ],
          ),
          const SizedBox(height: 24),

          // Anomalies Table
          Expanded(
            child: Card(
              child: FutureBuilder<List<Map<String, dynamic>>>(
                future: widget.expertService.getAnomalies(
                  state: widget.stateCode,
                  threshold: _threshold,
                ),
                builder: (context, snapshot) {
                  if (snapshot.connectionState == ConnectionState.waiting) {
                    return const Center(child: CircularProgressIndicator());
                  }

                  if (snapshot.hasError) {
                    return Center(child: Text('Error: ${snapshot.error}'));
                  }

                  final anomalies = snapshot.data ?? [];

                  if (anomalies.isEmpty) {
                    return Center(
                      child: Column(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          Icon(Icons.check_circle, size: 64, color: Colors.green.shade300),
                          const SizedBox(height: 16),
                          Text(
                            'No anomalies detected',
                            style: Theme.of(context).textTheme.titleMedium,
                          ),
                          const SizedBox(height: 8),
                          Text(
                            'All readings are within ${_threshold.toStringAsFixed(1)} standard deviations',
                            style: Theme.of(context).textTheme.bodySmall,
                          ),
                        ],
                      ),
                    );
                  }

                  return SingleChildScrollView(
                    child: DataTable(
                      columns: const [
                        DataColumn(label: Text('Severity')),
                        DataColumn(label: Text('Station Code')),
                        DataColumn(label: Text('Level (m)')),
                        DataColumn(label: Text('Z-Score')),
                        DataColumn(label: Text('Deviation')),
                        DataColumn(label: Text('Timestamp')),
                      ],
                      rows: anomalies.map((a) => _buildAnomalyRow(a)).toList(),
                    ),
                  );
                },
              ),
            ),
          ),
        ],
      ),
    );
  }

  DataRow _buildAnomalyRow(Map<String, dynamic> anomaly) {
    final severity = anomaly['severity'] ?? 'WARNING';
    final color = severity == 'CRITICAL' ? Colors.red : Colors.orange;

    return DataRow(
      cells: [
        DataCell(
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
            decoration: BoxDecoration(
              color: color.withOpacity(0.1),
              borderRadius: BorderRadius.circular(4),
            ),
            child: Text(
              severity,
              style: TextStyle(color: color, fontWeight: FontWeight.bold, fontSize: 11),
            ),
          ),
        ),
        DataCell(Text(anomaly['stationCode'] ?? '')),
        DataCell(Text('${(anomaly['level'] as num?)?.toStringAsFixed(2) ?? "N/A"}m')),
        DataCell(Text((anomaly['zScore'] as num?)?.toStringAsFixed(2) ?? 'N/A')),
        DataCell(Text('${(anomaly['deviation'] as num?)?.toStringAsFixed(2) ?? "N/A"}m')),
        DataCell(Text(anomaly['timestamp'] ?? '')),
      ],
    );
  }
}
