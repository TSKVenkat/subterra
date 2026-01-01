import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:latlong2/latlong.dart';
import 'package:flutter_map_marker_cluster/flutter_map_marker_cluster.dart';
import '../../core/theme/app_themes.dart';
import '../../core/constants/app_constants.dart';
import '../../data/providers/water_providers.dart';
import '../../data/repositories/water_repository.dart';
import '../../data/models/water_models.dart';

/// Simple station data extracted from readings
class MapStation {
  final String code;
  final String name;
  final double level;
  final DateTime timestamp;
  final String state;
  final String district;

  MapStation({
    required this.code,
    required this.name,
    required this.level,
    required this.timestamp,
    required this.state,
    required this.district,
  });

  /// Approximate lat/lng based on state (used when readings don't have coordinates)
  LatLng get approximateLocation {
    // Map state names to approximate center coordinates
    const stateCoords = {
      'Karnataka': LatLng(12.9716, 77.5946),
      'Maharashtra': LatLng(19.0760, 72.8777),
      'Gujarat': LatLng(23.0225, 72.5714),
      'Tamil Nadu': LatLng(13.0827, 80.2707),
      'Kerala': LatLng(8.5241, 76.9366),
      'West Bengal': LatLng(22.5726, 88.3639),
      'Andhra Pradesh': LatLng(17.6868, 83.2185),
      'Uttar Pradesh': LatLng(26.8467, 80.9462),
      'Rajasthan': LatLng(26.9124, 75.7873),
      'Madhya Pradesh': LatLng(22.7196, 75.8577),
      'Telangana': LatLng(17.3850, 78.4867),
      'Delhi': LatLng(28.7041, 77.1025),
      'Punjab': LatLng(30.9010, 75.8573),
      'Haryana': LatLng(28.4595, 77.0266),
      'Bihar': LatLng(25.6093, 85.1376),
      'Odisha': LatLng(20.2961, 85.8245),
      'Jharkhand': LatLng(23.3441, 85.3096),
      'Uttarakhand': LatLng(30.3165, 78.0322),
      'Chhattisgarh': LatLng(21.2514, 81.6296),
      'Assam': LatLng(26.1445, 91.7362),
      'Nagaland': LatLng(25.6751, 94.1086),
      'Meghalaya': LatLng(25.5788, 91.8933),
    };
    
    // Add small random offset based on station code hash to spread markers
    final base = stateCoords[state] ?? const LatLng(20.5937, 78.9629);
    final offset = (code.hashCode % 100) / 1000.0;
    return LatLng(base.latitude + offset, base.longitude + offset);
  }
}

/// Provider to fetch readings from multiple states for the map
final mapReadingsProvider = FutureProvider<List<MapStation>>((ref) async {
  final repository = ref.watch(waterRepositoryProvider);
  
  // Key state/district pairs to fetch
  const pairs = [
    ('Karnataka', 'Bangalore Urban'),
    ('Maharashtra', 'Pune'),
    ('Gujarat', 'Ahmedabad'),
    ('Tamil Nadu', 'Chennai'),
    ('Kerala', 'Thiruvananthapuram'),
    ('West Bengal', 'Kolkata'),
    ('Andhra Pradesh', 'Visakhapatnam'),
    ('Uttar Pradesh', 'Lucknow'),
    ('Rajasthan', 'Jaipur'),
    ('Madhya Pradesh', 'Indore'),
    ('Telangana', 'Hyderabad'),
    ('Delhi', 'New Delhi'),
  ];
  
  final allStations = <String, MapStation>{};
  
  // Fetch readings from multiple states
  for (final (state, district) in pairs) {
    try {
      final readings = await repository.getLatestReadings(state: state, district: district);
      for (final reading in readings) {
        // Keep only the latest reading per station
        if (!allStations.containsKey(reading.stationCode) ||
            reading.timestamp.isAfter(allStations[reading.stationCode]!.timestamp)) {
          allStations[reading.stationCode] = MapStation(
            code: reading.stationCode,
            name: reading.stationName ?? reading.stationCode,
            level: reading.level,
            timestamp: reading.timestamp,
            state: state,
            district: district,
          );
        }
      }
    } catch (e) {
      // Continue with other states if one fails
      debugPrint('Failed to fetch $state: $e');
    }
  }
  
  return allStations.values.toList();
});

class MapScreen extends ConsumerStatefulWidget {
  const MapScreen({super.key});

  @override
  ConsumerState<MapScreen> createState() => _MapScreenState();
}

class _MapScreenState extends ConsumerState<MapScreen> {
  final MapController _mapController = MapController();
  String? selectedStationCode;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final stationsAsync = ref.watch(mapReadingsProvider);
    
    return Scaffold(
      appBar: AppBar(
        title: const Text('Water Stations'),
        actions: [
          IconButton(
            icon: const Icon(Icons.filter_list),
            onPressed: _showFilterSheet,
          ),
          IconButton(
            icon: const Icon(Icons.my_location),
            onPressed: () {
              _mapController.move(
                LatLng(AppConstants.defaultLatitude, AppConstants.defaultLongitude),
                AppConstants.defaultZoom,
              );
            },
          ),
          IconButton(
            icon: const Icon(Icons.refresh),
            onPressed: () => ref.invalidate(mapReadingsProvider),
          ),
        ],
      ),
      body: stationsAsync.when(
        loading: () => const Center(
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              CircularProgressIndicator(),
              SizedBox(height: 16),
              Text('Loading stations from all states...'),
            ],
          ),
        ),
        error: (error, stack) => Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(24),
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              mainAxisSize: MainAxisSize.min,
              children: [
                const Icon(Icons.error_outline, size: 48, color: AppColors.critical),
                const SizedBox(height: 16),
                Text('Failed to load stations', style: theme.textTheme.titleMedium),
                const SizedBox(height: 8),
                Text(
                  error.toString(),
                  style: theme.textTheme.bodySmall,
                  textAlign: TextAlign.center,
                ),
                const SizedBox(height: 16),
                ElevatedButton(
                  onPressed: () => ref.invalidate(mapReadingsProvider),
                  child: const Text('Retry'),
                ),
              ],
            ),
          ),
        ),
        data: (stations) => _buildMap(stations, theme),
      ),
      floatingActionButton: FloatingActionButton.extended(
        heroTag: 'mapFab',
        onPressed: () {
          // Navigate to contribute screen
        },
        icon: const Icon(Icons.add_location_alt),
        label: const Text('Report'),
      ),
    );
  }

  Widget _buildMap(List<MapStation> stations, ThemeData theme) {
    return Stack(
      children: [
        FlutterMap(
          mapController: _mapController,
          options: MapOptions(
            initialCenter: LatLng(
              AppConstants.defaultLatitude,
              AppConstants.defaultLongitude,
            ),
            initialZoom: 5, // Zoom out to see all of India
            minZoom: 4,
            maxZoom: 18,
          ),
          children: [
            // OpenStreetMap tiles
            TileLayer(
              urlTemplate: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
              userAgentPackageName: 'com.subterra.app',
            ),
            
            // Station markers with clustering
            MarkerClusterLayerWidget(
              options: MarkerClusterLayerOptions(
                maxClusterRadius: 80,
                size: const Size(40, 40),
                markers: _buildMarkers(stations),
                builder: (context, markers) {
                  return Container(
                    decoration: BoxDecoration(
                      color: AppColors.primary,
                      shape: BoxShape.circle,
                    ),
                    child: Center(
                      child: Text(
                        '${markers.length}',
                        style: const TextStyle(
                          color: Colors.white,
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                    ),
                  );
                },
              ),
            ),
          ],
        ),
        
        // Legend
        Positioned(
          bottom: 16,
          left: 16,
          child: _buildLegend(theme),
        ),
        
        // Station count indicator
        Positioned(
          top: 16,
          right: 16,
          child: Card(
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
              child: Text(
                '${stations.length} stations',
                style: theme.textTheme.labelMedium,
              ),
            ),
          ),
        ),
        
        // Selected station card
        if (selectedStationCode != null)
          Positioned(
            bottom: 100,
            left: 16,
            right: 16,
            child: _buildStationCard(
              stations.firstWhere((s) => s.code == selectedStationCode),
              theme,
            ),
          ),
      ],
    );
  }

  List<Marker> _buildMarkers(List<MapStation> stations) {
    return stations.map((station) {
      final color = _getStatusColor(station.level);
      
      return Marker(
        point: station.approximateLocation,
        width: 40,
        height: 40,
        child: GestureDetector(
          onTap: () {
            setState(() {
              selectedStationCode = station.code;
            });
          },
          child: Container(
            decoration: BoxDecoration(
              color: color,
              shape: BoxShape.circle,
              border: Border.all(color: Colors.white, width: 2),
              boxShadow: [
                BoxShadow(
                  color: color.withOpacity(0.4),
                  blurRadius: 8,
                  spreadRadius: 2,
                ),
              ],
            ),
            child: const Icon(
              Icons.water_drop,
              color: Colors.white,
              size: 20,
            ),
          ),
        ),
      );
    }).toList();
  }

  Widget _buildLegend(ThemeData theme) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(12),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(
              'Water Level (depth)',
              style: theme.textTheme.labelMedium?.copyWith(
                fontWeight: FontWeight.w600,
              ),
            ),
            const SizedBox(height: 8),
            _LegendItem(color: AppColors.good, label: 'Shallow (< 5m)'),
            _LegendItem(color: AppColors.safe, label: 'Normal (5-15m)'),
            _LegendItem(color: AppColors.warning, label: 'Deep (15-30m)'),
            _LegendItem(color: AppColors.critical, label: 'Very Deep (> 30m)'),
          ],
        ),
      ),
    );
  }

  Widget _buildStationCard(MapStation station, ThemeData theme) {
    final color = _getStatusColor(station.level);
    
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisSize: MainAxisSize.min,
          children: [
            Row(
              children: [
                Container(
                  padding: const EdgeInsets.all(8),
                  decoration: BoxDecoration(
                    color: color.withOpacity(0.1),
                    borderRadius: BorderRadius.circular(8),
                  ),
                  child: Icon(Icons.water_drop, color: color),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        station.name,
                        style: theme.textTheme.titleMedium?.copyWith(
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                      Text(
                        '${station.state} • ${station.district}',
                        style: theme.textTheme.bodySmall?.copyWith(
                          color: AppColors.textSecondary,
                        ),
                      ),
                    ],
                  ),
                ),
                IconButton(
                  icon: const Icon(Icons.close),
                  onPressed: () {
                    setState(() {
                      selectedStationCode = null;
                    });
                  },
                ),
              ],
            ),
            const SizedBox(height: 16),
            Row(
              children: [
                Expanded(
                  child: _InfoChip(
                    label: 'Water Level',
                    value: '${station.level.toStringAsFixed(1)}m',
                    color: color,
                  ),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: _InfoChip(
                    label: 'Code',
                    value: station.code.length > 12 
                        ? '${station.code.substring(0, 12)}...' 
                        : station.code,
                    color: AppColors.primary,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 8),
            Text(
              'Last updated: ${station.timestamp.day}/${station.timestamp.month}/${station.timestamp.year} ${station.timestamp.hour}:${station.timestamp.minute.toString().padLeft(2, '0')}',
              style: theme.textTheme.bodySmall?.copyWith(
                color: AppColors.textSecondary,
              ),
            ),
          ],
        ),
      ),
    );
  }

  Color _getStatusColor(double level) {
    final absLevel = level.abs();
    if (absLevel < 5) return AppColors.good;
    if (absLevel < 15) return AppColors.safe;
    if (absLevel < 30) return AppColors.warning;
    return AppColors.critical;
  }

  void _showFilterSheet() {
    showModalBottomSheet(
      context: context,
      builder: (context) {
        return Container(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'Filter Stations',
                style: Theme.of(context).textTheme.titleLarge,
              ),
              const SizedBox(height: 16),
              Wrap(
                spacing: 8,
                children: [
                  FilterChip(label: const Text('All'), selected: true, onSelected: (_) {}),
                  FilterChip(label: const Text('Shallow'), selected: false, onSelected: (_) {}),
                  FilterChip(label: const Text('Normal'), selected: false, onSelected: (_) {}),
                  FilterChip(label: const Text('Deep'), selected: false, onSelected: (_) {}),
                ],
              ),
              const SizedBox(height: 24),
              SizedBox(
                width: double.infinity,
                child: ElevatedButton(
                  onPressed: () => Navigator.pop(context),
                  child: const Text('Apply'),
                ),
              ),
            ],
          ),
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
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 2),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            width: 12,
            height: 12,
            decoration: BoxDecoration(
              color: color,
              shape: BoxShape.circle,
            ),
          ),
          const SizedBox(width: 8),
          Text(
            label,
            style: Theme.of(context).textTheme.bodySmall,
          ),
        ],
      ),
    );
  }
}

class _InfoChip extends StatelessWidget {
  final String label;
  final String value;
  final Color color;

  const _InfoChip({
    required this.label,
    required this.value,
    required this.color,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
      decoration: BoxDecoration(
        color: color.withOpacity(0.1),
        borderRadius: BorderRadius.circular(8),
      ),
      child: Column(
        children: [
          Text(
            label,
            style: Theme.of(context).textTheme.bodySmall?.copyWith(
              color: AppColors.textSecondary,
            ),
          ),
          const SizedBox(height: 2),
          Text(
            value,
            style: Theme.of(context).textTheme.titleMedium?.copyWith(
              color: color,
              fontWeight: FontWeight.bold,
            ),
          ),
        ],
      ),
    );
  }
}
