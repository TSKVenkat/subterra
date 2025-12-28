export interface Station {
    id: string;
    code: string;
    name: string;
    location: {
        latitude: number;
        longitude: number;
    };
    state: string;
    district: string;
    wellType?: string;
    wellDepth?: number;
    currentLevel?: number;
    lastUpdated?: string;
    source: 'WRIS' | 'CGWB' | 'STATE' | 'COMMUNITY';
}

export interface WaterReading {
    id: string;
    stationCode: string;
    level: number;
    unit?: string;
    timestamp: string;
    source: string;
}

export interface Prediction {
    stationCode: string;
    date: string;
    predictedLevel: number;
    confidenceLow: number;
    confidenceHigh: number;
    keyFactors: string[];
    modelVersion?: string;
}

export interface AIInsight {
    stateCode: string;
    content: string;
    summary: string;
    recommendations: string[];
    riskLevel: 'CRITICAL' | 'HIGH' | 'MODERATE' | 'LOW';
    generatedAt: string;
    language: string;
}

export interface Alert {
    id: string;
    userId: string;
    stationCode?: string;
    state?: string;
    district?: string;
    threshold: number;
    alertType: 'CRITICAL' | 'LOW_LEVEL' | 'PREDICTION' | 'WEATHER';
    active: boolean;
    createdAt: string;
    lastTriggered?: string;
}

export interface UserReport {
    id: string;
    userId: string;
    location: {
        latitude: number;
        longitude: number;
    };
    state: string;
    district: string;
    reportType: 'DRY_WELL' | 'LOW_WATER' | 'PUMP_FAILURE' | 'CONTAMINATION' | 'FLOODING' | 'NEW_WELL' | 'OTHER';
    description?: string;
    photoUrl?: string;
    status: 'PENDING' | 'VERIFIED' | 'RESOLVED' | 'REJECTED';
    createdAt: string;
}

export interface StateStats {
    stateCode: string;
    totalStations: number;
    criticalStations: number;
    averageLevel?: number;
    trend?: 'RISING' | 'FALLING' | 'STABLE';
    lastUpdated: string;
}

export type WaterLevelStatus = 'critical' | 'warning' | 'normal' | 'good';

export function getWaterLevelStatus(level: number): WaterLevelStatus {
    if (level < -15) return 'critical';
    if (level < -10) return 'warning';
    if (level < -5) return 'normal';
    return 'good';
}

export const statusColors: Record<WaterLevelStatus, string> = {
    critical: '#E63946',
    warning: '#F4A261',
    normal: '#52B788',
    good: '#2D6A4F',
};
