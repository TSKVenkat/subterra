import { cacheGet, cacheSet } from '../config/redis.js';
import { logger } from '../utils/logger.js';
import { WRISService } from '../services/wrisService.js';

const wrisService = new WRISService();

/**
 * Research Controller
 * Handles researcher data access and export features
 */
export class ResearchController {
    /**
     * Get dataset with filters for research export
     * REDIS-FIRST ARCHITECTURE:
     * 1. Check Redis cache for the requested state/district/date range
     * 2. If miss, fetch directly from WRIS API (live)
     * 3. Cache result and return
     * 4. Bypasses Firestore completely for speed and scale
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
        // Default to 7 days (matching existing cache keys)
        const days = 7;

        // Default districts for each state (matching cron job locations)
        const defaultDistricts = {
            'Karnataka': 'Bangalore Urban',
            'Maharashtra': 'Pune',
            'Tamil Nadu': 'Chennai',
            'Telangana': 'Hyderabad',
            'Gujarat': 'Ahmedabad',
            'Rajasthan': 'Jaipur',
            'Madhya Pradesh': 'Bhopal',
            'Uttar Pradesh': 'Lucknow',
            'West Bengal': 'Kolkata',
            'Kerala': 'Thiruvananthapuram',
            'Andhra Pradesh': 'Visakhapatnam',
            'Punjab': 'Ludhiana'
        };

        // We primarily support fetching by State for the Research Portal
        const state = states && states.length > 0 ? states[0] : null;
        let district = districts && districts.length > 0 ? districts[0] : '';

        // Use default district if not specified
        if (!district && state && defaultDistricts[state]) {
            district = defaultDistricts[state];
        }

        if (!state) {
            logger.warn('ResearchController: No state provided for dataset fetch');
            return [];
        }

        logger.info(`ResearchController: Fetching data for ${state}/${district} (${days} days)`);

        try {
            // Use wrisService.fetchReadings which has its own caching
            const readings = await wrisService.fetchReadings('groundwater', state, district, days);

            logger.info(`ResearchController: Got ${readings ? readings.length : 0} records from WRIS`);

            if (!readings || readings.length === 0) {
                return [];
            }

            return this.applyMemoryFilters(readings, stationCodes);

        } catch (error) {
            logger.error(`ResearchController: Error fetching data: ${error.message}`);
            return [];
        }
    }

    applyMemoryFilters(readings, stationCodes) {
        if (stationCodes && stationCodes.length > 0) {
            return readings.filter(r => stationCodes.includes(r.stationCode));
        }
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

        // DEBUG LOGGING
        if (data.length > 0) {
            logger.info(`[DEBUG] First record sample: ${JSON.stringify(data[0])}`);
            logger.info(`[DEBUG] Data length: ${data.length}`);
        }

        // Calculate Trend Data (Daily Averages)
        const trendMap = new Map();
        data.forEach(d => {
            if (d.timestamp && d.level != null) {
                const date = new Date(d.timestamp).toISOString().split('T')[0];
                if (!trendMap.has(date)) {
                    trendMap.set(date, { sum: 0, count: 0 });
                }
                const entry = trendMap.get(date);
                entry.sum += d.level;
                entry.count += 1;
            }
        });

        const trendData = Array.from(trendMap.entries())
            .map(([date, { sum, count }]) => ({
                date,
                level: Math.round((sum / count) * 100) / 100
            }))
            .sort((a, b) => new Date(a.date) - new Date(b.date));

        // Calculate District Stats
        const districtMap = new Map();
        data.forEach(d => {
            if (d.district && d.level != null) {
                if (!districtMap.has(d.district)) {
                    districtMap.set(d.district, { sum: 0, count: 0 });
                }
                const entry = districtMap.get(d.district);
                entry.sum += d.level;
                entry.count += 1;
            }
        });

        const districtStats = Array.from(districtMap.entries())
            .map(([district, { sum, count }]) => ({
                district,
                avgLevel: Math.round((sum / count) * 100) / 100,
                stationCount: count
            }))
            .sort((a, b) => a.avgLevel - b.avgLevel); // Sort by level ascending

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
            },
            trendData,
            districtStats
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
