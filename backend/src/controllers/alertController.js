import { getFirestore } from '../config/firebase.js';
import { SMSService } from '../services/smsService.js';
import { FCMService } from '../services/fcmService.js';
import { logger } from '../utils/logger.js';
import { v4 as uuidv4 } from 'uuid';

const smsService = new SMSService();
const fcmService = new FCMService();

/**
 * Alert Controller
 * Manages user alert subscriptions and notifications
 */
export class AlertController {
    /**
     * Get all alerts for a user
     */
    async getAlerts(userId) {
        const db = getFirestore();

        if (!db) {
            logger.warn('Firestore not available for alerts');
            return [];
        }

        const snapshot = await db.collection('alerts')
            .where('userId', '==', userId)
            .get();

        return snapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
        })).sort((a, b) => {
            // Sort by createdAt desc
            return new Date(b.createdAt) - new Date(a.createdAt);
        });
    }

    /**
     * Create new alert subscription
     */
    async createAlert(userId, input) {
        const db = getFirestore();

        const alert = {
            userId,
            stationCode: input.stationCode || null,
            state: input.state || null,
            district: input.district || null,
            threshold: input.threshold,
            alertType: input.alertType,
            active: true,
            smsEnabled: input.smsEnabled !== false, // Default to true
            createdAt: new Date().toISOString(),
            lastTriggered: null
        };

        if (db) {
            const docRef = await db.collection('alerts').add(alert);
            return { id: docRef.id, ...alert };
        }

        // Fallback for development
        return { id: uuidv4(), ...alert };
    }

    /**
     * Update alert status
     */
    async updateAlert(id, updates) {
        const db = getFirestore();

        if (!db) {
            return { id, ...updates };
        }

        await db.collection('alerts').doc(id).update({
            ...updates,
            updatedAt: new Date().toISOString()
        });

        const doc = await db.collection('alerts').doc(id).get();
        return { id, ...doc.data() };
    }

    /**
     * Delete alert
     */
    async deleteAlert(id) {
        const db = getFirestore();

        if (db) {
            await db.collection('alerts').doc(id).delete();
        }

        return true;
    }

    /**
     * Subscribe to SMS alerts
     */
    async subscribeToSMS(phoneNumber, state, district) {
        const db = getFirestore();

        const subscription = {
            phoneNumber,
            state,
            district: district || null,
            active: true,
            createdAt: new Date().toISOString()
        };

        if (db) {
            // Check if already subscribed
            const existing = await db.collection('smsSubscriptions')
                .where('phoneNumber', '==', phoneNumber)
                .where('state', '==', state)
                .get();

            if (!existing.empty) {
                // Update existing
                const docId = existing.docs[0].id;
                await db.collection('smsSubscriptions').doc(docId).update({
                    active: true,
                    district: district || null,
                    updatedAt: new Date().toISOString()
                });
                return { id: docId, ...subscription };
            }

            const docRef = await db.collection('smsSubscriptions').add(subscription);
            return { id: docRef.id, ...subscription };
        }

        return { id: uuidv4(), ...subscription };
    }

    /**
     * Unsubscribe from SMS
     */
    async unsubscribeFromSMS(phoneNumber) {
        const db = getFirestore();

        if (db) {
            const snapshot = await db.collection('smsSubscriptions')
                .where('phoneNumber', '==', phoneNumber)
                .get();

            const batch = db.batch();
            snapshot.docs.forEach(doc => {
                batch.update(doc.ref, { active: false });
            });
            await batch.commit();
        }

        return true;
    }

    /**
     * Check alerts and send notifications
     * Called by cron job
     */
    async checkAndTriggerAlerts(waterData) {
        const db = getFirestore();
        if (!db) return { triggered: 0, failed: 0 };

        const results = { triggered: 0, failed: 0 };

        try {
            // Get all active alerts
            const alertsSnapshot = await db.collection('alerts')
                .where('active', '==', true)
                .get();

            for (const alertDoc of alertsSnapshot.docs) {
                const alert = alertDoc.data();

                // Check if alert should trigger
                const shouldTrigger = this.shouldTriggerAlert(alert, waterData);

                if (shouldTrigger) {
                    try {
                        await this.triggerAlert(alertDoc.id, alert, waterData);
                        results.triggered++;
                    } catch (error) {
                        logger.error(`Failed to trigger alert ${alertDoc.id}:`, error);
                        results.failed++;
                    }
                }
            }

            // Check SMS subscriptions
            const smsSnapshot = await db.collection('smsSubscriptions')
                .where('active', '==', true)
                .get();

            for (const subDoc of smsSnapshot.docs) {
                const sub = subDoc.data();
                const stateData = waterData.find(d => d.state === sub.state);

                if (stateData && stateData.level < -10) { // Critical threshold
                    try {
                        await smsService.sendWaterAlert(
                            sub.phoneNumber,
                            stateData.stationName || sub.state,
                            stateData.level,
                            -10
                        );
                        results.triggered++;
                    } catch (error) {
                        logger.error(`Failed to send SMS to ${sub.phoneNumber}:`, error);
                        results.failed++;
                    }
                }
            }

        } catch (error) {
            logger.error('Error checking alerts:', error);
        }

        return results;
    }

    shouldTriggerAlert(alert, waterData) {
        const relevantData = waterData.filter(d => {
            if (alert.stationCode && d.stationCode !== alert.stationCode) return false;
            if (alert.state && d.state !== alert.state) return false;
            if (alert.district && d.district !== alert.district) return false;
            return true;
        });

        if (relevantData.length === 0) return false;

        switch (alert.alertType) {
            case 'LOW_LEVEL':
                return relevantData.some(d => d.level < alert.threshold);
            case 'RAPID_DECLINE':
                // Would need historical comparison
                return false;
            case 'PREDICTION_CRITICAL':
                // Would need prediction data
                return false;
            default:
                return false;
        }
    }

    async triggerAlert(alertId, alert, waterData) {
        const db = getFirestore();

        // Update last triggered
        await db.collection('alerts').doc(alertId).update({
            lastTriggered: new Date().toISOString()
        });

        // Get user for notification
        const userDoc = await db.collection('users').doc(alert.userId).get();

        if (userDoc.exists) {
            const user = userDoc.data();

            // Send SMS if phone available and enabled
            if (user.phoneNumber && alert.smsEnabled !== false) {
                await smsService.sendSMS(
                    user.phoneNumber,
                    `SUBTERRA ALERT: Water level alert triggered for ${alert.state || alert.stationCode}`
                );
            }

            // Send FCM push notification if user has device tokens
            if (user.fcmTokens && user.fcmTokens.length > 0) {
                await fcmService.sendAlertNotification(
                    user.fcmTokens,
                    alert,
                    alert.threshold // Use threshold as current level reference
                );
            } else if (user.fcmToken) {
                // Single token fallback
                await fcmService.sendAlertNotification(
                    user.fcmToken,
                    alert,
                    alert.threshold
                );
            }
        }

        logger.info(`Alert ${alertId} triggered for user ${alert.userId}`);
    }

    /**
     * Create bulk crisis alert for a region (Policy Maker feature)
     */
    async createBulkAlert({ regionCode, level, title, message, createdBy }) {
        const db = getFirestore();
        if (!db) throw new Error('Firestore not available');

        const snapshot = await db.collection('stations')
            .where('district', '==', regionCode)
            .get();

        const stations = snapshot.docs.map(d => d.id);

        if (stations.length === 0) {
            throw new Error(`No stations found in region ${regionCode}`);
        }

        const alertId = `bulk_${Date.now()}`;
        const alertData = {
            id: alertId,
            type: 'BULK_CRISIS',
            level,
            title,
            message,
            regionCode,
            stationCount: stations.length,
            createdAt: new Date().toISOString(),
            createdBy: createdBy || 'POLICY_ADMIN',
            status: 'ACTIVE',
            acknowledgements: 0
        };

        const batch = db.batch();

        batch.set(db.collection('bulk_alerts').doc(alertId), alertData);

        for (const stationId of stations) {
            const stationAlertRef = db.collection('station_alerts').doc();
            batch.set(stationAlertRef, {
                ...alertData,
                stationId,
                parentAlertId: alertId,
                acknowledged: false,
                acknowledgedAt: null
            });
        }

        await batch.commit();

        await this.sendBulkNotifications(stations, alertData);

        logger.info(`Bulk alert ${alertId} created for ${stations.length} stations in ${regionCode}`);
        return alertData;
    }

    /**
     * Get bulk alert tracking data
     */
    async getBulkAlertTracking(alertId) {
        const db = getFirestore();
        if (!db) return null;

        const [alertDoc, stationAlertsSnapshot] = await Promise.all([
            db.collection('bulk_alerts').doc(alertId).get(),
            db.collection('station_alerts').where('parentAlertId', '==', alertId).get()
        ]);

        if (!alertDoc.exists) return null;

        const stationAlerts = stationAlertsSnapshot.docs.map(d => ({
            id: d.id,
            ...d.data()
        }));

        const acknowledged = stationAlerts.filter(a => a.acknowledged).length;

        return {
            alert: alertDoc.data(),
            tracking: {
                total: stationAlerts.length,
                acknowledged,
                pending: stationAlerts.length - acknowledged,
                percentComplete: Math.round((acknowledged / stationAlerts.length) * 100)
            },
            stationDetails: stationAlerts
        };
    }

    /**
     * Get all bulk alerts for a region
     */
    async getBulkAlerts(regionCode = null, status = 'ACTIVE') {
        const db = getFirestore();
        if (!db) return [];

        let query = db.collection('bulk_alerts').where('status', '==', status);

        if (regionCode) {
            query = query.where('regionCode', '==', regionCode);
        }

        const snapshot = await query.limit(50).get();

        return snapshot.docs.map(d => ({
            id: d.id,
            ...d.data()
        })).sort((a, b) => {
            return new Date(b.createdAt) - new Date(a.createdAt);
        });
    }

    /**
     * Acknowledge a station alert
     */
    async acknowledgeStationAlert(stationAlertId, userId) {
        const db = getFirestore();
        if (!db) return false;

        const alertDoc = await db.collection('station_alerts').doc(stationAlertId).get();
        if (!alertDoc.exists) return false;

        await db.collection('station_alerts').doc(stationAlertId).update({
            acknowledged: true,
            acknowledgedAt: new Date().toISOString(),
            acknowledgedBy: userId
        });

        const parentId = alertDoc.data().parentAlertId;
        await db.collection('bulk_alerts').doc(parentId).update({
            acknowledgements: admin.firestore.FieldValue.increment(1)
        });

        return true;
    }

    /**
     * Update bulk alert status
     */
    async updateBulkAlertStatus(alertId, status) {
        const db = getFirestore();
        if (!db) return false;

        await db.collection('bulk_alerts').doc(alertId).update({
            status,
            updatedAt: new Date().toISOString()
        });

        return true;
    }

    /**
     * Send notifications to all stations in bulk alert
     */
    async sendBulkNotifications(stationIds, alertData) {
        const db = getFirestore();
        if (!db) return;

        try {
            const usersSnapshot = await db.collection('users')
                .where('favoriteStations', 'array-contains-any', stationIds.slice(0, 10))
                .get();

            const tokens = [];
            usersSnapshot.docs.forEach(doc => {
                const user = doc.data();
                if (user.fcmTokens) {
                    tokens.push(...user.fcmTokens);
                } else if (user.fcmToken) {
                    tokens.push(user.fcmToken);
                }
            });

            if (tokens.length > 0) {
                await fcmService.sendToMultipleDevices(tokens, {
                    title: alertData.title,
                    body: alertData.message,
                    data: {
                        type: 'BULK_CRISIS',
                        alertId: alertData.id,
                        regionCode: alertData.regionCode
                    }
                });
                logger.info(`Sent bulk notifications to ${tokens.length} devices`);
            }
        } catch (error) {
            logger.error(`Failed to send bulk notifications: ${error.message}`);
        }
    }
}
