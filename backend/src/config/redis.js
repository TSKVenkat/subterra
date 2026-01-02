import Redis from 'ioredis';
import { logger } from '../utils/logger.js';

let redisClient = null;

export async function initializeRedis() {
    try {
        redisClient = new Redis({
            host: process.env.REDIS_HOST || 'localhost',
            port: parseInt(process.env.REDIS_PORT) || 6379,
            password: process.env.REDIS_PASSWORD || undefined,
            retryDelayOnFailover: 100,
            maxRetriesPerRequest: 3,
        });

        redisClient.on('connect', () => {
            logger.info('Redis connected successfully');
        });

        redisClient.on('error', (error) => {
            logger.error('Redis connection error:', error.message);
        });

        // Test connection
        await redisClient.ping();
        return redisClient;
    } catch (error) {
        logger.warn('Redis not available - using in-memory cache');
        // Return a mock cache for development
        return createInMemoryCache();
    }
}

function createInMemoryCache() {
    const cache = new Map();

    return {
        async get(key) {
            const item = cache.get(key);
            if (!item) return null;
            if (item.expiry && Date.now() > item.expiry) {
                cache.delete(key);
                return null;
            }
            return item.value;
        },
        async set(key, value, mode, ttl) {
            const expiry = ttl ? Date.now() + (ttl * 1000) : null;
            cache.set(key, { value, expiry });
            return 'OK';
        },
        async del(key) {
            return cache.delete(key) ? 1 : 0;
        },
        async keys(pattern) {
            const regex = new RegExp(pattern.replace('*', '.*'));
            return Array.from(cache.keys()).filter(k => regex.test(k));
        }
    };
}

export function getRedis() {
    return redisClient;
}

// Cache helper functions
export async function cacheGet(key) {
    if (!redisClient) return null;
    try {
        const data = await redisClient.get(key);
        return data ? JSON.parse(data) : null;
    } catch (error) {
        logger.error('Cache get error:', error.message);
        return null;
    }
}

export async function cacheSet(key, value, ttlSeconds = 3600) {
    if (!redisClient) return;
    try {
        await redisClient.set(key, JSON.stringify(value), 'EX', ttlSeconds);
    } catch (error) {
        logger.error('Cache set error:', error.message);
    }
}

export async function cacheDel(key) {
    if (!redisClient) return;
    try {
        await redisClient.del(key);
    } catch (error) {
        logger.error('Cache delete error:', error.message);
    }
}
