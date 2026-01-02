import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:flutter_map_marker_cluster/flutter_map_marker_cluster.dart';
import 'package:latlong2/latlong.dart';
import 'package:subterra/data/services/expert_service.dart';

/// State centers for initial map focus
const Map<String, LatLng> stateCenters = {
  'Tamil Nadu': LatLng(11.1271, 78.6569),
  'Karnataka': LatLng(15.3173, 75.7139),
  'Maharashtra': LatLng(19.7515, 75.7139),
  'Andhra Pradesh': LatLng(15.9129, 79.7400),
  'Gujarat': LatLng(22.2587, 71.1924),
  'Rajasthan': LatLng(27.0238, 74.2179),
  'Uttar Pradesh': LatLng(26.8467, 80.9462),
  'Madhya Pradesh': LatLng(22.9734, 78.6569),
  'West Bengal': LatLng(22.9868, 87.8550),
  'Kerala': LatLng(10.8505, 76.2711),
  'Telangana': LatLng(18.1124, 79.0193),
  'Odisha': LatLng(20.9517, 85.0985),
};

/// Heatmap View Widget - Map + Grid toggle
class HeatmapView extends StatefulWidget {
  final String stateCode;
  final ExpertService expertService;

  const HeatmapView({
    super.key,
    required this.stateCode,
    required this.expertService,
  });

  @override
  State<HeatmapView> createState() => _HeatmapViewState();
}

class _HeatmapViewState extends State<HeatmapView> {
  final MapController _mapController = MapController();
  String? _selectedStationCode;
  bool _showMapView = true; // Toggle between Map and Grid

  @override
  Widget build(BuildContext context) {
    return FutureBuilder<List<Map<String, dynamic>>>(
      future: widget.expertService.getHeatmapData(widget.stateCode),
      builder: (context, snapshot) {
        if (snapshot.connectionState == ConnectionState.waiting) {
          return const Center(child: CircularProgressIndicator());
        }

        if (snapshot.hasError) {
          return Center(
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                const Icon(Icons.error_outline, size: 48, color: Colors.red),
                const SizedBox(height: 16),
                Text('Error loading heatmap: ${snapshot.error}'),
              ],
            ),
          );
        }

        final points = snapshot.data ?? [];

        if (points.isEmpty) {
          return Center(
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Icon(Icons.map_outlined, size: 64, color: Colors.grey.shade400),
                const SizedBox(height: 16),
                Text(
                  'No heatmap data for ${widget.stateCode}',
                  style: Theme.of(context).textTheme.bodyLarge,
                ),
              ],
            ),
          );
        }

        return Stack(
          children: [
            // Main content - either Map or Grid
            _showMapView ? _buildMapView(points) : _buildGridView(points),
            
            // View Toggle (Top Center)
            Positioned(
              top: 16,
              left: 0,
              right: 0,
              child: Center(
                child: Card(
                  elevation: 4,
                  child: Padding(
                    padding: const EdgeInsets.all(4),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        _viewToggleButton(
                          icon: Icons.map,
                          label: 'Map',
                          isSelected: _showMapView,
                          onTap: () => setState(() => _showMapView = true),
                        ),
                        _viewToggleButton(
                          icon: Icons.grid_view,
                          label: 'Grid',
                          isSelected: !_showMapView,
                          onTap: () => setState(() => _showMapView = false),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ),
            
            // Station count (Top Right)
            Positioned(
              top: 16,
              right: 16,
              child: Card(
                child: Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Icon(Icons.location_on, color: Colors.teal, size: 18),
                      const SizedBox(width: 8),
                      Text('${points.length} stations'),
                    ],
                  ),
                ),
              ),
            ),
          ],
        );
      },
    );
  }

  Widget _viewToggleButton({
    required IconData icon,
    required String label,
    required bool isSelected,
    required VoidCallback onTap,
  }) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(8),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
        decoration: BoxDecoration(
          color: isSelected ? Colors.teal : Colors.transparent,
          borderRadius: BorderRadius.circular(8),
        ),
        child: Row(
          children: [
            Icon(icon, size: 18, color: isSelected ? Colors.white : Colors.grey),
            const SizedBox(width: 6),
            Text(
              label,
              style: TextStyle(
                color: isSelected ? Colors.white : Colors.grey,
                fontWeight: isSelected ? FontWeight.bold : FontWeight.normal,
              ),
            ),
          ],
        ),
      ),
    );
  }

  // ============ MAP VIEW ============
  Widget _buildMapView(List<Map<String, dynamic>> points) {
    return Stack(
      children: [
        FlutterMap(
          mapController: _mapController,
          options: MapOptions(
            initialCenter: stateCenters[widget.stateCode] ?? const LatLng(20.5937, 78.9629),
            initialZoom: 7,
            minZoom: 4,
            maxZoom: 18,
          ),
          children: [
            // Light Grey Map Tiles (Positron - light theme)
            TileLayer(
              urlTemplate: 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png',
              subdomains: const ['a', 'b', 'c', 'd'],
              userAgentPackageName: 'com.subterra.app',
            ),
            // Station markers with clustering
            MarkerClusterLayerWidget(
              options: MarkerClusterLayerOptions(
                maxClusterRadius: 60,
                size: const Size(40, 40),
                markers: _buildMarkers(points),
                builder: (context, markers) {
                  return Container(
                    decoration: BoxDecoration(
                      color: Colors.teal,
                      shape: BoxShape.circle,
                      border: Border.all(color: Colors.white, width: 2),
                      boxShadow: [
                        BoxShadow(
                          color: Colors.black26,
                          blurRadius: 4,
                          offset: const Offset(0, 2),
                        ),
                      ],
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
          left: 16,
          bottom: 16,
          child: _buildLegend(),
        ),
        // Selected station card
        if (_selectedStationCode != null)
          Positioned(
            bottom: 100,
            left: 16,
            right: 16,
            child: _buildStationCard(
              points.firstWhere(
                (p) => p['stationCode'] == _selectedStationCode,
                orElse: () => {},
              ),
            ),
          ),
      ],
    );
  }

  List<Marker> _buildMarkers(List<Map<String, dynamic>> points) {
    return points
        .where((point) => point['lat'] != null && point['lng'] != null)
        .map((point) {
      final lat = (point['lat'] as num).toDouble();
      final lng = (point['lng'] as num).toDouble();
      final intensity = (point['intensity'] as num?)?.toDouble() ?? 0.5;
      final color = _getStatusColor(intensity);

      return Marker(
        point: LatLng(lat, lng),
        width: 24,
        height: 24,
        child: GestureDetector(
          onTap: () {
            setState(() {
              _selectedStationCode = point['stationCode'];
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
                  blurRadius: 6,
                  spreadRadius: 1,
                ),
              ],
            ),
          ),
        ),
      );
    }).toList();
  }

  // ============ GRID VIEW ============
  Widget _buildGridView(List<Map<String, dynamic>> points) {
    return Container(
      color: Colors.grey.shade100,
      child: Padding(
        padding: const EdgeInsets.only(top: 70, left: 16, right: 16, bottom: 16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // Grid Legend
            Row(
              children: [
                _legendItem(Colors.green, 'Safe'),
                const SizedBox(width: 16),
                _legendItem(Colors.yellow.shade700, 'Moderate'),
                const SizedBox(width: 16),
                _legendItem(Colors.orange, 'Warning'),
                const SizedBox(width: 16),
                _legendItem(Colors.red, 'Critical'),
              ],
            ),
            const SizedBox(height: 16),
            Expanded(
              child: GridView.builder(
                gridDelegate: const SliverGridDelegateWithMaxCrossAxisExtent(
                  maxCrossAxisExtent: 100,
                  mainAxisSpacing: 8,
                  crossAxisSpacing: 8,
                ),
                itemCount: points.length,
                itemBuilder: (context, index) {
                  final point = points[index];
                  return _GridHeatmapPoint(
                    intensity: (point['intensity'] as num?)?.toDouble() ?? 0.5,
                    level: (point['level'] as num?)?.toDouble(),
                    district: point['district'] ?? 'Unknown',
                    stationCode: point['stationCode'] ?? '',
                  );
                },
              ),
            ),
          ],
        ),
      ),
    );
  }

  // ============ SHARED COMPONENTS ============
  Color _getStatusColor(double intensity) {
    if (intensity >= 0.8) return Colors.red;
    if (intensity >= 0.6) return Colors.orange;
    if (intensity >= 0.4) return Colors.yellow.shade700;
    return Colors.green;
  }

  Widget _buildLegend() {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(12),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisSize: MainAxisSize.min,
          children: [
            const Text(
              'Water Level Status',
              style: TextStyle(fontWeight: FontWeight.bold, fontSize: 12),
            ),
            const SizedBox(height: 8),
            _legendItem(Colors.green, 'Safe (< 5m)'),
            _legendItem(Colors.yellow.shade700, 'Moderate (5-10m)'),
            _legendItem(Colors.orange, 'Warning (10-15m)'),
            _legendItem(Colors.red, 'Critical (> 15m)'),
          ],
        ),
      ),
    );
  }

  Widget _legendItem(Color color, String label) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 2),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            width: 14,
            height: 14,
            decoration: BoxDecoration(
              color: color,
              shape: BoxShape.circle,
              border: Border.all(color: Colors.grey.shade300),
            ),
          ),
          const SizedBox(width: 8),
          Text(label, style: const TextStyle(fontSize: 11)),
        ],
      ),
    );
  }

  Widget _buildStationCard(Map<String, dynamic> point) {
    if (point.isEmpty) return const SizedBox.shrink();

    final level = (point['level'] as num?)?.toDouble();
    final district = point['district'] ?? 'Unknown';
    final stationCode = point['stationCode'] ?? '';
    final intensity = (point['intensity'] as num?)?.toDouble() ?? 0.5;

    return Card(
      elevation: 8,
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Row(
          children: [
            Container(
              width: 48,
              height: 48,
              decoration: BoxDecoration(
                color: _getStatusColor(intensity).withOpacity(0.2),
                shape: BoxShape.circle,
              ),
              child: Icon(
                Icons.water_drop,
                color: _getStatusColor(intensity),
                size: 28,
              ),
            ),
            const SizedBox(width: 16),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(
                    stationCode,
                    style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 14),
                  ),
                  const SizedBox(height: 4),
                  Text(district, style: TextStyle(color: Colors.grey.shade600)),
                ],
              ),
            ),
            Column(
              crossAxisAlignment: CrossAxisAlignment.end,
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(
                  level != null ? '${level.toStringAsFixed(2)} m' : 'N/A',
                  style: TextStyle(
                    color: _getStatusColor(intensity),
                    fontWeight: FontWeight.bold,
                    fontSize: 18,
                  ),
                ),
                Text(
                  'Water Level',
                  style: TextStyle(color: Colors.grey.shade500, fontSize: 11),
                ),
              ],
            ),
            const SizedBox(width: 8),
            IconButton(
              icon: Icon(Icons.close, color: Colors.grey.shade400),
              onPressed: () => setState(() => _selectedStationCode = null),
            ),
          ],
        ),
      ),
    );
  }
}

// ============ GRID POINT WIDGET ============
class _GridHeatmapPoint extends StatelessWidget {
  final double intensity;
  final double? level;
  final String district;
  final String stationCode;

  const _GridHeatmapPoint({
    required this.intensity,
    this.level,
    required this.district,
    required this.stationCode,
  });

  @override
  Widget build(BuildContext context) {
    return Tooltip(
      message: '$district\n$stationCode\nLevel: ${level?.toStringAsFixed(2) ?? "N/A"}m',
      child: Container(
        decoration: BoxDecoration(
          color: _getColor().withOpacity(0.7),
          borderRadius: BorderRadius.circular(8),
          border: Border.all(color: _getColor(), width: 2),
          boxShadow: [
            BoxShadow(
              color: _getColor().withOpacity(0.3),
              blurRadius: 4,
              offset: const Offset(0, 2),
            ),
          ],
        ),
        child: Center(
          child: level != null
              ? Text(
                  '${level!.toStringAsFixed(1)}',
                  style: const TextStyle(
                    color: Colors.white,
                    fontWeight: FontWeight.bold,
                    fontSize: 12,
                  ),
                )
              : const Icon(Icons.water_drop, color: Colors.white, size: 20),
        ),
      ),
    );
  }

  Color _getColor() {
    if (intensity >= 0.8) return Colors.red;
    if (intensity >= 0.6) return Colors.orange;
    if (intensity >= 0.4) return Colors.yellow.shade700;
    return Colors.green;
  }
}
