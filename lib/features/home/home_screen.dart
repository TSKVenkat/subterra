import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:fl_chart/fl_chart.dart';
import '../../core/theme/app_themes.dart';
import '../../core/constants/app_constants.dart';
import '../../data/providers/water_providers.dart';
import '../../data/providers/role_provider.dart';
import '../../data/models/water_models.dart';
import '../../app/app.dart';

class HomeScreen extends ConsumerStatefulWidget {
  const HomeScreen({super.key});

  @override
  ConsumerState<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends ConsumerState<HomeScreen> {
  // Map states to their main districts for GROUNDWATER data (urban centers)
  static const stateDistrictMap = {
    // States
    'Andhra Pradesh': 'Visakhapatnam',
    'Arunachal Pradesh': 'Papum Pare',
    'Assam': 'Kamrup Metropolitan',
    'Bihar': 'Patna',
    'Chhattisgarh': 'Raipur',
    'Goa': 'North Goa',
    'Gujarat': 'Ahmedabad',
    'Haryana': 'Gurugram',
    'Himachal Pradesh': 'Shimla',
    'Jharkhand': 'Ranchi',
    'Karnataka': 'Bangalore Urban',
    'Kerala': 'Thiruvananthapuram',
    'Madhya Pradesh': 'Indore',
    'Maharashtra': 'Pune',
    'Manipur': 'Imphal West',
    'Meghalaya': 'East Khasi Hills',
    'Mizoram': 'Aizawl',
    'Nagaland': 'Kohima',
    'Odisha': 'Khordha',
    'Punjab': 'Ludhiana',
    'Rajasthan': 'Jaipur',
    'Sikkim': 'East Sikkim',
    'Tamil Nadu': 'Chennai',
    'Telangana': 'Hyderabad',
    'Tripura': 'West Tripura',
    'Uttar Pradesh': 'Lucknow',
    'Uttarakhand': 'Dehradun',
    'West Bengal': 'Kolkata',
    // Union Territories
    'Delhi': 'New Delhi',
    'Chandigarh': 'Chandigarh',
    'Puducherry': 'Puducherry',
    'Jammu and Kashmir': 'Srinagar',
    'Ladakh': 'Leh',
  };

  // Districts with RIVER stations (CWC - near major rivers)
  static const riverDistrictMap = {
    'Karnataka': 'Mysore',       // Cauvery
    'Maharashtra': 'Nasik',       // Godavari
    'Andhra Pradesh': 'Vijayawada', // Krishna
    'Tamil Nadu': 'Thanjavur',    // Cauvery delta
    'Uttar Pradesh': 'Varanasi',  // Ganga
    'Bihar': 'Bhagalpur',         // Ganga
    'West Bengal': 'Murshidabad', // Ganga
    'Gujarat': 'Bharuch',         // Narmada
    'Madhya Pradesh': 'Jabalpur', // Narmada
    'Rajasthan': 'Kota',          // Chambal
    'Telangana': 'Khammam',       // Godavari
    'Odisha': 'Cuttack',          // Mahanadi
    'Jharkhand': 'Dhanbad',       // Damodar
    'Chhattisgarh': 'Bilaspur',   // Mahanadi
    'Punjab': 'Jalandhar',        // Beas
    'Haryana': 'Karnal',          // Yamuna
    'Uttarakhand': 'Haridwar',    // Ganga
    'Assam': 'Dibrugarh',         // Brahmaputra
  };

  // Districts with RESERVOIR stations (major dams)  
  static const reservoirDistrictMap = {
    'Karnataka': 'Mandya',        // KRS Dam
    'Maharashtra': 'Aurangabad',  // Jayakwadi Dam
    'Andhra Pradesh': 'Kurnool',  // Srisailam
    'Tamil Nadu': 'Salem',        // Mettur Dam
    'Gujarat': 'Sabarkantha',     // Dharoi Dam
    'Madhya Pradesh': 'Hoshangabad', // Tawa Dam
    'Rajasthan': 'Udaipur',       // Rana Pratap Sagar
    'Telangana': 'Nalgonda',      // Nagarjuna Sagar
    'Odisha': 'Sambalpur',        // Hirakud
    'Jharkhand': 'Hazaribagh',    // Maithon
    'Kerala': 'Idukki',           // Idukki Dam
    'Punjab': 'Ropar',            // Bhakra-Nangal
  };

  /// Get district for a source type
  String getDistrictForSource(String state, String source) {
    if (source == 'river') {
      return riverDistrictMap[state] ?? stateDistrictMap[state] ?? '';
    } else if (source == 'reservoir') {
      return reservoirDistrictMap[state] ?? stateDistrictMap[state] ?? '';
    }
    return stateDistrictMap[state] ?? '';
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final selectedState = ref.watch(selectedStateProvider);
    final selectedSource = ref.watch(selectedSourceProvider);
    
    // Use selected state or default to Maharashtra
    final readingsState = selectedState.isEmpty ? 'Maharashtra' : selectedState;
    
    // Get the appropriate district based on source type
    // River/reservoir data is in different districts than groundwater
    final readingsDistrict = getDistrictForSource(readingsState, selectedSource);
    
    // Use readingsBySource provider with selected source
    final readingsAsync = ref.watch(readingsBySourceProvider(
      SourceReadingsQuery(
        state: readingsState,
        district: readingsDistrict,
        source: selectedSource,
        days: 7,
      ),
    ));
    
    return Scaffold(
      appBar: AppBar(
        title: const Text('Subterra'),
        actions: [
          IconButton(
            icon: const Icon(Icons.refresh),
            onPressed: () {
              ref.invalidate(readingsBySourceProvider(
                SourceReadingsQuery(
                  state: readingsState,
                  district: readingsDistrict,
                  source: selectedSource,
                  days: 7,
                ),
              ));
            },
          ),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: () async {
          ref.invalidate(readingsBySourceProvider(
            SourceReadingsQuery(
              state: readingsState,
              district: readingsDistrict,
              source: selectedSource,
              days: 7,
            ),
          ));
        },
        child: SingleChildScrollView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // State selector
              _buildStateSelector(theme),
              
              const SizedBox(height: 12),
              
              // Source selector (Groundwater/Reservoir/River)
              _buildSourceSelector(theme, selectedSource),
              
              const SizedBox(height: 20),
              
              // Quick stats cards - from real readings API
              readingsAsync.when(
                loading: () => const Center(child: CircularProgressIndicator()),
                error: (error, stack) => Card(
                  child: Padding(
                    padding: const EdgeInsets.all(16),
                    child: Column(
                      children: [
                        const Icon(Icons.error_outline, color: AppColors.critical),
                        const SizedBox(height: 8),
                        Text('Failed to load readings: ${error.toString().length > 50 ? '${error.toString().substring(0, 50)}...' : error}', style: theme.textTheme.bodySmall),
                        const SizedBox(height: 8),
                        ElevatedButton(
                          onPressed: () => ref.invalidate(readingsBySourceProvider(
                            SourceReadingsQuery(state: readingsState, source: selectedSource, days: 7),
                          )),
                          child: const Text('Retry'),
                        ),
                      ],
                    ),
                  ),
                ),
                data: (readings) => _buildQuickStatsFromReadings(theme, readings),
              ),
              
              const SizedBox(height: 24),
              
              // Water level chart with real data
              readingsAsync.when(
                loading: () => const SizedBox.shrink(),
                error: (_, __) => const SizedBox.shrink(),
                data: (readings) => _buildWaterLevelChartWithData(theme, readings),
              ),
              
              const SizedBox(height: 24),
              
              // Station list summary - extracted from readings data
              readingsAsync.when(
                loading: () => const SizedBox.shrink(),
                error: (_, __) => const SizedBox.shrink(),
                data: (readings) => _buildStationSummaryFromReadings(theme, readings),
              ),
              
              const SizedBox(height: 24),
              
              // Quick actions
              _buildQuickActions(theme),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildSourceSelector(ThemeData theme, String selectedSource) {
    return SingleChildScrollView(
      scrollDirection: Axis.horizontal,
      child: Row(
        children: [
          _SourceChip(
            label: 'Groundwater',
            icon: Icons.water_drop,
            isSelected: selectedSource == 'groundwater',
            color: const Color(0xFF2196F3),
            onTap: () => ref.read(selectedSourceProvider.notifier).state = 'groundwater',
          ),
          const SizedBox(width: 8),
          _SourceChip(
            label: 'Reservoir',
            icon: Icons.water,
            isSelected: selectedSource == 'reservoir',
            color: const Color(0xFF4CAF50),
            onTap: () => ref.read(selectedSourceProvider.notifier).state = 'reservoir',
          ),
          const SizedBox(width: 8),
          _SourceChip(
            label: 'River',
            icon: Icons.waves,
            isSelected: selectedSource == 'river',
            color: const Color(0xFF00BCD4),
            onTap: () => ref.read(selectedSourceProvider.notifier).state = 'river',
          ),
        ],
      ),
    );
  }

  Widget _buildStateSelector(ThemeData theme) {
    final selectedState = ref.watch(selectedStateProvider);
    
    // Generate sorted state list from the map
    final stateList = stateDistrictMap.keys.toList()..sort();
    
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
      decoration: BoxDecoration(
        color: theme.colorScheme.surfaceContainerHighest,
        borderRadius: BorderRadius.circular(12),
      ),
      child: DropdownButtonHideUnderline(
        child: DropdownButton<String>(
          value: selectedState.isEmpty ? 'ALL' : selectedState,
          isExpanded: true,
          icon: const Icon(Icons.keyboard_arrow_down),
          menuMaxHeight: 400, // Allow scrolling for many states
          items: [
            const DropdownMenuItem(value: 'ALL', child: Text('All States')),
            ...stateList.map((state) => DropdownMenuItem(
              value: state,
              child: Text(state),
            )),
          ],
          onChanged: (value) {
            if (value != null) {
              ref.read(selectedStateProvider.notifier).state = value == 'ALL' ? '' : value;
            }
          },
        ),
      ),
    );
  }

  Widget _buildQuickStats(ThemeData theme, List<Station> stations) {
    // Calculate real stats from stations
    final totalStations = stations.length;
    final criticalStations = stations.where((s) => 
      s.currentLevel != null && s.currentLevel! < AppConstants.criticalLevel
    ).length;
    
    final levelsWithData = stations.where((s) => s.currentLevel != null).toList();
    final avgLevel = levelsWithData.isEmpty 
        ? 0.0 
        : levelsWithData.map((s) => s.currentLevel!).reduce((a, b) => a + b) / levelsWithData.length;
    
    return Row(
      children: [
        Expanded(
          child: _StatCard(
            title: 'Stations',
            value: '$totalStations',
            icon: Icons.sensors,
            color: AppColors.primary,
          ),
        ),
        const SizedBox(width: 12),
        Expanded(
          child: _StatCard(
            title: 'Critical',
            value: '$criticalStations',
            icon: Icons.warning_amber,
            color: criticalStations > 0 ? AppColors.critical : AppColors.safe,
          ),
        ),
        const SizedBox(width: 12),
        Expanded(
          child: _StatCard(
            title: 'Avg Depth',
            value: levelsWithData.isEmpty ? 'N/A' : '${avgLevel.toStringAsFixed(1)}m',
            icon: Icons.water_drop,
            color: AppColors.primary,
          ),
        ),
      ],
    );
  }

  Widget _buildQuickStatsFromReadings(ThemeData theme, List<WaterReading> readings) {
    // Calculate real stats from water readings
    final uniqueStations = readings.map((r) => r.stationCode).toSet().length;
    final totalReadings = readings.length;
    
    // Calculate average depth from readings
    final avgLevel = readings.isEmpty 
        ? 0.0 
        : readings.map((r) => r.level.abs()).reduce((a, b) => a + b) / readings.length;
    
    return Row(
      children: [
        Expanded(
          child: _StatCard(
            title: 'Stations',
            value: '$uniqueStations',
            icon: Icons.sensors,
            color: AppColors.primary,
          ),
        ),
        const SizedBox(width: 12),
        Expanded(
          child: _StatCard(
            title: 'Readings',
            value: '$totalReadings',
            icon: Icons.data_usage,
            color: AppColors.safe,
          ),
        ),
        const SizedBox(width: 12),
        Expanded(
          child: _StatCard(
            title: 'Avg Level',
            value: readings.isEmpty ? 'N/A' : '${avgLevel.toStringAsFixed(1)}m',
            icon: Icons.water_drop,
            color: AppColors.primary,
          ),
        ),
      ],
    );
  }

  Widget _buildWaterLevelChart(ThemeData theme) {
    // Fallback chart when no data
    return _buildWaterLevelChartWithData(theme, []);
  }

  Widget _buildWaterLevelChartWithData(ThemeData theme, List<WaterReading> readings) {
    // Group readings by timestamp (last 7 days of data)
    final sortedReadings = List<WaterReading>.from(readings)
      ..sort((a, b) => a.timestamp.compareTo(b.timestamp));
    
    // Take last 20 readings for the chart
    final chartData = sortedReadings.length > 20 
        ? sortedReadings.sublist(sortedReadings.length - 20)
        : sortedReadings;

    // Get unique station names
    final stationNames = readings.map((r) => r.stationName ?? r.stationCode).toSet().take(3).join(', ');

    // Calculate time-based min/max for proper spacing
    double minX = 0;
    double maxX = 0;
    double minY = 0;
    double maxY = 10;
    Duration timeRange = Duration.zero;
    
    if (chartData.isNotEmpty) {
      minX = chartData.first.timestamp.millisecondsSinceEpoch.toDouble();
      maxX = chartData.last.timestamp.millisecondsSinceEpoch.toDouble();
      timeRange = Duration(milliseconds: (maxX - minX).toInt());
      
      // Ensure there's at least some range for the chart
      if (maxX == minX) {
        maxX = minX + 3600000; // Add 1 hour if all same timestamp
        timeRange = const Duration(hours: 1);
      }
      
      // Calculate Y range from data
      final levels = chartData.map((r) => r.level.abs()).toList();
      minY = levels.reduce((a, b) => a < b ? a : b);
      maxY = levels.reduce((a, b) => a > b ? a : b);
      
      // Add 10% padding to Y range
      final yPadding = (maxY - minY) * 0.1;
      minY = (minY - yPadding).clamp(0, double.infinity);
      maxY = maxY + yPadding;
      
      // Ensure minimum range
      if (maxY - minY < 1) {
        minY = minY - 0.5;
        maxY = maxY + 0.5;
      }
    }

    // Determine smart label format based on time range
    String formatTimeLabel(DateTime dt) {
      if (timeRange.inDays > 7) {
        // Show date only for multi-week data
        return '${dt.day}/${dt.month}';
      } else if (timeRange.inDays > 1) {
        // Show day and hour for multi-day data
        return '${dt.day}/${dt.month}\n${dt.hour}:00';
      } else if (timeRange.inHours > 6) {
        // Show hour and minute for same-day data
        return '${dt.hour.toString().padLeft(2, '0')}:${dt.minute.toString().padLeft(2, '0')}';
      } else {
        // Show precise time for short intervals
        return '${dt.hour.toString().padLeft(2, '0')}:${dt.minute.toString().padLeft(2, '0')}';
      }
    }

    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text(
                  'Water Level Trend',
                  style: theme.textTheme.titleMedium?.copyWith(
                    fontWeight: FontWeight.w600,
                  ),
                ),
                if (chartData.isNotEmpty)
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                    decoration: BoxDecoration(
                      color: AppColors.safe.withOpacity(0.2),
                      borderRadius: BorderRadius.circular(8),
                    ),
                    child: Text(
                      '${chartData.length} readings',
                      style: TextStyle(fontSize: 12, color: AppColors.safe),
                    ),
                  ),
              ],
            ),
            const SizedBox(height: 4),
            Text(
              chartData.isEmpty 
                  ? 'Select a state to view data'
                  : 'Stations: $stationNames${readings.map((r) => r.stationName).toSet().length > 3 ? '...' : ''}',
              style: theme.textTheme.bodySmall?.copyWith(
                color: AppColors.textSecondary,
              ),
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
            ),
            const SizedBox(height: 16),
            SizedBox(
              height: 180,
              child: chartData.isEmpty
                  ? Center(
                      child: Column(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          Icon(Icons.show_chart, size: 48, color: AppColors.textSecondary.withOpacity(0.5)),
                          const SizedBox(height: 8),
                          Text(
                            'No readings available',
                            style: theme.textTheme.bodySmall?.copyWith(
                              color: AppColors.textSecondary,
                            ),
                          ),
                        ],
                      ),
                    )
                  : LineChart(
                      LineChartData(
                        gridData: FlGridData(
                          show: true,
                          drawVerticalLine: false,
                          horizontalInterval: ((maxY - minY) / 4).clamp(1, 100),
                          getDrawingHorizontalLine: (value) => FlLine(
                            color: AppColors.textSecondary.withOpacity(0.2),
                            strokeWidth: 1,
                          ),
                        ),
                        titlesData: FlTitlesData(
                          bottomTitles: AxisTitles(
                            sideTitles: SideTitles(
                              showTitles: true,
                              reservedSize: 40,
                              interval: (maxX - minX) / 4, // Show ~5 labels
                              getTitlesWidget: (value, meta) {
                                // Skip if outside bounds
                                if (value < minX || value > maxX) {
                                  return const SizedBox.shrink();
                                }
                                final dateTime = DateTime.fromMillisecondsSinceEpoch(value.toInt());
                                return Padding(
                                  padding: const EdgeInsets.only(top: 8),
                                  child: Text(
                                    formatTimeLabel(dateTime),
                                    style: const TextStyle(fontSize: 8),
                                    textAlign: TextAlign.center,
                                  ),
                                );
                              },
                            ),
                          ),
                          leftTitles: AxisTitles(
                            sideTitles: SideTitles(
                              showTitles: true,
                              reservedSize: 45,
                              interval: ((maxY - minY) / 4).clamp(1, 100),
                              getTitlesWidget: (value, meta) {
                                if (value < minY || value > maxY) {
                                  return const SizedBox.shrink();
                                }
                                return Text(
                                  '${value.toStringAsFixed(1)}m',
                                  style: const TextStyle(fontSize: 9),
                                );
                              },
                            ),
                          ),
                          rightTitles: const AxisTitles(sideTitles: SideTitles(showTitles: false)),
                          topTitles: const AxisTitles(sideTitles: SideTitles(showTitles: false)),
                        ),
                        borderData: FlBorderData(show: false),
                        minX: minX,
                        maxX: maxX,
                        minY: minY,
                        maxY: maxY,
                        lineBarsData: [
                          LineChartBarData(
                            spots: chartData.map((r) => 
                              FlSpot(r.timestamp.millisecondsSinceEpoch.toDouble(), r.level.abs())
                            ).toList(),
                            isCurved: true,
                            color: AppColors.primary,
                            barWidth: 2,
                            isStrokeCapRound: true,
                            dotData: FlDotData(
                              show: true,
                              getDotPainter: (spot, percent, barData, index) {
                                return FlDotCirclePainter(
                                  radius: 3,
                                  color: AppColors.primary,
                                  strokeWidth: 1,
                                  strokeColor: Colors.white,
                                );
                              },
                            ),
                            belowBarData: BarAreaData(
                              show: true,
                              color: AppColors.primary.withOpacity(0.1),
                            ),
                          ),
                        ],
                        lineTouchData: LineTouchData(
                          touchTooltipData: LineTouchTooltipData(
                            getTooltipItems: (touchedSpots) => touchedSpots.map((spot) {
                              // Find the reading by timestamp
                              final timestamp = spot.x.toInt();
                              final reading = chartData.firstWhere(
                                (r) => r.timestamp.millisecondsSinceEpoch == timestamp,
                                orElse: () => chartData.first,
                              );
                              final dt = DateTime.fromMillisecondsSinceEpoch(timestamp);
                              return LineTooltipItem(
                                '${reading.level.toStringAsFixed(2)}m\n${reading.stationName ?? reading.stationCode}\n${dt.day}/${dt.month} ${dt.hour.toString().padLeft(2, '0')}:${dt.minute.toString().padLeft(2, '0')}',
                                const TextStyle(color: Colors.white, fontSize: 11),
                              );
                            }).toList(),
                          ),
                        ),
                      ),
                    ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildStationSummary(ThemeData theme, List<Station> stations) {
    if (stations.isEmpty) {
      return Card(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Center(
            child: Column(
              children: [
                Icon(Icons.info_outline, size: 48, color: AppColors.textSecondary),
                const SizedBox(height: 12),
                Text(
                  'No stations found for selected state',
                  style: theme.textTheme.bodyMedium?.copyWith(
                    color: AppColors.textSecondary,
                  ),
                ),
              ],
            ),
          ),
        ),
      );
    }
    
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          'Stations (${stations.length})',
          style: theme.textTheme.titleMedium?.copyWith(
            fontWeight: FontWeight.w600,
          ),
        ),
        const SizedBox(height: 8),
        ...stations.take(5).map((station) => Card(
          margin: const EdgeInsets.only(bottom: 8),
          child: ListTile(
            onTap: () {
              Navigator.of(context).pushNamed('/station', arguments: station);
            },
            leading: CircleAvatar(
              backgroundColor: AppColors.primary.withOpacity(0.1),
              child: const Icon(Icons.water_drop, color: AppColors.primary),
            ),
            title: Text(station.name),
            subtitle: Text('${station.state} • ${station.district}'),
            trailing: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                Text(
                  station.currentLevel != null 
                      ? '${station.currentLevel!.toStringAsFixed(1)}m' 
                      : 'Tap to load',
                  style: theme.textTheme.bodyMedium?.copyWith(
                    fontWeight: FontWeight.bold,
                    color: station.currentLevel != null ? AppColors.primary : AppColors.textSecondary,
                  ),
                ),
                const SizedBox(height: 2),
                const Icon(Icons.chevron_right, size: 16, color: AppColors.textSecondary),
              ],
            ),
          ),
        )),
        if (stations.length > 5)
          Center(
            child: TextButton.icon(
              onPressed: () {
                // Navigate to map tab (index 1)
                MainNavigationScreen.switchToTab(context, 1);
              },
              icon: const Icon(Icons.map),
              label: Text('View all ${stations.length} stations on map'),
            ),
          ),
      ],
    );
  }

  /// Build station summary from readings data
  /// Extracts unique stations from the readings and displays them
  Widget _buildStationSummaryFromReadings(ThemeData theme, List<WaterReading> readings) {
    if (readings.isEmpty) {
      return Card(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Center(
            child: Column(
              children: [
                Icon(Icons.info_outline, size: 48, color: AppColors.textSecondary),
                const SizedBox(height: 12),
                Text(
                  'No stations found for selected state',
                  style: theme.textTheme.bodyMedium?.copyWith(
                    color: AppColors.textSecondary,
                  ),
                ),
              ],
            ),
          ),
        ),
      );
    }
    
    // Extract unique stations with their latest reading
    final Map<String, WaterReading> uniqueStations = {};
    for (final reading in readings) {
      final key = reading.stationCode;
      if (!uniqueStations.containsKey(key) || 
          reading.timestamp.isAfter(uniqueStations[key]!.timestamp)) {
        uniqueStations[key] = reading;
      }
    }
    
    final stationList = uniqueStations.values.toList()
      ..sort((a, b) => (a.stationName ?? a.stationCode).compareTo(b.stationName ?? b.stationCode));
    
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          'Stations (${stationList.length})',
          style: theme.textTheme.titleMedium?.copyWith(
            fontWeight: FontWeight.w600,
          ),
        ),
        const SizedBox(height: 8),
        ...stationList.take(5).map((reading) => Card(
          margin: const EdgeInsets.only(bottom: 8),
          child: ListTile(
            leading: CircleAvatar(
              backgroundColor: AppColors.primary.withOpacity(0.1),
              child: const Icon(Icons.water_drop, color: AppColors.primary),
            ),
            title: Text(
              reading.stationName ?? reading.stationCode,
              style: const TextStyle(fontWeight: FontWeight.w500),
            ),
            subtitle: Text(
              'Code: ${reading.stationCode}',
              style: TextStyle(fontSize: 12, color: AppColors.textSecondary),
            ),
            trailing: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                Text(
                  '${reading.level.toStringAsFixed(1)}m',
                  style: theme.textTheme.bodyMedium?.copyWith(
                    fontWeight: FontWeight.bold,
                    color: AppColors.primary,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  '${reading.timestamp.day}/${reading.timestamp.month} ${reading.timestamp.hour.toString().padLeft(2, '0')}:${reading.timestamp.minute.toString().padLeft(2, '0')}',
                  style: TextStyle(fontSize: 10, color: AppColors.textSecondary),
                ),
              ],
            ),
          ),
        )),
        if (stationList.length > 5)
          Center(
            child: TextButton.icon(
              onPressed: () {
                // Navigate to map tab (index 1)
                MainNavigationScreen.switchToTab(context, 1);
              },
              icon: const Icon(Icons.map),
              label: Text('View all ${stationList.length} stations on map'),
            ),
          ),
      ],
    );
  }

  Widget _buildQuickActions(ThemeData theme) {
    final role = ref.watch(userRoleProvider);
    final showExport = RoleFeatures.showExportFeatures(role);
    
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          'Quick Actions',
          style: theme.textTheme.titleMedium?.copyWith(
            fontWeight: FontWeight.w600,
          ),
        ),
        const SizedBox(height: 12),
        Row(
          children: [
            Expanded(
              child: _ActionButton(
                icon: Icons.add_alert,
                label: 'Set Alert',
                onTap: () {},
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: _ActionButton(
                icon: Icons.report,
                label: 'Report',
                onTap: () {},
              ),
            ),
            if (showExport) ...[
              const SizedBox(width: 12),
              Expanded(
                child: _ActionButton(
                  icon: Icons.download,
                  label: 'Export',
                  onTap: () {},
                ),
              ),
            ],
          ],
        ),
      ],
    );
  }
}

class _StatCard extends StatelessWidget {
  final String title;
  final String value;
  final IconData icon;
  final Color color;

  const _StatCard({
    required this.title,
    required this.value,
    required this.icon,
    required this.color,
  });

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          children: [
            Icon(icon, color: color, size: 28),
            const SizedBox(height: 8),
            Text(
              value,
              style: Theme.of(context).textTheme.titleLarge?.copyWith(
                fontWeight: FontWeight.bold,
                color: color,
              ),
            ),
            const SizedBox(height: 4),
            Text(
              title,
              style: Theme.of(context).textTheme.bodySmall?.copyWith(
                color: AppColors.textSecondary,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _ActionButton extends StatelessWidget {
  final IconData icon;
  final String label;
  final VoidCallback onTap;

  const _ActionButton({
    required this.icon,
    required this.label,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(12),
      child: Container(
        padding: const EdgeInsets.symmetric(vertical: 16),
        decoration: BoxDecoration(
          color: Theme.of(context).colorScheme.surfaceContainerHighest,
          borderRadius: BorderRadius.circular(12),
        ),
        child: Column(
          children: [
            Icon(icon, color: AppColors.primary),
            const SizedBox(height: 8),
            Text(
              label,
              style: Theme.of(context).textTheme.bodySmall?.copyWith(
                fontWeight: FontWeight.w500,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _SourceChip extends StatelessWidget {
  final String label;
  final IconData icon;
  final bool isSelected;
  final Color color;
  final VoidCallback onTap;

  const _SourceChip({
    required this.label,
    required this.icon,
    required this.isSelected,
    required this.color,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 200),
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
        decoration: BoxDecoration(
          color: isSelected ? color : color.withOpacity(0.1),
          borderRadius: BorderRadius.circular(20),
          border: Border.all(
            color: color,
            width: isSelected ? 2 : 1,
          ),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(
              icon,
              size: 18,
              color: isSelected ? Colors.white : color,
            ),
            const SizedBox(width: 6),
            Text(
              label,
              style: TextStyle(
                color: isSelected ? Colors.white : color,
                fontWeight: FontWeight.w600,
                fontSize: 13,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
