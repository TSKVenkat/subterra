import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/theme/app_themes.dart';
import '../../core/constants/app_constants.dart';
import '../../data/providers/water_providers.dart';
import '../../data/repositories/water_repository.dart';
import '../../data/models/water_models.dart';

class AlertsScreen extends ConsumerStatefulWidget {
  const AlertsScreen({super.key});

  @override
  ConsumerState<AlertsScreen> createState() => _AlertsScreenState();
}

class _AlertsScreenState extends ConsumerState<AlertsScreen>
    with SingleTickerProviderStateMixin {
  late TabController _tabController;

  @override
  void initState() {
    super.initState();
    _tabController = TabController(length: 2, vsync: this);
  }

  @override
  void dispose() {
    _tabController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    
    return Scaffold(
      appBar: AppBar(
        title: const Text('Alerts'),
        bottom: TabBar(
          controller: _tabController,
          tabs: const [
            Tab(text: 'Active Alerts'),
            Tab(text: 'My Subscriptions'),
          ],
        ),
      ),
      body: TabBarView(
        controller: _tabController,
        children: [
          _buildActiveAlerts(theme),
          _buildSubscriptions(theme),
        ],
      ),
      floatingActionButton: FloatingActionButton.extended(
        heroTag: 'alertsFab',
        onPressed: _showCreateAlertSheet,
        icon: const Icon(Icons.add_alert),
        label: const Text('New Alert'),
      ),
    );
  }

  Widget _buildActiveAlerts(ThemeData theme) {
    // Use real alerts from the API if user is logged in
    final alertsAsync = ref.watch(currentUserAlertsProvider);
    
    return alertsAsync.when(
      loading: () => const Center(child: CircularProgressIndicator()),
      error: (error, _) => _buildEmptyAlerts(theme, 'Error loading alerts'),
      data: (alerts) {
        if (alerts.isEmpty) {
          return _buildEmptyAlerts(theme, 'No active alerts');
        }
        
        return ListView.builder(
          padding: const EdgeInsets.all(16),
          itemCount: alerts.length,
          itemBuilder: (context, index) {
            final alert = alerts[index];
            return _AlertCard(
              title: '${alert.alertType} Alert - ${alert.state}',
              message: alert.district != null 
                  ? 'Monitoring ${alert.district} at ${alert.threshold}m threshold'
                  : 'State-wide monitoring at ${alert.threshold}m threshold',
              time: _formatTime(alert.lastTriggered ?? alert.createdAt),
              severity: alert.alertType.toLowerCase(),
              read: !alert.active,
              onTap: () => _showAlertDetails({'alert': alert}),
              onDismiss: () => _deleteAlert(alert.id),
            );
          },
        );
      },
    );
  }

  Widget _buildEmptyAlerts(ThemeData theme, String message) {
    return Center(
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Icon(
            Icons.notifications_off_outlined,
            size: 64,
            color: AppColors.textSecondary,
          ),
          const SizedBox(height: 16),
          Text(
            message,
            style: theme.textTheme.titleMedium?.copyWith(
              color: AppColors.textSecondary,
            ),
          ),
          const SizedBox(height: 8),
          Text(
            'Set up alerts to get notified about water level changes',
            style: theme.textTheme.bodySmall?.copyWith(
              color: AppColors.textSecondary,
            ),
            textAlign: TextAlign.center,
          ),
          const SizedBox(height: 16),
          ElevatedButton.icon(
            onPressed: _showCreateAlertSheet,
            icon: const Icon(Icons.add),
            label: const Text('Create Alert'),
          ),
        ],
      ),
    );
  }

  String _formatTime(DateTime? time) {
    if (time == null) return 'Unknown';
    final diff = DateTime.now().difference(time);
    if (diff.inMinutes < 60) return '${diff.inMinutes} min ago';
    if (diff.inHours < 24) return '${diff.inHours} hours ago';
    return '${diff.inDays} days ago';
  }

  void _deleteAlert(String alertId) async {
    try {
      final repository = ref.read(alertRepositoryProvider);
      await repository.deleteAlert(alertId);
      ref.invalidate(currentUserAlertsProvider);
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Alert deleted')),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Error: ${e.toString()}')),
        );
      }
    }
  }

  Widget _buildSubscriptions(ThemeData theme) {
    final alertsAsync = ref.watch(currentUserAlertsProvider);

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        // SMS subscription card
        Card(
          color: AppColors.primary.withOpacity(0.05),
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Row(
              children: [
                Container(
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: AppColors.primary.withOpacity(0.1),
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: const Icon(Icons.sms, color: AppColors.primary),
                ),
                const SizedBox(width: 16),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'SMS Alerts',
                        style: theme.textTheme.titleMedium?.copyWith(
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                      Text(
                        'Receive critical alerts via SMS',
                        style: theme.textTheme.bodySmall?.copyWith(
                          color: AppColors.textSecondary,
                        ),
                      ),
                    ],
                  ),
                ),
                Switch(
                  value: true, // TODO: Wire to SMS subscription status
                  onChanged: (value) {},
                ),
              ],
            ),
          ),
        ),
        
        const SizedBox(height: 16),
        
        Text(
          'Alert Subscriptions',
          style: theme.textTheme.titleMedium?.copyWith(
            fontWeight: FontWeight.w600,
          ),
        ),
        
        const SizedBox(height: 8),
        
        alertsAsync.when(
          loading: () => const Center(child: Padding(
            padding: EdgeInsets.all(16.0),
            child: CircularProgressIndicator(),
          )),
          error: (error, _) => Text('Error: $error'),
          data: (alerts) {
            if (alerts.isEmpty) {
              return const Padding(
                padding: EdgeInsets.all(16.0),
                child: Text('No subscriptions yet'),
              );
            }
            
            return Column(
              children: alerts.map((alert) => _SubscriptionCard(
                name: alert.district != null 
                    ? '${alert.district}, ${alert.state}' 
                    : '${alert.state} (State-wide)',
                type: alert.district != null ? 'District' : 'State-wide',
                threshold: alert.threshold,
                smsEnabled: false, // TODO: Add to Alert model
                pushEnabled: true,
                active: alert.active,
                onToggle: (value) => _toggleAlert(alert.id, value),
                onEdit: () => _showEditSubscription(alert),
                onDelete: () => _deleteAlert(alert.id),
              )).toList(),
            );
          },
        ),
      ],
    );
  }

  void _toggleAlert(String alertId, bool active) async {
    try {
      final repository = ref.read(alertRepositoryProvider);
      await repository.updateAlert(alertId, active);
      ref.invalidate(currentUserAlertsProvider);
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Error updating alert: $e')),
        );
      }
    }
  }

  void _showCreateAlertSheet({Alert? editAlert}) {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      builder: (context) => _CreateAlertSheet(editAlert: editAlert),
    );
  }

  void _showAlertDetails(Map<String, dynamic> alert) {
    // Show alert details
  }

  void _showEditSubscription(Alert alert) {
    _showCreateAlertSheet(editAlert: alert);
  }

  void _confirmDelete(Map<String, dynamic> sub) {
    // Confirm delete
  }
}

class _AlertCard extends StatelessWidget {
  final String title;
  final String message;
  final String time;
  final String severity;
  final bool read;
  final VoidCallback onTap;
  final VoidCallback onDismiss;

  const _AlertCard({
    required this.title,
    required this.message,
    required this.time,
    required this.severity,
    required this.read,
    required this.onTap,
    required this.onDismiss,
  });

  @override
  Widget build(BuildContext context) {
    final color = _getSeverityColor();
    final icon = _getSeverityIcon();
    
    return Dismissible(
      key: ValueKey(title),
      direction: DismissDirection.endToStart,
      onDismissed: (_) => onDismiss(),
      background: Container(
        alignment: Alignment.centerRight,
        padding: const EdgeInsets.only(right: 16),
        color: AppColors.critical,
        child: const Icon(Icons.delete, color: Colors.white),
      ),
      child: Card(
        margin: const EdgeInsets.only(bottom: 8),
        color: read ? null : color.withOpacity(0.05),
        child: InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(12),
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Row(
              children: [
                Container(
                  padding: const EdgeInsets.all(8),
                  decoration: BoxDecoration(
                    color: color.withOpacity(0.1),
                    borderRadius: BorderRadius.circular(8),
                  ),
                  child: Icon(icon, color: color, size: 24),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        title,
                        style: Theme.of(context).textTheme.titleSmall?.copyWith(
                          fontWeight: read ? FontWeight.normal : FontWeight.w600,
                        ),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        message,
                        style: Theme.of(context).textTheme.bodySmall?.copyWith(
                          color: AppColors.textSecondary,
                        ),
                      ),
                    ],
                  ),
                ),
                Column(
                  crossAxisAlignment: CrossAxisAlignment.end,
                  children: [
                    Text(
                      time,
                      style: Theme.of(context).textTheme.labelSmall?.copyWith(
                        color: AppColors.textSecondary,
                      ),
                    ),
                    if (!read)
                      Container(
                        margin: const EdgeInsets.only(top: 4),
                        width: 8,
                        height: 8,
                        decoration: BoxDecoration(
                          color: color,
                          shape: BoxShape.circle,
                        ),
                      ),
                  ],
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Color _getSeverityColor() {
    switch (severity) {
      case 'critical': return AppColors.critical;
      case 'warning': return AppColors.warning;
      case 'prediction': return AppColors.primary;
      default: return AppColors.safe;
    }
  }

  IconData _getSeverityIcon() {
    switch (severity) {
      case 'critical': return Icons.error;
      case 'warning': return Icons.warning;
      case 'prediction': return Icons.auto_awesome;
      default: return Icons.info;
    }
  }
}

class _SubscriptionCard extends StatelessWidget {
  final String name;
  final String type;
  final double threshold;
  final bool smsEnabled;
  final bool pushEnabled;
  final bool active;
  final ValueChanged<bool> onToggle;
  final VoidCallback onEdit;
  final VoidCallback onDelete;

  const _SubscriptionCard({
    required this.name,
    required this.type,
    required this.threshold,
    required this.smsEnabled,
    required this.pushEnabled,
    required this.active,
    required this.onToggle,
    required this.onEdit,
    required this.onDelete,
  });

  @override
  Widget build(BuildContext context) {
    return Card(
      margin: const EdgeInsets.only(bottom: 8),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        name,
                        style: Theme.of(context).textTheme.titleSmall?.copyWith(
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        '$type • Threshold: ${threshold}m',
                        style: Theme.of(context).textTheme.bodySmall?.copyWith(
                          color: AppColors.textSecondary,
                        ),
                      ),
                    ],
                  ),
                ),
                Switch(
                  value: active,
                  onChanged: onToggle,
                ),
              ],
            ),
            const SizedBox(height: 8),
            Row(
              children: [
                if (pushEnabled)
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                    decoration: BoxDecoration(
                      color: AppColors.primary.withOpacity(0.1),
                      borderRadius: BorderRadius.circular(4),
                    ),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Icon(Icons.notifications, size: 14, color: AppColors.primary),
                        const SizedBox(width: 4),
                        Text(
                          'Push',
                          style: Theme.of(context).textTheme.labelSmall?.copyWith(
                            color: AppColors.primary,
                          ),
                        ),
                      ],
                    ),
                  ),
                if (smsEnabled) ...[
                  const SizedBox(width: 8),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                    decoration: BoxDecoration(
                      color: AppColors.secondary.withOpacity(0.1),
                      borderRadius: BorderRadius.circular(4),
                    ),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Icon(Icons.sms, size: 14, color: AppColors.secondary),
                        const SizedBox(width: 4),
                        Text(
                          'SMS',
                          style: Theme.of(context).textTheme.labelSmall?.copyWith(
                            color: AppColors.secondary,
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
                const Spacer(),
                IconButton(
                  icon: const Icon(Icons.edit_outlined, size: 20),
                  onPressed: onEdit,
                ),
                IconButton(
                  icon: Icon(Icons.delete_outline, size: 20, color: AppColors.critical),
                  onPressed: onDelete,
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

class _CreateAlertSheet extends ConsumerStatefulWidget {
  final Alert? editAlert;
  
  const _CreateAlertSheet({this.editAlert});

  @override
  ConsumerState<_CreateAlertSheet> createState() => _CreateAlertSheetState();
}

class _CreateAlertSheetState extends ConsumerState<_CreateAlertSheet> {
  final _formKey = GlobalKey<FormState>();
  String? _selectedState;
  String? _selectedDistrict;
  String _alertType = 'LOW_LEVEL';
  final _thresholdController = TextEditingController();
  bool _isLoading = false;
  bool _pushEnabled = true;
  bool _smsEnabled = false;

  @override
  void initState() {
    super.initState();
    if (widget.editAlert != null) {
      final alert = widget.editAlert!;
      _selectedState = alert.state;
      _selectedDistrict = alert.district;
      _alertType = alert.alertType;
      _thresholdController.text = alert.threshold.toString();
      // Note: SMS/Push preferences are not yet in Alert model, defaulting
    }
  }

  @override
  void dispose() {
    _thresholdController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: EdgeInsets.only(
        bottom: MediaQuery.of(context).viewInsets.bottom,
      ),
      child: Container(
        padding: const EdgeInsets.all(24),
        child: Form(
          key: _formKey,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                widget.editAlert != null ? 'Edit Alert' : 'Create Alert',
                style: Theme.of(context).textTheme.titleLarge,
              ),
              const SizedBox(height: 16),
              
              // State Dropdown
              DropdownButtonFormField<String>(
                decoration: const InputDecoration(
                  labelText: 'State',
                  border: OutlineInputBorder(),
                ),
                value: _selectedState,
                items: AppConstants.stateDistrictMap.keys.map((state) {
                  return DropdownMenuItem(value: state, child: Text(state));
                }).toList(),
                onChanged: (value) {
                  setState(() {
                    _selectedState = value;
                    _selectedDistrict = AppConstants.stateDistrictMap[value];
                  });
                },
                validator: (value) => value == null ? 'Please select a state' : null,
              ),
              
              const SizedBox(height: 16),
              
              // District Dropdown (if state selected)
              if (_selectedState != null) ...[
                DropdownButtonFormField<String>(
                  decoration: const InputDecoration(
                    labelText: 'District',
                    border: OutlineInputBorder(),
                  ),
                  value: _selectedDistrict,
                  items: [
                    DropdownMenuItem(
                      value: AppConstants.stateDistrictMap[_selectedState],
                      child: Text(AppConstants.stateDistrictMap[_selectedState]!),
                    ),
                    // TODO: Add more districts if available
                  ],
                  onChanged: (value) {
                    setState(() {
                      _selectedDistrict = value;
                    });
                  },
                ),
                const SizedBox(height: 16),
              ],
              
              // Alert Type
              DropdownButtonFormField<String>(
                decoration: const InputDecoration(
                  labelText: 'Alert Type',
                  border: OutlineInputBorder(),
                ),
                value: _alertType,
                items: const [
                  DropdownMenuItem(value: 'LOW_LEVEL', child: Text('Low Water Level')),
                  DropdownMenuItem(value: 'RAPID_DECLINE', child: Text('Rapid Decline')),
                  DropdownMenuItem(value: 'PREDICTION_CRITICAL', child: Text('Critical Prediction')),
                ],
                onChanged: (value) => setState(() => _alertType = value!),
              ),
              
              const SizedBox(height: 16),
              
              // Threshold
              TextFormField(
                controller: _thresholdController,
                decoration: const InputDecoration(
                  labelText: 'Threshold (meters)',
                  hintText: 'e.g., -10',
                  border: OutlineInputBorder(),
                  suffixText: 'm',
                ),
                keyboardType: const TextInputType.numberWithOptions(signed: true, decimal: true),
                validator: (value) {
                  if (value == null || value.isEmpty) return 'Required';
                  if (double.tryParse(value) == null) return 'Invalid number';
                  return null;
                },
              ),
              
              const SizedBox(height: 16),
              
              // Notification Channels
              Row(
                children: [
                  Expanded(
                    child: CheckboxListTile(
                      title: const Text('Push'),
                      value: _pushEnabled,
                      onChanged: (value) => setState(() => _pushEnabled = value!),
                      controlAffinity: ListTileControlAffinity.leading,
                      contentPadding: EdgeInsets.zero,
                    ),
                  ),
                  Expanded(
                    child: CheckboxListTile(
                      title: const Text('SMS'),
                      value: _smsEnabled,
                      onChanged: (value) => setState(() => _smsEnabled = value!),
                      controlAffinity: ListTileControlAffinity.leading,
                      contentPadding: EdgeInsets.zero,
                    ),
                  ),
                ],
              ),
              
              const SizedBox(height: 24),
              
              SizedBox(
                width: double.infinity,
                child: ElevatedButton(
                  onPressed: _isLoading ? null : _createAlert,
                  style: ElevatedButton.styleFrom(
                    padding: const EdgeInsets.symmetric(vertical: 16),
                  ),
                  child: _isLoading 
                      ? const SizedBox(
                          height: 20, 
                          width: 20, 
                          child: CircularProgressIndicator(strokeWidth: 2)
                        )
                      : Text(widget.editAlert != null ? 'Update Alert' : 'Create Alert'),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Future<void> _createAlert() async {
    if (!_formKey.currentState!.validate()) return;
    
    setState(() => _isLoading = true);
    
    try {
      final userId = ref.read(userIdProvider);
      if (userId == null) throw Exception('User not logged in');
      
      final repository = ref.read(alertRepositoryProvider);
      
      // If editing, delete old alert first
      if (widget.editAlert != null) {
        await repository.deleteAlert(widget.editAlert!.id);
      }
      
      await repository.createAlert(userId, {
        'state': _selectedState,
        'district': _selectedDistrict,
        'threshold': double.parse(_thresholdController.text),
        'alertType': _alertType,
      });
      
      // Refresh alerts list
      ref.invalidate(currentUserAlertsProvider);
      
      if (mounted) {
        Navigator.pop(context);
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(widget.editAlert != null ? 'Alert updated' : 'Alert created successfully')),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Error: ${e.toString()}')),
        );
      }
    } finally {
      if (mounted) setState(() => _isLoading = false);
    }
  }
}

