import cron from 'node-cron';
import { WRISService } from './wrisService.js';
import { NASAService } from './nasaService.js';
import { AlertController } from '../controllers/alertController.js';
import { logger } from '../utils/logger.js';

const wrisService = new WRISService();
const nasaService = new NASAService();
const alertController = new AlertController();

// Key state/district pairs for water level readings sync
// These are verified to have data in India-WRIS API
const SYNC_LOCATIONS = [
    { state: 'Maharashtra', district: 'Pune' },
    { state: 'Maharashtra', district: 'Mumbai' },
    { state: 'Gujarat', district: 'Ahmedabad' },
    { state: 'Karnataka', district: 'Mysore' },
    { state: 'Karnataka', district: 'Bangalore Urban' },
    { state: 'Tamil Nadu', district: 'Chennai' },
    { state: 'Rajasthan', district: 'Udaipur' },
    { state: 'Uttar Pradesh', district: 'Lucknow' },
    { state: 'Madhya Pradesh', district: 'Indore' },
    { state: 'West Bengal', district: 'Kolkata' },
    { state: 'Andhra Pradesh', district: 'Visakhapatnam' },
    { state: 'Kerala', district: 'Thiruvananthapuram' }
];

/**
 * Cron Manager
 * Schedules and manages background jobs
 */
export class CronManager {
    constructor() {
        this.jobs = [];
    }

    async initializeJobs() {
        // Data sync every 6 hours
        this.jobs.push(
            cron.schedule('0 */6 * * *', async () => {
                logger.info('🔄 Starting scheduled data sync...');
                await this.syncWRISData();
            }, {
                scheduled: true,
                timezone: 'Asia/Kolkata'
            })
        );

        // Alert check every hour
        this.jobs.push(
            cron.schedule('0 * * * *', async () => {
                logger.info('🔔 Checking alerts...');
                await this.checkAlerts();
            }, {
                scheduled: true,
                timezone: 'Asia/Kolkata'
            })
        );

        // NASA data sync once daily at 2 AM
        this.jobs.push(
            cron.schedule('0 2 * * *', async () => {
                logger.info('🛰️ Syncing NASA weather data...');
                await this.syncNASAData();
            }, {
                scheduled: true,
                timezone: 'Asia/Kolkata'
            })
        );

        logger.info(`✅ ${this.jobs.length} cron jobs scheduled`);

        // Run initial sync if in development
        if (process.env.NODE_ENV === 'development') {
            logger.info('🚀 Running initial data sync (dev mode)...');
            // Don't await - run in background
            this.syncWRISData().catch(e => logger.error('Initial sync error:', e));
        }
    }

    /**
     * Sync WRIS water level readings for all configured locations
     * Fetches groundwater, reservoir, and river data from India-WRIS API
     */
    async syncWRISData() {
        const results = {
            success: 0,
            failed: 0,
            totalRecords: 0
        };

        const sources = ['groundwater', 'reservoir', 'river'];

        logger.info(`📊 Syncing ${SYNC_LOCATIONS.length} locations × ${sources.length} sources to Firestore...`);

        for (const location of SYNC_LOCATIONS) {
            for (const source of sources) {
                try {
                    logger.info(`📥 Fetching ${source}: ${location.state} / ${location.district}`);

                    // Fetch and store to Firestore (7 days of data)
                    const result = await wrisService.fetchAndStoreToFirestore(
                        source,
                        location.state,
                        location.district,
                        7
                    );

                    results.success++;
                    results.totalRecords += result.inserted;

                    logger.info(`✅ ${source} ${location.state}/${location.district}: ${result.inserted} stored`);

                    // Delay between API requests to avoid rate limiting
                    await this.delay(2000);

                } catch (error) {
                    results.failed++;
                    logger.error(`❌ ${source} failed: ${location.state}/${location.district} - ${error.message}`);
                }
            }
        }

        logger.info(`📊 Sync complete: ${results.success} fetches, ${results.totalRecords} total readings stored`);
        return results;
    }

    /**
     * Sync NASA weather data for key locations
     */
    async syncNASAData() {
        const locations = [
            { name: 'Punjab', lat: 31.1471, lon: 75.3412 },
            { name: 'Rajasthan', lat: 26.9124, lon: 75.7873 },
            { name: 'Gujarat', lat: 22.2587, lon: 71.1924 },
            { name: 'Maharashtra', lat: 19.7515, lon: 75.7139 },
            { name: 'Karnataka', lat: 15.3173, lon: 75.7139 },
            { name: 'Tamil Nadu', lat: 11.1271, lon: 78.6569 }
        ];

        const results = { success: 0, failed: 0 };

        for (const loc of locations) {
            try {
                logger.info(`🌧️ Fetching NASA data for ${loc.name}...`);
                await nasaService.getWeatherData(loc.lat, loc.lon, 30);
                results.success++;

                await this.delay(1000);

            } catch (error) {
                results.failed++;
                logger.error(`❌ NASA sync failed for ${loc.name}: ${error.message}`);
            }
        }

        logger.info(`🛰️ NASA sync complete: ${results.success} locations`);
        return results;
    }

    /**
     * Check and trigger alerts
     */
    async checkAlerts() {
        try {
            // Get latest readings for key locations
            const allReadings = [];

            for (const location of SYNC_LOCATIONS.slice(0, 3)) {
                try {
                    const readings = await wrisService.fetchReadings(
                        'groundwater',
                        location.state,
                        location.district,
                        1 // Last 1 day
                    );
                    allReadings.push(...readings);
                } catch (error) {
                    logger.error(`Failed to get readings for ${location.state}:`, error.message);
                }
            }

            if (allReadings.length > 0) {
                const result = await alertController.checkAndTriggerAlerts(allReadings);
                logger.info(`🔔 Alerts checked: ${result.triggered} triggered, ${result.failed} failed`);
            }

        } catch (error) {
            logger.error('Alert check failed:', error.message);
        }
    }

    /**
     * Stop all jobs
     */
    stopAll() {
        this.jobs.forEach(job => job.stop());
        logger.info('All cron jobs stopped');
    }

    delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}
