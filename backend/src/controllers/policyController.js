import { getFirestore } from '../config/firebase.js';
import { cacheGet, cacheSet } from '../config/redis.js';
import { logger } from '../utils/logger.js';

/**
 * Policy Controller
 * Handles policy maker dashboard features
 */
export class PolicyController {
    /**
     * Get aggregated statistics for a region
     * @param {string} level - 'state' | 'district' | 'block'
     * @param {string} code - Region code (e.g., 'Karnataka')
     */
    async getRegionStats(level, code) {
        const cacheKey = `policy:stats:${level}:${code}`;
        const cached = await cacheGet(cacheKey);
        if (cached) {
            logger.debug(`Cache hit for ${cacheKey}`);
            return cached;
        }

        const db = getFirestore();
        if (!db) {
            logger.warn('Firestore not available');
            return this.getEmptyStats();
        }

        let query = db.collection('stations');
        if (level === 'state') {
            query = query.where('state', '==', code);
        } else if (level === 'district') {
            query = query.where('district', '==', code);
        } else if (level === 'block') {
            query = query.where('block', '==', code);
        }

        const snapshot = await query.get();
        const stations = snapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
        }));

        const levels = stations
            .filter(s => s.currentLevel != null)
            .map(s => s.currentLevel);

        const stats = {
            total: stations.length,
            critical: stations.filter(s => s.currentLevel != null && s.currentLevel < -20).length,
            overExploited: stations.filter(s => s.currentLevel != null && s.currentLevel < -15 && s.currentLevel >= -20).length,
            semiCritical: stations.filter(s => s.currentLevel != null && s.currentLevel < -10 && s.currentLevel >= -15).length,
            safe: stations.filter(s => s.currentLevel != null && s.currentLevel >= -5).length,
            avgLevel: levels.length > 0 ? levels.reduce((a, b) => a + b, 0) / levels.length : null,
            minLevel: levels.length > 0 ? Math.min(...levels) : null,
            maxLevel: levels.length > 0 ? Math.max(...levels) : null,
            trend: this.calculateTrend(stations),
            riskScore: this.calculateRiskScore(stations),
            lastUpdated: new Date().toISOString()
        };

        await cacheSet(cacheKey, stats, 3600);
        logger.info(`Computed stats for ${level}:${code} - ${stats.total} stations`);
        return stats;
    }

    /**
     * Get heatmap data for visualization
     */
    async getHeatmapData(stateCode) {
        const cacheKey = `policy:heatmap:${stateCode}`;
        const cached = await cacheGet(cacheKey);
        if (cached) return cached;

        const db = getFirestore();
        if (!db) return [];

        const snapshot = await db.collection('stations')
            .where('state', '==', stateCode)
            .get();

        const heatmapData = snapshot.docs
            .map(doc => {
                const data = doc.data();
                if (!data.latitude || !data.longitude) return null;
                return {
                    lat: data.latitude,
                    lng: data.longitude,
                    intensity: this.levelToIntensity(data.currentLevel),
                    level: data.currentLevel,
                    district: data.district || 'Unknown',
                    block: data.block || null,
                    stationCode: data.code || doc.id
                };
            })
            .filter(Boolean);

        await cacheSet(cacheKey, heatmapData, 1800);
        return heatmapData;
    }

    /**
     * Get district comparison for a state
     */
    async getDistrictComparison(stateCode) {
        const cacheKey = `policy:districts:${stateCode}`;
        const cached = await cacheGet(cacheKey);
        if (cached) return cached;

        const db = getFirestore();
        if (!db) return [];

        const snapshot = await db.collection('stations')
            .where('state', '==', stateCode)
            .get();

        const districtMap = new Map();
        snapshot.docs.forEach(doc => {
            const data = doc.data();
            const district = data.district || 'Unknown';

            if (!districtMap.has(district)) {
                districtMap.set(district, {
                    name: district,
                    stations: [],
                    levels: []
                });
            }

            const entry = districtMap.get(district);
            entry.stations.push(data);
            if (data.currentLevel != null) {
                entry.levels.push(data.currentLevel);
            }
        });

        const districts = Array.from(districtMap.values()).map(d => ({
            name: d.name,
            totalStations: d.stations.length,
            critical: d.stations.filter(s => s.currentLevel != null && s.currentLevel < -20).length,
            safe: d.stations.filter(s => s.currentLevel != null && s.currentLevel >= -5).length,
            avgLevel: d.levels.length > 0 ? d.levels.reduce((a, b) => a + b, 0) / d.levels.length : null,
            riskScore: this.calculateRiskScore(d.stations)
        }));

        districts.sort((a, b) => b.riskScore - a.riskScore);

        await cacheSet(cacheKey, districts, 3600);
        return districts;
    }

    /**
     * Convert water level to risk intensity (0-1)
     */
    levelToIntensity(level) {
        if (level == null) return 0.5;
        if (level < -20) return 1.0;    // Critical
        if (level < -15) return 0.8;    // Severe
        if (level < -10) return 0.6;    // Moderate
        if (level < -5) return 0.4;     // Low
        return 0.2;                      // Safe
    }

    /**
     * Calculate overall risk score (0-100)
     */
    calculateRiskScore(stations) {
        if (stations.length === 0) return 0;

        const weights = {
            critical: 4,
            overExploited: 3,
            semiCritical: 2,
            declining: 1
        };

        let score = 0;
        stations.forEach(s => {
            if (s.currentLevel != null) {
                if (s.currentLevel < -20) score += weights.critical;
                else if (s.currentLevel < -15) score += weights.overExploited;
                else if (s.currentLevel < -10) score += weights.semiCritical;
            }
            if (s.trend === 'DECLINING') score += weights.declining;
        });

        return Math.min(100, Math.round((score / stations.length) * 25));
    }

    /**
     * Calculate trend from station data
     */
    calculateTrend(stations) {
        const declining = stations.filter(s => s.trend === 'DECLINING').length;
        const improving = stations.filter(s => s.trend === 'IMPROVING').length;

        if (declining > improving * 2) return 'DECLINING';
        if (improving > declining * 2) return 'IMPROVING';
        return 'STABLE';
    }

    getEmptyStats() {
        return {
            total: 0,
            critical: 0,
            overExploited: 0,
            semiCritical: 0,
            safe: 0,
            avgLevel: null,
            minLevel: null,
            maxLevel: null,
            trend: 'UNKNOWN',
            riskScore: 0,
            lastUpdated: new Date().toISOString()
        };
    }
}

export const policyController = new PolicyController();
