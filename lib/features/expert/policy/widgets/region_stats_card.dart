import 'package:flutter/material.dart';
import 'package:subterra/data/services/expert_service.dart';

/// Region Statistics Card Widget
class RegionStatsCard extends StatelessWidget {
  final String stateCode;
  final ExpertService expertService;

  const RegionStatsCard({
    super.key,
    required this.stateCode,
    required this.expertService,
  });

  @override
  Widget build(BuildContext context) {
    return FutureBuilder<Map<String, dynamic>>(
      future: expertService.getRegionStats('state', stateCode),
      builder: (context, snapshot) {
        if (snapshot.connectionState == ConnectionState.waiting) {
          return const Center(child: CircularProgressIndicator());
        }

        if (snapshot.hasError) {
          return Center(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                const Icon(Icons.error_outline, color: Colors.red),
                const SizedBox(height: 8),
                Text('Error loading stats', style: Theme.of(context).textTheme.bodySmall),
              ],
            ),
          );
        }

        final stats = snapshot.data?['regionStats'] ?? {};

        return Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Expanded(
                  child: Text(
                    stateCode,
                    style: Theme.of(context).textTheme.titleLarge,
                  ),
                ),
                _buildRiskBadge(context, stats['riskScore'] ?? 0),
              ],
            ),
            const SizedBox(height: 16),
            _StatTile(
              icon: Icons.location_on,
              label: 'Total Stations',
              value: '${stats['total'] ?? 0}',
              color: Colors.blue,
            ),
            _StatTile(
              icon: Icons.warning,
              label: 'Critical',
              value: '${stats['critical'] ?? 0}',
              color: Colors.red,
            ),
            _StatTile(
              icon: Icons.error_outline,
              label: 'Over-Exploited',
              value: '${stats['overExploited'] ?? 0}',
              color: Colors.orange,
            ),
            _StatTile(
              icon: Icons.check_circle,
              label: 'Safe',
              value: '${stats['safe'] ?? 0}',
              color: Colors.green,
            ),
            const Divider(height: 24),
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text('Avg. Level', style: Theme.of(context).textTheme.bodyMedium),
                Text(
                  stats['avgLevel'] != null
                      ? '${stats['avgLevel'].toStringAsFixed(2)}m'
                      : 'N/A',
                  style: Theme.of(context).textTheme.titleMedium,
                ),
              ],
            ),
            const SizedBox(height: 8),
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text('Trend', style: Theme.of(context).textTheme.bodyMedium),
                _buildTrendChip(stats['trend'] ?? 'STABLE'),
              ],
            ),
          ],
        );
      },
    );
  }

  Widget _buildRiskBadge(BuildContext context, num riskScore) {
    final score = riskScore.toInt();
    Color color;
    String label;

    if (score >= 70) {
      color = Colors.red;
      label = 'HIGH RISK';
    } else if (score >= 40) {
      color = Colors.orange;
      label = 'MODERATE';
    } else {
      color = Colors.green;
      label = 'LOW RISK';
    }

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
      decoration: BoxDecoration(
        color: color.withOpacity(0.1),
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: color),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Text(
            '$score',
            style: TextStyle(
              color: color,
              fontWeight: FontWeight.bold,
            ),
          ),
          const SizedBox(width: 4),
          Text(
            label,
            style: TextStyle(
              color: color,
              fontSize: 10,
              fontWeight: FontWeight.w500,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildTrendChip(String trend) {
    IconData icon;
    Color color;

    switch (trend) {
      case 'IMPROVING':
        icon = Icons.trending_up;
        color = Colors.green;
        break;
      case 'DECLINING':
        icon = Icons.trending_down;
        color = Colors.red;
        break;
      default:
        icon = Icons.trending_flat;
        color = Colors.grey;
    }

    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Icon(icon, size: 20, color: color),
        const SizedBox(width: 4),
        Text(
          trend,
          style: TextStyle(color: color, fontWeight: FontWeight.w500),
        ),
      ],
    );
  }
}

class _StatTile extends StatelessWidget {
  final IconData icon;
  final String label;
  final String value;
  final Color color;

  const _StatTile({
    required this.icon,
    required this.label,
    required this.value,
    required this.color,
  });

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 8),
      child: Row(
        children: [
          Container(
            padding: const EdgeInsets.all(8),
            decoration: BoxDecoration(
              color: color.withOpacity(0.1),
              borderRadius: BorderRadius.circular(8),
            ),
            child: Icon(icon, size: 16, color: color),
          ),
          const SizedBox(width: 12),
          Text(label),
          const Spacer(),
          Text(
            value,
            style: Theme.of(context).textTheme.titleMedium?.copyWith(
              fontWeight: FontWeight.bold,
            ),
          ),
        ],
      ),
    );
  }
}
