import axios from 'axios';
import { logger } from '../utils/logger.js';
import { cacheGet, cacheSet } from '../config/redis.js';
import { getFirestore } from '../config/firebase.js';

/**
 * NWIC DWLR Service
 * 
 * Uses NWIC (National Water Informatics Centre) ArcGIS MapServer
 * Public API - No authentication required
 * Endpoint: https://gis.nwic.in/server/rest/services/SWIC/DWLR/MapServer
 */

const NWIC_BASE_URL = 'https://gis.nwic.in/server/rest/services/SWIC/DWLR/MapServer';

// Layer 0 contains DWLR station data
const STATIONS_LAYER = 0;

export class WRISService {
    constructor() {
        this.axiosInstance = axios.create({
            timeout: 60000,
            headers: {
                'Accept': 'application/json'
            }
        });
    }

    /**
     * Fetch all DWLR stations from NWIC MapServer
     * @param {string} state - Optional state filter
     * @param {string} district - Optional district filter
     * @param {number} limit - Max records to fetch (default 2000)
     */
    async fetchData(source = 'groundwater', state = '', district = '', days = 30) {
        const cacheKey = `nwic:stations:${state}:${district}`;

        // Check cache first
        const cached = await cacheGet(cacheKey);
        if (cached) {
            logger.debug(`Cache hit for ${cacheKey}`);
            return cached;
        }

        try {
            // Build where clause - use UPPER() for case-insensitive matching
            let whereClause = '1=1';
            if (state && state !== 'ALL') {
                // Case-insensitive state matching
                whereClause = `UPPER(state) LIKE '%${state.toUpperCase()}%'`;
                if (district && district !== 'ALL') {
                    // District names may have extra spaces, use LIKE for matching
                    whereClause += ` AND UPPER(district) LIKE '%${district.toUpperCase()}%'`;
                }
            }

            const url = `${NWIC_BASE_URL}/${STATIONS_LAYER}/query`;

            logger.info(`Fetching DWLR stations from NWIC: ${whereClause}`);

            let allData = [];
            let offset = 0;
            const batchSize = 1000;
            let hasMore = true;

            while (hasMore) {
                const params = {
                    where: whereClause,
                    outFields: '*',
                    f: 'json',
                    returnGeometry: true,
                    resultOffset: offset,
                    resultRecordCount: batchSize
                };

                const response = await this.axiosInstance.get(url, { params });

                if (response.data.error) {
                    logger.error('NWIC API error:', response.data.error);
                    throw new Error(response.data.error.message || 'NWIC API request failed');
                }

                const features = response.data.features || [];

                if (features.length === 0) {
                    hasMore = false;
                    break;
                }

                const normalizedData = features.map(f => this.normalizeRecord(f));
                allData = allData.concat(normalizedData);

                logger.debug(`Fetched ${features.length} stations (offset: ${offset})`);

                if (features.length < batchSize) {
                    hasMore = false;
                } else {
                    offset += batchSize;
                }

                // Safety limit
                if (allData.length >= 10000) {
                    hasMore = false;
                }
            }

            // Cache for 6 hours
            if (allData.length > 0) {
                await cacheSet(cacheKey, allData, 21600);
            }

            logger.info(`Fetched ${allData.length} DWLR stations from NWIC`);
            return allData;

        } catch (error) {
            logger.error('NWIC API error:', error.message);
            throw error;
        }
    }

    /**
     * Fetch and store data in Firestore
     */
    async fetchAndStore(state, district, days = 30) {
        const results = {
            source: 'NWIC',
            inserted: 0,
            updated: 0,
            errors: 0,
            timestamp: new Date().toISOString()
        };

        try {
            const data = await this.fetchData('groundwater', state, district, days);
            const stored = await this.storeStations(data);
            results.inserted = stored.inserted;
            results.updated = stored.updated;
        } catch (error) {
            results.errors++;
            logger.error(`Error fetching DWLR data:`, error.message);
        }

        return results;
    }

    /**
     * Store stations in Firestore
     */
    async storeStations(data) {
        const db = getFirestore();
        if (!db) {
            logger.warn('Firestore not available - skipping store');
            return { inserted: 0, updated: 0 };
        }

        let inserted = 0;
        let updated = 0;

        // Process in batches of 500 (Firestore limit)
        const batchSize = 500;
        for (let i = 0; i < data.length; i += batchSize) {
            const batch = db.batch();
            const chunk = data.slice(i, i + batchSize);

            for (const record of chunk) {
                const docId = record.stationCode.replace(/[\/\s:]/g, '_');
                const docRef = db.collection('stations').doc(docId);

                batch.set(docRef, {
                    ...record,
                    updatedAt: new Date()
                }, { merge: true });
                inserted++;
            }

            await batch.commit();
        }

        logger.info(`Stored ${inserted} stations in Firestore`);
        return { inserted, updated };
    }

    /**
     * Normalize NWIC ArcGIS feature to our schema
     */
    normalizeRecord(feature) {
        const attrs = feature.attributes || {};
        const geometry = feature.geometry || {};

        return {
            stationCode: attrs.code || `DWLR-${attrs.objectid}`,
            stationName: attrs.station_na || attrs.code || 'Unknown Station',
            latitude: geometry.y || attrs.latitude || 0,
            longitude: geometry.x || attrs.longitude || 0,
            state: (attrs.state || '').trim().toUpperCase(),
            district: (attrs.district || '').trim(),
            block: (attrs.block1 || '').trim(),
            wellType: attrs.well_type || 'Observation Well',
            wellDepth: parseFloat(attrs.depth_of_w) || null,
            sensorHeight: parseFloat(attrs.height_of) || null,
            aquiferType: attrs.aquifer || '',
            agencyName: attrs.agency || 'NWIC',
            funding: attrs.funding || '',
            // Default level - real-time data requires separate fetch
            level: null,
            unit: 'm',
            dataTime: new Date().toISOString(),
            source: 'DWLR'
        };
    }

    /**
     * Get list of unique states from data
     */
    async getStates() {
        const data = await this.fetchData();
        const states = [...new Set(data.map(d => d.state).filter(Boolean))];
        return states.sort();
    }

    /**
     * Get list of districts for a state
     */
    async getDistricts(state) {
        const data = await this.fetchData('groundwater', state);
        const districts = [...new Set(data.map(d => d.district).filter(Boolean))];
        return districts.sort();
    }

    createUniqueKey(record) {
        return `${record.stationCode}`.replace(/[\/\s:]/g, '_');
    }

    formatDate(date) {
        return date.toISOString().split('T')[0];
    }
}
