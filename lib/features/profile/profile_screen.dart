import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:hive_flutter/hive_flutter.dart';
import '../../core/theme/app_themes.dart';
import '../../core/constants/app_constants.dart';
import '../../data/providers/role_provider.dart';

class ProfileScreen extends ConsumerStatefulWidget {
  const ProfileScreen({super.key});

  @override
  ConsumerState<ProfileScreen> createState() => _ProfileScreenState();
}

class _ProfileScreenState extends ConsumerState<ProfileScreen> {
  String selectedLanguage = 'en';
  bool offlineMode = true;
  bool pushNotifications = true;
  bool smsNotifications = false;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    
    return Scaffold(
      appBar: AppBar(
        title: const Text('Profile'),
        actions: [
          IconButton(
            icon: const Icon(Icons.logout),
            onPressed: _showLogoutDialog,
          ),
        ],
      ),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          // User card
          _buildUserCard(theme),
          
          const SizedBox(height: 24),
          
          // Settings sections
          _buildSettingsSection(
            theme,
            title: 'Preferences',
            children: [
              _buildRoleTile(theme),
              _buildLanguageTile(theme),
              _buildSwitchTile(
                theme,
                icon: Icons.cloud_off,
                title: 'Offline Mode',
                subtitle: 'Cache data for 30 days',
                value: offlineMode,
                onChanged: (v) => setState(() => offlineMode = v),
              ),
            ],
          ),
          
          const SizedBox(height: 16),
          
          _buildSettingsSection(
            theme,
            title: 'Notifications',
            children: [
              _buildSwitchTile(
                theme,
                icon: Icons.notifications,
                title: 'Push Notifications',
                subtitle: 'Receive app notifications',
                value: pushNotifications,
                onChanged: (v) => setState(() => pushNotifications = v),
              ),
              _buildSwitchTile(
                theme,
                icon: Icons.sms,
                title: 'SMS Alerts',
                subtitle: 'Critical alerts via SMS',
                value: smsNotifications,
                onChanged: (v) => setState(() => smsNotifications = v),
              ),
            ],
          ),
          
          const SizedBox(height: 16),
          
          _buildSettingsSection(
            theme,
            title: 'Data',
            children: [
              _buildActionTile(
                theme,
                icon: Icons.download_done,
                title: 'Downloaded Data',
                subtitle: '127 MB cached',
                onTap: _showCacheDetails,
              ),
              _buildActionTile(
                theme,
                icon: Icons.sync,
                title: 'Sync Now',
                subtitle: 'Last synced: 2 hours ago',
                onTap: _syncData,
              ),
              _buildActionTile(
                theme,
                icon: Icons.delete_outline,
                title: 'Clear Cache',
                subtitle: 'Remove all cached data',
                onTap: _confirmClearCache,
                isDestructive: true,
              ),
            ],
          ),
          
          const SizedBox(height: 16),
          
          _buildSettingsSection(
            theme,
            title: 'About',
            children: [
              _buildActionTile(
                theme,
                icon: Icons.help_outline,
                title: 'Help & Support',
                onTap: () {},
              ),
              _buildActionTile(
                theme,
                icon: Icons.privacy_tip_outlined,
                title: 'Privacy Policy',
                onTap: () {},
              ),
              _buildActionTile(
                theme,
                icon: Icons.info_outline,
                title: 'App Version',
                subtitle: '1.0.0',
                onTap: () {},
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildUserCard(ThemeData theme) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Row(
          children: [
            CircleAvatar(
              radius: 32,
              backgroundColor: AppColors.primary.withOpacity(0.1),
              child: const Icon(
                Icons.person,
                size: 32,
                color: AppColors.primary,
              ),
            ),
            const SizedBox(width: 16),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Guest User',
                    style: theme.textTheme.titleMedium?.copyWith(
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    'Sign in for full features',
                    style: theme.textTheme.bodySmall?.copyWith(
                      color: AppColors.textSecondary,
                    ),
                  ),
                ],
              ),
            ),
            OutlinedButton(
              onPressed: _showLoginSheet,
              child: const Text('Sign In'),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildSettingsSection(
    ThemeData theme, {
    required String title,
    required List<Widget> children,
  }) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Padding(
          padding: const EdgeInsets.only(left: 4, bottom: 8),
          child: Text(
            title,
            style: theme.textTheme.titleSmall?.copyWith(
              color: AppColors.textSecondary,
              fontWeight: FontWeight.w600,
            ),
          ),
        ),
        Card(
          child: Column(
            children: children,
          ),
        ),
      ],
    );
  }

  Widget _buildRoleTile(ThemeData theme) {
    final role = ref.watch(userRoleProvider);
    return ListTile(
      leading: Icon(
        role == UserRole.user
            ? Icons.person
            : role == UserRole.officer
                ? Icons.engineering
                : Icons.account_balance,
      ),
      title: const Text('Role'),
      subtitle: Text(role.displayName),
      trailing: const Icon(Icons.chevron_right),
      onTap: _showRoleSelector,
    );
  }

  void _showRoleSelector() {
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
                'Change Role',
                style: Theme.of(context).textTheme.titleLarge,
              ),
              const SizedBox(height: 8),
              Text(
                'This affects which features you see',
                style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                      color: AppColors.textSecondary,
                    ),
              ),
              const SizedBox(height: 16),
              ...UserRole.values.map((role) => RadioListTile<UserRole>(
                    title: Text(role.displayName),
                    subtitle: Text(role.description),
                    value: role,
                    groupValue: ref.watch(userRoleProvider),
                    onChanged: (value) async {
                      if (value != null) {
                        ref.read(userRoleProvider.notifier).state = value;
                        final settingsBox =
                            Hive.box(AppConstants.settingsBoxName);
                        await settingsBox.put('user_role', value.name);
                        if (mounted) Navigator.pop(context);
                      }
                    },
                  )),
            ],
          ),
        );
      },
    );
  }

  Widget _buildLanguageTile(ThemeData theme) {
    return ListTile(
      leading: const Icon(Icons.language),
      title: const Text('Language'),
      subtitle: Text(AppConstants.languageNames[selectedLanguage] ?? 'English'),
      trailing: const Icon(Icons.chevron_right),
      onTap: _showLanguageSelector,
    );
  }

  Widget _buildSwitchTile(
    ThemeData theme, {
    required IconData icon,
    required String title,
    String? subtitle,
    required bool value,
    required ValueChanged<bool> onChanged,
  }) {
    return SwitchListTile(
      secondary: Icon(icon),
      title: Text(title),
      subtitle: subtitle != null ? Text(subtitle) : null,
      value: value,
      onChanged: onChanged,
    );
  }

  Widget _buildActionTile(
    ThemeData theme, {
    required IconData icon,
    required String title,
    String? subtitle,
    required VoidCallback onTap,
    bool isDestructive = false,
  }) {
    return ListTile(
      leading: Icon(
        icon,
        color: isDestructive ? AppColors.critical : null,
      ),
      title: Text(
        title,
        style: TextStyle(
          color: isDestructive ? AppColors.critical : null,
        ),
      ),
      subtitle: subtitle != null ? Text(subtitle) : null,
      trailing: const Icon(Icons.chevron_right),
      onTap: onTap,
    );
  }

  void _showLanguageSelector() {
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
                'Select Language',
                style: Theme.of(context).textTheme.titleLarge,
              ),
              const SizedBox(height: 16),
              ...AppConstants.languageNames.entries.map((entry) => RadioListTile<String>(
                title: Text(entry.value),
                value: entry.key,
                groupValue: selectedLanguage,
                onChanged: (value) {
                  if (value != null) {
                    setState(() => selectedLanguage = value);
                    Navigator.pop(context);
                  }
                },
              )),
            ],
          ),
        );
      },
    );
  }

  void _showLoginSheet() {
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
              children: [
                const Icon(
                  Icons.water_drop,
                  size: 64,
                  color: AppColors.primary,
                ),
                const SizedBox(height: 16),
                Text(
                  'Welcome to Subterra',
                  style: Theme.of(context).textTheme.headlineSmall?.copyWith(
                    fontWeight: FontWeight.w600,
                  ),
                ),
                const SizedBox(height: 8),
                Text(
                  'Sign in to save your preferences and alerts',
                  style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                    color: AppColors.textSecondary,
                  ),
                  textAlign: TextAlign.center,
                ),
                const SizedBox(height: 24),
                
                TextFormField(
                  decoration: const InputDecoration(
                    labelText: 'Phone Number',
                    prefixText: '+91 ',
                    prefixIcon: Icon(Icons.phone),
                  ),
                  keyboardType: TextInputType.phone,
                ),
                
                const SizedBox(height: 24),
                
                SizedBox(
                  width: double.infinity,
                  child: ElevatedButton(
                    onPressed: () {
                      Navigator.pop(context);
                      // TODO: Send OTP
                    },
                    child: const Text('Send OTP'),
                  ),
                ),
                
                const SizedBox(height: 12),
                
                TextButton(
                  onPressed: () {
                    Navigator.pop(context);
                  },
                  child: const Text('Continue as Guest'),
                ),
              ],
            ),
          ),
        );
      },
    );
  }

  void _showCacheDetails() {
    showDialog(
      context: context,
      builder: (context) {
        return AlertDialog(
          title: const Text('Cached Data'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              _CacheItem(label: 'DWLR Stations', size: '45 MB'),
              _CacheItem(label: 'Water Readings', size: '62 MB'),
              _CacheItem(label: 'Map Tiles', size: '15 MB'),
              _CacheItem(label: 'AI Insights', size: '5 MB'),
              const Divider(),
              _CacheItem(label: 'Total', size: '127 MB', bold: true),
            ],
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(context),
              child: const Text('Close'),
            ),
          ],
        );
      },
    );
  }

  void _syncData() {
    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(
        content: Text('Syncing data...'),
        duration: Duration(seconds: 2),
      ),
    );
  }

  void _confirmClearCache() {
    showDialog(
      context: context,
      builder: (context) {
        return AlertDialog(
          title: const Text('Clear Cache?'),
          content: const Text(
            'This will remove all downloaded data. You will need an internet connection to use the app.',
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(context),
              child: const Text('Cancel'),
            ),
            TextButton(
              onPressed: () {
                Navigator.pop(context);
                ScaffoldMessenger.of(context).showSnackBar(
                  const SnackBar(content: Text('Cache cleared')),
                );
              },
              style: TextButton.styleFrom(foregroundColor: AppColors.critical),
              child: const Text('Clear'),
            ),
          ],
        );
      },
    );
  }

  void _showLogoutDialog() {
    showDialog(
      context: context,
      builder: (context) {
        return AlertDialog(
          title: const Text('Log Out?'),
          content: const Text('Your preferences and alerts will be saved.'),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(context),
              child: const Text('Cancel'),
            ),
            TextButton(
              onPressed: () {
                Navigator.pop(context);
                // TODO: Logout
              },
              child: const Text('Log Out'),
            ),
          ],
        );
      },
    );
  }
}

class _CacheItem extends StatelessWidget {
  final String label;
  final String size;
  final bool bold;

  const _CacheItem({
    required this.label,
    required this.size,
    this.bold = false,
  });

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(
            label,
            style: TextStyle(
              fontWeight: bold ? FontWeight.bold : FontWeight.normal,
            ),
          ),
          Text(
            size,
            style: TextStyle(
              fontWeight: bold ? FontWeight.bold : FontWeight.normal,
              color: AppColors.textSecondary,
            ),
          ),
        ],
      ),
    );
  }
}
