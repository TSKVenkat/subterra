import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/theme/app_themes.dart';
import '../../core/constants/app_constants.dart';
import '../../data/providers/water_providers.dart';
import '../../data/models/water_models.dart';

class InsightsScreen extends ConsumerStatefulWidget {
  const InsightsScreen({super.key});

  @override
  ConsumerState<InsightsScreen> createState() => _InsightsScreenState();
}

class _InsightsScreenState extends ConsumerState<InsightsScreen> {
  String selectedInsightType = 'state';

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final selectedState = ref.watch(selectedStateProvider);
    final stationsAsync = ref.watch(stationsProvider(StationsQuery(state: selectedState.isEmpty ? null : selectedState)));
    final insightAsync = ref.watch(insightProvider(InsightQuery(
      selectedState.isEmpty ? 'ALL' : selectedState,
      type: selectedInsightType,
    )));
    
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
            
            // Real AI insight from API
            insightAsync.when(
              loading: () => const Center(child: CircularProgressIndicator()),
              error: (error, stack) => _buildDataDrivenInsight(theme, stationsAsync),
              data: (insight) => _buildInsightCard(theme, insight),
            ),
            
            const SizedBox(height: 16),
            
            // Data-driven recommendations
            stationsAsync.when(
              loading: () => const SizedBox.shrink(),
              error: (_, __) => const SizedBox.shrink(),
              data: (stations) => _buildDataRecommendations(theme, stations),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildStateSelector(ThemeData theme) {
    final selectedState = ref.watch(selectedStateProvider);
    
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
      decoration: BoxDecoration(
        color: theme.colorScheme.surfaceContainerHighest,
        borderRadius: BorderRadius.circular(12),
      ),
      child: DropdownButtonHideUnderline(
        child: DropdownButton<String>(
          value: selectedState.isEmpty ? 'ALL' : selectedState,
          isExpanded: true,
          icon: const Icon(Icons.keyboard_arrow_down),
          items: const [
            DropdownMenuItem(value: 'ALL', child: Text('All States')),
            DropdownMenuItem(value: 'Maharashtra', child: Text('Maharashtra')),
            DropdownMenuItem(value: 'Gujarat', child: Text('Gujarat')),
            DropdownMenuItem(value: 'Karnataka', child: Text('Karnataka')),
            DropdownMenuItem(value: 'Tamil Nadu', child: Text('Tamil Nadu')),
            DropdownMenuItem(value: 'Rajasthan', child: Text('Rajasthan')),
            DropdownMenuItem(value: 'Uttar Pradesh', child: Text('Uttar Pradesh')),
            DropdownMenuItem(value: 'Madhya Pradesh', child: Text('Madhya Pradesh')),
            DropdownMenuItem(value: 'West Bengal', child: Text('West Bengal')),
            DropdownMenuItem(value: 'Andhra Pradesh', child: Text('Andhra Pradesh')),
            DropdownMenuItem(value: 'Kerala', child: Text('Kerala')),
          ],
          onChanged: (value) {
            if (value != null) {
              ref.read(selectedStateProvider.notifier).state = value == 'ALL' ? '' : value;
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
    final selectedState = ref.watch(selectedStateProvider);
    
    return SizedBox(
      width: double.infinity,
      child: ElevatedButton.icon(
        onPressed: () {
          // Refresh the insight
          ref.invalidate(insightProvider(InsightQuery(
            selectedState.isEmpty ? 'ALL' : selectedState,
            type: selectedInsightType,
          )));
        },
        icon: const Icon(Icons.auto_awesome),
        label: const Text('Generate Insight'),
        style: ElevatedButton.styleFrom(
          padding: const EdgeInsets.symmetric(vertical: 16),
        ),
      ),
    );
  }

  Widget _buildInsightCard(ThemeData theme, AIInsight insight) {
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
                        insight.stateCode,
                        style: theme.textTheme.bodySmall?.copyWith(
                          color: AppColors.textSecondary,
                        ),
                      ),
                    ],
                  ),
                ),
                _RiskBadge(level: insight.riskLevel),
              ],
            ),
            const SizedBox(height: 16),
            Text(
              insight.summary,
              style: theme.textTheme.bodyMedium?.copyWith(
                fontWeight: FontWeight.w500,
              ),
            ),
            const SizedBox(height: 12),
            Text(
              insight.content,
              style: theme.textTheme.bodyMedium,
            ),
            if (insight.recommendations.isNotEmpty) ...[
              const SizedBox(height: 16),
              Text(
                'Recommendations:',
                style: theme.textTheme.titleSmall?.copyWith(
                  fontWeight: FontWeight.w600,
                ),
              ),
              const SizedBox(height: 8),
              ...insight.recommendations.map((rec) => Padding(
                padding: const EdgeInsets.only(bottom: 4),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Icon(Icons.check_circle, size: 16, color: AppColors.primary),
                    const SizedBox(width: 8),
                    Expanded(child: Text(rec)),
                  ],
                ),
              )),
            ],
          ],
        ),
      ),
    );
  }

  Widget _buildDataDrivenInsight(ThemeData theme, AsyncValue<List<Station>> stationsAsync) {
    return stationsAsync.when(
      loading: () => const Center(child: CircularProgressIndicator()),
      error: (error, _) => Card(
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            children: [
              const Icon(Icons.error_outline, color: AppColors.critical),
              const SizedBox(height: 8),
              Text('Failed to load data: $error'),
            ],
          ),
        ),
      ),
      data: (stations) {
        if (stations.isEmpty) {
          return Card(
            child: Padding(
              padding: const EdgeInsets.all(24),
              child: Center(
                child: Column(
                  children: [
                    Icon(Icons.info_outline, size: 48, color: AppColors.textSecondary),
                    const SizedBox(height: 12),
                    Text(
                      'No station data available for insights',
                      style: theme.textTheme.bodyMedium?.copyWith(
                        color: AppColors.textSecondary,
                      ),
                    ),
                  ],
                ),
              ),
            ),
          );
        }

        // Calculate real stats from stations
        final totalStations = stations.length;
        final statesSet = stations.map((s) => s.state).toSet();
        final districtsSet = stations.map((s) => s.district).toSet();

        return Card(
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    _RiskBadge(level: 'DATA'),
                    const SizedBox(width: 8),
                    Text(
                      'Data-Driven Analysis',
                      style: theme.textTheme.titleMedium?.copyWith(
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                Text(
                  'Based on $totalStations DWLR stations across ${statesSet.length} states and ${districtsSet.length} districts.',
                  style: theme.textTheme.bodyMedium,
                ),
                const SizedBox(height: 12),
                Text(
                  'Station Coverage:',
                  style: theme.textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w600),
                ),
                const SizedBox(height: 8),
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: statesSet.take(5).map((state) => Chip(
                    label: Text(state),
                    backgroundColor: AppColors.primary.withOpacity(0.1),
                  )).toList(),
                ),
                if (statesSet.length > 5) 
                  Padding(
                    padding: const EdgeInsets.only(top: 8),
                    child: Text(
                      '...and ${statesSet.length - 5} more states',
                      style: theme.textTheme.bodySmall?.copyWith(
                        color: AppColors.textSecondary,
                      ),
                    ),
                  ),
              ],
            ),
          ),
        );
      },
    );
  }

  Widget _buildDataRecommendations(ThemeData theme, List<Station> stations) {
    if (stations.isEmpty) return const SizedBox.shrink();

    final recommendations = [
      'Monitor ${stations.length} DWLR stations for water level changes',
      'Focus on stations with deep aquifers (${stations.where((s) => s.aquiferType?.toLowerCase().contains('deep') ?? false).length} found)',
      'Consider seasonal patterns when analyzing water trends',
      'Implement rainwater harvesting in deficit areas',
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

  void _showLanguageSelector() {
    final language = ref.read(selectedLanguageProvider);
    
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
                children: AppConstants.languageNames.entries.map((entry) => 
                  ChoiceChip(
                    label: Text(entry.value),
                    selected: language == entry.key,
                    onSelected: (_) {
                      ref.read(selectedLanguageProvider.notifier).state = entry.key;
                      Navigator.pop(context);
                    },
                  ),
                ).toList(),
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
              : Theme.of(context).colorScheme.surfaceContainerHighest,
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
    switch (level.toUpperCase()) {
      case 'CRITICAL': color = AppColors.critical; break;
      case 'HIGH': color = AppColors.warning; break;
      case 'MODERATE': color = Colors.orange; break;
      case 'LOW': color = AppColors.safe; break;
      default: color = AppColors.primary;
    }

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
      decoration: BoxDecoration(
        color: color.withOpacity(0.1),
        borderRadius: BorderRadius.circular(4),
      ),
      child: Text(
        level.toUpperCase(),
        style: Theme.of(context).textTheme.labelSmall?.copyWith(
          color: color,
          fontWeight: FontWeight.w600,
        ),
      ),
    );
  }
}
