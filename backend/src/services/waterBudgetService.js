import { WaterController } from '../controllers/waterController.js';
import WRISService from './wrisService.js';
import { logger } from '../utils/logger.js';
import axios from 'axios';

const ML_SERVICE_URL = process.env.ML_SERVICE_URL || 'http://localhost:8000';

// Create instances
const waterController = new WaterController();
const wrisService = new WRISService();

/**
 * Water Budget Service
 * Calculates sustainable water usage limits based on real ML predictions
 * NO MOCKS - Always uses real data
 */
class WaterBudgetService {
    /**
     * Calculate water budget for a station
     * @param {string} stationCode - Station to calculate budget for
     * @param {number} dailyUsageLiters - Farmer's estimated daily water usage
     * @param {string} state - State name for fallback data
     * @param {string} district - District name for fallback data
     */
    async calculateBudget(stationCode, dailyUsageLiters, state, district) {
        logger.info(`[WaterBudgetService] Calculating budget for ${stationCode}, usage: ${dailyUsageLiters}L/day`);

        // Get real 30-day predictions from ML service
        const predictions = await this.getMLPredictions(stationCode, state, district);

        if (!predictions || predictions.length === 0) {
            throw new Error('Could not get ML predictions for water budget calculation');
        }

        // Calculate average predicted level
        const avgLevel = predictions.reduce((sum, p) => sum + p.predictedLevel, 0) / predictions.length;
        const minLevel = Math.min(...predictions.map(p => p.predictedLevel));
        const maxLevel = Math.max(...predictions.map(p => p.predictedLevel));

        logger.info(`[WaterBudgetService] Predicted levels - Avg: ${avgLevel.toFixed(2)}m, Min: ${minLevel.toFixed(2)}m, Max: ${maxLevel.toFixed(2)}m`);

        // Calculate sustainable extraction rate
        // Shallow water (0 to -5m) = safe, Deep (-15m+) = critical
        // Budget formula: Base 5000L/day adjusted by depth factor
        const depthFactor = this.calculateDepthFactor(avgLevel);
        const sustainableDailyLiters = Math.round(5000 * depthFactor);

        // Monthly calculations
        const monthlyBudgetM3 = (sustainableDailyLiters * 30) / 1000;
        const currentUsageM3 = (dailyUsageLiters * 30) / 1000;
        const usagePercentage = Math.round((currentUsageM3 / monthlyBudgetM3) * 100);

        // Sustainability score (0-100)
        const sustainabilityScore = this.calculateSustainabilityScore(usagePercentage, avgLevel);

        // Generate alerts based on real data
        const alerts = this.generateAlerts(usagePercentage, avgLevel, minLevel, predictions);

        logger.info(`[WaterBudgetService] Budget: ${monthlyBudgetM3}m³, Usage: ${usagePercentage}%, Score: ${sustainabilityScore}`);

        return {
            stationCode,
            monthlyBudgetM3,
            currentUsageM3,
            usagePercentage,
            sustainabilityScore,
            predictions: predictions.map(p => ({
                date: p.date,
                predictedLevel: p.predictedLevel,
                confidenceLow: p.confidenceLow,
                confidenceHigh: p.confidenceHigh
            })),
            alerts,
            calculatedAt: new Date().toISOString()
        };
    }

    /**
     * Calculate depth factor for budget adjustment
     * Shallow = more water available, Deep = less available
     */
    calculateDepthFactor(avgLevel) {
        // Level is in meters below ground (negative = deeper)
        // 0 to -5m: factor 1.5 (abundant)
        // -5 to -10m: factor 1.0 (normal)
        // -10 to -15m: factor 0.7 (limited)
        // -15m+: factor 0.4 (critical)

        const depth = Math.abs(avgLevel);

        if (depth <= 5) return 1.5;
        if (depth <= 10) return 1.0;
        if (depth <= 15) return 0.7;
        return 0.4;
    }

    /**
     * Calculate sustainability score based on usage and water levels
     */
    calculateSustainabilityScore(usagePercentage, avgLevel) {
        // Base score from usage (lower = better)
        let score = 100 - usagePercentage;
        if (score < 0) score = 0;

        // Adjust for water level
        const depth = Math.abs(avgLevel);
        if (depth > 15) score = Math.min(score, 30); // Cap at 30 if critical depth
        else if (depth > 10) score = Math.min(score, 60); // Cap at 60 if limited

        return Math.round(score);
    }

    /**
     * Generate sustainability alerts based on real predictions
     */
    generateAlerts(usagePercentage, avgLevel, minLevel, predictions) {
        const alerts = [];
        const depth = Math.abs(avgLevel);

        // Alert 1: Over-extraction warning
        if (usagePercentage > 100) {
            alerts.push({
                type: 'CRITICAL',
                message: `You are extracting ${usagePercentage - 100}% MORE than sustainable limit!`,
                actionRequired: 'Reduce daily pumping by at least 30% immediately'
            });
        } else if (usagePercentage > 80) {
            alerts.push({
                type: 'WARNING',
                message: `Usage at ${usagePercentage}% of sustainable limit`,
                actionRequired: 'Consider reducing pumping to maintain long-term water availability'
            });
        }

        // Alert 2: Depth-based warning
        if (depth > 15) {
            alerts.push({
                type: 'CRITICAL',
                message: `Water table is critically deep (${avgLevel.toFixed(1)}m)`,
                actionRequired: 'Switch to drip irrigation and reduce water-intensive crops'
            });
        } else if (depth > 10) {
            alerts.push({
                type: 'WARNING',
                message: `Water table is below optimal level (${avgLevel.toFixed(1)}m)`,
                actionRequired: 'Monitor levels closely and prepare contingency'
            });
        }

        // Alert 3: Trend analysis
        const firstHalf = predictions.slice(0, 15);
        const secondHalf = predictions.slice(15);
        const firstAvg = firstHalf.reduce((s, p) => s + p.predictedLevel, 0) / firstHalf.length;
        const secondAvg = secondHalf.reduce((s, p) => s + p.predictedLevel, 0) / secondHalf.length;
        const trend = secondAvg - firstAvg;

        if (trend < -2) {
            alerts.push({
                type: 'WARNING',
                message: `Water levels predicted to drop ${Math.abs(trend).toFixed(1)}m in next 30 days`,
                actionRequired: 'Build water reserves now for critical crop phases'
            });
        } else if (trend > 1) {
            alerts.push({
                type: 'INFO',
                message: `Water levels rising - favorable conditions ahead`,
                actionRequired: null
            });
        }

        // Alert 4: Minimum level warning
        if (Math.abs(minLevel) > 18) {
            alerts.push({
                type: 'CRITICAL',
                message: `Predicted minimum level ${minLevel.toFixed(1)}m may cause pump dry run`,
                actionRequired: 'Verify pump depth and consider temporary alternative sources'
            });
        }

        return alerts;
    }

    /**
     * Get ML predictions - uses real ML service only
     */
    async getMLPredictions(stationCode, state, district) {
        logger.info(`[WaterBudgetService] Fetching ML predictions for ${stationCode}`);

        // Collect historical readings
        let readings = [];

        // Try station-specific data
        try {
            readings = await waterController.getReadings(stationCode, 90);
            logger.info(`[WaterBudgetService] Station readings: ${readings.length}`);
        } catch (err) {
            logger.warn(`[WaterBudgetService] Station readings failed: ${err.message}`);
        }

        // Fallback to WRIS API
        if (readings.length < 30 && state) {
            try {
                const wrisReadings = await wrisService.fetchReadings('groundwater', state, district || '', 90);
                logger.info(`[WaterBudgetService] WRIS readings: ${wrisReadings.length}`);
                if (wrisReadings.length > readings.length) {
                    readings = wrisReadings;
                }
            } catch (err) {
                logger.error(`[WaterBudgetService] WRIS fetch failed: ${err.message}`);
            }
        }

        // Validate we have enough data
        if (readings.length < 10) {
            throw new Error(`Insufficient data for ML prediction: only ${readings.length} readings`);
        }

        // Prepare historical levels
        const validReadings = readings
            .filter(r => {
                const level = r.level ?? r.dataValue;
                return level !== null && level !== undefined && !isNaN(parseFloat(level));
            })
            .map(r => ({
                level: parseFloat(r.level ?? r.dataValue),
                timestamp: new Date(r.timestamp)
            }))
            .sort((a, b) => a.timestamp - b.timestamp);

        let historicalLevels = validReadings.slice(-90).map(r => r.level);

        // Pad if needed
        if (historicalLevels.length < 90) {
            const avg = historicalLevels.reduce((a, b) => a + b, 0) / historicalLevels.length;
            const padding = Array(90 - historicalLevels.length).fill(avg);
            historicalLevels = [...padding, ...historicalLevels];
        }

        // Call ML service
        logger.info(`[WaterBudgetService] Calling ML service with ${historicalLevels.length} values`);

        const response = await axios.post(`${ML_SERVICE_URL}/predict`, {
            station_code: stationCode,
            historical_levels: historicalLevels,
            horizon: 30
        }, {
            timeout: 60000,
            headers: { 'Content-Type': 'application/json' }
        });

        if (!response.data?.predictions) {
            throw new Error('ML service returned invalid response');
        }

        return response.data.predictions.map(p => ({
            date: p.date,
            predictedLevel: p.predicted_level,
            confidenceLow: p.confidence_low,
            confidenceHigh: p.confidence_high
        }));
    }

    /**
     * Get quick sustainability status without full calculation
     */
    async getQuickStatus(stationCode, state, district) {
        const predictions = await this.getMLPredictions(stationCode, state, district);
        const avgLevel = predictions.reduce((sum, p) => sum + p.predictedLevel, 0) / predictions.length;
        const depth = Math.abs(avgLevel);

        let status = 'GOOD';
        if (depth > 15) status = 'CRITICAL';
        else if (depth > 10) status = 'WARNING';

        return { status, avgLevel, predictionCount: predictions.length };
    }
}

export const waterBudgetService = new WaterBudgetService();
