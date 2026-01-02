import 'package:latlong2/latlong.dart';

/// Station model
class Station {
  final String id;
  final String code;
  final String name;
  final LatLng location;
  final String state;
  final String district;
  final String? wellType;
  final double? wellDepth;
  final String? aquiferType;
  final double? currentLevel;
  final DateTime? lastUpdated;
  final String source;

  Station({
    required this.id,
    required this.code,
    required this.name,
    required this.location,
    required this.state,
    required this.district,
    this.wellType,
    this.wellDepth,
    this.aquiferType,
    this.currentLevel,
    this.lastUpdated,
    required this.source,
  });

  factory Station.fromJson(Map<String, dynamic> json) {
    final loc = json['location'] as Map<String, dynamic>;
    return Station(
      id: json['id'] as String,
      code: json['code'] as String,
      name: json['name'] as String,
      location: LatLng(
        (loc['latitude'] as num).toDouble(),
        (loc['longitude'] as num).toDouble(),
      ),
      state: json['state'] as String,
      district: json['district'] as String,
      wellType: json['wellType'] as String?,
      wellDepth: (json['wellDepth'] as num?)?.toDouble(),
      aquiferType: json['aquiferType'] as String?,
      currentLevel: (json['currentLevel'] as num?)?.toDouble(),
      lastUpdated: json['lastUpdated'] != null 
          ? DateTime.tryParse(json['lastUpdated'] as String)
          : null,
      source: json['source'] as String,
    );
  }
}

/// Water reading model
class WaterReading {
  final String id;
  final String stationCode;
  final String? stationName;
  final double level;
  final String? unit;
  final DateTime timestamp;
  final String source;

  WaterReading({
    required this.id,
    required this.stationCode,
    this.stationName,
    required this.level,
    this.unit,
    required this.timestamp,
    this.source = 'GROUNDWATER',
  });

  factory WaterReading.fromJson(Map<String, dynamic> json) {
    return WaterReading(
      id: json['id'] as String,
      stationCode: json['stationCode'] as String,
      stationName: json['stationName'] as String?,
      level: (json['level'] as num).toDouble(),
      unit: json['unit'] as String?,
      timestamp: DateTime.parse(json['timestamp'] as String),
      source: (json['source'] as String?) ?? 'GROUNDWATER',
    );
  }
}

/// Prediction model
class Prediction {
  final String stationCode;
  final DateTime date;
  final double predictedLevel;
  final double confidenceLow;
  final double confidenceHigh;
  final List<String> keyFactors;
  final String? modelVersion;

  Prediction({
    required this.stationCode,
    required this.date,
    required this.predictedLevel,
    required this.confidenceLow,
    required this.confidenceHigh,
    required this.keyFactors,
    this.modelVersion,
  });

  factory Prediction.fromJson(Map<String, dynamic> json) {
    return Prediction(
      stationCode: json['stationCode'] as String,
      date: DateTime.parse(json['date'] as String),
      predictedLevel: (json['predictedLevel'] as num).toDouble(),
      confidenceLow: (json['confidenceLow'] as num).toDouble(),
      confidenceHigh: (json['confidenceHigh'] as num).toDouble(),
      keyFactors: (json['keyFactors'] as List).cast<String>(),
      modelVersion: json['modelVersion'] as String?,
    );
  }
}

/// AI Insight model
class AIInsight {
  final String stateCode;
  final String content;
  final String summary;
  final List<String> recommendations;
  final String riskLevel;
  final DateTime generatedAt;
  final String language;

  AIInsight({
    required this.stateCode,
    required this.content,
    required this.summary,
    required this.recommendations,
    required this.riskLevel,
    required this.generatedAt,
    required this.language,
  });

  factory AIInsight.fromJson(Map<String, dynamic> json) {
    return AIInsight(
      stateCode: json['stateCode'] as String,
      content: json['content'] as String,
      summary: json['summary'] as String,
      recommendations: (json['recommendations'] as List).cast<String>(),
      riskLevel: json['riskLevel'] as String,
      generatedAt: DateTime.parse(json['generatedAt'] as String),
      language: json['language'] as String,
    );
  }
}

/// Alert model
class Alert {
  final String id;
  final String userId;
  final String? stationCode;
  final String? state;
  final String? district;
  final double threshold;
  final String alertType;
  final bool active;
  final bool smsEnabled;
  final DateTime createdAt;
  final DateTime? lastTriggered;

  Alert({
    required this.id,
    required this.userId,
    this.stationCode,
    this.state,
    this.district,
    required this.threshold,
    required this.alertType,
    required this.active,
    this.smsEnabled = true,
    required this.createdAt,
    this.lastTriggered,
  });

  factory Alert.fromJson(Map<String, dynamic> json) {
    return Alert(
      id: json['id'] as String,
      userId: json['userId'] as String,
      stationCode: json['stationCode'] as String?,
      state: json['state'] as String?,
      district: json['district'] as String?,
      threshold: (json['threshold'] as num).toDouble(),
      alertType: json['alertType'] as String,
      active: json['active'] as bool,
      smsEnabled: json['smsEnabled'] as bool? ?? true,
      createdAt: DateTime.parse(json['createdAt'] as String),
      lastTriggered: json['lastTriggered'] != null
          ? DateTime.parse(json['lastTriggered'] as String)
          : null,
    );
  }
}

/// User Report model
class UserReport {
  final String id;
  final String userId;
  final LatLng location;
  final String state;
  final String district;
  final String reportType;
  final String? description;
  final String? photoUrl;
  final String status;
  final DateTime createdAt;

  UserReport({
    required this.id,
    required this.userId,
    required this.location,
    required this.state,
    required this.district,
    required this.reportType,
    this.description,
    this.photoUrl,
    required this.status,
    required this.createdAt,
  });

  factory UserReport.fromJson(Map<String, dynamic> json) {
    final loc = json['location'] as Map<String, dynamic>;
    return UserReport(
      id: json['id'] as String,
      userId: json['userId'] as String,
      location: LatLng(
        (loc['latitude'] as num).toDouble(),
        (loc['longitude'] as num).toDouble(),
      ),
      state: json['state'] as String,
      district: json['district'] as String,
      reportType: json['reportType'] as String,
      description: json['description'] as String?,
      photoUrl: json['photoUrl'] as String?,
      status: json['status'] as String,
      createdAt: DateTime.parse(json['createdAt'] as String),
    );
  }
}

/// State statistics
class StateStats {
  final String stateCode;
  final int totalStations;
  final int criticalStations;
  final double? averageLevel;
  final String? trend;
  final DateTime lastUpdated;

  StateStats({
    required this.stateCode,
    required this.totalStations,
    required this.criticalStations,
    this.averageLevel,
    this.trend,
    required this.lastUpdated,
  });

  factory StateStats.fromJson(Map<String, dynamic> json) {
    return StateStats(
      stateCode: json['stateCode'] as String,
      totalStations: json['totalStations'] as int,
      criticalStations: json['criticalStations'] as int,
      averageLevel: (json['averageLevel'] as num?)?.toDouble(),
      trend: json['trend'] as String?,
      lastUpdated: DateTime.parse(json['lastUpdated'] as String),
    );
  }
}
