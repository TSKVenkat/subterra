import { getFirestore } from '../config/firebase.js';
import { cacheGet, cacheSet } from '../config/redis.js';
import { logger } from '../utils/logger.js';

/**
 * Scenario Controller
 * Handles policy scenario simulations using TFT model
 */
export class ScenarioController {
    constructor() {
        this.mlServiceUrl = process.env.ML_INFERENCE_URL || 'http://localhost:8000';
    }

    /**
     * Run a what-if scenario simulation
     */
    async runScenario({
        regionCode,
        interventions,
        horizonMonths = 12
    }) {
        logger.info(`Running scenario for ${regionCode} with horizon ${horizonMonths} months`);

        const historicalData = await this.getRegionHistorical(regionCode);

        if (historicalData.historicalLevels.length < 90) {
            throw new Error(`Insufficient historical data for ${regionCode}: ${historicalData.historicalLevels.length} readings`);
        }

        const modifiedData = this.applyInterventions(historicalData, interventions);
        const horizonDays = horizonMonths * 30;

        const [baseline, scenario] = await Promise.all([
            this.runTFTPrediction(historicalData, horizonDays),
            this.runTFTPrediction(modifiedData, horizonDays)
        ]);

        const impact = this.calculateImpact(baseline, scenario);

        // Map snake_case from ML service to camelCase for GraphQL
        const mapPredictions = (preds) => (preds || []).map(p => ({
            date: p.date,
            predictedLevel: p.predicted_level ?? p.predictedLevel ?? 0,
            confidenceLow: p.confidence_low ?? p.confidenceLow ?? 0,
            confidenceHigh: p.confidence_high ?? p.confidenceHigh ?? 0
        }));

        return {
            regionCode,
            interventions,
            horizonMonths,
            baseline: mapPredictions(baseline.predictions),
            scenario: mapPredictions(scenario.predictions),
            impact,
            generatedAt: new Date().toISOString()
        };
    }

    /**
     * Get historical data for a region - fetches from MULTIPLE districts to ensure 90+ readings
     */
    async getRegionHistorical(regionCode) {
        logger.info(`Fetching historical data for ${regionCode} - need 90+ readings for ML model`);

        // Districts per state - fetch from multiple to get enough data
        const stateDistricts = {
            'Tamil Nadu': ['Chennai', 'Coimbatore', 'Madurai', 'Tiruchirappalli', 'Salem'],
            'Karnataka': ['Bangalore Urban', 'Mysore', 'Belgaum', 'Mangalore', 'Hubli-Dharwad'],
            'Maharashtra': ['Pune', 'Mumbai', 'Nagpur', 'Nashik', 'Aurangabad'],
            'Andhra Pradesh': ['Visakhapatnam', 'Vijayawada', 'Guntur', 'Nellore', 'Kurnool'],
            'Gujarat': ['Ahmedabad', 'Surat', 'Vadodara', 'Rajkot', 'Gandhinagar'],
            'Rajasthan': ['Jaipur', 'Jodhpur', 'Udaipur', 'Kota', 'Bikaner'],
            'Uttar Pradesh': ['Lucknow', 'Kanpur', 'Varanasi', 'Agra', 'Allahabad'],
            'Madhya Pradesh': ['Indore', 'Bhopal', 'Jabalpur', 'Gwalior', 'Ujjain'],
            'West Bengal': ['Kolkata', 'Howrah', 'Durgapur', 'Asansol', 'Siliguri'],
            'Kerala': ['Thiruvananthapuram', 'Kochi', 'Kozhikode', 'Thrissur', 'Kollam'],
            'Telangana': ['Hyderabad', 'Warangal', 'Nizamabad', 'Karimnagar', 'Khammam'],
            'Odisha': ['Bhubaneswar', 'Cuttack', 'Rourkela', 'Berhampur', 'Sambalpur'],
        };

        const districts = stateDistricts[regionCode] || [''];
        let allReadings = [];

        try {
            const { WRISService } = await import('../services/wrisService.js');
            const wrisService = new WRISService();

            // Fetch from each district with 365-day range
            for (const district of districts) {
                if (allReadings.length >= 90) break; // We have enough

                logger.info(`Fetching from ${regionCode}/${district} (365 days)...`);
                try {
                    const readings = await wrisService.fetchReadings('groundwater', regionCode, district, 365);
                    logger.info(`Got ${readings.length} readings from ${district}`);

                    // Add readings with their source info
                    const mapped = readings.map(r => ({
                        level: r.level || r.dataValue,
                        rainfall: r.rainfall || 0,
                        temperature: r.temperature || 25,
                        timestamp: new Date(r.timestamp),
                        district: district,
                        stationCode: r.stationCode
                    }));

                    allReadings.push(...mapped);
                } catch (err) {
                    logger.warn(`Failed to fetch from ${district}: ${err.message}`);
                }
            }

            logger.info(`Total readings fetched: ${allReadings.length}`);

            // Sort by timestamp (newest first) and deduplicate by station+date
            const seen = new Set();
            allReadings = allReadings
                .filter(r => r.level != null && !isNaN(r.level))
                .sort((a, b) => b.timestamp - a.timestamp)
                .filter(r => {
                    const key = `${r.stationCode}_${r.timestamp.toISOString().split('T')[0]}`;
                    if (seen.has(key)) return false;
                    seen.add(key);
                    return true;
                });

            logger.info(`After deduplication: ${allReadings.length} unique readings`);

        } catch (error) {
            logger.error(`WRIS fetch failed: ${error.message}`);
        }

        const historicalLevels = allReadings
            .map(r => r.level)
            .filter(l => l != null && !isNaN(l))
            .slice(0, 90);

        const rainfall = allReadings
            .map(r => r.rainfall)
            .slice(0, 90);

        const temperature = allReadings
            .map(r => r.temperature)
            .slice(0, 90);

        logger.info(`Returning ${historicalLevels.length} historical levels for ML model`);

        return {
            regionCode,
            historicalLevels,
            rainfall,
            temperature
        };
    }

    /**
     * Apply intervention effects to data
     */
    applyInterventions(data, interventions) {
        const modified = {
            ...data,
            historicalLevels: [...data.historicalLevels],
            rainfall: [...data.rainfall],
            temperature: [...data.temperature]
        };

        if (interventions.extractionReduction && interventions.extractionReduction > 0) {
            const factor = 1 - (interventions.extractionReduction / 100);
            modified.historicalLevels = modified.historicalLevels.map(level => {
                const adjustment = Math.abs(level) * (1 - factor);
                return level + adjustment;
            });
        }

        if (interventions.rechargeIncrease && interventions.rechargeIncrease > 0) {
            const boost = interventions.rechargeIncrease / 100;
            modified.historicalLevels = modified.historicalLevels.map(level => {
                return level + (Math.abs(level) * boost * 0.5);
            });
        }

        if (interventions.cropWaterReduction && interventions.cropWaterReduction > 0) {
            const factor = 1 - (interventions.cropWaterReduction / 100);
            modified.historicalLevels = modified.historicalLevels.map(level => {
                const adjustment = Math.abs(level) * (1 - factor) * 0.3;
                return level + adjustment;
            });
        }

        return modified;
    }

    /**
     * Run TFT prediction via ML service
     */
    async runTFTPrediction(data, horizon) {
        try {
            const response = await fetch(`${this.mlServiceUrl}/predict`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    station_code: data.regionCode,
                    historical_levels: data.historicalLevels,
                    rainfall_data: data.rainfall,
                    temperature_data: data.temperature,
                    horizon: Math.min(horizon, 30)
                })
            });

            if (!response.ok) {
                const errorText = await response.text();
                logger.error(`TFT prediction failed: ${response.status} - ${errorText}`);
                return { predictions: [] };
            }

            return await response.json();
        } catch (error) {
            logger.error(`ML service error: ${error.message}`);
            return { predictions: [] };
        }
    }


    /**
     * Calculate impact metrics
     */
    calculateImpact(baseline, scenario) {
        const baselinePreds = baseline.predictions || [];
        const scenarioPreds = scenario.predictions || [];

        if (baselinePreds.length === 0 || scenarioPreds.length === 0) {
            return {
                levelChange: 0,
                percentImprovement: 0,
                sustainabilityScore: 0,
                message: 'Insufficient data for impact calculation'
            };
        }

        const baselineEnd = baselinePreds[baselinePreds.length - 1]?.predicted_level || 0;
        const scenarioEnd = scenarioPreds[scenarioPreds.length - 1]?.predicted_level || 0;
        const levelChange = scenarioEnd - baselineEnd;

        const percentImprovement = baselineEnd !== 0
            ? (levelChange / Math.abs(baselineEnd)) * 100
            : 0;

        const sustainabilityScore = this.calculateSustainability(scenarioPreds);

        return {
            levelChange: Math.round(levelChange * 100) / 100,
            percentImprovement: Math.round(percentImprovement * 10) / 10,
            sustainabilityScore,
            message: levelChange > 0
                ? 'Intervention shows positive impact on water levels'
                : levelChange < 0
                    ? 'Intervention may not be sufficient'
                    : 'No significant change predicted'
        };
    }

    /**
     * Calculate sustainability score (0-100)
     */
    calculateSustainability(predictions) {
        if (!predictions || predictions.length === 0) return 50;

        const levels = predictions.map(p => p.predicted_level);
        const trend = levels[levels.length - 1] - levels[0];
        const avgLevel = levels.reduce((a, b) => a + b, 0) / levels.length;

        let score = 50;
        if (avgLevel > -5) score += 25;
        else if (avgLevel > -10) score += 15;
        else if (avgLevel < -15) score -= 15;

        if (trend > 0) score += 20;
        else if (trend > -2) score += 10;
        else if (trend < -5) score -= 20;

        return Math.max(0, Math.min(100, Math.round(score)));
    }
}

export const scenarioController = new ScenarioController();
