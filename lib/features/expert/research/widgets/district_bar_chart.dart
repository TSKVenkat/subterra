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

    // Dynamic bar width based on count
    final barWidth = displayStats.length < 5 ? 40.0 : 16.0;

    return BarChart(
      BarChartData(
        alignment: BarChartAlignment.spaceAround,
        maxY: (displayStats.map((d) => (d['avgLevel'] as num).toDouble()).reduce((a, b) => a > b ? a : b)) * 1.2,
        minY: (displayStats.map((d) => (d['avgLevel'] as num).toDouble()).reduce((a, b) => a < b ? a : b)) * 1.2,
        barTouchData: BarTouchData(
          enabled: true,
          touchTooltipData: BarTouchTooltipData(
            getTooltipColor: (group) => const Color(0xFF263238),
            getTooltipItem: (group, groupIndex, rod, rodIndex) {
              return BarTooltipItem(
                '${displayStats[groupIndex]['district']}\n${rod.toY.toStringAsFixed(2)}m',
                const TextStyle(color: Colors.white, fontWeight: FontWeight.bold),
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
                        color: Colors.black87,
                        fontSize: 10,
                        fontWeight: FontWeight.w600,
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
                  style: TextStyle(color: Colors.grey.shade600, fontSize: 10),
                );
              },
            ),
          ),
          topTitles: const AxisTitles(sideTitles: SideTitles(showTitles: false)),
          rightTitles: const AxisTitles(sideTitles: SideTitles(showTitles: false)),
        ),
        gridData: FlGridData(
          show: true,
          drawVerticalLine: false,
          getDrawingHorizontalLine: (value) => FlLine(
            color: Colors.grey.withOpacity(0.1),
            strokeWidth: 1,
            dashArray: [5, 5],
          ),
        ),
        borderData: FlBorderData(show: false),
        barGroups: displayStats.asMap().entries.map((entry) {
          final index = entry.key;
          final stat = entry.value;
          final level = (stat['avgLevel'] as num).toDouble();
          final isNegative = level < 0;
          
          return BarChartGroupData(
            x: index,
            barRods: [
              BarChartRodData(
                toY: level,
                gradient: LinearGradient(
                  begin: Alignment.bottomCenter,
                  end: Alignment.topCenter,
                  colors: isNegative 
                    ? [Colors.red.shade900, Colors.red.shade400]
                    : [Colors.teal.shade900, Colors.teal.shade400],
                ),
                width: barWidth,
                borderRadius: BorderRadius.vertical(
                  top: Radius.circular(isNegative ? 0 : 4),
                  bottom: Radius.circular(isNegative ? 4 : 0),
                ),
                backDrawRodData: BackgroundBarChartRodData(
                  show: true,
                  toY: 0, // Baseline
                  color: Colors.grey.withOpacity(0.1),
                ),
              ),
            ],
          );
        }).toList(),
      ),
    );
  }
}
