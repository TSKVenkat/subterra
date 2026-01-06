import { WaterController } from '../controllers/waterController.js';
import { AlertController } from '../controllers/alertController.js';
import { ReportController } from '../controllers/reportController.js';
import { PolicyController } from '../controllers/policyController.js';
import { ResearchController } from '../controllers/researchController.js';
import { ScenarioController } from '../controllers/scenarioController.js';
import { irrigationController } from '../controllers/irrigationController.js';
import { WRISService } from '../services/wrisService.js';
import { NASAService } from '../services/nasaService.js';
import { GeminiService } from '../services/geminiService.js';
import { AnalyticsService } from '../services/analyticsService.js';
import { AuthService } from '../services/authService.js';
import { PolicyBriefService } from '../services/policyBriefService.js';
import { logger } from '../utils/logger.js';

const waterController = new WaterController();
const alertController = new AlertController();
const reportController = new ReportController();
const policyController = new PolicyController();
const researchController = new ResearchController();
const scenarioController = new ScenarioController();
const wrisService = new WRISService();
const nasaService = new NASAService();
const geminiService = new GeminiService();
const analyticsService = new AnalyticsService();
const authService = new AuthService();
const policyBriefService = new PolicyBriefService();

export const resolvers = {
    // ============ QUERIES ============

    // Stations
    stations: async ({ state, district, limit }) => {
        try {
            const result = await waterController.getStations({ state, district, limit });
            return result || [];
        } catch (error) {
            logger.error('Error fetching stations:', error);
            return [];
        }
    },

    stationById: async ({ id }) => {
        return await waterController.getStationById(id);
    },

    stationByCode: async ({ code }) => {
        return await waterController.getStationByCode(code);
    },

    // Readings
    readings: async ({ stationCode, days = 30 }) => {
        return await waterController.getReadings(stationCode, days);
    },

    latestReadings: async ({ state, district }) => {
        return await waterController.getLatestReadings(state, district);
    },

    // Predictions
    predictions: async ({ stationCode, horizon = 7 }) => {
        return await waterController.getPredictions(stationCode, horizon);
    },

    // AI Insights
    insight: async ({ stateCode, language = 'en' }) => {
        try {
            const data = await waterController.getStateData(stateCode);
            return await geminiService.generateInsight(stateCode, data, language);
        } catch (error) {
            logger.error('Error generating insight:', error);
            throw error;
        }
    },

    seasonalReport: async ({ stateCode, language = 'en' }) => {
        try {
            const data = await waterController.getStateData(stateCode);
            return await geminiService.generateSeasonalReport(stateCode, data, language);
        } catch (error) {
            logger.error('Error generating seasonal report:', error);
            throw error;
        }
    },

    policyRecommendations: async ({ stateCode, language = 'en' }) => {
        try {
            // For policy, we might want multi-state data if stateCode is 'NATIONAL'
            // But for now, let's stick to single state or aggregate
            const data = await waterController.getStateData(stateCode);
            return await geminiService.generatePolicyRecommendations(data, language);
        } catch (error) {
            logger.error('Error generating policy recommendations:', error);
            throw error;
        }
    },

    // Alerts
    alerts: async ({ userId }) => {
        return await alertController.getAlerts(userId);
    },

    // Reports
    reports: async ({ state, status, userId }) => {
        return await reportController.getReports(state, status, userId);
    },

    reportById: async ({ id }) => {
        return await reportController.getReportById(id);
    },

    // Weather
    weather: async ({ latitude, longitude, days = 7 }) => {
        return await nasaService.getWeatherData(latitude, longitude, days);
    },

    // User
    user: async ({ id }) => {
        return await waterController.getUser(id);
    },

    // Stats
    stateStats: async ({ stateCode }) => {
        return await waterController.getStateStats(stateCode);
    },

    // ============ POLICY MAKER QUERIES ============

    regionStats: async ({ level, code }) => {
        return await policyController.getRegionStats(level, code);
    },

    heatmapData: async ({ stateCode }) => {
        return await policyController.getHeatmapData(stateCode);
    },

    districtComparison: async ({ stateCode }) => {
        return await policyController.getDistrictComparison(stateCode);
    },

    bulkAlerts: async ({ regionCode, status = 'ACTIVE' }) => {
        return await alertController.getBulkAlerts(regionCode, status);
    },

    bulkAlertTracking: async ({ alertId }) => {
        return await alertController.getBulkAlertTracking(alertId);
    },

    // ============ RESEARCHER QUERIES ============

    // ============ RESEARCHER QUERIES ============

    dataset: async ({ states, districts, dateFrom, dateTo, limit }) => {
        const data = await researchController.getDataset({ states, districts, dateFrom, dateTo, limit });

        // Handle null/undefined/empty data
        if (!data || !Array.isArray(data) || data.length === 0) {
            return [];
        }

        // Map to WaterReading type
        return data.map(r => ({
            id: r.id || `${r.stationCode}_${Date.now()}`,
            stationCode: r.stationCode || '',
            stationName: r.stationName || '',
            level: r.level || 0,
            unit: r.unit || 'm',
            timestamp: r.timestamp instanceof Date ? r.timestamp.toISOString() : String(r.timestamp || ''),
            source: r.source || 'GROUNDWATER'
        }));
    },

    dataStats: async ({ states, dateFrom, dateTo }) => {
        return await researchController.getDataStats({ states, dateFrom, dateTo });
    },

    correlations: async ({ state }) => {
        const data = await researchController.getDataset({ states: state ? [state] : [], limit: 10000 });
        return analyticsService.calculateCorrelations(data);
    },

    anomalies: async ({ state, threshold = 2.5 }) => {
        const data = await researchController.getDataset({ states: state ? [state] : [], limit: 10000 });
        return analyticsService.detectAnomalies(data, threshold);
    },

    // ============ CROP PLANNER QUERIES ============

    crops: async () => {
        return irrigationController.getCrops();
    },

    cropById: async ({ id }) => {
        return irrigationController.getCropById(id);
    },

    soilTypes: async () => {
        return irrigationController.getSoilTypes();
    },

    detectSoilType: async ({ state, district }) => {
        return irrigationController.detectSoilType(state, district);
    },

    cropRecommendations: async ({ stationCode, season, state, district }) => {
        return await irrigationController.getCropRecommendations({ stationCode, season, state, district });
    },

    // ============ WATER BUDGET QUERIES ============
    waterBudget: async ({ stationCode, dailyUsageLiters, state, district }) => {
        const { waterBudgetService } = await import('../services/waterBudgetService.js');
        return await waterBudgetService.calculateBudget(stationCode, dailyUsageLiters, state, district);
    },

    // ============ COMMUNITY QUERIES ============
    nearbyWells: async ({ lat, lng, radiusKm, state, district }) => {
        const { communityService } = await import('../services/communityService.js');
        return await communityService.getNearbyWells(lat, lng, radiusKm, state, district);
    },

    collectiveUsage: async ({ stationCodes }) => {
        const { communityService } = await import('../services/communityService.js');
        return await communityService.getCollectiveUsage(stationCodes);
    },

    // ============ MUTATIONS ============

    // Alerts
    createAlert: async ({ userId, input }) => {
        return await alertController.createAlert(userId, input);
    },

    updateAlert: async ({ id, active }) => {
        return await alertController.updateAlert(id, { active });
    },

    deleteAlert: async ({ id }) => {
        return await alertController.deleteAlert(id);
    },

    // Reports
    submitReport: async ({ userId, input }) => {
        return await reportController.submitReport(userId, input);
    },

    updateReportStatus: async ({ id, status }) => {
        return await reportController.updateReportStatus(id, status);
    },

    // SMS
    subscribeToSMS: async ({ phoneNumber, state, district }) => {
        return await alertController.subscribeToSMS(phoneNumber, state, district);
    },

    unsubscribeFromSMS: async ({ phoneNumber }) => {
        return await alertController.unsubscribeFromSMS(phoneNumber);
    },

    // Readings by source
    readingsBySource: async ({ state, district, source, days = 30 }) => {
        try {
            const readings = await wrisService.fetchReadings(source, state, district, days);
            return readings.map(r => ({
                id: `${r.stationCode || r.stationName}_${new Date(r.timestamp).getTime()}`,
                stationCode: r.stationCode || r.stationName,
                stationName: r.stationName,
                level: r.level || r.dataValue || 0,
                unit: r.unit || 'm',
                timestamp: r.timestamp,
                source: source.toUpperCase()
            }));
        } catch (error) {
            logger.error(`Error fetching ${source} readings:`, error);
            return [];
        }
    },

    // Data sync
    syncWRISData: async ({ state, district, source = 'groundwater', days = 30 }) => {
        const result = await wrisService.fetchAndStoreToFirestore(source, state, district, days);
        return {
            source: source.toUpperCase(),
            inserted: result.inserted,
            updated: 0,
            errors: 0,
            timestamp: new Date().toISOString()
        };
    },

    syncNASAData: async ({ latitude, longitude, days = 30 }) => {
        return await nasaService.fetchAndStore(latitude, longitude, days);
    },

    // ============ POLICY MAKER MUTATIONS ============

    runScenario: async ({ input }) => {
        return await scenarioController.runScenario({
            regionCode: input.regionCode,
            interventions: input.interventions,
            horizonMonths: input.horizonMonths || 12
        });
    },

    createBulkAlert: async ({ userId, input }) => {
        return await alertController.createBulkAlert({
            regionCode: input.regionCode,
            level: input.level,
            title: input.title,
            message: input.message,
            createdBy: userId
        });
    },

    updateBulkAlertStatus: async ({ alertId, status }) => {
        return await alertController.updateBulkAlertStatus(alertId, status);
    },

    acknowledgeStationAlert: async ({ stationAlertId, userId }) => {
        return await alertController.acknowledgeStationAlert(stationAlertId, userId);
    },

    generatePolicyBrief: async ({ regionCode }) => {
        try {
            const result = await policyBriefService.generateBrief(regionCode);
            return result.pdf.toString('base64');
        } catch (error) {
            logger.error('Error generating policy brief:', error);
            throw error;
        }
    },

    policyAgentChat: async ({ message, context }) => {
        try {
            const parsedContext = context ? JSON.parse(context) : {};
            const result = await geminiService.chatWithPolicyAgent(message, parsedContext);
            return result;
        } catch (error) {
            logger.error('Policy agent chat error:', error);
            return {
                response: `Error: ${error.message}`,
                toolsCalled: [],
                error: true
            };
        }
    },

    // ============ RESEARCHER MUTATIONS ============

    generateAPIKey: async ({ userId }) => {
        const key = await authService.generateApiKey(userId);
        return {
            key,
            userId,
            role: 'RESEARCHER',
            dailyLimit: 1000,
            createdAt: new Date().toISOString()
        };
    },

    revokeAPIKey: async ({ apiKey, userId }) => {
        return await authService.revokeApiKey(apiKey, userId);
    },

    researchAgentChat: async ({ message, context }) => {
        try {
            const parsedContext = context ? JSON.parse(context) : {};
            const result = await geminiService.chatWithResearchAgent(message, parsedContext);
            return result;
        } catch (error) {
            logger.error('Research agent chat error:', error);
            return {
                response: `Error: ${error.message}`,
                toolsCalled: [],
                error: true
            };
        }
    },

    // ============ CROP PLANNER MUTATIONS ============

    generateIrrigationPlan: async ({ input }) => {
        return await irrigationController.generatePlan(input);
    },
};

