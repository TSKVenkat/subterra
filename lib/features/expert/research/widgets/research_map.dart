import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:latlong2/latlong.dart';

class ResearchMap extends StatelessWidget {
  final List<Map<String, dynamic>> stations;

  const ResearchMap({super.key, required this.stations});

  @override
  Widget build(BuildContext context) {
    // State centers (approximate) for better initial positioning
    const stateCenters = {
      'Karnataka': LatLng(15.3173, 75.7139),
      'Maharashtra': LatLng(19.7515, 75.7139),
      'Tamil Nadu': LatLng(11.1271, 78.6569),
      'Gujarat': LatLng(22.2587, 71.1924),
      'Rajasthan': LatLng(27.0238, 74.2179),
      'Telangana': LatLng(18.1124, 79.0193),
      'Andhra Pradesh': LatLng(15.9129, 79.7400),
      'Madhya Pradesh': LatLng(22.9734, 78.6569),
      'Uttar Pradesh': LatLng(26.8467, 80.9462),
      'Kerala': LatLng(10.8505, 76.2711),
    };

    // Default center (Karnataka)
    LatLng center = stateCenters['Karnataka']!;
    double zoom = 7.0;

    // Calculate center from stations if available
    if (stations.isNotEmpty) {
      double latSum = 0;
      double lonSum = 0;
      int count = 0;

      for (var s in stations) {
        final lat = s['latitude'];
        final lon = s['longitude'];
        if (lat != null && lon != null && lat != 0 && lon != 0) {
          latSum += (lat as num).toDouble();
          lonSum += (lon as num).toDouble();
          count++;
        }
      }

      if (count > 0) {
        center = LatLng(latSum / count, lonSum / count);
        // Adjust zoom based on station spread
        zoom = count > 20 ? 6.0 : (count > 5 ? 7.0 : 8.0);
      }
    }

    return ClipRRect(
      borderRadius: BorderRadius.circular(8),
      child: FlutterMap(
        options: MapOptions(
          initialCenter: center,
          initialZoom: zoom,
          minZoom: 4.0,
          maxZoom: 15.0,
          interactionOptions: const InteractionOptions(
            flags: InteractiveFlag.all & ~InteractiveFlag.rotate,
          ),
        ),
      children: [
        TileLayer(
          urlTemplate: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
          userAgentPackageName: 'com.subterra.app',
        ),
        MarkerLayer(
          markers: stations.map((s) {
            final lat = s['latitude'] != null ? (s['latitude'] as num).toDouble() : null;
            final lon = s['longitude'] != null ? (s['longitude'] as num).toDouble() : null;
            
            if (lat == null || lon == null || lat == 0 || lon == 0) return null;

            // Use 'latestLevel' from getStations or 'level' from getDataset, with fallback
            final level = (s['latestLevel'] ?? s['currentLevel'] ?? s['level'] ?? 0) as num;
            final isCritical = level < 0;
            final name = s['name'] ?? s['stationName'] ?? 'Station';

            return Marker(
              point: LatLng(lat, lon),
              width: 36,
              height: 36,
              child: Tooltip(
                message: '$name\nLevel: ${level.toStringAsFixed(2)}m',
                child: Container(
                  decoration: BoxDecoration(
                    color: isCritical ? Colors.red.shade700 : Colors.teal.shade700,
                    shape: BoxShape.circle,
                    border: Border.all(color: Colors.white, width: 2),
                    boxShadow: [
                      BoxShadow(
                        color: Colors.black.withOpacity(0.3),
                        blurRadius: 6,
                        offset: const Offset(0, 3),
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
          }).whereType<Marker>().toList(),
        ),
        // Attribution
        const RichAttributionWidget(
          attributions: [
            TextSourceAttribution(
              'OpenStreetMap contributors',
              onTap: null,
            ),
          ],
        ),
      ],
      ),
    );
  }
}
