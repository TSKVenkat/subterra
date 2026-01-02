import 'package:flutter/material.dart';
import 'package:subterra/data/services/expert_service.dart';
import 'package:graphql_flutter/graphql_flutter.dart';
import 'package:subterra/core/config/env_config.dart';

/// Data Explorer Widget - Browse and export real data
class DataExplorer extends StatefulWidget {
  final ExpertService expertService;
  final String? stateCode;

  const DataExplorer({
    super.key, 
    required this.expertService,
    this.stateCode,
  });

  @override
  State<DataExplorer> createState() => _DataExplorerState();
}

class _DataExplorerState extends State<DataExplorer> {
  String _exportFormat = 'csv';
  bool _isLoading = false;
  List<Map<String, dynamic>> _previewData = [];
  String? _error;

  static const _primaryColor = Color(0xFF00695C); // Teal 800

  @override
  void initState() {
    super.initState();
    _loadPreviewData();
  }

  @override
  void didUpdateWidget(DataExplorer oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.stateCode != widget.stateCode) {
      _loadPreviewData();
    }
  }

  Future<void> _loadPreviewData() async {
    if (widget.stateCode == null) {
      setState(() {
        _previewData = [];
        _isLoading = false;
      });
      return;
    }

    setState(() {
      _isLoading = true;
      _error = null;
    });

    try {
      // Use the new Redis-First getDataset endpoint
      final readings = await widget.expertService.getDataset(
        states: [widget.stateCode!],
        limit: 500, // Get up to 500 readings
      );
      setState(() {
        _previewData = readings;
        _isLoading = false;
      });
    } catch (e) {
      setState(() {
        _error = e.toString();
        _isLoading = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final isWide = MediaQuery.of(context).size.width > 1000;

    return SingleChildScrollView(
      padding: const EdgeInsets.all(24),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          if (isWide)
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                SizedBox(width: 300, child: _buildFiltersCard()),
                const SizedBox(width: 24),
                Expanded(child: _buildDataPreviewCard()),
              ],
            )
          else
            Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                _buildFiltersCard(),
                const SizedBox(height: 24),
                _buildDataPreviewCard(),
              ],
            ),
        ],
      ),
    );
  }

  Widget _buildFiltersCard() {
    return Card(
      elevation: 0,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(12),
        side: BorderSide(color: Colors.grey.shade200),
      ),
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisSize: MainAxisSize.min,
          children: [
            Row(
              children: [
                const Icon(Icons.filter_list, color: _primaryColor),
                const SizedBox(width: 12),
                Text('Filters', style: Theme.of(context).textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold)),
              ],
            ),
            const SizedBox(height: 24),

            // Active Filter Display
            if (widget.stateCode != null) ...[
              Text('Active Filter', style: Theme.of(context).textTheme.labelLarge?.copyWith(color: Colors.grey[700])),
              const SizedBox(height: 8),
              Chip(
                label: Text('State: ${widget.stateCode}'),
                backgroundColor: _primaryColor.withOpacity(0.1),
                labelStyle: const TextStyle(color: _primaryColor, fontWeight: FontWeight.bold),
                side: BorderSide.none,
              ),
              const SizedBox(height: 24),
            ],

            // Export Format
            Text('Export Format', style: Theme.of(context).textTheme.labelLarge?.copyWith(color: Colors.grey[700])),
            const SizedBox(height: 12),
            SegmentedButton<String>(
              segments: const [
                ButtonSegment(value: 'csv', label: Text('CSV'), icon: Icon(Icons.table_chart, size: 16)),
                ButtonSegment(value: 'json', label: Text('JSON'), icon: Icon(Icons.code, size: 16)),
              ],
              selected: {_exportFormat},
              style: ButtonStyle(
                backgroundColor: MaterialStateProperty.resolveWith((states) {
                  if (states.contains(MaterialState.selected)) {
                    return _primaryColor.withOpacity(0.1);
                  }
                  return null;
                }),
                foregroundColor: MaterialStateProperty.resolveWith((states) {
                  if (states.contains(MaterialState.selected)) {
                    return _primaryColor;
                  }
                  return Colors.grey[700];
                }),
              ),
              onSelectionChanged: (values) {
                setState(() => _exportFormat = values.first);
              },
            ),
            const SizedBox(height: 24),

            // Buttons
            SizedBox(
              width: double.infinity,
              child: ElevatedButton.icon(
                onPressed: _isLoading ? null : _loadPreviewData,
                icon: const Icon(Icons.refresh, size: 18),
                label: const Text('Apply Filters'),
                style: ElevatedButton.styleFrom(
                  backgroundColor: _primaryColor,
                  foregroundColor: Colors.white,
                  padding: const EdgeInsets.symmetric(vertical: 16),
                  elevation: 0,
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                ),
              ),
            ),
            const SizedBox(height: 12),
            SizedBox(
              width: double.infinity,
              child: OutlinedButton.icon(
                onPressed: _isLoading ? null : _downloadData,
                icon: const Icon(Icons.download, size: 18),
                label: Text('Download ${_exportFormat.toUpperCase()}'),
                style: OutlinedButton.styleFrom(
                  foregroundColor: _primaryColor,
                  side: const BorderSide(color: _primaryColor),
                  padding: const EdgeInsets.symmetric(vertical: 16),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildDataPreviewCard() {
    return Card(
      elevation: 0,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(12),
        side: BorderSide(color: Colors.grey.shade200),
      ),
      child: Padding(
        padding: const EdgeInsets.all(24),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisSize: MainAxisSize.min,
          children: [
            Row(
              children: [
                Text('Data Preview', style: Theme.of(context).textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold)),
                const Spacer(),
                if (_isLoading)
                  const SizedBox(
                    width: 16,
                    height: 16,
                    child: CircularProgressIndicator(strokeWidth: 2, color: _primaryColor),
                  ),
                const SizedBox(width: 8),
                Text('${_previewData.length} records', 
                     style: Theme.of(context).textTheme.bodySmall?.copyWith(color: Colors.grey[600])),
              ],
            ),
            const SizedBox(height: 24),
            if (_error != null)
              Container(
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: Colors.red.shade50,
                  borderRadius: BorderRadius.circular(8),
                  border: Border.all(color: Colors.red.shade100),
                ),
                child: Row(
                  children: [
                    Icon(Icons.error_outline, color: Colors.red.shade700),
                    const SizedBox(width: 12),
                    Expanded(child: Text('Error: $_error', style: TextStyle(color: Colors.red.shade700))),
                  ],
                ),
              )
            else if (_previewData.isEmpty && !_isLoading)
              Center(
                child: Padding(
                  padding: const EdgeInsets.all(48),
                  child: Column(
                    children: [
                      Icon(Icons.search_off, size: 48, color: Colors.grey[300]),
                      const SizedBox(height: 16),
                      Text(
                        'No data found',
                        style: TextStyle(color: Colors.grey[600], fontSize: 16),
                      ),
                      Text(
                        'Try adjusting your filters',
                        style: TextStyle(color: Colors.grey[500], fontSize: 14),
                      ),
                    ],
                  ),
                ),
              )
            else
              _buildDataTable(),
          ],
        ),
      ),
    );
  }

  Widget _buildDataTable() {
    return SingleChildScrollView(
      scrollDirection: Axis.horizontal,
      child: Theme(
        data: Theme.of(context).copyWith(
          dividerColor: Colors.grey.shade200,
        ),
        child: DataTable(
          headingRowColor: MaterialStateProperty.all(Colors.grey.shade50),
          columnSpacing: 32,
          horizontalMargin: 24,
          columns: const [
            DataColumn(label: Text('Station Code', style: TextStyle(fontWeight: FontWeight.bold, color: Color(0xFF455A64)))),
            DataColumn(label: Text('Station Name', style: TextStyle(fontWeight: FontWeight.bold, color: Color(0xFF455A64)))),
            DataColumn(label: Text('Level', style: TextStyle(fontWeight: FontWeight.bold, color: Color(0xFF455A64))), numeric: true),
            DataColumn(label: Text('Unit', style: TextStyle(fontWeight: FontWeight.bold, color: Color(0xFF455A64)))),
            DataColumn(label: Text('Timestamp', style: TextStyle(fontWeight: FontWeight.bold, color: Color(0xFF455A64)))),
          ],
          rows: _previewData.take(20).map((reading) {
            return DataRow(cells: [
              DataCell(Text(reading['stationCode']?.toString() ?? '-', style: const TextStyle(fontFamily: 'monospace'))),
              DataCell(SizedBox(
                width: 200,
                child: Text(reading['stationName']?.toString() ?? '-', overflow: TextOverflow.ellipsis),
              )),
              DataCell(Text(
                reading['level'] != null 
                    ? '${(reading['level'] as num).toStringAsFixed(2)}'
                    : '-',
                style: const TextStyle(fontWeight: FontWeight.w500),
              )),
              DataCell(Text(reading['unit']?.toString() ?? 'm')),
              DataCell(Text(_formatTimestamp(reading['timestamp']?.toString()))),
            ]);
          }).toList(),
        ),
      ),
    );
  }

  String _formatTimestamp(String? timestamp) {
    if (timestamp == null) return '-';
    try {
      final dt = DateTime.parse(timestamp);
      return '${dt.year}-${dt.month.toString().padLeft(2, '0')}-${dt.day.toString().padLeft(2, '0')}';
    } catch (e) {
      return timestamp;
    }
  }

  Future<void> _downloadData() async {
    setState(() => _isLoading = true);
    
    try {
      // Build export data
      final exportData = _previewData.map((s) => {
        'code': s['code'],
        'name': s['name'],
        'state': s['state'],
        'district': s['district'],
        'latitude': s['latitude'],
        'longitude': s['longitude'],
        'latestLevel': s['latestLevel'],
      }).toList();

      if (_exportFormat == 'csv') {
        _downloadCSV(exportData);
      } else {
        _downloadJSON(exportData);
      }
    } finally {
      setState(() => _isLoading = false);
    }
  }

  void _downloadCSV(List<Map<String, dynamic>> data) {
    // In a real app, use file_saver or similar package
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Row(
          children: [
            const Icon(Icons.check_circle, color: Colors.white),
            const SizedBox(width: 12),
            Text('Exporting ${data.length} records as CSV...'),
          ],
        ),
        backgroundColor: _primaryColor,
        behavior: SnackBarBehavior.floating,
      ),
    );
  }

  void _downloadJSON(List<Map<String, dynamic>> data) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Row(
          children: [
            const Icon(Icons.check_circle, color: Colors.white),
            const SizedBox(width: 12),
            Text('Exporting ${data.length} records as JSON...'),
          ],
        ),
        backgroundColor: _primaryColor,
        behavior: SnackBarBehavior.floating,
      ),
    );
  }
}
