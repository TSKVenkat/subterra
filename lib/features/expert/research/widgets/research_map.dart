import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:latlong2/latlong.dart';

class ResearchMap extends StatelessWidget {
  final List<Map<String, dynamic>> stations;

  const ResearchMap({super.key, required this.stations});

  @override
  Widget build(BuildContext context) {
    // Default center (India)
    LatLng center = const LatLng(20.5937, 78.9629);
    double zoom = 5.0;

    // Calculate center if stations exist
    if (stations.isNotEmpty) {
      double latSum = 0;
      double lonSum = 0;
      int count = 0;

      for (var s in stations) {
        // Mock coordinates if missing (since WRIS API might not return them in dataset query yet)
        // In a real scenario, we'd ensure coordinates are fetched.
        // For now, let's assume we might need to fetch them or they are present.
        // If missing, we skip.
        if (s['latitude'] != null && s['longitude'] != null) {
          latSum += (s['latitude'] as num).toDouble();
          lonSum += (s['longitude'] as num).toDouble();
          count++;
        }
      }

      if (count > 0) {
        center = LatLng(latSum / count, lonSum / count);
        zoom = 7.0;
      }
    }

    return FlutterMap(
      options: MapOptions(
        initialCenter: center,
        initialZoom: zoom,
      ),
      children: [
        TileLayer(
          urlTemplate: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
          userAgentPackageName: 'com.subterra.app',
        ),
        MarkerLayer(
          markers: stations.map((s) {
            // Mock coordinates for demo if missing (random offset from center)
            // This is just to ensure markers show up if backend doesn't return coords yet
            final lat = s['latitude'] != null 
                ? (s['latitude'] as num).toDouble() 
                : center.latitude + (s.hashCode % 100 - 50) / 100.0;
            final lon = s['longitude'] != null 
                ? (s['longitude'] as num).toDouble() 
                : center.longitude + (s.hashCode % 100 - 50) / 100.0;
            
            final level = (s['level'] as num).toDouble();
            final color = level < 0 ? Colors.red : Colors.teal;

            return Marker(
              point: LatLng(lat, lon),
              width: 40,
              height: 40,
              child: Icon(Icons.location_on, color: color, size: 30),
            );
          }).toList(),
        ),
      ],
    );
  }
}
