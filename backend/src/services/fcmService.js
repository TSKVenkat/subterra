import admin from 'firebase-admin';
import { logger } from '../utils/logger.js';

/**
 * Firebase Cloud Messaging Service
 * Handles push notifications to mobile devices
 */
export class FCMService {
    constructor() {
        this.messaging = null;
        this.initialize();
    }

    initialize() {
        try {
            // Use the already initialized Firebase Admin SDK
            if (admin.apps.length > 0) {
                this.messaging = admin.messaging();
                logger.info('FCM Service initialized');
            } else {
                logger.warn('Firebase Admin not initialized - FCM disabled');
            }
        } catch (error) {
            logger.error('Failed to initialize FCM:', error);
        }
    }

    /**
     * Send push notification to a specific device token
     */
    async sendToDevice(token, title, body, data = {}) {
        if (!this.messaging) {
            logger.warn('FCM not available - skipping push notification');
            return false;
        }

        try {
            const message = {
                notification: {
                    title,
                    body
                },
                data: {
                    ...data,
                    click_action: 'FLUTTER_NOTIFICATION_CLICK'
                },
                token
            };

            const response = await this.messaging.send(message);
            logger.info(`FCM notification sent: ${response}`);
            return true;
        } catch (error) {
            logger.error('FCM send failed:', error.message);
            return false;
        }
    }

    /**
     * Send push notification to multiple device tokens
     */
    async sendToMultipleDevices(tokens, title, body, data = {}) {
        if (!this.messaging || tokens.length === 0) {
            return { successCount: 0, failureCount: tokens.length };
        }

        try {
            const message = {
                notification: {
                    title,
                    body
                },
                data: {
                    ...data,
                    click_action: 'FLUTTER_NOTIFICATION_CLICK'
                },
                tokens
            };

            const response = await this.messaging.sendEachForMulticast(message);
            logger.info(`FCM multicast: ${response.successCount} success, ${response.failureCount} failed`);
            return response;
        } catch (error) {
            logger.error('FCM multicast failed:', error.message);
            return { successCount: 0, failureCount: tokens.length };
        }
    }

    /**
     * Send alert notification
     */
    async sendAlertNotification(userTokens, alert, currentLevel) {
        const title = '⚠️ Water Level Alert';
        const body = `${alert.alertType} alert: Water level at ${alert.state || alert.stationCode} is ${currentLevel}m`;

        const data = {
            type: 'WATER_ALERT',
            alertId: alert.id || '',
            state: alert.state || '',
            stationCode: alert.stationCode || '',
            currentLevel: String(currentLevel),
            threshold: String(alert.threshold)
        };

        if (Array.isArray(userTokens)) {
            return this.sendToMultipleDevices(userTokens, title, body, data);
        } else {
            return this.sendToDevice(userTokens, title, body, data);
        }
    }
}
