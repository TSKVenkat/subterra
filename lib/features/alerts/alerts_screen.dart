import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/theme/app_themes.dart';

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
    final alerts = [
      {
        'title': 'Critical level in Ludhiana',
        'message': 'Water level dropped below -15m threshold',
        'time': '2 hours ago',
        'severity': 'critical',
        'read': false,
      },
      {
        'title': 'Warning in Amritsar district',
        'message': 'Approaching critical threshold (-12.3m)',
        'time': '5 hours ago',
        'severity': 'warning',
        'read': false,
      },
      {
        'title': 'Prediction: Karnal at risk',
        'message': 'AI predicts critical levels in 14 days',
        'time': '1 day ago',
        'severity': 'prediction',
        'read': true,
      },
      {
        'title': 'Recharge opportunity',
        'message': 'Heavy rainfall expected - prepare harvesting',
        'time': '2 days ago',
        'severity': 'info',
        'read': true,
      },
    ];

    if (alerts.isEmpty) {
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
              'No active alerts',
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
          ],
        ),
      );
    }

    return ListView.builder(
      padding: const EdgeInsets.all(16),
      itemCount: alerts.length,
      itemBuilder: (context, index) {
        final alert = alerts[index];
        return _AlertCard(
          title: alert['title'] as String,
          message: alert['message'] as String,
          time: alert['time'] as String,
          severity: alert['severity'] as String,
          read: alert['read'] as bool,
          onTap: () => _showAlertDetails(alert),
          onDismiss: () {
            // Mark as read
          },
        );
      },
    );
  }

  Widget _buildSubscriptions(ThemeData theme) {
    final subscriptions = [
      {
        'name': 'Punjab - All Districts',
        'type': 'State-wide',
        'threshold': -10.0,
        'sms': true,
        'push': true,
        'active': true,
      },
      {
        'name': 'Ludhiana DWLR',
        'type': 'Station',
        'threshold': -12.0,
        'sms': true,
        'push': true,
        'active': true,
      },
      {
        'name': 'Rajasthan Critical',
        'type': 'State-wide',
        'threshold': -15.0,
        'sms': false,
        'push': true,
        'active': false,
      },
    ];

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
                  value: true,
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
        
        ...subscriptions.map((sub) => _SubscriptionCard(
          name: sub['name'] as String,
          type: sub['type'] as String,
          threshold: sub['threshold'] as double,
          smsEnabled: sub['sms'] as bool,
          pushEnabled: sub['push'] as bool,
          active: sub['active'] as bool,
          onToggle: (value) {},
          onEdit: () => _showEditSubscription(sub),
          onDelete: () => _confirmDelete(sub),
        )),
      ],
    );
  }

  void _showCreateAlertSheet() {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      builder: (context) {
        return Padding(
          padding: EdgeInsets.only(
            bottom: MediaQuery.of(context).viewInsets.bottom,
          ),
          child: Container(
            padding: const EdgeInsets.all(24),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Create Alert',
                  style: Theme.of(context).textTheme.titleLarge,
                ),
                const SizedBox(height: 16),
                
                DropdownButtonFormField<String>(
                  decoration: const InputDecoration(
                    labelText: 'State',
                  ),
                  items: const [
                    DropdownMenuItem(value: 'PUNJAB', child: Text('Punjab')),
                    DropdownMenuItem(value: 'HARYANA', child: Text('Haryana')),
                    DropdownMenuItem(value: 'RAJASTHAN', child: Text('Rajasthan')),
                  ],
                  onChanged: (value) {},
                ),
                
                const SizedBox(height: 16),
                
                TextFormField(
                  decoration: const InputDecoration(
                    labelText: 'Threshold (meters)',
                    hintText: 'e.g., -10',
                  ),
                  keyboardType: TextInputType.number,
                ),
                
                const SizedBox(height: 16),
                
                Row(
                  children: [
                    Expanded(
                      child: CheckboxListTile(
                        title: const Text('Push'),
                        value: true,
                        onChanged: (value) {},
                        controlAffinity: ListTileControlAffinity.leading,
                        contentPadding: EdgeInsets.zero,
                      ),
                    ),
                    Expanded(
                      child: CheckboxListTile(
                        title: const Text('SMS'),
                        value: false,
                        onChanged: (value) {},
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
                    onPressed: () => Navigator.pop(context),
                    child: const Text('Create Alert'),
                  ),
                ),
              ],
            ),
          ),
        );
      },
    );
  }

  void _showAlertDetails(Map<String, dynamic> alert) {
    // Show alert details
  }

  void _showEditSubscription(Map<String, dynamic> sub) {
    // Edit subscription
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
