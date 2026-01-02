import admin from 'firebase-admin';
import { logger } from '../utils/logger.js';

let db = null;
let storage = null;
let messaging = null;

export async function initializeFirebase() {
    try {
        // Initialize Firebase Admin SDK
        const serviceAccount = {
            projectId: process.env.FIREBASE_PROJECT_ID,
            clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
            privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n'),
        };

        // Check if already initialized
        if (admin.apps.length === 0) {
            admin.initializeApp({
                credential: admin.credential.cert(serviceAccount),
                storageBucket: `${process.env.FIREBASE_PROJECT_ID}.appspot.com`
            });
        }

        db = admin.firestore();
        storage = admin.storage();
        messaging = admin.messaging();

        logger.info('Firebase Admin SDK initialized successfully');
        return { db, storage, messaging };
    } catch (error) {
        logger.error('Failed to initialize Firebase:', error.message);
        // Return mock for development without Firebase
        logger.warn('Running without Firebase - using in-memory storage');
        return { db: null, storage: null, messaging: null };
    }
}

export function getFirestore() {
    return db;
}

export function getStorage() {
    return storage;
}

export function getMessaging() {
    return messaging;
}

export async function verifyIdToken(token) {
    try {
        const decodedToken = await admin.auth().verifyIdToken(token);
        return decodedToken;
    } catch (error) {
        logger.error('Token verification failed:', error.message);
        throw error;
    }
}
