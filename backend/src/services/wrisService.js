import axios from 'axios';
import { logger } from '../utils/logger.js';
import { cacheGet, cacheSet } from '../config/redis.js';
import { getFirestore } from '../config/firebase.js';

/**
 * NWIC Groundwater Service - Simplified for Location-Based Fetching
 * 
 * Uses NWIC (National Water Informatics Centre) ArcGIS MapServer
 * Public API - No authentication required
 * 
 * Fetches stations NEAR the user's location (not all 82k!)
 */

const NWIC_STATIONS_URL = 'https://gis.nwic.in/server/rest/services/NWIC/Groundwater_Stations/MapServer/0/query';

export class WRISService {
    constructor() {
        this.axiosInstance = axios.create({
            timeout: 30000,
            headers: {
                'Accept': 'application/json'
            }
        });
    }

    /**
     * Fetch stations by state/district (limited, sensible amounts)
     * @param {string} state - State name to filter
     * @param {string} district - Optional district filter
     * @param {number} limit - Max stations to fetch (default 100)
     */
    async fetchStations(state = '', district = '', limit = 100) {
        const cacheKey = `stations:${state || 'all'}:${district || 'all'}:${limit}`;

        const cached = await cacheGet(cacheKey);
        if (cached) {
            logger.debug(`Cache hit: ${cacheKey}`);
            return cached;
        }

        try {
            let whereClause = '1=1';
            if (state && state !== 'ALL') {
                whereClause = `UPPER(state_name) LIKE '%${state.toUpperCase()}%'`;
                if (district && district !== 'ALL') {
                    whereClause += ` AND UPPER(district_name) LIKE '%${district.toUpperCase()}%'`;
                }
            }

            logger.info(`Fetching stations: ${whereClause} (limit: ${limit})`);

            const params = {
                where: whereClause,
                outFields: 'station_id,station_code,station_name,station_type,lat,long,agency_name,state_name,district_name,block_name,basin_name,telemetry',
                f: 'json',
                returnGeometry: false,
                resultRecordCount: limit,
                outSR: 4326
            };

            const response = await this.axiosInstance.get(NWIC_STATIONS_URL, { params });

            if (response.data.error) {
                throw new Error(response.data.error.message);
            }

            const stations = (response.data.features || []).map(f => this.normalizeStation(f.attributes));

            logger.info(`Fetched ${stations.length} stations`);

            // Cache for 1 hour
            await cacheSet(cacheKey, stations, 3600);
            return stations;
        } catch (error) {
            logger.error('Fetch stations error:', error.message);
            return [];
        }
    }

    /**
     * Fetch stations near a location (lat/lng)
     * @param {number} lat - Latitude
     * @param {number} lng - Longitude  
     * @param {number} radiusKm - Search radius in km (default 50)
     * @param {number} limit - Max results (default 20)
     */
    async fetchNearbyStations(lat, lng, radiusKm = 50, limit = 20) {
        const cacheKey = `nearby:${lat.toFixed(2)}:${lng.toFixed(2)}:${radiusKm}`;

        const cached = await cacheGet(cacheKey);
        if (cached) return cached;

        try {
            // Convert radius to degrees (approximate)
            const radiusDeg = radiusKm / 111; // ~111km per degree

            const whereClause = `lat >= ${lat - radiusDeg} AND lat <= ${lat + radiusDeg} AND long >= ${lng - radiusDeg} AND long <= ${lng + radiusDeg}`;

            const params = {
                where: whereClause,
                outFields: 'station_id,station_code,station_name,lat,long,state_name,district_name,block_name,telemetry',
                f: 'json',
                returnGeometry: false,
                resultRecordCount: limit,
                outSR: 4326
            };

            const response = await this.axiosInstance.get(NWIC_STATIONS_URL, { params });
            const stations = (response.data.features || []).map(f => this.normalizeStation(f.attributes));

            // Sort by distance and take closest
            stations.sort((a, b) => {
                const distA = Math.sqrt(Math.pow(a.latitude - lat, 2) + Math.pow(a.longitude - lng, 2));
                const distB = Math.sqrt(Math.pow(b.latitude - lat, 2) + Math.pow(b.longitude - lng, 2));
                return distA - distB;
            });

            await cacheSet(cacheKey, stations, 1800); // 30 min cache
            return stations.slice(0, limit);
        } catch (error) {
            logger.error('Nearby stations error:', error.message);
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
            stationType: attrs.station_type || 'GW',
            latitude: attrs.lat || 0,
            longitude: attrs.long || 0,
            state: attrs.state_name || 'Unknown',
            district: attrs.district_name || 'Unknown',
            block: attrs.block_name || null,
            basin: attrs.basin_name || null,
            agencyName: attrs.agency_name || 'CGWB',
            telemetry: attrs.telemetry === 1,
            source: 'NWIC',
            location: {
                latitude: attrs.lat || 0,
                longitude: attrs.long || 0
            }
        };
    }

    /**
     * Sync a small batch of stations to Firestore (for user's area)
     */
    async syncStationsToFirestore(state, district, limit = 50) {
        const db = getFirestore();
        if (!db) {
            logger.warn('Firestore not available');
            return { inserted: 0 };
        }

        const stations = await this.fetchStations(state, district, limit);
        if (stations.length === 0) return { inserted: 0 };

        const batch = db.batch();

        for (const station of stations) {
            const docRef = db.collection('stations').doc(station.id);
            batch.set(docRef, {
                ...station,
                lastUpdated: new Date().toISOString()
            }, { merge: true });
        }

        await batch.commit();
        logger.info(`Synced ${stations.length} stations to Firestore`);
        return { inserted: stations.length };
    }

    /**
     * Get list of available states
     */
    async getAvailableStates() {
        const cacheKey = 'available_states';
        const cached = await cacheGet(cacheKey);
        if (cached) return cached;

        try {
            const params = {
                where: '1=1',
                outFields: 'state_name',
                f: 'json',
                returnDistinctValues: true,
                returnGeometry: false
            };

            const response = await this.axiosInstance.get(NWIC_STATIONS_URL, { params });
            const states = [...new Set((response.data.features || [])
                .map(f => f.attributes.state_name)
                .filter(Boolean))]
                .sort();

            await cacheSet(cacheKey, states, 86400); // 24h cache
            return states;
        } catch (error) {
            logger.error('Get states error:', error.message);
            return [];
        }
    }
}

export default WRISService;
