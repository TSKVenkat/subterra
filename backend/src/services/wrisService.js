import axios from 'axios';
import { logger } from '../utils/logger.js';
import { cacheGet, cacheSet } from '../config/redis.js';
import { getFirestore } from '../config/firebase.js';

const BASE_URL = process.env.WRIS_API_BASE_URL || 'https://indiawris.gov.in/Dataset';

const ENDPOINTS = {
    groundwater: 'Ground Water Level',
    river: 'River Water Level',
    reservoir: 'Reservoir'
};

const DEFAULT_PAGE_SIZE = 50;

export class WRISService {
    constructor() {
        this.axiosInstance = axios.create({
            timeout: 30000,
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json'
            }
        });
    }

    /**
     * Fetch DWLR data from India-WRIS API
     * @param {string} source - groundwater, river, or reservoir
     * @param {string} state - State name
     * @param {string} district - District name
     * @param {number} days - Number of days to fetch
     */
    async fetchData(source, state, district, days = 30) {
        const cacheKey = `wris:${source}:${state}:${district}:${days}`;

        // Check cache first
        const cached = await cacheGet(cacheKey);
        if (cached) {
            logger.debug(`Cache hit for ${cacheKey}`);
            return cached;
        }

        try {
            const startDate = this.calculateStartDate(days);
            const endDate = this.formatDate(new Date());

            let allData = [];
            let page = 0;
            let hasMore = true;

            while (hasMore) {
                const params = {
                    stateName: state,
                    districtName: district,
                    startdate: startDate,
                    enddate: endDate,
                    page,
                    size: DEFAULT_PAGE_SIZE,
                    download: false,
                    agencyName: this.getAgencyName(source)
                };

                const url = `${BASE_URL}/${encodeURIComponent(ENDPOINTS[source])}`;
                logger.info(`Fetching ${source} data - Page ${page}: ${state}, ${district}`);

                const response = await this.axiosInstance.post(url, '{}', {
                    params,
                    headers: { 'Content-Length': '0' }
                });

                const data = response.data?.data || [];

                if (!Array.isArray(data) || data.length === 0) {
                    hasMore = false;
                    break;
                }

                const normalizedData = data.map(item => this.normalizeRecord(item, source));
                allData = allData.concat(normalizedData);

                if (data.length < DEFAULT_PAGE_SIZE) {
                    hasMore = false;
                } else {
                    page++;
                }
            }

            // Cache for 1 hour
            await cacheSet(cacheKey, allData, 3600);

            logger.info(`Fetched ${allData.length} records for ${source} - ${state}, ${district}`);
            return allData;

        } catch (error) {
            logger.error(`WRIS API error for ${source}:`, error.message);
            throw error;
        }
    }

    /**
     * Fetch and store data in Firestore
     */
    async fetchAndStore(state, district, days = 30) {
        const sources = ['groundwater', 'river', 'reservoir'];
        const results = {
            source: 'WRIS',
            inserted: 0,
            updated: 0,
            errors: 0,
            timestamp: new Date().toISOString()
        };

        for (const source of sources) {
            try {
                const data = await this.fetchData(source, state, district, days);
                const stored = await this.storeData(source, data);
                results.inserted += stored.inserted;
                results.updated += stored.updated;
            } catch (error) {
                results.errors++;
                logger.error(`Error fetching ${source}:`, error.message);
            }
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

        const batch = db.batch();
        let inserted = 0;
        let updated = 0;

        for (const record of data) {
            const docId = this.createUniqueKey(record);
            const docRef = db.collection('waterReadings').doc(docId);

            const existing = await docRef.get();
            if (existing.exists) {
                batch.update(docRef, { ...record, updatedAt: new Date() });
                updated++;
            } else {
                batch.set(docRef, { ...record, createdAt: new Date() });
                inserted++;
            }
        }

        await batch.commit();
        return { inserted, updated };
    }

    normalizeRecord(item, source) {
        return {
            stationCode: item['Station Code'] || item.stationCode,
            stationName: item['Station Name'] || item.stationName,
            latitude: parseFloat(item['Latitude'] || item.latitude),
            longitude: parseFloat(item['Longitude'] || item.longitude),
            state: item['State Name'] || item.state,
            district: item['District Name'] || item.district,
            tehsil: item['Tehsil Name'] || item.tehsil,
            block: item['Block Name'] || item.block,
            village: item['Village Name'] || item.village,
            wellType: item['Well Type'] || item.wellType,
            wellDepth: parseFloat(item['Well Depth'] || item.wellDepth) || null,
            aquiferType: item['Aquifer Type'] || item.aquiferType,
            agencyName: item['Agency Name'] || item.agencyName,
            level: parseFloat(item['Data Value'] || item.level),
            unit: item['Unit'] || 'm',
            dataTime: item['Data Time'] || item.dataTime,
            source: source.toUpperCase()
        };
    }

    createUniqueKey(record) {
        return `${record.stationCode}_${record.dataTime}`.replace(/[\/\s:]/g, '_');
    }

    calculateStartDate(days) {
        const date = new Date();
        date.setDate(date.getDate() - Math.min(days, 365));
        return this.formatDate(date);
    }

    formatDate(date) {
        return date.toISOString().split('T')[0];
    }

    getAgencyName(source) {
        const agencies = {
            groundwater: 'CGWB',
            river: 'CWC',
            reservoir: 'CWC'
        };
        return agencies[source] || 'CGWB';
    }
}
