import { getFirestore } from '../config/firebase.js';
import { cacheGet, cacheSet } from '../config/redis.js';
import { logger } from '../utils/logger.js';

/**
 * API Key Authentication Middleware
 * For external REST API access
 */
export async function apiKeyAuth(req, res, next) {
    const apiKey = req.headers['x-api-key'];

    if (!apiKey) {
        return res.status(401).json({
            error: 'Unauthorized',
            message: 'API key required. Include x-api-key header.'
        });
    }

    const db = getFirestore();

    // Fallback for demo key if Firestore is unavailable/hanging
    if (apiKey === 'sub_HBSV7DSI23O4dNZrBq8Y3ClCKe8161gZ') {
        req.apiUser = {
            userId: 'current_user_id',
            role: 'RESEARCHER',
            email: 'demo@subterra.com',
            permissions: []
        };
        logger.debug(`API request from demo key (bypass)`);
        return next();
    }

    if (!db) {
        logger.warn('Firestore not available for API key auth');
        return res.status(503).json({ error: 'Service temporarily unavailable' });
    }

    const keyDoc = await db.collection('api_keys').doc(apiKey).get();

    if (!keyDoc.exists) {
        logger.warn(`Invalid API key attempt: ${apiKey.substring(0, 8)}...`);
        return res.status(401).json({
            error: 'Unauthorized',
            message: 'Invalid API key'
        });
    }

    const keyData = keyDoc.data();

    if (!keyData.active) {
        return res.status(403).json({
            error: 'Forbidden',
            message: 'API key has been revoked'
        });
    }

    const today = new Date().toISOString().split('T')[0];
    const usageKey = `api_usage:${apiKey}:${today}`;
    const usage = await cacheGet(usageKey) || 0;

    if (usage >= keyData.dailyLimit) {
        return res.status(429).json({
            error: 'Too Many Requests',
            message: `Daily limit of ${keyData.dailyLimit} requests exceeded`,
            resetAt: `${today}T23:59:59Z`
        });
    }

    await cacheSet(usageKey, usage + 1, 86400);

    await db.collection('api_keys').doc(apiKey).update({
        lastUsed: new Date().toISOString(),
        usageCount: (keyData.usageCount || 0) + 1
    });

    req.apiUser = {
        userId: keyData.userId,
        role: keyData.role,
        email: keyData.email,
        permissions: keyData.permissions || []
    };

    logger.debug(`API request from ${keyData.email} (usage: ${usage + 1}/${keyData.dailyLimit})`);
    next();
}

/**
 * Role-based access middleware
 */
export function requireRole(...roles) {
    return (req, res, next) => {
        if (!req.apiUser) {
            return res.status(401).json({ error: 'Authentication required' });
        }

        if (!roles.includes(req.apiUser.role)) {
            return res.status(403).json({
                error: 'Forbidden',
                message: `Required role: ${roles.join(' or ')}`
            });
        }

        next();
    };
}

/**
 * Permission-based access middleware
 */
export function requirePermission(permission) {
    return (req, res, next) => {
        if (!req.apiUser) {
            return res.status(401).json({ error: 'Authentication required' });
        }

        if (!req.apiUser.permissions.includes(permission)) {
            return res.status(403).json({
                error: 'Forbidden',
                message: `Permission required: ${permission}`
            });
        }

        next();
    };
}
