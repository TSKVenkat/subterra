import { WaterController } from '../controllers/waterController.js';
import { AlertController } from '../controllers/alertController.js';
import { ReportController } from '../controllers/reportController.js';
import { WRISService } from '../services/wrisService.js';
import { NASAService } from '../services/nasaService.js';
import { GeminiService } from '../services/geminiService.js';
import { logger } from '../utils/logger.js';

const waterController = new WaterController();
const alertController = new AlertController();
const reportController = new ReportController();
const wrisService = new WRISService();
const nasaService = new NASAService();
const geminiService = new GeminiService();

export const resolvers = {
    // ============ QUERIES ============

    // Stations
    stations: async ({ state, district, limit }) => {
        try {
            const result = await waterController.getStations({ state, district, limit });
            // Always return an array, never null
            return result || [];
        } catch (error) {
            logger.error('Error fetching stations:', error);
            // Return empty array on error rather than throwing for better UX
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

    // Alerts
    alerts: async ({ userId }) => {
        return await alertController.getAlerts(userId);
    },

    // Reports
    reports: async ({ state, status }) => {
        return await reportController.getReports(state, status);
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

    // Data sync - stores to Firestore
    syncWRISData: async ({ state, district, days = 30 }) => {
        const result = await wrisService.fetchAndStoreToFirestore('groundwater', state, district, days);
        return {
            source: 'WRIS',
            inserted: result.inserted,
            updated: 0,
            errors: 0,
            timestamp: new Date().toISOString()
        };
    },

    syncNASAData: async ({ latitude, longitude, days = 30 }) => {
        return await nasaService.fetchAndStore(latitude, longitude, days);
    },
};
