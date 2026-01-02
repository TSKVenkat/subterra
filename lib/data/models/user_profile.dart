import 'package:cloud_firestore/cloud_firestore.dart';

/// User profile model for Firestore storage
class UserProfile {
  final String uid;
  final String? email;
  final String? phone;
  final String? displayName;
  final String? photoUrl;
  final String role; // user, officer, admin
  final String? state;
  final String? district;
  final String authProvider; // google, email, phone, anonymous
  final DateTime createdAt;
  final DateTime? lastLogin;

  UserProfile({
    required this.uid,
    this.email,
    this.phone,
    this.displayName,
    this.photoUrl,
    required this.role,
    this.state,
    this.district,
    required this.authProvider,
    required this.createdAt,
    this.lastLogin,
  });

  /// Create from Firestore document
  factory UserProfile.fromFirestore(DocumentSnapshot doc) {
    final data = doc.data() as Map<String, dynamic>;
    return UserProfile(
      uid: doc.id,
      email: data['email'],
      phone: data['phone'],
      displayName: data['displayName'],
      photoUrl: data['photoUrl'],
      role: data['role'] ?? 'user',
      state: data['state'],
      district: data['district'],
      authProvider: data['authProvider'] ?? 'anonymous',
      createdAt: (data['createdAt'] as Timestamp?)?.toDate() ?? DateTime.now(),
      lastLogin: (data['lastLogin'] as Timestamp?)?.toDate(),
    );
  }

  /// Convert to Firestore map
  Map<String, dynamic> toFirestore() {
    return {
      'email': email,
      'phone': phone,
      'displayName': displayName,
      'photoUrl': photoUrl,
      'role': role,
      'state': state,
      'district': district,
      'authProvider': authProvider,
      'createdAt': Timestamp.fromDate(createdAt),
      'lastLogin': lastLogin != null ? Timestamp.fromDate(lastLogin!) : null,
    };
  }

  /// Create a copy with updated fields
  UserProfile copyWith({
    String? email,
    String? phone,
    String? displayName,
    String? photoUrl,
    String? role,
    String? state,
    String? district,
    DateTime? lastLogin,
  }) {
    return UserProfile(
      uid: uid,
      email: email ?? this.email,
      phone: phone ?? this.phone,
      displayName: displayName ?? this.displayName,
      photoUrl: photoUrl ?? this.photoUrl,
      role: role ?? this.role,
      state: state ?? this.state,
      district: district ?? this.district,
      authProvider: authProvider,
      createdAt: createdAt,
      lastLogin: lastLogin ?? this.lastLogin,
    );
  }
}
