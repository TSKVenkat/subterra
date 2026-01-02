import { logger } from '../utils/logger.js';

/**
 * Analytics Service
 * Provides statistical analysis for research features
 */
export class AnalyticsService {
    /**
     * Calculate Pearson correlation coefficient
     */
    pearsonCorrelation(x, y) {
        if (x.length !== y.length || x.length === 0) return 0;

        const n = x.length;
        const sumX = x.reduce((a, b) => a + b, 0);
        const sumY = y.reduce((a, b) => a + b, 0);
        const sumXY = x.reduce((total, xi, i) => total + xi * y[i], 0);
        const sumX2 = x.reduce((a, b) => a + b * b, 0);
        const sumY2 = y.reduce((a, b) => a + b * b, 0);

        const numerator = n * sumXY - sumX * sumY;
        const denominator = Math.sqrt((n * sumX2 - sumX * sumX) * (n * sumY2 - sumY * sumY));

        if (denominator === 0 || isNaN(denominator)) return 0;

        const result = numerator / denominator;
        return isFinite(result) ? result : 0;
    }

    /**
     * Calculate correlations between water levels and covariates
     */
    calculateCorrelations(data) {
        // Handle null/empty data
        if (!data || !Array.isArray(data) || data.length === 0) {
            return {
                level_rainfall: 0,
                level_temperature: 0,
                level_month: 0,
                rainfall_temperature: 0
            };
        }

        // Filter data to only include records with valid levels
        // This ensures we correlate the level with the rainfall/temp from the SAME record
        const validData = data.filter(d => d.level != null && !isNaN(d.level));

        if (validData.length < 2) {
            return {
                level_rainfall: 0,
                level_temperature: 0,
                level_month: 0,
                rainfall_temperature: 0
            };
        }

        const levels = validData.map(d => d.level);
        const rainfall = validData.map(d => d.rainfall || 0);
        const temperature = validData.map(d => d.temperature || 25);
        const months = validData.map(d => {
            const date = new Date(d.timestamp);
            return isNaN(date.getTime()) ? 6 : date.getMonth() + 1;
        });

        return {
            level_rainfall: this.pearsonCorrelation(levels, rainfall),
            level_temperature: this.pearsonCorrelation(levels, temperature),
            level_month: this.pearsonCorrelation(levels, months),
            rainfall_temperature: this.pearsonCorrelation(rainfall, temperature)
        };
    }

    /**
     * Detect anomalies using z-score
     */
    detectAnomalies(data, threshold = 2.5) {
        // Handle null/empty data
        if (!data || !Array.isArray(data) || data.length === 0) {
            return [];
        }

        const levels = data.map(d => d.level).filter(l => l != null);
        if (levels.length === 0) return [];

        const mean = levels.reduce((a, b) => a + b, 0) / levels.length;
        const std = Math.sqrt(levels.reduce((sum, l) => sum + Math.pow(l - mean, 2), 0) / levels.length);

        if (std === 0) return [];

        return data
            .filter(d => d.level != null)
            .filter(d => Math.abs((d.level - mean) / std) > threshold)
            .map(d => ({
                stationCode: d.stationCode,
                timestamp: d.timestamp,
                level: d.level,
                zScore: Math.round(((d.level - mean) / std) * 100) / 100,
                severity: Math.abs((d.level - mean) / std) > 3 ? 'CRITICAL' : 'WARNING',
                deviation: Math.round((d.level - mean) * 100) / 100
            }));
    }

    /**
     * Calculate basic statistics
     */
    calculateStats(values) {
        if (!values || values.length === 0) {
            return { count: 0, mean: null, median: null, std: null, min: null, max: null };
        }

        const sorted = [...values].sort((a, b) => a - b);
        const n = sorted.length;
        const mean = sorted.reduce((a, b) => a + b, 0) / n;
        const median = n % 2 === 0
            ? (sorted[n / 2 - 1] + sorted[n / 2]) / 2
            : sorted[Math.floor(n / 2)];
        const std = Math.sqrt(sorted.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0) / n);

        return {
            count: n,
            mean: Math.round(mean * 100) / 100,
            median: Math.round(median * 100) / 100,
            std: Math.round(std * 100) / 100,
            min: Math.round(sorted[0] * 100) / 100,
            max: Math.round(sorted[n - 1] * 100) / 100,
            percentile10: Math.round(sorted[Math.floor(n * 0.1)] * 100) / 100,
            percentile90: Math.round(sorted[Math.floor(n * 0.9)] * 100) / 100
        };
    }

    /**
     * Calculate trend from time series
     */
    calculateTrend(data) {
        if (!data || data.length < 2) {
            return { slope: 0, direction: 'STABLE', confidence: 0 };
        }

        const sorted = [...data].sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
        const levels = sorted.map(d => d.level).filter(l => l != null);

        if (levels.length < 2) {
            return { slope: 0, direction: 'STABLE', confidence: 0 };
        }

        const xMean = (levels.length - 1) / 2;
        const yMean = levels.reduce((a, b) => a + b, 0) / levels.length;

        let numerator = 0;
        let denominator = 0;
        levels.forEach((y, x) => {
            numerator += (x - xMean) * (y - yMean);
            denominator += Math.pow(x - xMean, 2);
        });

        const slope = denominator !== 0 ? numerator / denominator : 0;
        const direction = slope > 0.1 ? 'IMPROVING' : slope < -0.1 ? 'DECLINING' : 'STABLE';
        const confidence = Math.min(100, Math.abs(slope) * 50);

        return {
            slope: Math.round(slope * 1000) / 1000,
            direction,
            confidence: Math.round(confidence)
        };
    }

    /**
     * Group data by time period
     */
    groupByPeriod(data, period = 'month') {
        const groups = {};

        data.forEach(d => {
            const date = new Date(d.timestamp);
            if (isNaN(date)) return;

            let key;
            switch (period) {
                case 'day':
                    key = date.toISOString().split('T')[0];
                    break;
                case 'month':
                    key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
                    break;
                case 'year':
                    key = String(date.getFullYear());
                    break;
                default:
                    key = date.toISOString().split('T')[0];
            }

            if (!groups[key]) {
                groups[key] = [];
            }
            groups[key].push(d);
        });

        return Object.entries(groups).map(([period, items]) => {
            const levels = items.map(i => i.level).filter(l => l != null);
            return {
                period,
                count: items.length,
                avgLevel: levels.length > 0 ? Math.round((levels.reduce((a, b) => a + b, 0) / levels.length) * 100) / 100 : null,
                minLevel: levels.length > 0 ? Math.min(...levels) : null,
                maxLevel: levels.length > 0 ? Math.max(...levels) : null
            };
        }).sort((a, b) => a.period.localeCompare(b.period));
    }
}

export const analyticsService = new AnalyticsService();
