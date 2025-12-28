import axios from 'axios';
import { logger } from '../utils/logger.js';
import { cacheGet, cacheSet } from '../config/redis.js';
import { getFirestore } from '../config/firebase.js';

/**
 * India-WRIS (Water Resources Information System) Service
 * 
 * Uses data.gov.in Open Government Data API for groundwater level data
 * API Documentation: https://data.gov.in/ogpl_apis
 */

// data.gov.in OGD Platform API
const OGD_BASE_URL = 'https://api.data.gov.in/resource';

// Resource IDs for different datasets on data.gov.in
const RESOURCE_IDS = {
    // Ground Water Level data resource
    groundwater: process.env.OGD_GROUNDWATER_RESOURCE_ID || 'aeb9da9f-f5d1-4948-b3ad-88d2edc8caca',
};

export class WRISService {
    constructor() {
        this.apiKey = process.env.DATA_GOV_API_KEY;

        if (!this.apiKey) {
            logger.warn('DATA_GOV_API_KEY not set - API calls may be rate limited');
        }

        this.axiosInstance = axios.create({
            timeout: 30000,
            headers: {
                'Accept': 'application/json'
            }
        });
    }

    /**
     * Fetch DWLR data from data.gov.in API
     * @param {string} source - groundwater, river, or reservoir
     * @param {string} state - State name (e.g., 'PUNJAB')
     * @param {string} district - District name or 'ALL'
     * @param {number} days - Number of days to fetch
     */
    async fetchData(source = 'groundwater', state = '', district = '', days = 30) {
        const cacheKey = `wris:${source}:${state}:${district}:${days}`;

        // Check cache first
        const cached = await cacheGet(cacheKey);
        if (cached) {
            logger.debug(`Cache hit for ${cacheKey}`);
            return cached;
        }

        try {
            const resourceId = RESOURCE_IDS[source] || RESOURCE_IDS.groundwater;

            // Build query parameters
            const params = {
                'api-key': this.apiKey || 'demo', // Use demo key if not provided
                format: 'json',
                limit: 500,
                offset: 0,
            };

            // Add state filter if provided
            if (state && state !== 'ALL') {
                params['filters[state_name]'] = state;
            }

            // Add district filter if provided
            if (district && district !== 'ALL') {
                params['filters[district_name]'] = district;
            }

            const url = `${OGD_BASE_URL}/${resourceId}`;
            logger.info(`Fetching ${source} data from data.gov.in for ${state || 'All States'}, ${district || 'All Districts'}`);

            let allData = [];
            let hasMore = true;
            let offset = 0;
            const limit = 500;

            while (hasMore) {
                params.offset = offset;
                params.limit = limit;

                const response = await this.axiosInstance.get(url, { params });

                if (response.data?.status !== 'ok') {
                    logger.error('API returned error:', response.data?.message);
                    throw new Error(response.data?.message || 'API request failed');
                }

                const records = response.data?.records || [];

                if (!Array.isArray(records) || records.length === 0) {
                    hasMore = false;
                    break;
                }

                const normalizedData = records.map(item => this.normalizeRecord(item, source));
                allData = allData.concat(normalizedData);

                logger.debug(`Fetched ${records.length} records (offset: ${offset})`);

                if (records.length < limit) {
                    hasMore = false;
                } else {
                    offset += limit;
                }

                // Limit total records to avoid overwhelming memory
                if (allData.length >= 2000) {
                    hasMore = false;
                }
            }

            // Cache for 1 hour
            if (allData.length > 0) {
                await cacheSet(cacheKey, allData, 3600);
            }

            logger.info(`Fetched ${allData.length} records for ${source} - ${state || 'All'}, ${district || 'All'}`);
            return allData;

        } catch (error) {
            if (error.response?.status === 403) {
                logger.error('API Key invalid or missing. Get one from data.gov.in');
            }
            logger.error(`data.gov.in API error for ${source}:`, error.message);
            throw error;
        }
    }

    /**
     * Fetch and store data in Firestore
     */
    async fetchAndStore(state, district, days = 30) {
        const results = {
            source: 'data.gov.in',
            inserted: 0,
            updated: 0,
            errors: 0,
            timestamp: new Date().toISOString()
        };

        try {
            const data = await this.fetchData('groundwater', state, district, days);
            const stored = await this.storeData('groundwater', data);
            results.inserted = stored.inserted;
            results.updated = stored.updated;
        } catch (error) {
            results.errors++;
            logger.error(`Error fetching groundwater:`, error.message);
        }

        return results;
    }

    /**
     * Store data in Firestore
     */
    async storeData(source, data) {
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
                const docId = this.createUniqueKey(record);
                const docRef = db.collection('waterReadings').doc(docId);

                batch.set(docRef, { ...record, updatedAt: new Date() }, { merge: true });
                inserted++;
            }

            await batch.commit();
        }

        return { inserted, updated };
    }

    /**
     * Normalize API response to our schema
     */
    normalizeRecord(item, source) {
        // Handle different field name formats from data.gov.in
        return {
            stationCode: item.station_code || item['Station Code'] || item.site_id || `ST-${Date.now()}`,
            stationName: item.station_name || item['Station Name'] || item.site_name || 'Unknown Station',
            latitude: parseFloat(item.latitude || item.Latitude || 0),
            longitude: parseFloat(item.longitude || item.Longitude || 0),
            state: (item.state_name || item['State Name'] || item.state || '').toUpperCase(),
            district: item.district_name || item['District Name'] || item.district || '',
            tehsil: item.tehsil_name || item['Tehsil Name'] || '',
            block: item.block_name || item['Block Name'] || '',
            village: item.village_name || item['Village Name'] || '',
            wellType: item.well_type || item['Well Type'] || 'Observation Well',
            wellDepth: parseFloat(item.well_depth || item['Well Depth']) || null,
            aquiferType: item.aquifer_type || item['Aquifer Type'] || '',
            agencyName: item.agency_name || item['Agency Name'] || 'CGWB',
            level: parseFloat(item.water_level || item['Data Value'] || item.value || 0),
            unit: item.unit || 'm',
            dataTime: item.date || item['Data Time'] || item.observation_date || new Date().toISOString(),
            source: 'DWLR'
        };
    }

    createUniqueKey(record) {
        const date = record.dataTime?.split('T')[0] || new Date().toISOString().split('T')[0];
        return `${record.stationCode}_${date}`.replace(/[\/\s:]/g, '_');
    }

    calculateStartDate(days) {
        const date = new Date();
        date.setDate(date.getDate() - Math.min(days, 365));
        return this.formatDate(date);
    }

    formatDate(date) {
        return date.toISOString().split('T')[0];
    }
}
