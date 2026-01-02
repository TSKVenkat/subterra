import { getFirestore } from '../config/firebase.js';
import { cacheGet, cacheSet } from '../config/redis.js';
import { logger } from '../utils/logger.js';

/**
 * Research Controller
 * Handles researcher data access and export features
 */
export class ResearchController {
    /**
     * Get dataset with filters for research export
     */
    async getDataset({
        states = [],
        districts = [],
        dateFrom = null,
        dateTo = null,
        stationCodes = [],
        includeWeather = false,
        limit = 50000
    }) {
        const db = getFirestore();
        if (!db) {
            logger.warn('Firestore not available');
            return [];
        }

        let query = db.collection('readings');

        if (dateFrom) {
            query = query.where('timestamp', '>=', dateFrom);
        }
        if (dateTo) {
            query = query.where('timestamp', '<=', dateTo);
        }

        query = query.orderBy('timestamp', 'desc').limit(limit);
        const snapshot = await query.get();

        let readings = snapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
        }));

        if (states.length > 0) {
            readings = readings.filter(r => states.includes(r.state));
        }
        if (districts.length > 0) {
            readings = readings.filter(r => districts.includes(r.district));
        }
        if (stationCodes.length > 0) {
            readings = readings.filter(r => stationCodes.includes(r.stationCode));
        }

        logger.info(`Research export: ${readings.length} records`);
        return readings;
    }

    /**
     * Get dataset statistics without full data
     */
    async getDataStats(filters) {
        let data;
        try {
            data = await this.getDataset({ ...filters, limit: 100000 });
        } catch (error) {
            logger.warn('Error fetching dataset for stats:', error.message);
            data = [];
        }

        // Handle null/empty data
        if (!data || !Array.isArray(data)) {
            data = [];
        }

        const levels = data.map(d => d.level).filter(l => l != null);
        const stationSet = new Set(data.map(d => d.stationCode).filter(Boolean));
        const stateSet = new Set(data.map(d => d.state).filter(Boolean));

        const dates = data.map(d => new Date(d.timestamp)).filter(d => !isNaN(d));

        return {
            totalRecords: data.length,
            uniqueStations: stationSet.size,
            uniqueStates: stateSet.size,
            dateRange: {
                from: dates.length > 0 ? new Date(Math.min(...dates)).toISOString() : null,
                to: dates.length > 0 ? new Date(Math.max(...dates)).toISOString() : null
            },
            levelStats: {
                count: levels.length,
                mean: levels.length > 0 ? Math.round((levels.reduce((a, b) => a + b, 0) / levels.length) * 100) / 100 : null,
                min: levels.length > 0 ? Math.min(...levels) : null,
                max: levels.length > 0 ? Math.max(...levels) : null,
                std: levels.length > 0 ? Math.round(this.calculateStd(levels) * 100) / 100 : null
            }
        };
    }

    /**
     * Export data in CSV format
     */
    toCSV(data) {
        if (!data || data.length === 0) return '';

        const headers = [
            'station_code', 'station_name', 'state', 'district',
            'latitude', 'longitude', 'level', 'unit', 'timestamp', 'source'
        ];

        const rows = data.map(row => [
            row.stationCode || '',
            row.stationName || '',
            row.state || '',
            row.district || '',
            row.latitude || '',
            row.longitude || '',
            row.level != null ? row.level : '',
            row.unit || 'm',
            row.timestamp || '',
            row.source || 'GROUNDWATER'
        ].map(v => `"${String(v).replace(/"/g, '""')}"`).join(','));

        return [headers.join(','), ...rows].join('\n');
    }

    /**
     * Export data in JSON format
     */
    toJSON(data) {
        return JSON.stringify({
            meta: {
                source: 'SUBTERRA',
                exportedAt: new Date().toISOString(),
                recordCount: data.length
            },
            data: data
        }, null, 2);
    }

    /**
     * Calculate standard deviation
     */
    calculateStd(values) {
        const n = values.length;
        if (n === 0) return 0;
        const mean = values.reduce((a, b) => a + b, 0) / n;
        const squareDiffs = values.map(v => Math.pow(v - mean, 2));
        const avgSquareDiff = squareDiffs.reduce((a, b) => a + b, 0) / n;
        return Math.sqrt(avgSquareDiff);
    }
}

export const researchController = new ResearchController();
