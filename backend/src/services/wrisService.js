import axios from 'axios';
import { logger } from '../utils/logger.js';
import { cacheGet, cacheSet } from '../config/redis.js';
import { getFirestore } from '../config/firebase.js';

/**
 * Water Level Data Service
 * 
 * Fetches REAL water level readings from India-WRIS Dataset API
 * API: https://indiawris.gov.in/Dataset/Ground Water Level
 */

const BASE_URL = 'https://indiawris.gov.in/Dataset';
const ENDPOINTS = {
    groundwater: 'Ground Water Level',
    river: 'River Water Level',
    reservoir: 'Reservoir'
};

const NWIC_STATIONS_URL = 'https://gis.nwic.in/server/rest/services/NWIC/Groundwater_Stations/MapServer/0/query';

export class WRISService {
    constructor() {
        this.axiosInstance = axios.create({
            timeout: 30000,
            headers: {
                'Accept': 'application/json',
                'sec-ch-ua-platform': '"Android"',
                'Referer': 'https://indiawris.gov.in/swagger-ui/index.html',
                'User-Agent': 'Mozilla/5.0 (Linux; Android 6.0; Nexus 5 Build/MRA58N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Mobile Safari/537.36',
                'sec-ch-ua': '"Chromium";v="142", "Google Chrome";v="142", "Not_A Brand";v="99"',
                'sec-ch-ua-mobile': '?1'
            }
        });
    }

    /**
     * Fetch actual water level READINGS (not just stations)
     * @param {string} source - groundwater, river, or reservoir
     * @param {string} state - State name
     * @param {string} district - District name
     * @param {number} days - Number of days of data (max 365)
     */
    async fetchReadings(source = 'groundwater', state, district, days = 30) {
        const cacheKey = `readings:${source}:${state}:${district}:${days}`;

        const cached = await cacheGet(cacheKey);
        if (cached) {
            logger.debug(`Cache hit: ${cacheKey}`);
            return cached;
        }

        try {
            const cappedDays = Math.min(days, 365);
            const startDate = new Date();
            startDate.setDate(startDate.getDate() - cappedDays);
            const endDate = new Date();

            const endpoint = ENDPOINTS[source] || ENDPOINTS.groundwater;
            const pageSize = 100;
            let page = 0;
            let hasMore = true;
            let allReadings = [];
            const MAX_PAGES = 20; // Safety limit (2000 records)

            logger.info(`Starting fetch for ${source} - ${state}/${district} (${days} days)`);

            while (hasMore && page <= MAX_PAGES) {
                const params = new URLSearchParams({
                    stateName: state || '',
                    districtName: district || '',
                    startdate: startDate.toISOString().split('T')[0],
                    enddate: endDate.toISOString().split('T')[0],
                    page: page.toString(),
                    size: '1000',
                    download: 'false',
                    agencyName: source === 'river' || source === 'reservoir' ? 'CWC' : 'CGWB'
                });

                // Use space encoding properly - endpoint already has spaces
                const encodedEndpoint = endpoint.replace(/ /g, '%20');
                const url = `${BASE_URL}/${encodedEndpoint}?${params}`;

                try {
                    // Send null body and no Content-Type to match curl
                    const response = await this.axiosInstance.post(url, null, {
                        timeout: 30000
                    });

                    const data = response.data?.data || [];
                    logger.info(`Page ${page} response: count=${data.length}, status=${response.data?.statusCode}`);

                    if (data.length === 0) {
                        hasMore = false;
                    } else {
                        const normalized = data.map(item => this.normalizeReading(item, source));
                        allReadings = allReadings.concat(normalized);

                        if (data.length < pageSize) {
                            hasMore = false;
                        } else {
                            page++;
                        }
                    }
                } catch (pageError) {
                    logger.error(`Error fetching page ${page}: ${pageError.message}`);
                    // If one page fails, we try to continue or break depending on severity
                    // For now, let's break to return what we have
                    hasMore = false;
                }
            }

            logger.info(`Fetched total ${allReadings.length} ${source} readings from ${page + 1} pages`);

            // Cache for 30 minutes
            if (allReadings.length > 0) {
                await cacheSet(cacheKey, allReadings, 1800);
            }

            return allReadings;
        } catch (error) {
            logger.error(`Fetch readings error: ${error.message}`);
            return [];
        }
    }

    /**
     * Normalize a reading record
     */
    normalizeReading(item, source) {
        return {
            stationCode: item.stationCode || null,
            stationName: item.stationName || item.reservoirName || 'Unknown',
            latitude: item.latitude || 0,
            longitude: item.longitude || 0,
            state: item.stateName || item.state || 'Unknown',
            district: item.districtName || item.district || 'Unknown',
            level: item.dataValue || 0,
            unit: item.unit || 'm',
            timestamp: item.dataTime ? new Date(item.dataTime) : new Date(),
            wellType: item.wellType || null,
            wellDepth: item.wellDepth || null,
            aquiferType: item.wellAquiferType || null,
            agency: item.agencyName || 'CGWB',
            source: source.toUpperCase()
        };
    }

    /**
     * Fetch stations only (metadata, no readings)
     */
    async fetchStations(state = '', district = '', limit = 100) {
        const cacheKey = `stations:${state || 'all'}:${district || 'all'}:${limit}`;

        const cached = await cacheGet(cacheKey);
        if (cached) return cached;

        try {
            let whereClause = '1=1';
            if (state && state !== 'ALL') {
                whereClause = `UPPER(state_name) LIKE '%${state.toUpperCase()}%'`;
                if (district && district !== 'ALL') {
                    whereClause += ` AND UPPER(district_name) LIKE '%${district.toUpperCase()}%'`;
                }
            }

            const params = {
                where: whereClause,
                outFields: 'station_id,station_code,station_name,lat,long,state_name,district_name,telemetry',
                f: 'json',
                returnGeometry: false,
                resultRecordCount: limit,
                outSR: 4326
            };

            const response = await this.axiosInstance.get(NWIC_STATIONS_URL, { params });
            const stations = (response.data.features || []).map(f => this.normalizeStation(f.attributes));

            await cacheSet(cacheKey, stations, 3600);
            return stations;
        } catch (error) {
            logger.error('Fetch stations error:', error.message);
            return [];
        }
    }

    /**
     * Normalize station record
     */
    normalizeStation(attrs) {
        return {
            id: String(attrs.station_id || attrs.station_code).replace(/\//g, '_'),
            code: String(attrs.station_code || attrs.station_id).replace(/\//g, '_'),
            name: attrs.station_name || 'Unknown Station',
            latitude: attrs.lat || 0,
            longitude: attrs.long || 0,
            state: attrs.state_name || 'Unknown',
            district: attrs.district_name || 'Unknown',
            telemetry: attrs.telemetry === 1,
            source: 'NWIC',
            location: {
                latitude: attrs.lat || 0,
                longitude: attrs.long || 0
            }
        };
    }

    /**
     * Lookup station metadata from NWIC (State/District)
     * This enables finding a station's location dynamically
     */
    async lookupStationMetadata(stationCode) {
        const cacheKey = `meta:${stationCode}`;
        const cached = await cacheGet(cacheKey);
        if (cached) return cached;

        try {
            const params = {
                where: `station_code='${stationCode}'`,
                outFields: 'station_code,station_name,state_name,district_name',
                f: 'json',
                returnGeometry: false,
                outSR: 4326
            };

            const response = await this.axiosInstance.get(NWIC_STATIONS_URL, { params });
            const features = response.data.features || [];

            if (features.length > 0) {
                const attrs = features[0].attributes;
                const meta = {
                    state: attrs.state_name,
                    district: attrs.district_name,
                    name: attrs.station_name
                };

                logger.info(`Discovered station ${stationCode} in ${meta.state}/${meta.district}`);
                await cacheSet(cacheKey, meta, 86400 * 7); // Cache for 7 days
                return meta;
            }
        } catch (error) {
            logger.error(`Metadata lookup failed for ${stationCode}: ${error.message}`);
        }
        return null;
    }

    /**
     * Get readings for a specific station
     * Uses lookup to find the station's district first
     */
    async getStationReadings(stationCode, days = 30) {
        // 1. Try to find where this station is
        const meta = await this.lookupStationMetadata(stationCode);

        if (meta) {
            // 2. If found, fetch readings for that district
            const allReadings = await this.fetchReadings('groundwater', meta.state, meta.district, days);

            // Log available codes to debug mismatch
            if (allReadings.length > 0) {
                const sampleCodes = allReadings.slice(0, 3).map(r => r.stationCode).join(', ');
                logger.debug(`Filtering for ${stationCode} in ${allReadings.length} readings. Samples: ${sampleCodes}`);
            }

            const filtered = allReadings.filter(r => r.stationCode === stationCode);
            logger.info(`Found ${filtered.length} readings for ${stationCode}`);
            return filtered;
        }

        // Fallback: Try fetching without location (might fail if API requires it)
        return [];
    }

    /**
     * Fetch readings from API and store in Firestore
     * @param {string} source - groundwater, river, or reservoir
     * @param {string} state - State name
     * @param {string} district - District name
     * @param {number} days - Number of days
     * @returns {Promise<{inserted: number}>}
     */
    async fetchAndStoreToFirestore(source = 'groundwater', state, district, days = 30) {
        const readings = await this.fetchReadings(source, state, district, days);

        if (readings.length === 0) {
            logger.warn(`No readings to store for ${state}/${district}`);
            return { inserted: 0, readings: [] };
        }

        const db = getFirestore();
        if (!db) {
            logger.error('Firestore not available');
            return { inserted: 0, readings };
        }

        const collectionRef = db.collection('readings');
        let batch = db.batch();
        let count = 0;
        let batchCount = 0;

        for (const reading of readings) {
            // Create unique ID: stationCode_timestamp
            const timestamp = reading.timestamp instanceof Date
                ? reading.timestamp.getTime()
                : new Date(reading.timestamp).getTime();

            // Sanitize station code to remove characters that break Firestore paths
            const sanitizedCode = (reading.stationCode || reading.stationName || 'unknown')
                .replace(/\//g, '_')  // Replace / with _
                .replace(/\s+/g, '_') // Replace spaces with _
                .replace(/[.#$\[\]]/g, '_'); // Replace other invalid chars

            const docId = `${sanitizedCode}_${timestamp}`;

            const docRef = collectionRef.doc(docId);
            batch.set(docRef, {
                ...reading,
                timestamp: reading.timestamp,
                createdAt: new Date()
            }, { merge: true });

            count++;
            batchCount++;

            // Firestore batch limit is 500
            if (batchCount >= 499) {
                await batch.commit();
                logger.info(`Committed batch of ${count} readings`);
                // Create a new batch for the next set of documents
                batch = db.batch();
                batchCount = 0;
            }
        }

        // Commit remaining documents in the last batch
        if (batchCount > 0) {
            await batch.commit();
            logger.info(`Committed final batch of ${batchCount} readings`);
        }

        // Extract and store unique stations
        const stationsMap = new Map();
        for (const reading of readings) {
            const sanitizedCode = (reading.stationCode || reading.stationName || 'unknown')
                .replace(/\//g, '_')
                .replace(/\s+/g, '_')
                .replace(/[.#$\[\]]/g, '_');

            if (!stationsMap.has(sanitizedCode)) {
                stationsMap.set(sanitizedCode, {
                    id: sanitizedCode,
                    code: sanitizedCode,
                    name: reading.stationName || sanitizedCode,
                    state: reading.state || state,
                    district: reading.district || district,
                    location: {
                        latitude: reading.latitude || 0,
                        longitude: reading.longitude || 0
                    },
                    wellType: reading.wellType || null,
                    wellDepth: reading.wellDepth || null,
                    aquiferType: reading.aquiferType || null,
                    currentLevel: reading.level || reading.dataValue,
                    lastUpdated: new Date(),
                    source: source.toUpperCase()
                });
            }
        }

        // Store stations
        const stationsRef = db.collection('stations');
        let stationsBatch = db.batch();
        let stationCount = 0;

        for (const [id, station] of stationsMap) {
            stationsBatch.set(stationsRef.doc(id), station, { merge: true });
            stationCount++;
            if (stationCount % 450 === 0) {
                await stationsBatch.commit();
                stationsBatch = db.batch();
            }
        }
        if (stationCount % 450 !== 0) {
            await stationsBatch.commit();
        }
        logger.info(`✅ Stored ${stationCount} stations for ${state}/${district}`);

        logger.info(`✅ Stored ${count} readings for ${state}/${district} in Firestore`);
        return { inserted: count, readings };
    }

    /**
     * Query readings from Firestore by station name (fuzzy match)
     * @param {string} stationName - Station name to search
     * @param {number} days - Days of history
     * @returns {Promise<Array>}
     */
    async getReadingsFromFirestore(stationName, days = 30) {
        const db = getFirestore();
        if (!db) {
            logger.error('Firestore not available');
            return [];
        }

        try {
            const sinceDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

            // Query by stationName
            const snapshot = await db.collection('readings')
                .where('stationName', '==', stationName)
                .where('timestamp', '>=', sinceDate)
                .orderBy('timestamp', 'desc')
                .limit(100)
                .get();

            const readings = [];
            snapshot.forEach(doc => {
                readings.push({ id: doc.id, ...doc.data() });
            });

            logger.info(`Firestore query for "${stationName}": ${readings.length} results`);
            return readings;
        } catch (error) {
            logger.error(`Firestore query error: ${error.message}`);
            return [];
        }
    }

    /**
     * Get station readings - tries Firestore first, then live API
     * @param {string} stationCode - Station code
     * @param {number} days - Days of history
     */
    async getReadingsWithFallback(stationCode, days = 30) {
        // 1. Lookup station metadata to get name
        const meta = await this.lookupStationMetadata(stationCode);

        if (!meta) {
            logger.warn(`Station ${stationCode} not found in NWIC`);
            return [];
        }

        const stationName = meta.name;

        // 2. Try Firestore first
        let readings = await this.getReadingsFromFirestore(stationName, days);

        if (readings.length > 0) {
            logger.info(`Found ${readings.length} readings in Firestore for ${stationName}`);
            return readings;
        }

        // 3. If Firestore is empty, fetch from API and store
        // 3. If Firestore is empty, fetch from API and store
        logger.info(`No Firestore data for ${stationName}, fetching from API...`);
        const result = await this.fetchAndStoreToFirestore('groundwater', meta.state, meta.district, days);

        // 4. Query Firestore again
        try {
            readings = await this.getReadingsFromFirestore(stationName, days);
        } catch (error) {
            logger.warn(`Firestore query failed after fetch (likely missing index): ${error.message}`);
            // Fallback to the data we just fetched
            if (result.readings) {
                logger.info(`Using ${result.readings.length} fetched readings as fallback`);
                // Filter for this specific station
                readings = result.readings.filter(r =>
                    r.stationCode === stationCode ||
                    r.stationName === stationName
                );
            }
        }

        return readings;
    }
}

export default WRISService;
