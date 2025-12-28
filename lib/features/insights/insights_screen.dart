import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/theme/app_themes.dart';

class InsightsScreen extends ConsumerStatefulWidget {
  const InsightsScreen({super.key});

  @override
  ConsumerState<InsightsScreen> createState() => _InsightsScreenState();
}

class _InsightsScreenState extends ConsumerState<InsightsScreen> {
  String selectedState = 'PUNJAB';
  String selectedInsightType = 'state';
  bool isGenerating = false;
  String? currentInsight;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    
    return Scaffold(
      appBar: AppBar(
        title: const Text('AI Insights'),
        actions: [
          IconButton(
            icon: const Icon(Icons.language),
            onPressed: _showLanguageSelector,
          ),
        ],
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // State selector
            _buildStateSelector(theme),
            
            const SizedBox(height: 16),
            
            // Insight type selector
            _buildInsightTypeSelector(theme),
            
            const SizedBox(height: 24),
            
            // Generate button
            _buildGenerateButton(theme),
            
            const SizedBox(height: 24),
            
            // Current insight
            if (currentInsight != null) _buildInsightCard(theme),
            
            // Sample insights
            if (currentInsight == null) ...[
              _buildSampleInsight(theme),
              const SizedBox(height: 16),
              _buildRecommendations(theme),
            ],
          ],
        ),
      ),
    );
  }

  Widget _buildStateSelector(ThemeData theme) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
      decoration: BoxDecoration(
        color: theme.colorScheme.surfaceVariant,
        borderRadius: BorderRadius.circular(12),
      ),
      child: DropdownButtonHideUnderline(
        child: DropdownButton<String>(
          value: selectedState,
          isExpanded: true,
          icon: const Icon(Icons.keyboard_arrow_down),
          items: const [
            DropdownMenuItem(value: 'PUNJAB', child: Text('Punjab')),
            DropdownMenuItem(value: 'HARYANA', child: Text('Haryana')),
            DropdownMenuItem(value: 'RAJASTHAN', child: Text('Rajasthan')),
            DropdownMenuItem(value: 'UTTAR PRADESH', child: Text('Uttar Pradesh')),
            DropdownMenuItem(value: 'MAHARASHTRA', child: Text('Maharashtra')),
            DropdownMenuItem(value: 'KARNATAKA', child: Text('Karnataka')),
          ],
          onChanged: (value) {
            if (value != null) {
              setState(() {
                selectedState = value;
                currentInsight = null;
              });
            }
          },
        ),
      ),
    );
  }

  Widget _buildInsightTypeSelector(ThemeData theme) {
    return Row(
      children: [
        Expanded(
          child: _InsightTypeChip(
            label: 'State Analysis',
            icon: Icons.analytics,
            selected: selectedInsightType == 'state',
            onTap: () => setState(() => selectedInsightType = 'state'),
          ),
        ),
        const SizedBox(width: 8),
        Expanded(
          child: _InsightTypeChip(
            label: 'Seasonal Report',
            icon: Icons.calendar_month,
            selected: selectedInsightType == 'seasonal',
            onTap: () => setState(() => selectedInsightType = 'seasonal'),
          ),
        ),
        const SizedBox(width: 8),
        Expanded(
          child: _InsightTypeChip(
            label: 'Policy',
            icon: Icons.policy,
            selected: selectedInsightType == 'policy',
            onTap: () => setState(() => selectedInsightType = 'policy'),
          ),
        ),
      ],
    );
  }

  Widget _buildGenerateButton(ThemeData theme) {
    return SizedBox(
      width: double.infinity,
      child: ElevatedButton.icon(
        onPressed: isGenerating ? null : _generateInsight,
        icon: isGenerating 
            ? const SizedBox(
                width: 20,
                height: 20,
                child: CircularProgressIndicator(strokeWidth: 2),
              )
            : const Icon(Icons.auto_awesome),
        label: Text(isGenerating ? 'Generating...' : 'Generate Insight'),
        style: ElevatedButton.styleFrom(
          padding: const EdgeInsets.symmetric(vertical: 16),
        ),
      ),
    );
  }

  Widget _buildInsightCard(ThemeData theme) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Container(
                  padding: const EdgeInsets.all(8),
                  decoration: BoxDecoration(
                    color: AppColors.primary.withOpacity(0.1),
                    borderRadius: BorderRadius.circular(8),
                  ),
                  child: const Icon(Icons.auto_awesome, color: AppColors.primary),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'AI Generated Insight',
                        style: theme.textTheme.titleMedium?.copyWith(
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                      Text(
                        selectedState,
                        style: theme.textTheme.bodySmall?.copyWith(
                          color: AppColors.textSecondary,
                        ),
                      ),
                    ],
                  ),
                ),
                IconButton(
                  icon: const Icon(Icons.share),
                  onPressed: () {},
                ),
              ],
            ),
            const SizedBox(height: 16),
            Text(
              currentInsight!,
              style: theme.textTheme.bodyMedium,
            ),
            const SizedBox(height: 16),
            Row(
              children: [
                OutlinedButton.icon(
                  onPressed: () {},
                  icon: const Icon(Icons.download, size: 18),
                  label: const Text('Export PDF'),
                ),
                const SizedBox(width: 8),
                OutlinedButton.icon(
                  onPressed: _generateInsight,
                  icon: const Icon(Icons.refresh, size: 18),
                  label: const Text('Regenerate'),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildSampleInsight(ThemeData theme) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                _RiskBadge(level: 'HIGH'),
                const SizedBox(width: 8),
                Text(
                  'Punjab Assessment',
                  style: theme.textTheme.titleMedium?.copyWith(
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 12),
            Text(
              'Current groundwater status in Punjab shows concerning trends. Out of 127 DWLR stations, 23 (18%) are at critical levels below -15m. The average water level has dropped by 2.3m compared to last year.',
              style: theme.textTheme.bodyMedium,
            ),
            const SizedBox(height: 12),
            Text(
              'Weather Impact: Low rainfall (45mm) in the past 30 days has limited natural recharge.',
              style: theme.textTheme.bodySmall?.copyWith(
                color: AppColors.textSecondary,
                fontStyle: FontStyle.italic,
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildRecommendations(ThemeData theme) {
    final recommendations = [
      'Reduce irrigation pumping by 20% during peak summer months',
      'Implement drip irrigation for wheat and rice cultivation',
      'Harvest rainwater using traditional johads and tanks',
      'Consider crop diversification to less water-intensive crops',
      'Coordinate with neighboring farmers for scheduled pumping',
    ];

    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                const Icon(Icons.lightbulb_outline, color: AppColors.warning),
                const SizedBox(width: 8),
                Text(
                  'Recommendations',
                  style: theme.textTheme.titleMedium?.copyWith(
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 12),
            ...recommendations.asMap().entries.map((entry) => Padding(
              padding: const EdgeInsets.symmetric(vertical: 4),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Container(
                    width: 24,
                    height: 24,
                    decoration: BoxDecoration(
                      color: AppColors.primary.withOpacity(0.1),
                      shape: BoxShape.circle,
                    ),
                    child: Center(
                      child: Text(
                        '${entry.key + 1}',
                        style: theme.textTheme.bodySmall?.copyWith(
                          color: AppColors.primary,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Text(entry.value),
                  ),
                ],
              ),
            )),
          ],
        ),
      ),
    );
  }

  void _generateInsight() {
    setState(() {
      isGenerating = true;
    });

    // Simulate API call
    Future.delayed(const Duration(seconds: 2), () {
      setState(() {
        isGenerating = false;
        currentInsight = '''
**Water Management Report - $selectedState**

Current groundwater levels indicate a ${selectedInsightType == 'state' ? 'HIGH' : 'MODERATE'} risk situation. Analysis of DWLR data shows:

• Average water level: -9.8m below ground
• Critical stations: 23 out of 127 (18%)
• 30-day trend: Declining at 0.08m/week

**Key Factors:**
1. Below-average monsoon rainfall
2. Increased agricultural pumping
3. Delayed recharge due to soil conditions

**Outlook:** Water levels expected to stabilize during monsoon season. Recommend activating rainwater harvesting infrastructure.
        ''';
      });
    });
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
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  ChoiceChip(label: const Text('English'), selected: true, onSelected: (_) {}),
                  ChoiceChip(label: const Text('हिन्दी'), selected: false, onSelected: (_) {}),
                  ChoiceChip(label: const Text('ਪੰਜਾਬੀ'), selected: false, onSelected: (_) {}),
                  ChoiceChip(label: const Text('தமிழ்'), selected: false, onSelected: (_) {}),
                  ChoiceChip(label: const Text('తెలుగు'), selected: false, onSelected: (_) {}),
                  ChoiceChip(label: const Text('ಕನ್ನಡ'), selected: false, onSelected: (_) {}),
                ],
              ),
              const SizedBox(height: 24),
            ],
          ),
        );
      },
    );
  }
}

class _InsightTypeChip extends StatelessWidget {
  final String label;
  final IconData icon;
  final bool selected;
  final VoidCallback onTap;

  const _InsightTypeChip({
    required this.label,
    required this.icon,
    required this.selected,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(12),
      child: Container(
        padding: const EdgeInsets.symmetric(vertical: 12, horizontal: 8),
        decoration: BoxDecoration(
          color: selected 
              ? AppColors.primary.withOpacity(0.1)
              : Theme.of(context).colorScheme.surfaceVariant,
          borderRadius: BorderRadius.circular(12),
          border: selected 
              ? Border.all(color: AppColors.primary, width: 2)
              : null,
        ),
        child: Column(
          children: [
            Icon(
              icon,
              color: selected ? AppColors.primary : AppColors.textSecondary,
            ),
            const SizedBox(height: 4),
            Text(
              label,
              style: Theme.of(context).textTheme.bodySmall?.copyWith(
                color: selected ? AppColors.primary : AppColors.textSecondary,
                fontWeight: selected ? FontWeight.w600 : FontWeight.normal,
              ),
              textAlign: TextAlign.center,
            ),
          ],
        ),
      ),
    );
  }
}

class _RiskBadge extends StatelessWidget {
  final String level;

  const _RiskBadge({required this.level});

  @override
  Widget build(BuildContext context) {
    Color color;
    switch (level) {
      case 'CRITICAL': color = AppColors.critical; break;
      case 'HIGH': color = AppColors.warning; break;
      case 'MODERATE': color = Colors.orange; break;
      default: color = AppColors.safe;
    }

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
      decoration: BoxDecoration(
        color: color.withOpacity(0.1),
        borderRadius: BorderRadius.circular(4),
      ),
      child: Text(
        level,
        style: Theme.of(context).textTheme.labelSmall?.copyWith(
          color: color,
          fontWeight: FontWeight.w600,
        ),
      ),
    );
  }
}
