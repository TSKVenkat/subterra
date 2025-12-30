import 'dart:ui';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:hive_flutter/hive_flutter.dart';
import '../../core/theme/app_themes.dart';
import '../../core/constants/app_constants.dart';
import '../../data/providers/role_provider.dart';
import '../../data/providers/water_providers.dart';
import 'help_support_screen.dart';
import 'privacy_policy_screen.dart';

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
    final alertsAsync = ref.watch(currentUserAlertsProvider);
    final reportsAsync = ref.watch(currentUserReportsProvider);
    
    final activeAlerts = alertsAsync.value?.length ?? 0;
    final reportsCount = reportsAsync.value?.length ?? 0;
    // Impact Score: 10 points per report, 5 points per active alert
    final impactScore = (reportsCount * 10) + (activeAlerts * 5);
    
    return Scaffold(
      backgroundColor: AppColors.background,
      body: Stack(
        children: [
          // Gradient Header Background
          Container(
            height: 300,
            decoration: const BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
                colors: [
                  Color(0xFF1A237E), // Deep Blue
                  Color(0xFF006064), // Cyan Dark
                ],
              ),
              borderRadius: BorderRadius.only(
                bottomLeft: Radius.circular(32),
                bottomRight: Radius.circular(32),
              ),
            ),
          ),
          
          SafeArea(
            child: CustomScrollView(
              slivers: [
                // App Bar
                SliverAppBar(
                  backgroundColor: Colors.transparent,
                  elevation: 0,
                  title: const Text('Profile', style: TextStyle(color: Colors.white)),
                  centerTitle: true,
                  actions: [
                    IconButton(
                      icon: const Icon(Icons.logout, color: Colors.white),
                      onPressed: _showLogoutDialog,
                    ),
                  ],
                ),
                
                // User Info & Stats
                SliverToBoxAdapter(
                  child: Column(
                    children: [
                      const SizedBox(height: 20),
                      _buildUserInfo(theme),
                      const SizedBox(height: 32),
                      _buildStatsRow(activeAlerts, reportsCount, impactScore),
                      const SizedBox(height: 32),
                    ],
                  ),
                ),
                
                // Settings Sections
                SliverPadding(
                  padding: const EdgeInsets.symmetric(horizontal: 16),
                  sliver: SliverList(
                    delegate: SliverChildListDelegate([
                      _buildSectionHeader(theme, 'PREFERENCES'),
                      _buildSettingsGroup([
                        _buildRoleTile(theme),
                        _buildLanguageTile(theme),
                        _buildSwitchTile(
                          theme,
                          icon: Icons.cloud_off_outlined,
                          title: 'Offline Mode',
                          subtitle: 'Cache data for 30 days',
                          value: offlineMode,
                          onChanged: (v) => setState(() => offlineMode = v),
                        ),
                      ]),
                      
                      const SizedBox(height: 24),
                      
                      _buildSectionHeader(theme, 'NOTIFICATIONS'),
                      _buildSettingsGroup([
                        _buildSwitchTile(
                          theme,
                          icon: Icons.notifications_outlined,
                          title: 'Push Notifications',
                          value: pushNotifications,
                          onChanged: (v) => setState(() => pushNotifications = v),
                        ),
                        _buildSwitchTile(
                          theme,
                          icon: Icons.sms_outlined,
                          title: 'SMS Alerts',
                          subtitle: 'Critical alerts via SMS',
                          value: smsNotifications,
                          onChanged: (v) => setState(() => smsNotifications = v),
                        ),
                      ]),
                      
                      const SizedBox(height: 24),
                      
                      _buildSectionHeader(theme, 'DATA & STORAGE'),
                      _buildSettingsGroup([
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
                          onTap: _confirmClearCache,
                          isDestructive: true,
                        ),
                      ]),
                      
                      const SizedBox(height: 24),
                      
                      _buildSectionHeader(theme, 'ABOUT'),
                      _buildSettingsGroup([
                        _buildActionTile(
                          theme,
                          icon: Icons.help_outline,
                          title: 'Help & Support',
                          onTap: () => Navigator.push(
                            context,
                            MaterialPageRoute(builder: (_) => const HelpSupportScreen()),
                          ),
                        ),
                        _buildActionTile(
                          theme,
                          icon: Icons.privacy_tip_outlined,
                          title: 'Privacy Policy',
                          onTap: () => Navigator.push(
                            context,
                            MaterialPageRoute(builder: (_) => const PrivacyPolicyScreen()),
                          ),
                        ),
                        _buildActionTile(
                          theme,
                          icon: Icons.info_outline,
                          title: 'App Version',
                          trailing: const Text(
                            '1.0.0',
                            style: TextStyle(color: AppColors.textSecondary),
                          ),
                          onTap: () {},
                        ),
                      ]),
                      
                      const SizedBox(height: 40),
                    ]),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildUserInfo(ThemeData theme) {
    final role = ref.watch(userRoleProvider);
    
    return Column(
      children: [
        // Avatar with Glass Effect Ring
        Stack(
          alignment: Alignment.center,
          children: [
            Container(
              width: 100,
              height: 100,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                color: Colors.white.withOpacity(0.1),
                border: Border.all(color: Colors.white.withOpacity(0.2), width: 1),
              ),
            ),
            CircleAvatar(
              radius: 42,
              backgroundColor: Colors.white,
              child: Text(
                'GU',
                style: theme.textTheme.headlineMedium?.copyWith(
                  color: AppColors.primary,
                  fontWeight: FontWeight.bold,
                ),
              ),
            ),
            Positioned(
              bottom: 0,
              right: 0,
              child: Container(
                padding: const EdgeInsets.all(6),
                decoration: const BoxDecoration(
                  color: AppColors.secondary,
                  shape: BoxShape.circle,
                ),
                child: const Icon(Icons.edit, size: 14, color: Colors.white),
              ),
            ),
          ],
        ),
        const SizedBox(height: 16),
        const Text(
          'Guest User',
          style: TextStyle(
            fontSize: 24,
            fontWeight: FontWeight.bold,
            color: Colors.white,
          ),
        ),
        const SizedBox(height: 8),
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
          decoration: BoxDecoration(
            color: Colors.white.withOpacity(0.2),
            borderRadius: BorderRadius.circular(20),
          ),
          child: Text(
            role.displayName,
            style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w500),
          ),
        ),
      ],
    );
  }

  Widget _buildStatsRow(int activeAlerts, int reportsCount, int impactScore) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16),
      child: Row(
        children: [
          Expanded(child: _StatCard(label: 'Active Alerts', value: activeAlerts.toString(), icon: Icons.warning_amber_rounded)),
          const SizedBox(width: 12),
          Expanded(child: _StatCard(label: 'Reports', value: reportsCount.toString(), icon: Icons.assignment_outlined)),
          const SizedBox(width: 12),
          Expanded(child: _StatCard(label: 'Impact', value: impactScore.toString(), icon: Icons.eco_outlined)),
        ],
      ),
    );
  }

  Widget _buildSectionHeader(ThemeData theme, String title) {
    return Padding(
      padding: const EdgeInsets.only(left: 12, bottom: 8),
      child: Text(
        title,
        style: theme.textTheme.labelSmall?.copyWith(
          color: AppColors.textSecondary,
          fontWeight: FontWeight.bold,
          letterSpacing: 1.2,
        ),
      ),
    );
  }

  Widget _buildSettingsGroup(List<Widget> children) {
    return Container(
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withOpacity(0.05),
            blurRadius: 10,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: Column(
        children: children.asMap().entries.map((entry) {
          final index = entry.key;
          final widget = entry.value;
          return Column(
            children: [
              widget,
              if (index != children.length - 1)
                Divider(height: 1, indent: 56, color: Colors.grey.withOpacity(0.1)),
            ],
          );
        }).toList(),
      ),
    );
  }

  Widget _buildRoleTile(ThemeData theme) {
    final role = ref.watch(userRoleProvider);
    return _buildActionTile(
      theme,
      icon: Icons.badge_outlined,
      title: 'Role',
      trailing: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Text(role.displayName, style: const TextStyle(color: AppColors.textSecondary)),
          const SizedBox(width: 4),
          const Icon(Icons.chevron_right, color: AppColors.textSecondary, size: 20),
        ],
      ),
      onTap: _showRoleSelector,
    );
  }

  Widget _buildLanguageTile(ThemeData theme) {
    return _buildActionTile(
      theme,
      icon: Icons.language,
      title: 'Language',
      trailing: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Text(AppConstants.languageNames[selectedLanguage] ?? 'English', 
               style: const TextStyle(color: AppColors.textSecondary)),
          const SizedBox(width: 4),
          const Icon(Icons.chevron_right, color: AppColors.textSecondary, size: 20),
        ],
      ),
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
    return ListTile(
      leading: Container(
        padding: const EdgeInsets.all(8),
        decoration: BoxDecoration(
          color: AppColors.primary.withOpacity(0.1),
          borderRadius: BorderRadius.circular(8),
        ),
        child: Icon(icon, color: AppColors.primary, size: 20),
      ),
      title: Text(title, style: const TextStyle(fontWeight: FontWeight.w500)),
      subtitle: subtitle != null ? Text(subtitle, style: const TextStyle(fontSize: 12)) : null,
      trailing: Switch(
        value: value,
        onChanged: onChanged,
        activeColor: AppColors.primary,
      ),
      contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
    );
  }

  Widget _buildActionTile(
    ThemeData theme, {
    required IconData icon,
    required String title,
    String? subtitle,
    Widget? trailing,
    required VoidCallback onTap,
    bool isDestructive = false,
  }) {
    return ListTile(
      leading: Container(
        padding: const EdgeInsets.all(8),
        decoration: BoxDecoration(
          color: isDestructive ? AppColors.critical.withOpacity(0.1) : AppColors.primary.withOpacity(0.1),
          borderRadius: BorderRadius.circular(8),
        ),
        child: Icon(
          icon,
          color: isDestructive ? AppColors.critical : AppColors.primary,
          size: 20,
        ),
      ),
      title: Text(
        title,
        style: TextStyle(
          fontWeight: FontWeight.w500,
          color: isDestructive ? AppColors.critical : null,
        ),
      ),
      subtitle: subtitle != null ? Text(subtitle, style: const TextStyle(fontSize: 12)) : null,
      trailing: trailing ?? const Icon(Icons.chevron_right, color: AppColors.textSecondary, size: 20),
      onTap: onTap,
      contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
    );
  }

  void _showRoleSelector() {
    showModalBottomSheet(
      context: context,
      backgroundColor: Colors.transparent,
      builder: (context) => Container(
        decoration: const BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
        ),
        padding: const EdgeInsets.all(24),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('Select Role', style: Theme.of(context).textTheme.titleLarge),
            const SizedBox(height: 16),
            Wrap(
              spacing: 12,
              runSpacing: 12,
              children: UserRole.values.map((role) {
                final isSelected = ref.watch(userRoleProvider) == role;
                return InkWell(
                  onTap: () async {
                    ref.read(userRoleProvider.notifier).state = role;
                    final settingsBox = Hive.box(AppConstants.settingsBoxName);
                    await settingsBox.put('user_role', role.name);
                    if (mounted) Navigator.pop(context);
                  },
                  child: Container(
                    width: (MediaQuery.of(context).size.width - 60) / 2,
                    padding: const EdgeInsets.all(16),
                    decoration: BoxDecoration(
                      color: isSelected ? AppColors.primary.withOpacity(0.1) : Colors.grey[50],
                      border: Border.all(
                        color: isSelected ? AppColors.primary : Colors.grey[200]!,
                        width: 2,
                      ),
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Icon(
                          role == UserRole.user ? Icons.person : 
                          role == UserRole.officer ? Icons.engineering : Icons.account_balance,
                          color: isSelected ? AppColors.primary : Colors.grey,
                        ),
                        const SizedBox(height: 8),
                        Text(
                          role.displayName,
                          style: TextStyle(
                            fontWeight: FontWeight.bold,
                            color: isSelected ? AppColors.primary : Colors.black87,
                          ),
                        ),
                        const SizedBox(height: 4),
                        Text(
                          role.description,
                          style: const TextStyle(fontSize: 12, color: AppColors.textSecondary),
                        ),
                      ],
                    ),
                  ),
                );
              }).toList(),
            ),
          ],
        ),
      ),
    );
  }

  void _showLanguageSelector() {
    showModalBottomSheet(
      context: context,
      backgroundColor: Colors.transparent,
      builder: (context) => Container(
        decoration: const BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
        ),
        padding: const EdgeInsets.all(24),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('Select Language', style: Theme.of(context).textTheme.titleLarge),
            const SizedBox(height: 16),
            SizedBox(
              height: 300,
              child: GridView.count(
                crossAxisCount: 3,
                mainAxisSpacing: 12,
                crossAxisSpacing: 12,
                childAspectRatio: 1.2,
                children: AppConstants.languageNames.entries.map((entry) {
                  final isSelected = selectedLanguage == entry.key;
                  return InkWell(
                    onTap: () {
                      setState(() => selectedLanguage = entry.key);
                      Navigator.pop(context);
                    },
                    child: Container(
                      decoration: BoxDecoration(
                        color: isSelected ? AppColors.primary.withOpacity(0.1) : Colors.grey[50],
                        border: Border.all(
                          color: isSelected ? AppColors.primary : Colors.grey[200]!,
                        ),
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: Column(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          Text(
                            entry.value,
                            style: TextStyle(
                              fontWeight: FontWeight.bold,
                              color: isSelected ? AppColors.primary : Colors.black87,
                              fontSize: 16,
                            ),
                          ),
                          const SizedBox(height: 4),
                          Text(
                            entry.key.toUpperCase(),
                            style: const TextStyle(fontSize: 10, color: AppColors.textSecondary),
                          ),
                        ],
                      ),
                    ),
                  );
                }).toList(),
              ),
            ),
          ],
        ),
      ),
    );
  }

  void _showCacheDetails() {
    showDialog(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Cached Data'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: const [
            _CacheItem(label: 'DWLR Stations', size: '45 MB'),
            _CacheItem(label: 'Water Readings', size: '62 MB'),
            _CacheItem(label: 'Map Tiles', size: '15 MB'),
            Divider(),
            _CacheItem(label: 'Total', size: '127 MB', bold: true),
          ],
        ),
        actions: [TextButton(onPressed: () => Navigator.pop(context), child: const Text('Close'))],
      ),
    );
  }

  void _syncData() {
    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(content: Text('Syncing data...'), duration: Duration(seconds: 2)),
    );
  }

  void _confirmClearCache() {
    showDialog(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Clear Cache?'),
        content: const Text('This will remove all downloaded data.'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(context), child: const Text('Cancel')),
          TextButton(
            onPressed: () {
              Navigator.pop(context);
              ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Cache cleared')));
            },
            style: TextButton.styleFrom(foregroundColor: AppColors.critical),
            child: const Text('Clear'),
          ),
        ],
      ),
    );
  }

  void _showLogoutDialog() {
    showDialog(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Log Out?'),
        content: const Text('Your preferences will be saved.'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(context), child: const Text('Cancel')),
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: const Text('Log Out'),
          ),
        ],
      ),
    );
  }
}

class _StatCard extends StatelessWidget {
  final String label;
  final String value;
  final IconData icon;

  const _StatCard({required this.label, required this.value, required this.icon});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withOpacity(0.05),
            blurRadius: 10,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: Column(
        children: [
          Icon(icon, color: AppColors.primary),
          const SizedBox(height: 8),
          Text(
            value,
            style: const TextStyle(fontSize: 20, fontWeight: FontWeight.bold, color: Colors.black87),
          ),
          const SizedBox(height: 4),
          Text(
            label,
            style: const TextStyle(fontSize: 12, color: AppColors.textSecondary),
            textAlign: TextAlign.center,
          ),
        ],
      ),
    );
  }
}

class _CacheItem extends StatelessWidget {
  final String label;
  final String size;
  final bool bold;

  const _CacheItem({required this.label, required this.size, this.bold = false});

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(label, style: TextStyle(fontWeight: bold ? FontWeight.bold : FontWeight.normal)),
          Text(size, style: TextStyle(fontWeight: bold ? FontWeight.bold : FontWeight.normal, color: AppColors.textSecondary)),
        ],
      ),
    );
  }
}
