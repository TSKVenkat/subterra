import 'package:flutter/material.dart';
import 'package:subterra/data/services/expert_service.dart';

/// District Ranking Widget
class DistrictRanking extends StatelessWidget {
  final String stateCode;
  final ExpertService expertService;

  const DistrictRanking({
    super.key,
    required this.stateCode,
    required this.expertService,
  });

  @override
  Widget build(BuildContext context) {
    return FutureBuilder<List<Map<String, dynamic>>>(
      future: expertService.getDistrictComparison(stateCode),
      builder: (context, snapshot) {
        if (snapshot.connectionState == ConnectionState.waiting) {
          return const Center(child: CircularProgressIndicator());
        }

        if (snapshot.hasError) {
          return Center(child: Text('Error: ${snapshot.error}'));
        }

        final districts = snapshot.data ?? [];

        if (districts.isEmpty) {
          return const Center(child: Text('No district data available'));
        }

        return Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'District Risk Ranking',
              style: Theme.of(context).textTheme.titleMedium,
            ),
            const SizedBox(height: 12),
            Expanded(
              child: ListView.builder(
                itemCount: districts.length,
                itemBuilder: (context, index) {
                  final district = districts[index];
                  return _DistrictTile(
                    rank: index + 1,
                    name: district['name'] ?? 'Unknown',
                    totalStations: district['totalStations'] ?? 0,
                    critical: district['critical'] ?? 0,
                    safe: district['safe'] ?? 0,
                    riskScore: (district['riskScore'] as num?)?.toDouble() ?? 0,
                  );
                },
              ),
            ),
          ],
        );
      },
    );
  }
}

class _DistrictTile extends StatelessWidget {
  final int rank;
  final String name;
  final int totalStations;
  final int critical;
  final int safe;
  final double riskScore;

  const _DistrictTile({
    required this.rank,
    required this.name,
    required this.totalStations,
    required this.critical,
    required this.safe,
    required this.riskScore,
  });

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 8),
      child: Row(
        children: [
          Container(
            width: 28,
            height: 28,
            decoration: BoxDecoration(
              color: _getRankColor(),
              borderRadius: BorderRadius.circular(14),
            ),
            child: Center(
              child: Text(
                '$rank',
                style: const TextStyle(
                  color: Colors.white,
                  fontWeight: FontWeight.bold,
                  fontSize: 12,
                ),
              ),
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  name,
                  style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                    fontWeight: FontWeight.w500,
                  ),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
                Text(
                  '$totalStations stations • $critical critical',
                  style: Theme.of(context).textTheme.bodySmall?.copyWith(
                    color: Colors.grey,
                  ),
                ),
              ],
            ),
          ),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
            decoration: BoxDecoration(
              color: _getScoreColor().withOpacity(0.1),
              borderRadius: BorderRadius.circular(12),
            ),
            child: Text(
              '${riskScore.toInt()}',
              style: TextStyle(
                color: _getScoreColor(),
                fontWeight: FontWeight.bold,
                fontSize: 12,
              ),
            ),
          ),
        ],
      ),
    );
  }

  Color _getRankColor() {
    if (rank <= 3) return Colors.red;
    if (rank <= 5) return Colors.orange;
    return Colors.grey;
  }

  Color _getScoreColor() {
    if (riskScore >= 70) return Colors.red;
    if (riskScore >= 40) return Colors.orange;
    return Colors.green;
  }
}
