import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import 'package:subterra/data/services/expert_service.dart';

/// Bulk Alert Panel - Create and manage bulk alerts
class BulkAlertPanel extends StatefulWidget {
  final String regionCode;
  final ExpertService expertService;

  const BulkAlertPanel({
    super.key,
    required this.regionCode,
    required this.expertService,
  });

  @override
  State<BulkAlertPanel> createState() => _BulkAlertPanelState();
}

class _BulkAlertPanelState extends State<BulkAlertPanel> {
  final _titleController = TextEditingController();
  final _messageController = TextEditingController();
  String _selectedLevel = 'WARNING';
  bool _isCreating = false;

  @override
  void dispose() {
    _titleController.dispose();
    _messageController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.all(24),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Create Alert Form
          SizedBox(
            width: 400,
            child: Card(
              child: Padding(
                padding: const EdgeInsets.all(24),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text(
                      'Create Bulk Alert',
                      style: Theme.of(context).textTheme.titleLarge,
                    ),
                    const SizedBox(height: 8),
                    Text(
                      'Send alert to all stations in ${widget.regionCode}',
                      style: Theme.of(context).textTheme.bodySmall?.copyWith(color: Colors.grey),
                    ),
                    const SizedBox(height: 24),

                    // Alert Level
                    Text('Alert Level', style: Theme.of(context).textTheme.titleSmall),
                    const SizedBox(height: 8),
                    SegmentedButton<String>(
                      segments: const [
                        ButtonSegment(
                          value: 'INFO',
                          label: Text('Info'),
                          icon: Icon(Icons.info_outline),
                        ),
                        ButtonSegment(
                          value: 'WARNING',
                          label: Text('Warning'),
                          icon: Icon(Icons.warning_outlined),
                        ),
                        ButtonSegment(
                          value: 'CRITICAL',
                          label: Text('Critical'),
                          icon: Icon(Icons.error_outline),
                        ),
                      ],
                      selected: {_selectedLevel},
                      onSelectionChanged: (values) {
                        setState(() => _selectedLevel = values.first);
                      },
                    ),
                    const SizedBox(height: 24),

                    // Title
                    TextField(
                      controller: _titleController,
                      decoration: const InputDecoration(
                        labelText: 'Alert Title',
                        hintText: 'e.g., Water Conservation Advisory',
                        border: OutlineInputBorder(),
                      ),
                    ),
                    const SizedBox(height: 16),

                    // Message
                    TextField(
                      controller: _messageController,
                      maxLines: 4,
                      decoration: const InputDecoration(
                        labelText: 'Message',
                        hintText: 'Detailed alert message for recipients...',
                        border: OutlineInputBorder(),
                      ),
                    ),
                    const SizedBox(height: 24),

                    // Create Button
                    SizedBox(
                      width: double.infinity,
                      child: ElevatedButton.icon(
                        onPressed: _isCreating ? null : _createBulkAlert,
                        icon: _isCreating
                            ? const SizedBox(
                                width: 20,
                                height: 20,
                                child: CircularProgressIndicator(strokeWidth: 2),
                              )
                            : const Icon(Icons.send),
                        label: Text(_isCreating ? 'Creating...' : 'Send Alert'),
                        style: ElevatedButton.styleFrom(
                          padding: const EdgeInsets.symmetric(vertical: 16),
                          backgroundColor: _getLevelColor(),
                          foregroundColor: Colors.white,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
          const SizedBox(width: 24),

          // Active Alerts
          Expanded(
            child: Card(
              child: Padding(
                padding: const EdgeInsets.all(24),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Text(
                          'Active Alerts',
                          style: Theme.of(context).textTheme.titleLarge,
                        ),
                        IconButton(
                          icon: const Icon(Icons.refresh),
                          onPressed: () => setState(() {}),
                        ),
                      ],
                    ),
                    const SizedBox(height: 16),
                    Expanded(
                      child: _buildAlertsList(),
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

  Widget _buildAlertsList() {
    return FutureBuilder<List<Map<String, dynamic>>>(
      future: widget.expertService.getBulkAlerts(regionCode: widget.regionCode),
      builder: (context, snapshot) {
        if (snapshot.connectionState == ConnectionState.waiting) {
          return const Center(child: CircularProgressIndicator());
        }

        if (snapshot.hasError) {
          return Center(child: Text('Error: ${snapshot.error}'));
        }

        final alerts = snapshot.data ?? [];

        if (alerts.isEmpty) {
          return const Center(child: Text('No active alerts'));
        }

        return ListView.separated(
          itemCount: alerts.length,
          separatorBuilder: (context, index) => const Divider(),
          itemBuilder: (context, index) {
            final alert = alerts[index];
            return _AlertListTile(
              title: alert['title'] ?? 'Untitled',
              level: alert['level'] ?? 'INFO',
              regionCode: alert['regionCode'] ?? '',
              stationCount: alert['stationCount'] ?? 0,
              acknowledged: alert['acknowledgements'] ?? 0,
              createdAt: _formatDate(alert['createdAt']),
            );
          },
        );
      },
    );
  }

  String _formatDate(String? dateStr) {
    if (dateStr == null) return '';
    try {
      final date = DateTime.parse(dateStr);
      return DateFormat('MMM d, yyyy').format(date);
    } catch (e) {
      return dateStr;
    }
  }

  Color _getLevelColor() {
    switch (_selectedLevel) {
      case 'CRITICAL':
        return Colors.red;
      case 'WARNING':
        return Colors.orange;
      default:
        return Colors.blue;
    }
  }

  Future<void> _createBulkAlert() async {
    if (_titleController.text.isEmpty || _messageController.text.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Please fill in all fields')),
      );
      return;
    }

    setState(() => _isCreating = true);

    try {
      await widget.expertService.createBulkAlert(
        userId: 'current_user_id', // In a real app, this would come from auth provider
        regionCode: widget.regionCode,
        level: _selectedLevel,
        title: _titleController.text,
        message: _messageController.text,
      );

      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Bulk alert created successfully')),
        );
        _titleController.clear();
        _messageController.clear();
        setState(() {}); // Refresh list
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Failed to create alert: $e')),
        );
      }
    } finally {
      if (mounted) {
        setState(() => _isCreating = false);
      }
    }
  }
}

class _AlertListTile extends StatelessWidget {
  final String title;
  final String level;
  final String regionCode;
  final int stationCount;
  final int acknowledged;
  final String createdAt;

  const _AlertListTile({
    required this.title,
    required this.level,
    required this.regionCode,
    required this.stationCount,
    required this.acknowledged,
    required this.createdAt,
  });

  @override
  Widget build(BuildContext context) {
    final progress = stationCount > 0 ? acknowledged / stationCount : 0.0;

    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 12),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                decoration: BoxDecoration(
                  color: _getLevelColor().withOpacity(0.1),
                  borderRadius: BorderRadius.circular(4),
                ),
                child: Text(
                  level,
                  style: TextStyle(
                    color: _getLevelColor(),
                    fontWeight: FontWeight.bold,
                    fontSize: 10,
                  ),
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Text(
                  title,
                  style: Theme.of(context).textTheme.titleSmall,
                ),
              ),
              Text(
                createdAt,
                style: Theme.of(context).textTheme.bodySmall?.copyWith(color: Colors.grey),
              ),
            ],
          ),
          const SizedBox(height: 8),
          Row(
            children: [
              Text(
                '$stationCount stations',
                style: Theme.of(context).textTheme.bodySmall,
              ),
              const SizedBox(width: 16),
              Expanded(
                child: LinearProgressIndicator(
                  value: progress,
                  backgroundColor: Colors.grey.shade200,
                ),
              ),
              const SizedBox(width: 8),
              Text(
                '$acknowledged acknowledged',
                style: Theme.of(context).textTheme.bodySmall,
              ),
            ],
          ),
        ],
      ),
    );
  }

  Color _getLevelColor() {
    switch (level) {
      case 'CRITICAL':
        return Colors.red;
      case 'WARNING':
        return Colors.orange;
      default:
        return Colors.blue;
    }
  }
}
