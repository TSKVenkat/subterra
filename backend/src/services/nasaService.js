import axios from 'axios';
import { logger } from '../utils/logger.js';
import { cacheGet, cacheSet } from '../config/redis.js';

const BASE_URL = process.env.NASA_API_BASE_URL || 'https://power.larc.nasa.gov/api/temporal/daily/point';

/**
 * NASA POWER API Service
 * Fetches real weather/climate data for groundwater analysis
 * Parameters: PRECTOT (precipitation), T2M (temperature), RH2M (humidity)
 */
export class NASAService {
    constructor() {
        this.axiosInstance = axios.create({
            timeout: 60000, // NASA API can be slow
            headers: {
                'Accept': 'application/json'
            }
        });
    }

    /**
     * Fetch weather data from NASA POWER API
     * @param {number} latitude - Location latitude
     * @param {number} longitude - Location longitude
     * @param {number} days - Number of days to fetch (max 365)
     */
    async getWeatherData(latitude, longitude, days = 30) {
        const cacheKey = `nasa:${latitude}:${longitude}:${days}`;

        const cached = await cacheGet(cacheKey);
        if (cached) {
            logger.debug(`Cache hit for NASA data: ${cacheKey}`);
            return cached;
        }

        try {
            const endDate = new Date();
            const startDate = new Date();
            startDate.setDate(startDate.getDate() - Math.min(days, 365));

            const params = {
                parameters: 'PRECTOTCORR,T2M,RH2M,WS2M',
                community: 'AG', // Agriculture community
                longitude: longitude.toFixed(4),
                latitude: latitude.toFixed(4),
                start: this.formatDate(startDate),
                end: this.formatDate(endDate),
                format: 'JSON'
            };

            logger.info(`Fetching NASA POWER data for (${latitude}, ${longitude})`);

            const response = await this.axiosInstance.get(BASE_URL, { params });

            if (!response.data?.properties?.parameter) {
                throw new Error('Invalid NASA API response structure');
            }

            const rawData = response.data.properties.parameter;
            const weatherData = this.parseWeatherData(rawData, latitude, longitude);

            // Cache for 6 hours (NASA data updates daily)
            await cacheSet(cacheKey, weatherData, 21600);

            logger.info(`Fetched ${weatherData.length} days of NASA weather data`);
            return weatherData;

        } catch (error) {
            logger.error('NASA POWER API error:', error.message);
            throw error;
        }
    }

    /**
     * Fetch and store weather data
     */
    async fetchAndStore(latitude, longitude, days = 30) {
        const results = {
            source: 'NASA',
            inserted: 0,
            updated: 0,
            errors: 0,
            timestamp: new Date().toISOString()
        };

        try {
            const data = await this.getWeatherData(latitude, longitude, days);
            results.inserted = data.length;
        } catch (error) {
            results.errors = 1;
            logger.error('NASA fetch error:', error.message);
        }

        return results;
    }

    /**
     * Parse NASA API response into structured format
     */
    parseWeatherData(rawData, latitude, longitude) {
        const dates = Object.keys(rawData.PRECTOTCORR || {});

        return dates.map(date => ({
            date: this.parseNASADate(date),
            precipitation: rawData.PRECTOTCORR?.[date] ?? null, // mm/day
            temperature: rawData.T2M?.[date] ?? null, // °C
            humidity: rawData.RH2M?.[date] ?? null, // %
            windSpeed: rawData.WS2M?.[date] ?? null, // m/s
            latitude,
            longitude
        })).filter(item =>
            // Filter out invalid values (-999 means no data)
            item.precipitation !== -999 &&
            item.temperature !== -999
        );
    }

    /**
     * Get average weather stats for a region
     */
    async getRegionStats(latitude, longitude, days = 30) {
        const data = await this.getWeatherData(latitude, longitude, days);

        if (data.length === 0) {
            return null;
        }

        const avg = (arr) => arr.reduce((a, b) => a + b, 0) / arr.length;

        return {
            avgPrecipitation: avg(data.map(d => d.precipitation).filter(v => v !== null)),
            avgTemperature: avg(data.map(d => d.temperature).filter(v => v !== null)),
            avgHumidity: avg(data.map(d => d.humidity).filter(v => v !== null)),
            totalPrecipitation: data.reduce((sum, d) => sum + (d.precipitation || 0), 0),
            dataPoints: data.length,
            period: {
                start: data[0].date,
                end: data[data.length - 1].date
            }
        };
    }

    /**
     * Get rainfall data for TFT model covariates
     */
    async getRainfallForPrediction(latitude, longitude, days = 90) {
        const data = await this.getWeatherData(latitude, longitude, days);

        return data.map(d => ({
            date: d.date,
            rainfall: d.precipitation,
            temp: d.temperature,
            humidity: d.humidity
        }));
    }

    formatDate(date) {
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        return `${year}${month}${day}`;
    }

    parseNASADate(dateStr) {
        // NASA date format: YYYYMMDD
        const year = dateStr.substring(0, 4);
        const month = dateStr.substring(4, 6);
        const day = dateStr.substring(6, 8);
        return `${year}-${month}-${day}`;
    }
}
