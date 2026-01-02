import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from '../config/firebase.js';
import { logger } from '../utils/logger.js';

/**
 * Auth Service
 * Handles role-based access control
 */
export class AuthService {
    /**
     * Policy maker email domains
     */
    static POLICY_DOMAINS = [
        'gov.in',
        'nic.in',
        'cgwb.gov.in',
        'mowr.gov.in',
        'cpcb.nic.in',
        'kspcb.gov.in'
    ];

    /**
     * Researcher email domains
     */
    static RESEARCH_DOMAINS = [
        '.edu',
        '.ac.in',
        'iisc.ac.in',
        'iitb.ac.in',
        'iitd.ac.in',
        'iitm.ac.in',
        'iitk.ac.in',
        'niser.ac.in',
        'tifr.res.in'
    ];

    /**
     * Assign role based on email domain
     */
    async assignUserRole(userId, email) {
        const domain = email.split('@')[1];
        let role = 'CITIZEN';

        if (AuthService.POLICY_DOMAINS.some(d => domain.endsWith(d))) {
            role = 'POLICY_MAKER';
        } else if (AuthService.RESEARCH_DOMAINS.some(d => domain.endsWith(d))) {
            role = 'RESEARCHER';
        }

        const db = getFirestore();
        if (db) {
            await db.collection('users').doc(userId).set({
                email,
                role,
                createdAt: new Date().toISOString(),
                verified: role === 'CITIZEN',
                lastLogin: new Date().toISOString()
            }, { merge: true });
        }

        try {
            await getAuth().setCustomUserClaims(userId, { role });
            logger.info(`Assigned role ${role} to user ${userId} (${email})`);
        } catch (error) {
            logger.error(`Failed to set custom claims: ${error.message}`);
        }

        return role;
    }

    /**
     * Get user role from token
     */
    async getUserRole(userId) {
        const db = getFirestore();
        if (!db) return 'CITIZEN';

        const doc = await db.collection('users').doc(userId).get();
        if (!doc.exists) return 'CITIZEN';

        return doc.data().role || 'CITIZEN';
    }

    /**
     * Check if user has expert access
     */
    async hasExpertAccess(userId) {
        const role = await this.getUserRole(userId);
        return role === 'POLICY_MAKER' || role === 'RESEARCHER';
    }

    /**
     * Check if user is verified expert
     */
    async isVerifiedExpert(userId) {
        const db = getFirestore();
        if (!db) return false;

        const doc = await db.collection('users').doc(userId).get();
        if (!doc.exists) return false;

        const data = doc.data();
        return (data.role === 'POLICY_MAKER' || data.role === 'RESEARCHER') && data.verified === true;
    }

    /**
     * Verify expert user (admin action)
     */
    async verifyExpertUser(userId, adminId) {
        const db = getFirestore();
        if (!db) throw new Error('Firestore not available');

        const adminDoc = await db.collection('users').doc(adminId).get();
        if (!adminDoc.exists || adminDoc.data().role !== 'ADMIN') {
            throw new Error('Unauthorized: Admin role required');
        }

        await db.collection('users').doc(userId).update({
            verified: true,
            verifiedAt: new Date().toISOString(),
            verifiedBy: adminId
        });

        logger.info(`User ${userId} verified by admin ${adminId}`);
        return true;
    }

    /**
     * Generate API key for researcher
     */
    async generateApiKey(userId) {
        const db = getFirestore();
        if (!db) throw new Error('Firestore not available');

        let userDoc = await db.collection('users').doc(userId).get();
        let userData;

        // Auto-create user record if it doesn't exist
        if (!userDoc.exists) {
            userData = {
                role: 'RESEARCHER',
                createdAt: new Date().toISOString(),
                verified: false,
                apiAccess: true,
                lastLogin: new Date().toISOString()
            };
            await db.collection('users').doc(userId).set(userData);
            logger.info(`Auto-created user record for ${userId}`);
        } else {
            userData = userDoc.data();
        }

        const apiKey = this.generateSecureKey();

        await db.collection('api_keys').doc(apiKey).set({
            userId,
            role: userData.role || 'RESEARCHER',
            email: userData.email || null,
            active: true,
            dailyLimit: 1000,
            permissions: ['read:stations', 'read:readings', 'read:predictions', 'read:analytics'],
            createdAt: new Date().toISOString(),
            lastUsed: null
        });

        logger.info(`API key generated for user ${userId}`);
        return apiKey;
    }

    /**
     * Revoke API key
     */
    async revokeApiKey(apiKey, userId) {
        const db = getFirestore();
        if (!db) throw new Error('Firestore not available');

        const keyDoc = await db.collection('api_keys').doc(apiKey).get();
        if (!keyDoc.exists) throw new Error('API key not found');

        if (keyDoc.data().userId !== userId) {
            throw new Error('Unauthorized: You can only revoke your own API keys');
        }

        await db.collection('api_keys').doc(apiKey).update({
            active: false,
            revokedAt: new Date().toISOString()
        });

        return true;
    }

    /**
     * Generate secure random key
     */
    generateSecureKey() {
        const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
        let key = 'sub_';
        for (let i = 0; i < 32; i++) {
            key += chars.charAt(Math.floor(Math.random() * chars.length));
        }
        return key;
    }
}

export const authService = new AuthService();
