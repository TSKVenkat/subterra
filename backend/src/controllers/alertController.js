import { getFirestore } from '../config/firebase.js';
import { SMSService } from '../services/smsService.js';
import { logger } from '../utils/logger.js';
import { v4 as uuidv4 } from 'uuid';

const smsService = new SMSService();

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

            // Send SMS if phone available
            if (user.phoneNumber) {
                await smsService.sendSMS(
                    user.phoneNumber,
                    `SUBTERRA ALERT: Water level alert triggered for ${alert.state || alert.stationCode}`
                );
            }

            // TODO: Send FCM push notification
        }

        logger.info(`Alert ${alertId} triggered for user ${alert.userId}`);
    }
}
