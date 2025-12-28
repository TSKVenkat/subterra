import axios from 'axios';
import { logger } from '../utils/logger.js';

const MSG91_AUTH_KEY = process.env.MSG91_AUTH_KEY;
const MSG91_SENDER_ID = process.env.MSG91_SENDER_ID || 'SUBTER';
const MSG91_TEMPLATE_ID = process.env.MSG91_TEMPLATE_ID;

const MSG91_BASE_URL = 'https://control.msg91.com/api/v5';

/**
 * MSG91 SMS Service for sending alerts
 * Real integration - no mocking
 */
export class SMSService {
    constructor() {
        this.axiosInstance = axios.create({
            timeout: 30000,
            headers: {
                'Content-Type': 'application/json',
                'authkey': MSG91_AUTH_KEY
            }
        });
    }

    /**
     * Send single SMS
     */
    async sendSMS(phoneNumber, message, templateId = MSG91_TEMPLATE_ID) {
        if (!MSG91_AUTH_KEY) {
            logger.error('MSG91 auth key not configured');
            throw new Error('SMS service not configured');
        }

        try {
            // Normalize phone number (add 91 if not present)
            const normalizedPhone = this.normalizePhoneNumber(phoneNumber);

            const payload = {
                sender: MSG91_SENDER_ID,
                route: '4', // Transactional route
                country: '91',
                sms: [
                    {
                        message,
                        to: [normalizedPhone]
                    }
                ]
            };

            // If using template
            if (templateId) {
                payload.template_id = templateId;
            }

            const response = await this.axiosInstance.post(
                `${MSG91_BASE_URL}/flow/`,
                payload
            );

            logger.info(`SMS sent to ${normalizedPhone}: ${response.data?.type}`);

            return {
                success: response.data?.type === 'success',
                messageId: response.data?.request_id,
                phone: normalizedPhone
            };

        } catch (error) {
            logger.error('MSG91 SMS error:', error.message);
            throw error;
        }
    }

    /**
     * Send bulk SMS for alerts
     */
    async sendBulkSMS(recipients, message, templateId = MSG91_TEMPLATE_ID) {
        if (!MSG91_AUTH_KEY) {
            throw new Error('SMS service not configured');
        }

        const results = {
            sent: 0,
            failed: 0,
            details: []
        };

        // MSG91 allows up to 500 numbers per request
        const batches = this.chunkArray(recipients, 500);

        for (const batch of batches) {
            try {
                const payload = {
                    sender: MSG91_SENDER_ID,
                    route: '4',
                    country: '91',
                    sms: [
                        {
                            message,
                            to: batch.map(r => this.normalizePhoneNumber(r.phone))
                        }
                    ]
                };

                if (templateId) {
                    payload.template_id = templateId;
                }

                const response = await this.axiosInstance.post(
                    `${MSG91_BASE_URL}/flow/`,
                    payload
                );

                if (response.data?.type === 'success') {
                    results.sent += batch.length;
                } else {
                    results.failed += batch.length;
                }

                results.details.push({
                    count: batch.length,
                    status: response.data?.type,
                    requestId: response.data?.request_id
                });

            } catch (error) {
                results.failed += batch.length;
                logger.error('Bulk SMS batch error:', error.message);
            }
        }

        logger.info(`Bulk SMS: ${results.sent} sent, ${results.failed} failed`);
        return results;
    }

    /**
     * Send water level alert
     */
    async sendWaterAlert(phoneNumber, stationName, currentLevel, threshold, language = 'en') {
        const messages = {
            en: `SUBTERRA ALERT: Water level at ${stationName} is ${currentLevel}m, below threshold of ${threshold}m. Please reduce pumping.`,
            hi: `सबटेरा अलर्ट: ${stationName} पर जल स्तर ${currentLevel}m है, ${threshold}m की सीमा से नीचे। कृपया पंपिंग कम करें।`,
            ta: `SUBTERRA எச்சரிக்கை: ${stationName} இல் நீர்மட்டம் ${currentLevel}m, ${threshold}m வரம்புக்கு கீழே உள்ளது.`,
            te: `SUBTERRA హెచ్చరిక: ${stationName} వద్ద నీటి మట్టం ${currentLevel}m, ${threshold}m పరిధి కంటే తక్కువగా ఉంది.`
        };

        const message = messages[language] || messages.en;
        return this.sendSMS(phoneNumber, message);
    }

    /**
     * Send OTP for verification
     */
    async sendOTP(phoneNumber, otp) {
        const message = `Your Subterra verification code is: ${otp}. Valid for 10 minutes.`;
        return this.sendSMS(phoneNumber, message);
    }

    normalizePhoneNumber(phone) {
        // Remove all non-digits
        let cleaned = phone.replace(/\D/g, '');

        // Remove leading 0 if present
        if (cleaned.startsWith('0')) {
            cleaned = cleaned.substring(1);
        }

        // Remove 91 prefix if present (we'll add it back)
        if (cleaned.startsWith('91') && cleaned.length > 10) {
            cleaned = cleaned.substring(2);
        }

        // Should be 10 digits
        if (cleaned.length !== 10) {
            throw new Error(`Invalid phone number: ${phone}`);
        }

        return cleaned;
    }

    chunkArray(array, size) {
        const chunks = [];
        for (let i = 0; i < array.length; i += size) {
            chunks.push(array.slice(i, i + size));
        }
        return chunks;
    }
}
