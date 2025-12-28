import axios from 'axios';
import { logger } from '../utils/logger.js';
import { cacheGet, cacheSet } from '../config/redis.js';
import { getFirestore } from '../config/firebase.js';

/**
 * NWIC Groundwater Service
 * 
 * Uses NWIC (National Water Informatics Centre) ArcGIS MapServer
 * Public API - No authentication required
 * 
 * NATIONWIDE ENDPOINT: https://gis.nwic.in/server/rest/services/NWIC/Groundwater_Stations/MapServer/0
 * Contains 82,473+ stations across all Indian states
 */

// Layer 0 = Groundwater_Station (82,473 stations nationwide)
const NWIC_STATIONS_URL = 'https://gis.nwic.in/server/rest/services/NWIC/Groundwater_Stations/MapServer/0/query';

export class WRISService {
    constructor() {
        this.axiosInstance = axios.create({
            timeout: 120000, // 2 min timeout for large fetches
            headers: {
                'Accept': 'application/json'
            }
        });
    }

    /**
     * Fetch all groundwater stations from NWIC MapServer
     * @param {string} source - Data source type
     * @param {string} state - Optional state filter
     * @param {string} district - Optional district filter
     * @param {number} days - Not used, kept for compatibility
     */
    async fetchData(source = 'groundwater', state = '', district = '', days = 30) {
        const cacheKey = `nwic:stations:${state}:${district}`;

        // Check cache first
        const cached = await cacheGet(cacheKey);
        if (cached) {
            logger.debug(`Cache hit for ${cacheKey}: ${Array.isArray(cached) ? cached.length : 0} stations`);
            return cached;
        }

        try {
            // Build where clause
            let whereClause = '1=1';
            if (state && state !== 'ALL' && state !== '') {
                whereClause = `UPPER(state_name) LIKE '%${state.toUpperCase()}%'`;
                if (district && district !== 'ALL' && district !== '') {
                    whereClause += ` AND UPPER(district_name) LIKE '%${district.toUpperCase()}%'`;
                }
            }

            logger.info(`Fetching groundwater stations from NWIC: ${whereClause}`);

            let allData = [];
            let offset = 0;
            const batchSize = 5000; // Fetch 5000 at a time
            let hasMore = true;

            while (hasMore) {
                const params = {
                    where: whereClause,
                    outFields: 'station_id,station_code,station_name,station_type,lat,long,agency_name,state_name,state_code,district_name,district_code,block_name,basin_name,sub_basin_name,telemetry',
                    f: 'json',
                    returnGeometry: false, // We already have lat/long
                    resultOffset: offset,
                    resultRecordCount: batchSize,
                    outSR: 4326 // WGS84
                };

                const response = await this.axiosInstance.get(NWIC_STATIONS_URL, { params });

                if (response.data.error) {
                    logger.error('NWIC API error:', response.data.error);
                    throw new Error(response.data.error.message || 'NWIC API request failed');
                }

                const features = response.data.features || [];
                const records = features.map(f => this.normalizeStationRecord(f.attributes));
                allData.push(...records);

                logger.info(`Fetched ${records.length} stations (offset: ${offset}, total: ${allData.length})`);

                if (records.length < batchSize) {
                    hasMore = false;
                } else {
                    offset += batchSize;
                    // Safety limit: max 100,000 records
                    if (offset >= 100000) {
                        logger.warn('Reached safety limit of 100,000 records');
                        hasMore = false;
                    }
                }
            }

            logger.info(`Total fetched: ${allData.length} groundwater stations from NWIC`);

            // Cache for 6 hours (station data doesn't change frequently)
            if (allData.length > 0) {
                await cacheSet(cacheKey, allData, 21600);
            }

            return allData;
        } catch (error) {
            logger.error('NWIC API error:', error.message);
            throw error;
        }
    }

    /**
     * Normalize NWIC station record to our schema
     */
    normalizeStationRecord(attrs) {
        return {
            stationId: attrs.station_id || null,
            stationCode: attrs.station_code || attrs.station_id,
            name: attrs.station_name || 'Unknown Station',
            stationType: attrs.station_type || 'GW',
            latitude: attrs.lat || 0,
            longitude: attrs.long || 0,
            state: attrs.state_name || 'Unknown',
            stateCode: attrs.state_code || null,
            district: attrs.district_name || 'Unknown',
            districtCode: attrs.district_code || null,
            block: attrs.block_name || null,
            basin: attrs.basin_name || null,
            subBasin: attrs.sub_basin_name || null,
            agencyName: attrs.agency_name || 'CGWB',
            telemetry: attrs.telemetry === 1,
            source: 'NWIC'
        };
    }

    /**
     * Sync data to Firestore
     */
    async syncToFirestore(state = '', district = '') {
        const db = getFirestore();

        // Fetch data from NWIC
        const data = await this.fetchData('groundwater', state, district, 30);

        if (!data || data.length === 0) {
            logger.warn('No data to sync');
            return { inserted: 0, updated: 0 };
        }

        if (!db) {
            logger.warn('Firestore not available - skipping store');
            return { inserted: data.length, updated: 0 };
        }

        logger.info(`Syncing ${data.length} stations to Firestore...`);

        let inserted = 0;
        const batchLimit = 500; // Firestore batch limit
        let currentBatch = db.batch();
        let currentBatchCount = 0;

        for (const station of data) {
            const rawId = station.stationCode || station.stationId;
            if (!rawId) continue;

            // Sanitize document ID - Firestore doesn't allow slashes in doc IDs
            const docId = String(rawId).replace(/\//g, '_').replace(/\\/g, '_');

            const docRef = db.collection('stations').doc(docId);

            currentBatch.set(docRef, {
                code: docId,
                name: station.name,
                location: {
                    latitude: station.latitude,
                    longitude: station.longitude
                },
                latitude: station.latitude,
                longitude: station.longitude,
                state: station.state,
                stateCode: station.stateCode,
                district: station.district,
                districtCode: station.districtCode,
                block: station.block,
                basin: station.basin,
                subBasin: station.subBasin,
                stationType: station.stationType,
                agencyName: station.agencyName,
                telemetry: station.telemetry,
                source: 'NWIC',
                lastUpdated: new Date().toISOString()
            }, { merge: true });

            inserted++;
            currentBatchCount++;

            // Commit batch every 500 docs and create new batch
            if (currentBatchCount >= batchLimit) {
                await currentBatch.commit();
                logger.info(`Committed batch of ${currentBatchCount} stations (${inserted} total)`);
                currentBatch = db.batch(); // Create NEW batch
                currentBatchCount = 0;
            }
        }

        // Commit remaining
        if (currentBatchCount > 0) {
            await currentBatch.commit();
            logger.info(`Committed final batch of ${currentBatchCount} stations`);
        }

        logger.info(`Stored ${inserted} stations in Firestore`);
        return { inserted, updated: 0 };
    }

    /**
     * Get unique states from fetched data
     */
    async getUniqueStates() {
        const cacheKey = 'nwic:unique:states';
        const cached = await cacheGet(cacheKey);
        if (cached) return cached;

        const params = {
            where: '1=1',
            outFields: 'state_name',
            f: 'json',
            returnDistinctValues: true,
            returnGeometry: false
        };

        const response = await this.axiosInstance.get(NWIC_STATIONS_URL, { params });
        const states = (response.data.features || [])
            .map(f => f.attributes.state_name)
            .filter(Boolean)
            .sort();

        await cacheSet(cacheKey, states, 86400); // Cache for 24 hours
        return states;
    }
}

export default WRISService;
