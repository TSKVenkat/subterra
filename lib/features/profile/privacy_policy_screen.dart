import 'package:flutter/material.dart';
import '../../core/theme/app_themes.dart';

class PrivacyPolicyScreen extends StatelessWidget {
  const PrivacyPolicyScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Privacy Policy'),
      ),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          const Text(
            'Last Updated: December 2025',
            style: TextStyle(color: AppColors.textSecondary, fontStyle: FontStyle.italic),
          ),
          const SizedBox(height: 16),
          
          _buildSection(
            '1. Information We Collect',
            'We collect information you provide directly to us, such as when you create an account, subscribe to alerts, or submit a report. This may include your phone number, location data, and photos of water bodies.',
          ),
          _buildSection(
            '2. How We Use Your Data',
            'We use your data to:\n• Provide and improve our services\n• Send you water level alerts\n• Analyze groundwater trends\n• Generate AI-powered insights',
          ),
          _buildSection(
            '3. Data Sharing',
            'We do not sell your personal data. Aggregated, anonymized water data may be shared with government agencies and research institutions for water management purposes.',
          ),
          _buildSection(
            '4. Data Security',
            'We implement appropriate technical measures to protect your personal information against unauthorized access or disclosure.',
          ),
          _buildSection(
            '5. Your Rights',
            'You have the right to access, correct, or delete your personal data. You can manage your preferences in the Profile settings.',
          ),
          _buildSection(
            '6. Contact Us',
            'If you have any questions about this Privacy Policy, please contact us at privacy@subterra.org.',
          ),
        ],
      ),
    );
  }

  Widget _buildSection(String title, String content) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 24),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            title,
            style: const TextStyle(
              fontSize: 18,
              fontWeight: FontWeight.bold,
              color: AppColors.primary,
            ),
          ),
          const SizedBox(height: 8),
          Text(
            content,
            style: const TextStyle(
              fontSize: 15,
              height: 1.5,
              color: Colors.black87,
            ),
          ),
        ],
      ),
    );
  }
}
