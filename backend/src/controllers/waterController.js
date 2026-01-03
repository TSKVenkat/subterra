import { getFirestore } from '../config/firebase.js';
import { cacheGet, cacheSet } from '../config/redis.js';
import { WRISService } from '../services/wrisService.js';
import { logger } from '../utils/logger.js';

const wrisService = new WRISService();

/**
 * Water Data Controller
 * Handles all water-related data operations
 */
export class WaterController {
    /**
     * Get stations with optional filters
     */
    async getStations({ state, district, limit = 100 }) {
        const cacheKey = `stations_v2:${state || 'all'}:${district || 'all'}:${limit}`;
        logger.debug(`getStations called: state=${state}, district=${district}, limit=${limit}`);

        const cached = await cacheGet(cacheKey);
        if (cached) {
            logger.debug(`Cache hit for ${cacheKey}: ${cached.length} stations`);
            return cached;
        }

        const db = getFirestore();
        logger.debug(`Firestore available: ${!!db}`);

        if (!db) {
            // Fallback: fetch directly from NWIC API
            logger.info('Fetching from NWIC API directly (no Firestore)');
            const stations = await wrisService.fetchStations(state || '', district || '', limit);
            logger.info(`Fetched ${stations.length} stations from NWIC`);
            if (stations.length > 0) {
                await cacheSet(cacheKey, stations, 3600);
            }
            return stations;
        }

        let query = db.collection('stations');

        if (state) query = query.where('state', '==', state);
        if (district) query = query.where('district', '==', district);

        logger.debug('Executing Firestore query...');
        const snapshot = await query.limit(limit).get();
        logger.info(`Firestore returned ${snapshot.docs.length} stations`);

        const stations = snapshot.docs.map(doc => {
            const data = doc.data();

            let lastUpdated = data.lastUpdated;
            if (lastUpdated && typeof lastUpdated.toDate === 'function') {
                lastUpdated = lastUpdated.toDate().toISOString();
            } else if (lastUpdated && lastUpdated._seconds) {
                lastUpdated = new Date(lastUpdated._seconds * 1000).toISOString();
            } else if (!lastUpdated) {
                lastUpdated = new Date().toISOString();
            }

            // Ensure all required fields exist for GraphQL schema
            return {
                ...data,
                id: doc.id,
                code: data.code || doc.id,
                name: data.name || 'Unknown Station',
                location: {
                    latitude: data.latitude || data.location?.latitude || 0,
                    longitude: data.longitude || data.location?.longitude || 0
                },
                state: data.state || 'Unknown',
                district: data.district || 'Unknown',
                wellType: data.wellType || data.well_type || null,
                wellDepth: data.wellDepth || data.depth_of_w || null,
                aquiferType: data.aquiferType || data.aquifer || null,
                currentLevel: data.currentLevel || null,
                lastUpdated: lastUpdated,
                source: 'DWLR'
            };
        });

        if (stations.length > 0) {
            await cacheSet(cacheKey, stations, 3600);
        }
        return stations;
    }

    /**
     * Get station by ID
     */
    async getStationById(id) {
        const db = getFirestore();
        if (!db) return null;

        const doc = await db.collection('stations').doc(id).get();
        if (!doc.exists) return null;
        const data = doc.data();
        let lastUpdated = data.lastUpdated;
        if (lastUpdated && typeof lastUpdated.toDate === 'function') {
            lastUpdated = lastUpdated.toDate().toISOString();
        } else if (lastUpdated && lastUpdated._seconds) {
            lastUpdated = new Date(lastUpdated._seconds * 1000).toISOString();
        } else if (!lastUpdated) {
            lastUpdated = new Date().toISOString();
        }
        return { id: doc.id, ...data, lastUpdated };
    }

    /**
     * Get station by code
     */
    async getStationByCode(code) {
        const db = getFirestore();
        if (!db) return null;

        const snapshot = await db.collection('stations')
            .where('code', '==', code)
            .limit(1)
            .get();

        if (snapshot.empty) return null;
        const doc = snapshot.docs[0];
        const data = doc.data();
        let lastUpdated = data.lastUpdated;
        if (lastUpdated && typeof lastUpdated.toDate === 'function') {
            lastUpdated = lastUpdated.toDate().toISOString();
        } else if (lastUpdated && lastUpdated._seconds) {
            lastUpdated = new Date(lastUpdated._seconds * 1000).toISOString();
        } else if (!lastUpdated) {
            lastUpdated = new Date().toISOString();
        }
        return { id: doc.id, ...data, lastUpdated };
    }

    /**
     * Get readings for a station - queries Firestore, falls back to live API
     */
    async getReadings(stationCode, days = 30) {
        const cacheKey = `readings:${stationCode}:${days}`;

        // Check cache first
        const cached = await cacheGet(cacheKey);
        if (cached && cached.length > 0) {
            logger.debug(`Cache hit for ${stationCode}`);
            return cached;
        }

        logger.info(`Fetching readings for station ${stationCode}, last ${days} days`);

        // Use the new Firestore-based method
        const readings = await wrisService.getReadingsWithFallback(stationCode, days);

        // Format for GraphQL response
        // Format for GraphQL response
        const formatted = readings.map(r => {
            let timestamp = r.timestamp;
            if (timestamp && typeof timestamp.toDate === 'function') {
                timestamp = timestamp.toDate().toISOString();
            } else if (timestamp && timestamp._seconds) {
                timestamp = new Date(timestamp._seconds * 1000).toISOString();
            } else {
                // Handle case where it might be a string or Date object already
                timestamp = new Date(timestamp || Date.now()).toISOString();
            }

            return {
                id: r.id || `${r.stationCode || r.stationName}_${new Date(timestamp).getTime()}`,
                stationCode: stationCode,
                stationName: r.stationName,
                level: r.level || r.dataValue,
                unit: r.unit || 'm',
                timestamp: timestamp,
                source: r.source || 'GROUNDWATER'
            };
        });

        logger.info(`Returning ${formatted.length} readings for ${stationCode}`);

        // Cache results
        if (formatted.length > 0) {
            await cacheSet(cacheKey, formatted, 1800);
        }

        return formatted;
    }

    /**
     * Get latest readings for state/district - FROM FIRESTORE with WRIS fallback
     */
    async getLatestReadings(state, district) {
        const cacheKey = `latest:${state}:${district || 'all'}`;

        const cached = await cacheGet(cacheKey);
        if (cached) return cached;

        let readings = [];

        const db = getFirestore();
        if (db) {
            try {
                let query = db.collection('readings')
                    .where('state', '==', state)
                    .orderBy('timestamp', 'desc')
                    .limit(100);

                if (district) {
                    query = db.collection('readings')
                        .where('state', '==', state)
                        .where('district', '==', district)
                        .orderBy('timestamp', 'desc')
                        .limit(100);
                }

                const snapshot = await query.get();
                readings = snapshot.docs.map(doc => {
                    const data = doc.data();

                    let timestamp = data.timestamp;
                    if (timestamp && typeof timestamp.toDate === 'function') {
                        timestamp = timestamp.toDate().toISOString();
                    } else if (timestamp && timestamp._seconds) {
                        timestamp = new Date(timestamp._seconds * 1000).toISOString();
                    } else {
                        timestamp = new Date(timestamp || Date.now()).toISOString();
                    }

                    return {
                        id: doc.id,
                        stationCode: data.stationCode,
                        stationName: data.stationName,
                        level: data.level,
                        unit: data.unit || 'm',
                        timestamp: timestamp,
                        source: data.source || 'GROUNDWATER',
                        latitude: data.latitude,
                        longitude: data.longitude
                    };
                });
            } catch (error) {
                logger.error('Firestore query error:', error.message);
            }
        }

        // Fallback: Fetch from WRIS API if Firestore has no data
        if (readings.length === 0) {
            logger.info(`No Firestore readings for ${state}/${district || 'all'}, fetching from WRIS...`);
            try {
                const wrisReadings = await wrisService.fetchReadings('groundwater', state, district || '', 7);
                readings = wrisReadings.map(r => ({
                    id: `${r.stationCode || r.stationName}_${new Date(r.timestamp).getTime()}`,
                    stationCode: r.stationCode || r.stationName,
                    stationName: r.stationName,
                    level: r.level || r.dataValue,
                    unit: 'm',
                    timestamp: r.timestamp instanceof Date ? r.timestamp.toISOString() : new Date(r.timestamp).toISOString(),
                    source: 'GROUNDWATER',
                    latitude: r.latitude,
                    longitude: r.longitude
                }));
                logger.info(`Fetched ${readings.length} readings from WRIS for ${state}/${district || 'all'}`);
            } catch (error) {
                logger.error('WRIS fallback failed:', error.message);
            }
        }

        if (readings.length > 0) {
            await cacheSet(cacheKey, readings, 900); // 15 min cache
        }

        logger.info(`getLatestReadings: ${readings.length} readings for ${state}/${district || 'all'}`);
        return readings;
    }

    /**
     * Get predictions for a station
     * Calls ML inference service for TFT model predictions
     */
    async getPredictions(stationCode, horizon = 7) {
        const cacheKey = `predictions:${stationCode}:${horizon}`;

        const cached = await cacheGet(cacheKey);
        if (cached) return cached;

        // Get historical readings for prediction input
        const readings = await this.getReadings(stationCode, 90);

        if (readings.length < 30) {
            logger.warn(`Not enough data for ${stationCode}: ${readings.length} readings`);
            return this.generateSimplePredictions(readings, horizon);
        }

        // Try ML inference service
        const mlServiceUrl = process.env.ML_INFERENCE_URL || 'http://localhost:8000';

        try {
            const historicalLevels = readings
                .slice(0, 90)
                .map(r => r.level)
                .reverse();

            const response = await fetch(`${mlServiceUrl}/predict`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    station_code: stationCode,
                    historical_levels: historicalLevels,
                    horizon: horizon
                })
            });

            if (response.ok) {
                const result = await response.json();
                const predictions = result.predictions.map(p => ({
                    stationCode,
                    date: p.date,
                    predictedLevel: p.predicted_level,
                    confidenceLow: p.confidence_low,
                    confidenceHigh: p.confidence_high,
                    keyFactors: result.key_factors || ['ML Model'],
                    modelVersion: result.model_version || 'TFT-v1'
                }));

                await cacheSet(cacheKey, predictions, 21600);
                logger.info(`ML predictions generated for ${stationCode}`);
                return predictions;
            } else {
                logger.warn(`ML service returned ${response.status}, using fallback`);
            }
        } catch (error) {
            logger.warn(`ML inference failed for ${stationCode}: ${error.message}`);
        }

        // Fallback to simple predictions if ML service unavailable
        const predictions = this.generateSimplePredictions(readings, horizon);
        await cacheSet(cacheKey, predictions, 21600);
        return predictions;
    }

    /**
     * Get state-level data for insights
     */
    async getStateData(stateCode) {
        const stations = await this.getStations({ state: stateCode });

        const criticalThreshold = -10; // meters below ground
        const criticalStations = stations.filter(s =>
            s.currentLevel && s.currentLevel < criticalThreshold
        );

        const levels = stations
            .filter(s => s.currentLevel)
            .map(s => s.currentLevel);

        const averageLevel = levels.length > 0
            ? levels.reduce((a, b) => a + b, 0) / levels.length
            : null;

        return {
            totalStations: stations.length,
            criticalStations: criticalStations.length,
            averageLevel,
            trend: this.calculateTrend(stations),
            rainfall: null // Will be fetched from NASA
        };
    }

    /**
     * Get state statistics
     */
    async getStateStats(stateCode) {
        const data = await this.getStateData(stateCode);
        return {
            stateCode,
            ...data,
            lastUpdated: new Date().toISOString()
        };
    }

    /**
     * Get user by ID
     */
    async getUser(id) {
        const db = getFirestore();
        if (!db) return null;

        const doc = await db.collection('users').doc(id).get();
        return doc.exists ? { id: doc.id, ...doc.data() } : null;
    }

    // Helper methods
    extractUniqueStations(data) {
        const stationMap = new Map();

        for (const record of data) {
            if (!stationMap.has(record.stationCode)) {
                stationMap.set(record.stationCode, {
                    id: record.stationCode,
                    code: record.stationCode,
                    name: record.stationName,
                    location: {
                        latitude: record.latitude,
                        longitude: record.longitude
                    },
                    state: record.state,
                    district: record.district,
                    tehsil: record.tehsil,
                    block: record.block,
                    village: record.village,
                    wellType: record.wellType,
                    wellDepth: record.wellDepth,
                    aquiferType: record.aquiferType,
                    agencyName: record.agencyName,
                    currentLevel: record.level,
                    lastUpdated: record.dataTime,
                    source: 'DWLR'
                });
            }
        }

        return Array.from(stationMap.values());
    }

    generateSimplePredictions(readings, horizon) {
        const levels = readings.slice(0, 30).map(r => r.level).reverse();

        if (levels.length < 2) return [];

        // Simple linear trend
        const avgChange = (levels[levels.length - 1] - levels[0]) / levels.length;
        const lastLevel = levels[levels.length - 1];
        const lastDate = new Date(readings[0].timestamp);

        const predictions = [];

        for (let i = 1; i <= horizon; i++) {
            const date = new Date(lastDate);
            date.setDate(date.getDate() + i);

            const predicted = lastLevel + (avgChange * i);
            const uncertainty = Math.abs(avgChange) * i * 0.5;

            predictions.push({
                stationCode: readings[0].stationCode,
                date: date.toISOString().split('T')[0],
                predictedLevel: Math.round(predicted * 100) / 100,
                confidenceLow: Math.round((predicted - uncertainty) * 100) / 100,
                confidenceHigh: Math.round((predicted + uncertainty) * 100) / 100,
                keyFactors: ['Historical trend', 'Seasonal pattern'],
                modelVersion: 'simple-linear-v1'
            });
        }

        return predictions;
    }

    calculateTrend(stations) {
        // Simplified trend calculation
        const recentLevels = stations
            .filter(s => s.currentLevel)
            .map(s => s.currentLevel);

        if (recentLevels.length < 2) return 'STABLE';

        const avg = recentLevels.reduce((a, b) => a + b, 0) / recentLevels.length;

        if (avg < -15) return 'DECLINING';
        if (avg < -10) return 'SLIGHTLY_DECLINING';
        if (avg > -5) return 'IMPROVING';
        return 'STABLE';
    }
}
