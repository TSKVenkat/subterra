import 'package:flutter/material.dart';
import 'package:subterra/data/services/expert_service.dart';

/// Data Explorer Widget - Browse and export data
class DataExplorer extends StatefulWidget {
  final ExpertService expertService;

  const DataExplorer({super.key, required this.expertService});

  @override
  State<DataExplorer> createState() => _DataExplorerState();
}

class _DataExplorerState extends State<DataExplorer> {
  final List<String> _selectedStates = [];
  DateTimeRange? _dateRange;
  String _exportFormat = 'csv';
  bool _isLoading = false;

  final List<String> _availableStates = [
    'Karnataka', 'Tamil Nadu', 'Maharashtra', 'Gujarat', 'Rajasthan',
    'Punjab', 'Haryana', 'Andhra Pradesh', 'Telangana', 'Madhya Pradesh',
  ];

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.all(24),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Filters Panel
          SizedBox(
            width: 320,
            child: Card(
              child: Padding(
                padding: const EdgeInsets.all(24),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Data Filters',
                      style: Theme.of(context).textTheme.titleLarge,
                    ),
                    const SizedBox(height: 24),

                    // State Selection
                    Text('States', style: Theme.of(context).textTheme.titleSmall),
                    const SizedBox(height: 8),
                    Wrap(
                      spacing: 8,
                      runSpacing: 8,
                      children: _availableStates.map((state) {
                        final isSelected = _selectedStates.contains(state);
                        return FilterChip(
                          label: Text(state),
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
                    const SizedBox(height: 24),

                    // Date Range
                    Text('Date Range', style: Theme.of(context).textTheme.titleSmall),
                    const SizedBox(height: 8),
                    OutlinedButton.icon(
                      onPressed: _selectDateRange,
                      icon: const Icon(Icons.calendar_today),
                      label: Text(
                        _dateRange != null
                            ? '${_formatDate(_dateRange!.start)} - ${_formatDate(_dateRange!.end)}'
                            : 'Select date range',
                      ),
                    ),
                    const SizedBox(height: 24),

                    // Export Format
                    Text('Export Format', style: Theme.of(context).textTheme.titleSmall),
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

                    const Spacer(),

                    // Export Button
                    SizedBox(
                      width: double.infinity,
                      child: ElevatedButton.icon(
                        onPressed: _isLoading ? null : _previewData,
                        icon: const Icon(Icons.preview),
                        label: const Text('Preview Data'),
                      ),
                    ),
                    const SizedBox(height: 8),
                    SizedBox(
                      width: double.infinity,
                      child: OutlinedButton.icon(
                        onPressed: _downloadData,
                        icon: const Icon(Icons.download),
                        label: Text('Download $_exportFormat'.toUpperCase()),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
          const SizedBox(width: 24),

          // Data Preview
          Expanded(
            child: Card(
              child: Padding(
                padding: const EdgeInsets.all(24),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Text(
                          'Data Preview',
                          style: Theme.of(context).textTheme.titleLarge,
                        ),
                        const Spacer(),
                        if (_isLoading)
                          const SizedBox(
                            width: 20,
                            height: 20,
                            child: CircularProgressIndicator(strokeWidth: 2),
                          ),
                      ],
                    ),
                    const SizedBox(height: 16),
                    Expanded(
                      child: _buildDataTable(),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildDataTable() {
    // Sample data preview
    return SingleChildScrollView(
      scrollDirection: Axis.horizontal,
      child: DataTable(
        columns: const [
          DataColumn(label: Text('Station Code')),
          DataColumn(label: Text('State')),
          DataColumn(label: Text('District')),
          DataColumn(label: Text('Level (m)')),
          DataColumn(label: Text('Timestamp')),
        ],
        rows: [
          _buildDataRow('CGWHYD0426', 'Karnataka', 'Bangalore Urban', '-8.45', '2024-01-15'),
          _buildDataRow('CGWHYD0427', 'Karnataka', 'Mysore', '-12.32', '2024-01-15'),
          _buildDataRow('CGWHYD0428', 'Karnataka', 'Hassan', '-5.67', '2024-01-15'),
          _buildDataRow('CGWHYD0429', 'Tamil Nadu', 'Chennai', '-18.21', '2024-01-15'),
          _buildDataRow('CGWHYD0430', 'Tamil Nadu', 'Coimbatore', '-9.88', '2024-01-15'),
        ],
      ),
    );
  }

  DataRow _buildDataRow(String code, String state, String district, String level, String timestamp) {
    return DataRow(cells: [
      DataCell(Text(code)),
      DataCell(Text(state)),
      DataCell(Text(district)),
      DataCell(Text(level)),
      DataCell(Text(timestamp)),
    ]);
  }

  Future<void> _selectDateRange() async {
    final range = await showDateRangePicker(
      context: context,
      firstDate: DateTime(2020),
      lastDate: DateTime.now(),
    );
    if (range != null) {
      setState(() => _dateRange = range);
    }
  }

  String _formatDate(DateTime date) {
    return '${date.year}-${date.month.toString().padLeft(2, '0')}-${date.day.toString().padLeft(2, '0')}';
  }

  Future<void> _previewData() async {
    setState(() => _isLoading = true);
    // Simulate loading
    await Future.delayed(const Duration(seconds: 1));
    setState(() => _isLoading = false);
  }

  void _downloadData() {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text('Downloading data in $_exportFormat format...')),
    );
  }
}
