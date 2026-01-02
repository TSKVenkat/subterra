import 'package:flutter/material.dart';
import '../../core/theme/app_themes.dart';

class HelpSupportScreen extends StatelessWidget {
  const HelpSupportScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Help & Support'),
      ),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          _buildSectionHeader(context, 'Frequently Asked Questions'),
          const SizedBox(height: 8),
          _buildExpansionTile(
            'How do I create an alert?',
            'Go to the Alerts tab, tap the + button, select your state and district, set a threshold, and choose your notification preferences.',
          ),
          _buildExpansionTile(
            'What is the Impact Score?',
            'Your Impact Score increases as you contribute data (Reports) and stay informed (Active Alerts). It reflects your engagement with water conservation.',
          ),
          _buildExpansionTile(
            'How accurate is the AI insight?',
            'Our AI analyzes historical data, current trends, and rainfall patterns to provide an estimated outlook. It is a tool for guidance, not a guarantee.',
          ),
          _buildExpansionTile(
            'Can I use the app offline?',
            'Yes! Enable "Offline Mode" in your Profile settings to cache data for up to 30 days.',
          ),
          
          const SizedBox(height: 24),
          _buildSectionHeader(context, 'Contact Us'),
          const SizedBox(height: 8),
          _buildContactTile(
            context,
            icon: Icons.email_outlined,
            title: 'Email Support',
            subtitle: 'support@subterra.org',
            onTap: () {},
          ),
          _buildContactTile(
            context,
            icon: Icons.phone_outlined,
            title: 'Helpline',
            subtitle: '+91 1800-123-4567',
            onTap: () {},
          ),
          
          const SizedBox(height: 24),
          _buildSectionHeader(context, 'Resources'),
          const SizedBox(height: 8),
          _buildContactTile(
            context,
            icon: Icons.book_outlined,
            title: 'User Guide',
            subtitle: 'Download PDF Manual',
            onTap: () {},
          ),
        ],
      ),
    );
  }

  Widget _buildSectionHeader(BuildContext context, String title) {
    return Text(
      title,
      style: Theme.of(context).textTheme.titleMedium?.copyWith(
        fontWeight: FontWeight.bold,
        color: AppColors.primary,
      ),
    );
  }

  Widget _buildExpansionTile(String title, String content) {
    return Card(
      margin: const EdgeInsets.only(bottom: 8),
      child: ExpansionTile(
        title: Text(
          title,
          style: const TextStyle(fontWeight: FontWeight.w500),
        ),
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
            child: Text(
              content,
              style: const TextStyle(color: AppColors.textSecondary),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildContactTile(
    BuildContext context, {
    required IconData icon,
    required String title,
    required String subtitle,
    required VoidCallback onTap,
  }) {
    return Card(
      margin: const EdgeInsets.only(bottom: 8),
      child: ListTile(
        leading: Container(
          padding: const EdgeInsets.all(8),
          decoration: BoxDecoration(
            color: AppColors.primary.withOpacity(0.1),
            borderRadius: BorderRadius.circular(8),
          ),
          child: Icon(icon, color: AppColors.primary),
        ),
        title: Text(title, style: const TextStyle(fontWeight: FontWeight.w500)),
        subtitle: Text(subtitle),
        trailing: const Icon(Icons.chevron_right, color: AppColors.textSecondary),
        onTap: onTap,
      ),
    );
  }
}
