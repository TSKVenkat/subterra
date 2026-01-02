import 'package:fl_chart/fl_chart.dart';
import 'package:flutter/material.dart';

class DistrictBarChart extends StatelessWidget {
  final List<Map<String, dynamic>> districtStats;

  const DistrictBarChart({super.key, required this.districtStats});

  @override
  Widget build(BuildContext context) {
    if (districtStats.isEmpty) {
      return const Center(child: Text('No district data available'));
    }

    // Take top 10 districts if too many
    final displayStats = districtStats.length > 10 
        ? districtStats.sublist(0, 10) 
        : districtStats;

    return BarChart(
      BarChartData(
        alignment: BarChartAlignment.spaceAround,
        maxY: (displayStats.map((d) => (d['avgLevel'] as num).toDouble()).reduce((a, b) => a > b ? a : b)) * 1.2,
        barTouchData: BarTouchData(
          enabled: true,
          touchTooltipData: BarTouchTooltipData(
            getTooltipColor: (group) => Colors.blueGrey.shade800,
            getTooltipItem: (group, groupIndex, rod, rodIndex) {
              return BarTooltipItem(
                '${displayStats[groupIndex]['district']}\n${rod.toY.toStringAsFixed(2)}m',
                const TextStyle(color: Colors.white),
              );
            },
          ),
        ),
        titlesData: FlTitlesData(
          show: true,
          bottomTitles: AxisTitles(
            sideTitles: SideTitles(
              showTitles: true,
              getTitlesWidget: (value, meta) {
                final index = value.toInt();
                if (index < 0 || index >= displayStats.length) return const SizedBox();
                return Padding(
                  padding: const EdgeInsets.only(top: 8.0),
                  child: Transform.rotate(
                    angle: -0.5,
                    child: Text(
                      displayStats[index]['district'],
                      style: const TextStyle(
                        color: Colors.black54,
                        fontSize: 10,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                  ),
                );
              },
              reservedSize: 60,
            ),
          ),
          leftTitles: AxisTitles(
            sideTitles: SideTitles(
              showTitles: true,
              reservedSize: 40,
              getTitlesWidget: (value, meta) {
                return Text(
                  value.toStringAsFixed(0),
                  style: const TextStyle(color: Colors.black54, fontSize: 10),
                );
              },
            ),
          ),
          topTitles: const AxisTitles(sideTitles: SideTitles(showTitles: false)),
          rightTitles: const AxisTitles(sideTitles: SideTitles(showTitles: false)),
        ),
        gridData: const FlGridData(show: false),
        borderData: FlBorderData(show: false),
        barGroups: displayStats.asMap().entries.map((entry) {
          final index = entry.key;
          final stat = entry.value;
          final level = (stat['avgLevel'] as num).toDouble();
          
          return BarChartGroupData(
            x: index,
            barRods: [
              BarChartRodData(
                toY: level,
                color: level < 0 ? Colors.red.shade400 : Colors.teal.shade400,
                width: 16,
                borderRadius: const BorderRadius.vertical(top: Radius.circular(4)),
              ),
            ],
          );
        }).toList(),
      ),
    );
  }
}
