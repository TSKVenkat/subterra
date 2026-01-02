import { getFirestore } from '../config/firebase.js';
import { cacheGet, cacheSet } from '../config/redis.js';
import { WRISService } from '../services/wrisService.js';
import { logger } from '../utils/logger.js';

const wrisService = new WRISService();

// Known districts for each state (top 3 for faster fetches)
const STATE_DISTRICTS = {
    'Tamil Nadu': ['Chennai', 'Coimbatore', 'Madurai'],
    'Karnataka': ['Bangalore Urban', 'Mysore', 'Belgaum'],
    'Maharashtra': ['Pune', 'Mumbai', 'Nagpur'],
    'Andhra Pradesh': ['Visakhapatnam', 'Vijayawada', 'Guntur'],
    'Gujarat': ['Ahmedabad', 'Surat', 'Vadodara'],
    'Rajasthan': ['Jaipur', 'Udaipur', 'Jodhpur'],
    'Uttar Pradesh': ['Lucknow', 'Varanasi', 'Kanpur'],
    'Madhya Pradesh': ['Indore', 'Bhopal', 'Gwalior'],
    'West Bengal': ['Kolkata', 'Howrah', 'Durgapur'],
    'Kerala': ['Thiruvananthapuram', 'Kochi', 'Kozhikode'],
    'Telangana': ['Hyderabad', 'Warangal', 'Karimnagar'],
    'Odisha': ['Bhubaneswar', 'Cuttack', 'Baleshwar'],
};

/**
 * Policy Controller
 * Handles policy maker dashboard features
 */
export class PolicyController {
    /**
     * Get aggregated statistics for a region
     */
    async getRegionStats(level, code) {
        const cacheKey = `policy:stats:${level}:${code}`;
        const cached = await cacheGet(cacheKey);
        if (cached) {
            logger.debug(`Cache hit for ${cacheKey}`);
            return cached;
        }

        let stations = [];

        // Try Firestore first
        const db = getFirestore();
        if (db) {
            let query = db.collection('stations');
            if (level === 'state') {
                query = query.where('state', '==', code);
            } else if (level === 'district') {
                query = query.where('district', '==', code);
            } else if (level === 'block') {
                query = query.where('block', '==', code);
            }

            const snapshot = await query.get();
            stations = snapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data()
            }));
        }

        // Fallback: Fetch directly from WRIS API if Firestore has no data
        if (stations.length === 0 && level === 'state') {
            logger.info(`No Firestore data for ${code}, fetching from WRIS API...`);
            const districts = STATE_DISTRICTS[code] || [''];

            try {
                const stationMap = new Map();

                for (const district of districts) {
                    const readings = await wrisService.fetchReadings('groundwater', code, district, 30);

                    for (const r of readings) {
                        const stationCode = r.stationCode || r.stationName || 'unknown';
                        if (!stationMap.has(stationCode)) {
                            stationMap.set(stationCode, {
                                id: stationCode,
                                code: stationCode,
                                name: r.stationName,
                                state: code,
                                district: r.district || district || 'Unknown',
                                currentLevel: r.level || r.dataValue,
                                latitude: r.latitude,
                                longitude: r.longitude,
                                trend: 'STABLE'
                            });
                        }
                    }
                }

                stations = Array.from(stationMap.values());
                logger.info(`Fetched ${stations.length} stations from WRIS API for ${code}`);
            } catch (error) {
                logger.error(`WRIS API fetch failed for ${code}: ${error.message}`);
            }
        }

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

        let heatmapData = [];

        const db = getFirestore();
        if (db) {
            const snapshot = await db.collection('stations')
                .where('state', '==', stateCode)
                .get();

            heatmapData = snapshot.docs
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
        }

        // Fallback: Fetch from WRIS API if no data
        if (heatmapData.length === 0) {
            logger.info(`No heatmap data in Firestore for ${stateCode}, fetching from WRIS...`);
            const districts = STATE_DISTRICTS[stateCode] || [''];

            try {
                const stationMap = new Map();

                for (const district of districts) {
                    const readings = await wrisService.fetchReadings('groundwater', stateCode, district, 30);

                    for (const r of readings) {
                        const code = r.stationCode || r.stationName || 'unknown';
                        if (!stationMap.has(code) && r.latitude && r.longitude) {
                            stationMap.set(code, {
                                lat: r.latitude,
                                lng: r.longitude,
                                intensity: this.levelToIntensity(r.level || r.dataValue),
                                level: r.level || r.dataValue,
                                district: r.district || district || 'Unknown',
                                block: null,
                                stationCode: code
                            });
                        }
                    }
                }

                heatmapData = Array.from(stationMap.values());
                logger.info(`Fetched ${heatmapData.length} heatmap points from WRIS for ${stateCode}`);
            } catch (error) {
                logger.error(`WRIS heatmap fetch failed: ${error.message}`);
            }
        }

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

        const districtMap = new Map();

        const db = getFirestore();
        if (db) {
            const snapshot = await db.collection('stations')
                .where('state', '==', stateCode)
                .get();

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
        }

        // Fallback: Fetch from WRIS API if no data
        if (districtMap.size === 0) {
            logger.info(`No district data in Firestore for ${stateCode}, fetching from WRIS...`);
            const districts = STATE_DISTRICTS[stateCode] || [''];

            try {
                for (const district of districts) {
                    const readings = await wrisService.fetchReadings('groundwater', stateCode, district, 30);

                    for (const r of readings) {
                        const districtName = r.district || district || 'Unknown';
                        if (!districtMap.has(districtName)) {
                            districtMap.set(districtName, {
                                name: districtName,
                                stations: [],
                                levels: []
                            });
                        }
                        const entry = districtMap.get(districtName);
                        entry.stations.push({
                            code: r.stationCode || r.stationName,
                            currentLevel: r.level || r.dataValue,
                            trend: 'STABLE'
                        });
                        if (r.level != null) {
                            entry.levels.push(r.level);
                        }
                    }
                }

                logger.info(`Fetched ${districtMap.size} districts from WRIS for ${stateCode}`);
            } catch (error) {
                logger.error(`WRIS district fetch failed: ${error.message}`);
            }
        }

        const districtsList = Array.from(districtMap.values()).map(d => ({
            name: d.name,
            totalStations: d.stations.length,
            critical: d.stations.filter(s => s.currentLevel != null && s.currentLevel < -20).length,
            safe: d.stations.filter(s => s.currentLevel != null && s.currentLevel >= -5).length,
            avgLevel: d.levels.length > 0 ? d.levels.reduce((a, b) => a + b, 0) / d.levels.length : null,
            riskScore: this.calculateRiskScore(d.stations)
        }));

        districtsList.sort((a, b) => b.riskScore - a.riskScore);

        await cacheSet(cacheKey, districtsList, 3600);
        return districtsList;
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
