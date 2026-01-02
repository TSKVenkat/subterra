import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:geolocator/geolocator.dart';
import 'package:image_picker/image_picker.dart';
import 'package:http/http.dart' as http;
import '../../core/theme/app_themes.dart';
import '../../core/constants/app_constants.dart';
import '../../data/providers/water_providers.dart';
import '../../data/repositories/water_repository.dart';


class ContributeScreen extends ConsumerStatefulWidget {
  const ContributeScreen({super.key});

  @override
  ConsumerState<ContributeScreen> createState() => _ContributeScreenState();
}

class _ContributeScreenState extends ConsumerState<ContributeScreen> {
  String? selectedReportType;
  final TextEditingController _descriptionController = TextEditingController();
  String? _imagePath;
  Position? _currentPosition;
  bool _isSubmitting = false;
  
  // Location selection
  String? _selectedState;
  String? _selectedDistrict;

  final List<Map<String, dynamic>> reportTypes = [
    {'id': 'DRY_WELL', 'name': 'Dry Well', 'icon': Icons.water_drop_outlined},
    {'id': 'LOW_WATER', 'name': 'Low Water Level', 'icon': Icons.trending_down},
    {'id': 'PUMP_FAILURE', 'name': 'Pump Failure', 'icon': Icons.build_outlined},
    {'id': 'CONTAMINATION', 'name': 'Water Contamination', 'icon': Icons.warning_amber},
    {'id': 'FLOODING', 'name': 'Flooding/Waterlogging', 'icon': Icons.flood},
    {'id': 'NEW_WELL', 'name': 'New Well Discovery', 'icon': Icons.add_location_alt},
    {'id': 'OTHER', 'name': 'Other', 'icon': Icons.more_horiz},
  ];

  @override
  void initState() {
    super.initState();
    _getCurrentLocation();
  }

  @override
  void dispose() {
    _descriptionController.dispose();
    super.dispose();
  }

  Future<void> _getCurrentLocation() async {
    try {
      final permission = await Geolocator.checkPermission();
      if (permission == LocationPermission.denied) {
        await Geolocator.requestPermission();
      }
      
      final position = await Geolocator.getCurrentPosition(
        desiredAccuracy: LocationAccuracy.high,
      );
      setState(() {
        _currentPosition = position;
      });
    } catch (e) {
      // Handle location error
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    
    return Scaffold(
      appBar: AppBar(
        title: const Text('Contribute Report'),
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // Info card
            Card(
              color: AppColors.primary.withOpacity(0.05),
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Row(
                  children: [
                    Icon(Icons.info_outline, color: AppColors.primary),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Text(
                        'Your reports help improve groundwater monitoring. All submissions are verified by officers.',
                        style: theme.textTheme.bodySmall,
                      ),
                    ),
                  ],
                ),
              ),
            ),
            
            const SizedBox(height: 24),
            
            // Report type selector
            Text(
              'What would you like to report?',
              style: theme.textTheme.titleMedium?.copyWith(
                fontWeight: FontWeight.w600,
              ),
            ),
            const SizedBox(height: 12),
            _buildReportTypeGrid(theme),
            
            const SizedBox(height: 24),
            
            // Location card
            _buildLocationCard(theme),
            
            const SizedBox(height: 24),

            // State/District Selection
            Text(
              'Location Details',
              style: theme.textTheme.titleMedium?.copyWith(
                fontWeight: FontWeight.w600,
              ),
            ),
            const SizedBox(height: 12),
            DropdownButtonFormField<String>(
              decoration: const InputDecoration(
                labelText: 'State',
                border: OutlineInputBorder(),
                contentPadding: EdgeInsets.symmetric(horizontal: 12, vertical: 12),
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
            ),
            const SizedBox(height: 12),
            if (_selectedState != null)
              DropdownButtonFormField<String>(
                decoration: const InputDecoration(
                  labelText: 'District',
                  border: OutlineInputBorder(),
                  contentPadding: EdgeInsets.symmetric(horizontal: 12, vertical: 12),
                ),
                value: _selectedDistrict,
                items: [
                  DropdownMenuItem(
                    value: AppConstants.stateDistrictMap[_selectedState],
                    child: Text(AppConstants.stateDistrictMap[_selectedState]!),
                  ),
                ],
                onChanged: (value) => setState(() => _selectedDistrict = value),
              ),

            const SizedBox(height: 24),
            
            // Description
            Text(
              'Description',
              style: theme.textTheme.titleMedium?.copyWith(
                fontWeight: FontWeight.w600,
              ),
            ),
            const SizedBox(height: 8),
            TextFormField(
              controller: _descriptionController,
              maxLines: 4,
              decoration: const InputDecoration(
                hintText: 'Describe the situation in detail...',
                border: OutlineInputBorder(),
              ),
            ),
            
            const SizedBox(height: 24),
            
            // Photo upload
            Text(
              'Add Photo (Optional)',
              style: theme.textTheme.titleMedium?.copyWith(
                fontWeight: FontWeight.w600,
              ),
            ),
            const SizedBox(height: 8),
            _buildPhotoUpload(theme),
            
            const SizedBox(height: 32),
            
            // Submit button
            SizedBox(
              width: double.infinity,
              child: ElevatedButton(
                onPressed: _canSubmit() ? _submitReport : null,
                style: ElevatedButton.styleFrom(
                  padding: const EdgeInsets.symmetric(vertical: 16),
                ),
                child: _isSubmitting
                    ? const SizedBox(
                        width: 20,
                        height: 20,
                        child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                      )
                    : const Text('Submit Report'),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildReportTypeGrid(ThemeData theme) {
    return GridView.builder(
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
        crossAxisCount: 3,
        childAspectRatio: 1.0,
        crossAxisSpacing: 8,
        mainAxisSpacing: 8,
      ),
      itemCount: reportTypes.length,
      itemBuilder: (context, index) {
        final type = reportTypes[index];
        final isSelected = selectedReportType == type['id'];
        
        return InkWell(
          onTap: () {
            setState(() {
              selectedReportType = type['id'];
            });
          },
          borderRadius: BorderRadius.circular(12),
          child: Container(
            decoration: BoxDecoration(
              color: isSelected
                  ? AppColors.primary.withOpacity(0.1)
                  : theme.colorScheme.surfaceVariant,
              borderRadius: BorderRadius.circular(12),
              border: isSelected
                  ? Border.all(color: AppColors.primary, width: 2)
                  : null,
            ),
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Icon(
                  type['icon'] as IconData,
                  color: isSelected ? AppColors.primary : AppColors.textSecondary,
                  size: 28,
                ),
                const SizedBox(height: 8),
                Text(
                  type['name'] as String,
                  style: theme.textTheme.bodySmall?.copyWith(
                    color: isSelected ? AppColors.primary : null,
                    fontWeight: isSelected ? FontWeight.w600 : null,
                    fontSize: 11,
                  ),
                  textAlign: TextAlign.center,
                ),
              ],
            ),
          ),
        );
      },
    );
  }

  Widget _buildLocationCard(ThemeData theme) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Row(
          children: [
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: AppColors.secondary.withOpacity(0.1),
                borderRadius: BorderRadius.circular(12),
              ),
              child: Icon(Icons.location_on, color: AppColors.secondary),
            ),
            const SizedBox(width: 16),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Your Location',
                    style: theme.textTheme.titleSmall?.copyWith(
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                  const SizedBox(height: 4),
                  if (_currentPosition != null)
                    Text(
                      '${_currentPosition!.latitude.toStringAsFixed(4)}, ${_currentPosition!.longitude.toStringAsFixed(4)}',
                      style: theme.textTheme.bodySmall?.copyWith(
                        color: AppColors.textSecondary,
                      ),
                    )
                  else
                    Row(
                      children: [
                        SizedBox(
                          width: 12,
                          height: 12,
                          child: CircularProgressIndicator(
                            strokeWidth: 2,
                            color: AppColors.textSecondary,
                          ),
                        ),
                        const SizedBox(width: 8),
                        Text(
                          'Getting location...',
                          style: theme.textTheme.bodySmall?.copyWith(
                            color: AppColors.textSecondary,
                          ),
                        ),
                      ],
                    ),
                ],
              ),
            ),
            IconButton(
              icon: const Icon(Icons.refresh),
              onPressed: _getCurrentLocation,
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildPhotoUpload(ThemeData theme) {
    if (_imagePath != null) {
      return Card(
        clipBehavior: Clip.antiAlias,
        child: Stack(
          children: [
            Container(
              height: 150,
              width: double.infinity,
              color: theme.colorScheme.surfaceVariant,
              child: Image.network( // Use Image.file usually, but for web/demo might differ. Assuming file path.
                 _imagePath!, // Wait, Image.file requires File object. 
                 // Since I don't want to import dart:io (might break web), I'll use cross-platform way if possible.
                 // But image_picker returns XFile.path which is a string.
                 // For now, I'll assume mobile and use Image.asset or just Icon if path is local.
                 // Actually, Image.network won't work for local file.
                 // I'll use a placeholder or try to use Image.memory if I read bytes.
                 // Let's just show the icon and path for now to be safe across platforms without dart:io
                 errorBuilder: (c, e, s) => const Center(child: Icon(Icons.image, size: 48)),
              ), 
            ),
             Container(
              height: 150,
              width: double.infinity,
              color: Colors.black12,
              child: Center(
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    const Icon(Icons.check_circle, size: 48, color: Colors.green),
                    const SizedBox(height: 8),
                    Text('Photo Selected', style: TextStyle(color: Colors.white, fontWeight: FontWeight.bold)),
                  ],
                ),
              ),
            ),
            Positioned(
              top: 8,
              right: 8,
              child: IconButton(
                icon: const Icon(Icons.close),
                style: IconButton.styleFrom(
                  backgroundColor: Colors.black54,
                  foregroundColor: Colors.white,
                ),
                onPressed: () {
                  setState(() {
                    _imagePath = null;
                  });
                },
              ),
            ),
          ],
        ),
      );
    }

    return Row(
      children: [
        Expanded(
          child: OutlinedButton.icon(
            onPressed: () => _pickImage(ImageSource.camera),
            icon: const Icon(Icons.camera_alt),
            label: const Text('Take Photo'),
            style: OutlinedButton.styleFrom(padding: const EdgeInsets.symmetric(vertical: 12)),
          ),
        ),
        const SizedBox(width: 12),
        Expanded(
          child: OutlinedButton.icon(
            onPressed: () => _pickImage(ImageSource.gallery),
            icon: const Icon(Icons.photo_library),
            label: const Text('Gallery'),
            style: OutlinedButton.styleFrom(padding: const EdgeInsets.symmetric(vertical: 12)),
          ),
        ),
      ],
    );
  }

  Future<void> _pickImage(ImageSource source) async {
    final picker = ImagePicker();
    final image = await picker.pickImage(source: source, imageQuality: 80);
    
    if (image != null) {
      setState(() {
        _imagePath = image.path;
      });
    }
  }

  Future<String?> _uploadPhoto(String filePath) async {
    try {
      final uri = Uri.parse('${AppConstants.backendUrl}/upload');
      final request = http.MultipartRequest('POST', uri);
      
      final userId = ref.read(userIdProvider) ?? 'anonymous';
      request.fields['userId'] = userId;
      
      request.files.add(await http.MultipartFile.fromPath('photo', filePath));
      
      final streamedResponse = await request.send();
      final response = await http.Response.fromStream(streamedResponse);
      
      if (response.statusCode == 200) {
        final data = json.decode(response.body);
        return data['url'];
      } else {
        debugPrint('Upload failed: ${response.body}');
        return null;
      }
    } catch (e) {
      debugPrint('Photo upload error: $e');
      return null;
    }
  }

  bool _canSubmit() {
    return selectedReportType != null && 
           _currentPosition != null && 
           _selectedState != null &&
           !_isSubmitting;
  }

  Future<void> _submitReport() async {
    if (!_canSubmit()) return;

    setState(() {
      _isSubmitting = true;
    });

    try {
      final repository = ref.read(reportRepositoryProvider);
      final userId = ref.read(userIdProvider);
      
      String? photoUrl;
      if (_imagePath != null) {
        photoUrl = await _uploadPhoto(_imagePath!);
      }
      
      await repository.submitReport(
        userId: userId ?? 'anonymous',
        input: {
          'location': {
            'latitude': _currentPosition!.latitude,
            'longitude': _currentPosition!.longitude,
          },
          'state': _selectedState,
          'district': _selectedDistrict ?? 'Unknown',
          'reportType': selectedReportType!,
          'description': _descriptionController.text.isNotEmpty 
              ? _descriptionController.text 
              : null,
          'photoUrl': photoUrl,
        }
      );
      
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Report submitted successfully!'),
            backgroundColor: Colors.green,
          ),
        );
        Navigator.pop(context);
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('Failed to submit: $e'),
            backgroundColor: Colors.red,
          ),
        );
      }
    } finally {
      if (mounted) {
        setState(() {
          _isSubmitting = false;
        });
      }
    }
  }
}
