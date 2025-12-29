import axios from 'axios';
import { logger } from '../utils/logger.js';
import { cacheGet, cacheSet } from '../config/redis.js';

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
                'Content-Type': 'application/json',
                'Accept': 'application/json'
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

            // Fetch first page only (API rate limits on multiple requests)
            const pageSize = 100;
            const params = new URLSearchParams({
                stateName: state || '',
                districtName: district || '',
                startdate: startDate.toISOString().split('T')[0],
                enddate: endDate.toISOString().split('T')[0],
                page: '0',
                size: pageSize.toString(),
                download: 'false',
                agencyName: source === 'river' || source === 'reservoir' ? 'CWC' : 'CGWB'
            });

            const url = `${BASE_URL}/${encodeURIComponent(endpoint)}?${params}`;
            logger.info(`Fetching ${source} readings: ${state}/${district}`);

            const response = await this.axiosInstance.post(url, '{}', {
                headers: { 'Content-Length': '0' },
                timeout: 30000
            });

            logger.info(`India-WRIS: status=${response.data?.statusCode}, count=${response.data?.data?.length || 0}`);

            const data = response.data?.data || [];
            const readings = data.map(item => this.normalizeReading(item, source));

            logger.info(`Fetched ${readings.length} ${source} readings`);

            // Cache for 30 minutes
            if (readings.length > 0) {
                await cacheSet(cacheKey, readings, 1800);
            }

            return readings;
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
     * Get readings for a specific station
     */
    async getStationReadings(stationCode, days = 30) {
        // First try to find the station to get its state/district
        const allReadings = await this.fetchReadings('groundwater', '', '', days);
        return allReadings.filter(r => r.stationCode === stationCode);
    }

    /**
     * Sync readings to Firestore (optional)
     */
    async syncStationsToFirestore(state, district, limit = 50) {
        // Just return fetched data without Firestore sync for now
        const stations = await this.fetchStations(state, district, limit);
        return { inserted: stations.length };
    }
}

export default WRISService;
