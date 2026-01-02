import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:hive_flutter/hive_flutter.dart';
import '../../core/theme/app_themes.dart';
import '../../core/constants/app_constants.dart';
import '../../data/providers/role_provider.dart';
import '../../data/services/auth_service.dart';
import '../../app/app.dart';

class RoleSelectionScreen extends ConsumerStatefulWidget {
  const RoleSelectionScreen({super.key});

  @override
  ConsumerState<RoleSelectionScreen> createState() => _RoleSelectionScreenState();
}

class _RoleSelectionScreenState extends ConsumerState<RoleSelectionScreen> {
  UserRole? _selectedRole;
  bool _isSaving = false;

  final List<RoleOption> _roles = [
    RoleOption(
      role: UserRole.user,
      title: 'Citizen',
      description: 'View water levels, get alerts, and access basic insights for your area.',
      icon: Icons.person,
      color: const Color(0xFF4CAF50),
    ),
    RoleOption(
      role: UserRole.officer,
      title: 'Technical User',
      description: 'Access detailed data, charts, predictions, and export features for analysis.',
      icon: Icons.engineering,
      color: const Color(0xFF2196F3),
    ),
    RoleOption(
      role: UserRole.admin,
      title: 'Policy Maker',
      description: 'View regional trends, policy recommendations, and comprehensive reports.',
      icon: Icons.account_balance,
      color: const Color(0xFF9C27B0),
    ),
  ];

  Future<void> _continueWithRole() async {
    if (_selectedRole == null) return;

    setState(() => _isSaving = true);

    try {
      // Get auth service and current user
      final authService = ref.read(authServiceProvider);
      final user = authService.currentUser;

      if (user != null) {
        // Determine auth provider
        String authProvider = 'anonymous';
        if (user.providerData.isNotEmpty) {
          final providerId = user.providerData.first.providerId;
          if (providerId.contains('google')) {
            authProvider = 'google';
          } else if (providerId.contains('password')) {
            authProvider = 'email';
          } else if (providerId.contains('phone')) {
            authProvider = 'phone';
          }
        }

        // Save user profile to Firestore with timeout
        try {
          await authService.saveUserProfile(
            uid: user.uid,
            email: user.email,
            phone: user.phoneNumber,
            displayName: user.displayName,
            photoUrl: user.photoURL,
            role: _selectedRole!.name,
            authProvider: authProvider,
          ).timeout(const Duration(seconds: 5));
        } catch (e) {
          debugPrint('Firestore save failed or timed out: $e');
          // Continue anyway - we'll save locally
        }
      }

      // Save role and onboarding state to Hive (local)
      final settingsBox = Hive.box(AppConstants.settingsBoxName);
      await settingsBox.put('user_role', _selectedRole!.name);
      await settingsBox.put('onboarding_complete', true);

      // Update provider
      ref.read(userRoleProvider.notifier).state = _selectedRole!;

      if (!mounted) return;
      Navigator.of(context).pushReplacement(
        MaterialPageRoute(builder: (_) => MainNavigationScreen(key: mainNavigationKey)),
      );
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Failed to save profile: $e'), backgroundColor: Colors.red),
        );
      }
    } finally {
      if (mounted) setState(() => _isSaving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    return Scaffold(
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const SizedBox(height: 24),
              // Header
              Text(
                'Choose Your Role',
                style: theme.textTheme.headlineMedium?.copyWith(
                  fontWeight: FontWeight.bold,
                ),
              ),
              const SizedBox(height: 8),
              Text(
                'This helps us personalize your experience. You can change this later in settings.',
                style: theme.textTheme.bodyLarge?.copyWith(
                  color: AppColors.textSecondary,
                ),
              ),
              const SizedBox(height: 32),

              // Role cards
              Expanded(
                child: ListView.separated(
                  itemCount: _roles.length,
                  separatorBuilder: (_, __) => const SizedBox(height: 16),
                  itemBuilder: (context, index) {
                    final option = _roles[index];
                    final isSelected = _selectedRole == option.role;

                    return GestureDetector(
                      onTap: () {
                        setState(() => _selectedRole = option.role);
                      },
                      child: AnimatedContainer(
                        duration: const Duration(milliseconds: 200),
                        padding: const EdgeInsets.all(20),
                        decoration: BoxDecoration(
                          color: isSelected
                              ? option.color.withOpacity(0.1)
                              : theme.colorScheme.surfaceContainerHighest,
                          borderRadius: BorderRadius.circular(16),
                          border: Border.all(
                            color: isSelected
                                ? option.color
                                : Colors.transparent,
                            width: 2,
                          ),
                        ),
                        child: Row(
                          children: [
                            // Icon
                            Container(
                              padding: const EdgeInsets.all(12),
                              decoration: BoxDecoration(
                                color: option.color.withOpacity(0.2),
                                borderRadius: BorderRadius.circular(12),
                              ),
                              child: Icon(
                                option.icon,
                                size: 28,
                                color: option.color,
                              ),
                            ),
                            const SizedBox(width: 16),
                            // Text content
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    option.title,
                                    style: theme.textTheme.titleMedium?.copyWith(
                                      fontWeight: FontWeight.w600,
                                    ),
                                  ),
                                  const SizedBox(height: 4),
                                  Text(
                                    option.description,
                                    style: theme.textTheme.bodySmall?.copyWith(
                                      color: AppColors.textSecondary,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            // Check indicator
                            if (isSelected)
                              Container(
                                padding: const EdgeInsets.all(4),
                                decoration: BoxDecoration(
                                  color: option.color,
                                  shape: BoxShape.circle,
                                ),
                                child: const Icon(
                                  Icons.check,
                                  size: 16,
                                  color: Colors.white,
                                ),
                              ),
                          ],
                        ),
                      ),
                    );
                  },
                ),
              ),

              // Continue button
              SizedBox(
                width: double.infinity,
                height: 56,
                child: ElevatedButton(
                  onPressed: _selectedRole != null ? _continueWithRole : null,
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AppColors.primary,
                    foregroundColor: Colors.white,
                    disabledBackgroundColor: AppColors.textSecondary.withOpacity(0.3),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(16),
                    ),
                  ),
                  child: _isSaving 
                    ? const SizedBox(
                        height: 24,
                        width: 24,
                        child: CircularProgressIndicator(color: Colors.white, strokeWidth: 2),
                      )
                    : const Text(
                        'Continue',
                        style: TextStyle(
                          fontSize: 18,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                ),
              ),
              const SizedBox(height: 16),
            ],
          ),
        ),
      ),
    );
  }
}

class RoleOption {
  final UserRole role;
  final String title;
  final String description;
  final IconData icon;
  final Color color;

  RoleOption({
    required this.role,
    required this.title,
    required this.description,
    required this.icon,
    required this.color,
  });
}
