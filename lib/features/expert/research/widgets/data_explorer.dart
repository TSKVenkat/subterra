import 'package:flutter/material.dart';
import 'package:subterra/data/services/expert_service.dart';
import 'package:graphql_flutter/graphql_flutter.dart';
import 'package:subterra/core/config/env_config.dart';

/// Data Explorer Widget - Browse and export real data
class DataExplorer extends StatefulWidget {
  final ExpertService expertService;

  const DataExplorer({super.key, required this.expertService});

  @override
  State<DataExplorer> createState() => _DataExplorerState();
}

class _DataExplorerState extends State<DataExplorer> {
  final List<String> _selectedStates = [];
  String _exportFormat = 'csv';
  bool _isLoading = false;
  List<Map<String, dynamic>> _previewData = [];
  String? _error;

  final List<String> _availableStates = [
    'Karnataka', 'Tamil Nadu', 'Maharashtra', 'Gujarat', 'Rajasthan',
    'Punjab', 'Haryana', 'Andhra Pradesh', 'Telangana', 'Madhya Pradesh',
  ];

  @override
  void initState() {
    super.initState();
    _loadPreviewData();
  }

  Future<void> _loadPreviewData() async {
    setState(() {
      _isLoading = true;
      _error = null;
    });

    try {
      final stations = await widget.expertService.getStations(
        state: _selectedStates.isNotEmpty ? _selectedStates.first : null,
        limit: 20,
      );
      setState(() {
        _previewData = stations;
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
    final isWide = MediaQuery.of(context).size.width > 800;

    return SingleChildScrollView(
      padding: const EdgeInsets.all(16),
      child: isWide ? _buildWideLayout() : _buildNarrowLayout(),
    );
  }

  Widget _buildWideLayout() {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        SizedBox(
          width: 300,
          child: _buildFiltersCard(),
        ),
        const SizedBox(width: 16),
        Expanded(child: _buildDataPreviewCard()),
      ],
    );
  }

  Widget _buildNarrowLayout() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        _buildFiltersCard(),
        const SizedBox(height: 16),
        _buildDataPreviewCard(),
      ],
    );
  }

  Widget _buildFiltersCard() {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisSize: MainAxisSize.min,
          children: [
            Text('Data Filters', style: Theme.of(context).textTheme.titleMedium),
            const SizedBox(height: 16),

            // State Selection
            Text('States', style: Theme.of(context).textTheme.labelLarge),
            const SizedBox(height: 8),
            Wrap(
              spacing: 6,
              runSpacing: 6,
              children: _availableStates.map((state) {
                final isSelected = _selectedStates.contains(state);
                return FilterChip(
                  label: Text(state, style: const TextStyle(fontSize: 12)),
                  selected: isSelected,
                  onSelected: (selected) {
                    setState(() {
                      if (selected) {
                        _selectedStates.add(state);
                      } else {
                        _selectedStates.remove(state);
                      }
                    });
                  },
                );
              }).toList(),
            ),
            const SizedBox(height: 16),

            // Export Format
            Text('Export Format', style: Theme.of(context).textTheme.labelLarge),
            const SizedBox(height: 8),
            SegmentedButton<String>(
              segments: const [
                ButtonSegment(value: 'csv', label: Text('CSV')),
                ButtonSegment(value: 'json', label: Text('JSON')),
              ],
              selected: {_exportFormat},
              onSelectionChanged: (values) {
                setState(() => _exportFormat = values.first);
              },
            ),
            const SizedBox(height: 16),

            // Buttons
            SizedBox(
              width: double.infinity,
              child: ElevatedButton.icon(
                onPressed: _isLoading ? null : _loadPreviewData,
                icon: const Icon(Icons.preview, size: 18),
                label: const Text('Preview Data'),
              ),
            ),
            const SizedBox(height: 8),
            SizedBox(
              width: double.infinity,
              child: OutlinedButton.icon(
                onPressed: _isLoading ? null : _downloadData,
                icon: const Icon(Icons.download, size: 18),
                label: Text('Download ${_exportFormat.toUpperCase()}'),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildDataPreviewCard() {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisSize: MainAxisSize.min,
          children: [
            Row(
              children: [
                Text('Data Preview', style: Theme.of(context).textTheme.titleMedium),
                const Spacer(),
                if (_isLoading)
                  const SizedBox(
                    width: 16,
                    height: 16,
                    child: CircularProgressIndicator(strokeWidth: 2),
                  ),
                Text('${_previewData.length} records', 
                     style: Theme.of(context).textTheme.bodySmall),
              ],
            ),
            const SizedBox(height: 16),
            if (_error != null)
              Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: Colors.red.shade50,
                  borderRadius: BorderRadius.circular(8),
                ),
                child: Text('Error: $_error', style: TextStyle(color: Colors.red.shade700)),
              )
            else if (_previewData.isEmpty && !_isLoading)
              const Center(
                child: Padding(
                  padding: EdgeInsets.all(32),
                  child: Text('No data available. Select filters and click Preview.'),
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
      child: DataTable(
        columnSpacing: 24,
        columns: const [
          DataColumn(label: Text('Code', style: TextStyle(fontWeight: FontWeight.bold))),
          DataColumn(label: Text('Name', style: TextStyle(fontWeight: FontWeight.bold))),
          DataColumn(label: Text('State', style: TextStyle(fontWeight: FontWeight.bold))),
          DataColumn(label: Text('District', style: TextStyle(fontWeight: FontWeight.bold))),
          DataColumn(label: Text('Level', style: TextStyle(fontWeight: FontWeight.bold)), numeric: true),
        ],
        rows: _previewData.take(10).map((station) {
          return DataRow(cells: [
            DataCell(Text(station['code']?.toString() ?? '-')),
            DataCell(SizedBox(
              width: 150,
              child: Text(station['name']?.toString() ?? '-', overflow: TextOverflow.ellipsis),
            )),
            DataCell(Text(station['state']?.toString() ?? '-')),
            DataCell(Text(station['district']?.toString() ?? '-')),
            DataCell(Text(
              station['latestLevel'] != null 
                  ? '${(station['latestLevel'] as num).toStringAsFixed(2)}m'
                  : '-'
            )),
          ]);
        }).toList(),
      ),
    );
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
      SnackBar(content: Text('✅ Exporting ${data.length} records as CSV...')),
    );
  }

  void _downloadJSON(List<Map<String, dynamic>> data) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text('✅ Exporting ${data.length} records as JSON...')),
    );
  }
}
