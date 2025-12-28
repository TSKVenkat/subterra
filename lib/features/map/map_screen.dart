import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:latlong2/latlong.dart';
import 'package:flutter_map_marker_cluster/flutter_map_marker_cluster.dart';
import '../../core/theme/app_themes.dart';
import '../../core/constants/app_constants.dart';

class MapScreen extends ConsumerStatefulWidget {
  const MapScreen({super.key});

  @override
  ConsumerState<MapScreen> createState() => _MapScreenState();
}

class _MapScreenState extends ConsumerState<MapScreen> {
  final MapController _mapController = MapController();
  String? selectedStation;
  
  // Sample station data - will be replaced with real API data
  final List<Map<String, dynamic>> _stations = [
    {'code': 'PB001', 'name': 'Ludhiana DWLR', 'lat': 30.9010, 'lng': 75.8573, 'level': -12.5, 'status': 'critical'},
    {'code': 'PB002', 'name': 'Amritsar DWLR', 'lat': 31.6340, 'lng': 74.8723, 'level': -8.2, 'status': 'warning'},
    {'code': 'PB003', 'name': 'Patiala DWLR', 'lat': 30.3398, 'lng': 76.3869, 'level': -5.1, 'status': 'normal'},
    {'code': 'HR001', 'name': 'Karnal DWLR', 'lat': 29.6857, 'lng': 76.9905, 'level': -9.8, 'status': 'warning'},
    {'code': 'RJ001', 'name': 'Jaipur DWLR', 'lat': 26.9124, 'lng': 75.7873, 'level': -15.3, 'status': 'critical'},
    {'code': 'RJ002', 'name': 'Jodhpur DWLR', 'lat': 26.2389, 'lng': 73.0243, 'level': -18.7, 'status': 'critical'},
    {'code': 'UP001', 'name': 'Lucknow DWLR', 'lat': 26.8467, 'lng': 80.9462, 'level': -6.4, 'status': 'normal'},
    {'code': 'MH001', 'name': 'Pune DWLR', 'lat': 18.5204, 'lng': 73.8567, 'level': -4.2, 'status': 'good'},
    {'code': 'GJ001', 'name': 'Ahmedabad DWLR', 'lat': 23.0225, 'lng': 72.5714, 'level': -11.3, 'status': 'warning'},
    {'code': 'KA001', 'name': 'Bengaluru DWLR', 'lat': 12.9716, 'lng': 77.5946, 'level': -7.8, 'status': 'normal'},
  ];

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    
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
      body: Stack(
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
                  markers: _buildMarkers(),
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
          
          // Selected station card
          if (selectedStation != null)
            Positioned(
              bottom: 100,
              left: 16,
              right: 16,
              child: _buildStationCard(theme),
            ),
        ],
      ),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: () {
          // Navigate to contribute screen
        },
        icon: const Icon(Icons.add_location_alt),
        label: const Text('Report'),
      ),
    );
  }

  List<Marker> _buildMarkers() {
    return _stations.map((station) {
      final color = _getStatusColor(station['status']);
      
      return Marker(
        point: LatLng(station['lat'], station['lng']),
        width: 40,
        height: 40,
        child: GestureDetector(
          onTap: () {
            setState(() {
              selectedStation = station['code'];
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

  Widget _buildStationCard(ThemeData theme) {
    final station = _stations.firstWhere((s) => s['code'] == selectedStation);
    final color = _getStatusColor(station['status']);
    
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
                        station['name'],
                        style: theme.textTheme.titleMedium?.copyWith(
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                      Text(
                        'Code: ${station['code']}',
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
                      selectedStation = null;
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
                    label: 'Level',
                    value: '${station['level']}m',
                    color: color,
                  ),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: _InfoChip(
                    label: 'Status',
                    value: station['status'].toString().toUpperCase(),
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
                      // Show details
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

  Color _getStatusColor(String status) {
    switch (status) {
      case 'critical': return AppColors.critical;
      case 'warning': return AppColors.warning;
      case 'normal': return AppColors.safe;
      case 'good': return AppColors.good;
      default: return AppColors.primary;
    }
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
