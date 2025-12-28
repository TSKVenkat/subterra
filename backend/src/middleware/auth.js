import { verifyIdToken } from '../config/firebase.js';
import { logger } from '../utils/logger.js';

/**
 * Authentication Middleware
 * Verifies Firebase ID tokens
 */
export const authMiddleware = async (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;

        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return res.status(401).json({ error: 'No token provided' });
        }

        const token = authHeader.split('Bearer ')[1];
        const decodedToken = await verifyIdToken(token);

        req.user = {
            uid: decodedToken.uid,
            email: decodedToken.email,
            phone: decodedToken.phone_number,
            role: decodedToken.role || 'USER'
        };

        next();
    } catch (error) {
        logger.error('Auth middleware error:', error.message);
        return res.status(401).json({ error: 'Invalid token' });
    }
};

/**
 * Optional Auth - doesn't fail if no token
 */
export const optionalAuth = async (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;

        if (authHeader && authHeader.startsWith('Bearer ')) {
            const token = authHeader.split('Bearer ')[1];
            const decodedToken = await verifyIdToken(token);

            req.user = {
                uid: decodedToken.uid,
                email: decodedToken.email,
                phone: decodedToken.phone_number,
                role: decodedToken.role || 'USER'
            };
        }

        next();
    } catch (error) {
        // Continue without user
        next();
    }
};

/**
 * Role-Based Access Control
 */
export const requireRole = (allowedRoles) => {
    return (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({ error: 'Authentication required' });
        }

        const userRole = req.user.role || 'USER';

        if (!allowedRoles.includes(userRole)) {
            logger.warn(`Access denied for user ${req.user.uid} with role ${userRole}`);
            return res.status(403).json({
                error: 'Insufficient permissions',
                required: allowedRoles,
                current: userRole
            });
        }

        next();
    };
};

// Role constants
export const ROLES = {
    GUEST: 'GUEST',
    USER: 'USER',
    OFFICER: 'OFFICER',
    ADMIN: 'ADMIN'
};

// Predefined role sets
export const ADMIN_ONLY = [ROLES.ADMIN];
export const OFFICERS_AND_ADMIN = [ROLES.OFFICER, ROLES.ADMIN];
export const AUTHENTICATED = [ROLES.USER, ROLES.OFFICER, ROLES.ADMIN];
