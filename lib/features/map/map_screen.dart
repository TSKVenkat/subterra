import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:latlong2/latlong.dart';
import 'package:flutter_map_marker_cluster/flutter_map_marker_cluster.dart';
import '../../core/theme/app_themes.dart';
import '../../core/constants/app_constants.dart';
import '../../data/providers/water_providers.dart';
import '../../data/models/water_models.dart';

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
    
    // Always fetch ALL stations for the map (not filtered by selected state)
    final stationsAsync = ref.watch(stationsProvider(const StationsQuery()));
    
    return Scaffold(
      appBar: AppBar(
        title: const Text('DWLR Stations'),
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
        ],
      ),
      body: stationsAsync.when(
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (error, stack) => Center(
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              const Icon(Icons.error_outline, size: 48, color: AppColors.critical),
              const SizedBox(height: 16),
              Text('Failed to load stations', style: theme.textTheme.titleMedium),
              const SizedBox(height: 8),
              Text(error.toString(), style: theme.textTheme.bodySmall),
              const SizedBox(height: 16),
              ElevatedButton(
                onPressed: () => ref.refresh(stationsProvider(const StationsQuery())),
                child: const Text('Retry'),
              ),
            ],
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

  Widget _buildMap(List<Station> stations, ThemeData theme) {
    return Stack(
      children: [
        FlutterMap(
          mapController: _mapController,
          options: MapOptions(
            initialCenter: LatLng(
              AppConstants.defaultLatitude,
              AppConstants.defaultLongitude,
            ),
            initialZoom: AppConstants.defaultZoom,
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

  List<Marker> _buildMarkers(List<Station> stations) {
    return stations.where((s) => s.location.latitude != 0 && s.location.longitude != 0).map((station) {
      final color = _getStatusColor(station.currentLevel);
      
      return Marker(
        point: LatLng(station.location.latitude, station.location.longitude),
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
              'Water Level',
              style: theme.textTheme.labelMedium?.copyWith(
                fontWeight: FontWeight.w600,
              ),
            ),
            const SizedBox(height: 8),
            _LegendItem(color: AppColors.good, label: 'Good (> -5m)'),
            _LegendItem(color: AppColors.safe, label: 'Normal (-5 to -10m)'),
            _LegendItem(color: AppColors.warning, label: 'Warning (-10 to -15m)'),
            _LegendItem(color: AppColors.critical, label: 'Critical (< -15m)'),
          ],
        ),
      ),
    );
  }

  Widget _buildStationCard(Station station, ThemeData theme) {
    final color = _getStatusColor(station.currentLevel);
    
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
                    value: station.currentLevel != null 
                        ? '${station.currentLevel!.toStringAsFixed(1)}m' 
                        : 'Tap Details',
                    color: color,
                  ),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: _InfoChip(
                    label: 'Status',
                    value: station.currentLevel != null 
                        ? _getLevelStatus(station.currentLevel!) 
                        : 'Unknown',
                    color: color,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 12),
            Row(
              children: [
                Expanded(
                  child: OutlinedButton.icon(
                    onPressed: () {
                      // Navigate to station details
                      Navigator.of(context).pushNamed('/station', arguments: station);
                    },
                    icon: const Icon(Icons.info_outline, size: 18),
                    label: const Text('Details'),
                  ),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: ElevatedButton.icon(
                    onPressed: () {
                      // Set alert
                    },
                    icon: const Icon(Icons.notifications_active, size: 18),
                    label: const Text('Set Alert'),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  Color _getStatusColor(double? level) {
    if (level == null) return AppColors.primary;
    if (level < -15) return AppColors.critical;
    if (level < -10) return AppColors.warning;
    if (level < -5) return AppColors.safe;
    return AppColors.good;
  }

  String _getLevelStatus(double level) {
    if (level < -15) return 'Critical';
    if (level < -10) return 'Warning';
    if (level < -5) return 'Normal';
    return 'Good';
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
                  FilterChip(label: const Text('Critical'), selected: false, onSelected: (_) {}),
                  FilterChip(label: const Text('Warning'), selected: false, onSelected: (_) {}),
                  FilterChip(label: const Text('Normal'), selected: false, onSelected: (_) {}),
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
