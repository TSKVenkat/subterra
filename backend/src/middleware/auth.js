import { logger } from '../utils/logger.js';

/**
 * GraphQL Authentication Middleware
 * Validates JWT tokens and sets user context
 */
export const authMiddleware = (resolverFunc, requireAuth = true) => {
    return async (args, context) => {
        // Extract token from context (set by express middleware)
        const authHeader = context.headers?.authorization;

        if (requireAuth && !authHeader) {
            throw new Error('Authentication required');
        }

        if (authHeader) {
            const token = authHeader.replace('Bearer ', '');

            try {
                // Verify Firebase ID token
                const admin = await import('firebase-admin');
                if (admin.apps.length > 0) {
                    const decodedToken = await admin.auth().verifyIdToken(token);
                    context.userId = decodedToken.uid;
                    context.email = decodedToken.email;
                    context.verified = true;
                }
            } catch (error) {
                logger.warn('Token verification failed:', error.message);
                if (requireAuth) {
                    throw new Error('Invalid authentication token');
                }
            }
        }

        // If no auth required or auth succeeded, proceed
        return resolverFunc(args, context);
    };
};

/**
 * Express middleware to extract auth headers for GraphQL context
 */
export const extractAuthContext = (req) => {
    return {
        headers: req.headers,
        userId: null,
        email: null,
        verified: false
    };
};
