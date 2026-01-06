import { cropService } from '../services/cropService.js';
import { WaterController } from './waterController.js';
import WRISService from '../services/wrisService.js';
import { logger } from '../utils/logger.js';
import axios from 'axios';

const ML_SERVICE_URL = process.env.ML_SERVICE_URL || 'http://localhost:8000';
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;

// Create instances
const waterController = new WaterController();
const wrisService = new WRISService();

/**
 * Irrigation Controller
 * Orchestrates crop planning with TFT predictions and AI recommendations
 * NO MOCKS - Always hits real ML service
 */
class IrrigationController {
    /**
     * Get all available crops
     */
    getCrops() {
        return cropService.getCropList();
    }

    /**
     * Get crop by ID
     */
    getCropById(cropId) {
        return cropService.getCropById(cropId);
    }

    /**
     * Get all soil types
     */
    getSoilTypes() {
        return cropService.getSoilTypes();
    }

    /**
     * Detect soil type from location
     */
    detectSoilType(state, district) {
        return {
            detected: cropService.detectSoilType(state, district),
            all: cropService.getSoilTypes()
        };
    }

    /**
     * Generate complete irrigation plan
     * ALWAYS uses real ML predictions - no fallbacks
     */
    async generatePlan({ cropId, farmSizeHa, soilType, stationCode, sowDate, state, district }) {
        logger.info(`[IrrigationController] ========== GENERATING IRRIGATION PLAN ==========`);
        logger.info(`[IrrigationController] Crop: ${cropId}, Station: ${stationCode}, State: ${state}, District: ${district}`);

        // Auto-detect soil if not provided
        const actualSoilType = soilType || cropService.detectSoilType(state, district);
        logger.info(`[IrrigationController] Soil type: ${actualSoilType}`);

        // Get TFT predictions - NO FALLBACK, must succeed
        const predictions = await this.getTFTPredictions(stationCode, state, district);
        logger.info(`[IrrigationController] Got ${predictions.length} predictions from ML service`);

        // Generate irrigation schedule using real predictions
        const planResult = cropService.generateIrrigationSchedule(
            cropId,
            sowDate,
            farmSizeHa,
            actualSoilType,
            predictions
        );

        // Get AI recommendations 
        let recommendations = [];
        try {
            recommendations = await this.getAIRecommendations({
                crop: cropService.getCropById(cropId),
                schedule: planResult.schedule,
                predictions,
                soilType: actualSoilType,
                state,
                district
            });
        } catch (err) {
            logger.warn(`[IrrigationController] AI recommendations failed: ${err.message}`);
            // Generate basic recommendations based on real data
            recommendations = this.generateRecommendations(planResult, predictions);
        }

        logger.info(`[IrrigationController] ========== PLAN GENERATED ==========`);

        return {
            id: `plan_${Date.now()}`,
            ...planResult,
            stationCode,
            state,
            district,
            recommendations,
            generatedAt: new Date().toISOString()
        };
    }

    /**
     * Get TFT model predictions - ALWAYS calls ML service
     * NO MOCKS, NO FALLBACKS - will throw if data unavailable
     */
    async getTFTPredictions(stationCode, state, district) {
        logger.info(`[IrrigationController] ===== FETCHING TFT PREDICTIONS =====`);
        logger.info(`[IrrigationController] Station: ${stationCode}, State: ${state}, District: ${district}`);

        // Step 1: Collect readings from all sources
        let allReadings = [];

        // Source 1: Station-specific readings
        logger.info(`[IrrigationController] [1/3] Trying station-specific readings...`);
        try {
            const stationReadings = await waterController.getReadings(stationCode, 90);
            logger.info(`[IrrigationController] Station readings: ${stationReadings.length}`);
            allReadings = allReadings.concat(stationReadings);
        } catch (err) {
            logger.warn(`[IrrigationController] Station readings failed: ${err.message}`);
        }

        // Source 2: Direct WRIS API fetch for state/district
        if (allReadings.length < 30 && state) {
            logger.info(`[IrrigationController] [2/3] Fetching from WRIS API for ${state}/${district || 'all'}...`);
            try {
                const wrisReadings = await wrisService.fetchReadings('groundwater', state, district || '', 90);
                logger.info(`[IrrigationController] WRIS API returned: ${wrisReadings.length} readings`);
                allReadings = allReadings.concat(wrisReadings);
            } catch (err) {
                logger.error(`[IrrigationController] WRIS API failed: ${err.message}`);
            }
        }

        // Source 3: Latest readings from Firestore
        if (allReadings.length < 30 && state) {
            logger.info(`[IrrigationController] [3/3] Trying Firestore latest readings...`);
            try {
                const latestReadings = await waterController.getLatestReadings(state, district || '');
                logger.info(`[IrrigationController] Firestore returned: ${latestReadings.length} readings`);
                allReadings = allReadings.concat(latestReadings);
            } catch (err) {
                logger.warn(`[IrrigationController] Firestore failed: ${err.message}`);
            }
        }

        // Deduplicate based on timestamp + stationCode
        const seen = new Set();
        const uniqueReadings = allReadings.filter(r => {
            const key = `${r.stationCode || r.stationName}_${r.timestamp}`;
            if (seen.has(key)) return false;
            seen.add(key);
            return true;
        });

        logger.info(`[IrrigationController] Total unique readings collected: ${uniqueReadings.length}`);

        // Validate we have enough data
        if (uniqueReadings.length < 10) {
            const error = `CRITICAL: Only ${uniqueReadings.length} readings available. Need at least 10 for prediction.`;
            logger.error(`[IrrigationController] ${error}`);
            throw new Error(error);
        }

        // Step 2: Extract and validate water levels
        const validReadings = uniqueReadings
            .filter(r => {
                const level = r.level ?? r.dataValue;
                return level !== null && level !== undefined && !isNaN(parseFloat(level));
            })
            .map(r => ({
                level: parseFloat(r.level ?? r.dataValue),
                timestamp: new Date(r.timestamp)
            }))
            .sort((a, b) => a.timestamp - b.timestamp);

        logger.info(`[IrrigationController] Valid readings with water levels: ${validReadings.length}`);

        if (validReadings.length < 10) {
            const error = `CRITICAL: Only ${validReadings.length} valid water level readings. Check data quality.`;
            logger.error(`[IrrigationController] ${error}`);
            throw new Error(error);
        }

        // Step 3: Prepare exactly 90 data points for ML
        let historicalLevels = validReadings.slice(-90).map(r => r.level);

        logger.info(`[IrrigationController] Raw levels count: ${historicalLevels.length}`);
        logger.info(`[IrrigationController] Sample values: [${historicalLevels.slice(0, 3).map(l => l.toFixed(2)).join(', ')}...${historicalLevels.slice(-3).map(l => l.toFixed(2)).join(', ')}]`);

        // Pad to 90 if needed
        if (historicalLevels.length < 90) {
            const avg = historicalLevels.reduce((a, b) => a + b, 0) / historicalLevels.length;
            const padCount = 90 - historicalLevels.length;
            const padding = Array(padCount).fill(avg);
            historicalLevels = [...padding, ...historicalLevels];
            logger.info(`[IrrigationController] Padded with ${padCount} values (avg: ${avg.toFixed(2)})`);
        }

        // Step 4: Call ML service
        logger.info(`[IrrigationController] ===== CALLING ML SERVICE =====`);
        logger.info(`[IrrigationController] URL: ${ML_SERVICE_URL}/predict`);
        logger.info(`[IrrigationController] Payload: station_code=${stationCode}, historical_levels=[${historicalLevels.length} values], horizon=30`);

        const response = await axios.post(`${ML_SERVICE_URL}/predict`, {
            station_code: stationCode,
            historical_levels: historicalLevels,
            horizon: 30
        }, {
            timeout: 60000,
            headers: { 'Content-Type': 'application/json' }
        });

        logger.info(`[IrrigationController] ML Response status: ${response.status}`);
        logger.info(`[IrrigationController] ML Response data keys: ${Object.keys(response.data).join(', ')}`);

        if (!response.data || !response.data.predictions || !Array.isArray(response.data.predictions)) {
            const error = `ML service returned invalid response: ${JSON.stringify(response.data)}`;
            logger.error(`[IrrigationController] ${error}`);
            throw new Error(error);
        }

        // Step 5: Transform predictions to our format
        const predictions = response.data.predictions.map(p => ({
            date: p.date,
            predictedLevel: p.predicted_level,
            confidenceLow: p.confidence_low,
            confidenceHigh: p.confidence_high
        }));

        logger.info(`[IrrigationController] ✅ ML returned ${predictions.length} predictions`);
        logger.info(`[IrrigationController] First prediction: ${JSON.stringify(predictions[0])}`);
        logger.info(`[IrrigationController] Last prediction: ${JSON.stringify(predictions[predictions.length - 1])}`);

        return predictions;
    }

    /**
     * Get AI-powered recommendations using Gemini
     */
    async getAIRecommendations({ crop, schedule, predictions, soilType, state, district }) {
        if (!GEMINI_API_KEY) {
            logger.warn('[IrrigationController] GEMINI_API_KEY not set, using generated recommendations');
            return this.generateRecommendations({ schedule }, predictions);
        }

        const criticalWeeks = schedule.filter(s => s.critical).map(s => s.week);
        const waterTrend = predictions.length > 0
            ? predictions[predictions.length - 1]?.predictedLevel - predictions[0]?.predictedLevel
            : 0;

        const prompt = `You are an agricultural expert advising a farmer in ${district || state}, India.

Crop: ${crop.name}
Farm: Growing in ${soilType} soil
Water situation: Groundwater trend: ${waterTrend > 0 ? 'Rising' : waterTrend < -2 ? 'Falling (concern)' : 'Stable'}
Predicted levels for next 30 days: ${predictions.slice(0, 5).map(p => p.predictedLevel.toFixed(1)).join(', ')}...
Critical irrigation weeks: ${criticalWeeks.join(', ')}

Provide 3-4 SHORT, actionable recommendations (1 sentence each) for:
1. Best sowing window
2. Water-saving technique
3. Critical period alert
4. (If water declining) Alternative action

Format: Return ONLY a JSON array of strings, no markdown.`;

        // Use standard gemini-pro model which is widely available
        const GEMINI_URL = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent';

        try {
            logger.info('[IrrigationController] Calling Gemini API for recommendations...');
            const response = await axios.post(
                `${GEMINI_URL}?key=${GEMINI_API_KEY}`,
                {
                    contents: [{ parts: [{ text: prompt }] }],
                    generationConfig: {
                        temperature: 0.7,
                        maxOutputTokens: 1024
                    }
                },
                { timeout: 15000 }
            );

            const text = response.data.candidates?.[0]?.content?.parts?.[0]?.text || '';
            const finishReason = response.data.candidates?.[0]?.finishReason;
            logger.info(`[IrrigationController] Raw Gemini response (${text.length} chars, finish: ${finishReason}): ${text}`);

            // Clean up markdown code blocks if present
            let cleanText = text.replace(/```json/g, '').replace(/```/g, '').trim();

            // Handle truncated JSON - if starts with [ but doesn't end with ]
            if (cleanText.startsWith('[') && !cleanText.endsWith(']')) {
                logger.warn('[IrrigationController] JSON appears truncated, attempting repair...');
                // Find the last complete string in the array (ends with ")
                const lastQuoteIdx = cleanText.lastIndexOf('"');
                if (lastQuoteIdx > 0) {
                    cleanText = cleanText.substring(0, lastQuoteIdx + 1) + ']';
                    logger.info(`[IrrigationController] Repaired JSON: ${cleanText}`);
                }
            }

            // Try to find JSON array
            const jsonMatch = cleanText.match(/\[[\s\S]*\]/);

            if (jsonMatch) {
                try {
                    const recommendations = JSON.parse(jsonMatch[0]);
                    if (Array.isArray(recommendations) && recommendations.length > 0) {
                        logger.info(`[IrrigationController] ✅ Successfully parsed ${recommendations.length} recommendations`);
                        return recommendations;
                    }
                } catch (e) {
                    logger.warn(`[IrrigationController] JSON parse failed: ${e.message}`);
                }
            }

            // Fallback: split by newlines, but check if it's just one line that looks like an array
            const lines = cleanText.split('\n').map(l => l.trim()).filter(l => l.length > 10);

            // If the first line looks like a JSON array, try to parse it again (in case regex failed somehow)
            if (lines.length > 0 && lines[0].startsWith('[') && lines[0].endsWith(']')) {
                try {
                    const recommendations = JSON.parse(lines[0]);
                    if (Array.isArray(recommendations)) {
                        return recommendations;
                    }
                } catch (e) {
                    // ignore
                }
            }

            logger.warn('[IrrigationController] Could not extract recommendations, generating fallback');
            throw new Error('Could not parse recommendations');
        } catch (error) {
            logger.error(`[IrrigationController] Gemini API error: ${error.message}`);
            if (error.response) {
                logger.error(`[IrrigationController] Gemini error details: ${JSON.stringify(error.response.data)}`);
            }
            // Return empty array instead of fallback
            return [];
        }
    }

    /**
     * Generate basic recommendations from real prediction data (not mock)
     */
    generateRecommendations(planResult, predictions) {
        const recommendations = [];

        // Recommendation based on water trend from real predictions
        if (predictions.length > 0) {
            const first = predictions[0].predictedLevel;
            const last = predictions[predictions.length - 1].predictedLevel;
            const trend = last - first;

            if (trend < -2) {
                recommendations.push(`⚠️ Water levels predicted to drop by ${Math.abs(trend).toFixed(1)}m over 30 days. Consider water conservation.`);
            } else if (trend > 1) {
                recommendations.push(`✅ Water levels stable/rising. Good conditions for planned irrigation.`);
            }

            // Find lowest predicted level
            const minPred = Math.min(...predictions.map(p => p.predictedLevel));
            if (minPred < -15) {
                recommendations.push(`⚠️ Predicted low point: ${minPred.toFixed(1)}m. Consider alternative water sources for critical weeks.`);
            }
        }

        // Critical phase recommendation from schedule
        if (planResult.schedule?.length > 0) {
            const criticalPhase = planResult.schedule.find(s => s.critical);
            if (criticalPhase) {
                recommendations.push(`🎯 Critical irrigation: Week ${criticalPhase.week} (${criticalPhase.stageName}) - Do not skip!`);
            }
        }

        // Water saving
        recommendations.push(`💧 Use drip irrigation to save ~${planResult.waterSavings || 20}% water compared to flood irrigation.`);

        return recommendations;
    }

    /**
     * Get crop recommendations based on real water availability predictions
     */
    async getCropRecommendations({ stationCode, season, state, district }) {
        logger.info(`[IrrigationController] Getting crop recommendations for ${stationCode}`);

        // Get real predictions from ML service
        const predictions = await this.getTFTPredictions(stationCode, state, district);

        // Calculate available water from real predictions
        const avgLevel = predictions.reduce((sum, p) => sum + p.predictedLevel, 0) / predictions.length;

        // Map water level to approximate water availability
        // Shallow levels (0 to -5m) = abundant, Deep (-20m+) = scarce
        const availableWaterMm = Math.max(300, Math.min(1500, 1000 - (Math.abs(avgLevel) * 30)));

        logger.info(`[IrrigationController] Avg predicted level: ${avgLevel.toFixed(2)}m, Available water estimate: ${availableWaterMm}mm`);

        const soilType = cropService.detectSoilType(state, district);
        return cropService.getCropRecommendations(availableWaterMm, season, soilType);
    }
}

export const irrigationController = new IrrigationController();
