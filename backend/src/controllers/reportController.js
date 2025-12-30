import { getFirestore, getStorage } from '../config/firebase.js';
import { logger } from '../utils/logger.js';
import { v4 as uuidv4 } from 'uuid';

/**
 * Report Controller
 * Handles user-contributed water reports (crowdsourcing)
 */
export class ReportController {
    /**
     * Get reports for a state with optional status filter
     */
    async getReports(state, status, userId) {
        const db = getFirestore();

        if (!db) {
            logger.warn('Firestore not available for reports');
            return [];
        }

        let query = db.collection('reports');

        if (userId) {
            query = query.where('userId', '==', userId);
        } else if (state) {
            query = query.where('state', '==', state);
        }

        if (status) {
            query = query.where('status', '==', status);
        }

        // Apply sorting
        // Note: Firestore requires composite index for equality + sort
        // For simple queries we can sort in memory if needed, but let's try db sort first
        // If userId is used, we might need index on userId + createdAt

        const snapshot = await query.limit(100).get();

        let reports = snapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
        }));

        // In-memory sort to avoid index issues for now
        return reports.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    }

    /**
     * Get single report by ID
     */
    async getReportById(id) {
        const db = getFirestore();

        if (!db) return null;

        const doc = await db.collection('reports').doc(id).get();
        return doc.exists ? { id: doc.id, ...doc.data() } : null;
    }

    /**
     * Submit new user report
     */
    async submitReport(userId, input) {
        const db = getFirestore();

        const report = {
            userId,
            location: {
                latitude: input.location.latitude,
                longitude: input.location.longitude
            },
            state: input.state,
            district: input.district,
            reportType: input.reportType,
            description: input.description || null,
            photoUrl: input.photoUrl || null,
            status: 'PENDING',
            createdAt: new Date().toISOString(),
            updatedAt: null
        };

        if (db) {
            const docRef = await db.collection('reports').add(report);
            logger.info(`New report submitted: ${docRef.id} by user ${userId}`);
            return { id: docRef.id, ...report };
        }

        // Fallback for development
        return { id: uuidv4(), ...report };
    }

    /**
     * Update report status (for officers/admins)
     */
    async updateReportStatus(id, status) {
        const db = getFirestore();

        if (!db) {
            return { id, status };
        }

        await db.collection('reports').doc(id).update({
            status,
            updatedAt: new Date().toISOString()
        });

        const doc = await db.collection('reports').doc(id).get();
        return { id, ...doc.data() };
    }

    /**
     * Upload photo for report
     * Returns the download URL
     */
    async uploadPhoto(file, userId) {
        const storage = getStorage();

        if (!storage) {
            throw new Error('Storage not available');
        }

        const filename = `reports/${userId}/${Date.now()}_${file.originalname}`;
        const bucket = storage.bucket();
        const blob = bucket.file(filename);

        await blob.save(file.buffer, {
            contentType: file.mimetype,
            metadata: {
                uploadedBy: userId,
                uploadedAt: new Date().toISOString()
            }
        });

        // Make file public
        await blob.makePublic();

        return `https://storage.googleapis.com/${bucket.name}/${filename}`;
    }

    /**
     * Get report statistics for a state
     */
    async getReportStats(state) {
        const db = getFirestore();

        if (!db) {
            return { total: 0, pending: 0, verified: 0, rejected: 0 };
        }

        const snapshot = await db.collection('reports')
            .where('state', '==', state)
            .get();

        const stats = {
            total: snapshot.size,
            pending: 0,
            verified: 0,
            rejected: 0,
            byType: {}
        };

        snapshot.docs.forEach(doc => {
            const data = doc.data();

            switch (data.status) {
                case 'PENDING': stats.pending++; break;
                case 'VERIFIED': stats.verified++; break;
                case 'REJECTED': stats.rejected++; break;
            }

            // Count by type
            if (!stats.byType[data.reportType]) {
                stats.byType[data.reportType] = 0;
            }
            stats.byType[data.reportType]++;
        });

        return stats;
    }

    /**
     * Get recent reports near a location
     */
    async getNearbyReports(latitude, longitude, radiusKm = 10) {
        const db = getFirestore();

        if (!db) return [];

        // Simple bounding box calculation
        const latDelta = radiusKm / 111; // 1 degree ≈ 111 km
        const lonDelta = radiusKm / (111 * Math.cos(latitude * Math.PI / 180));

        const snapshot = await db.collection('reports')
            .where('location.latitude', '>=', latitude - latDelta)
            .where('location.latitude', '<=', latitude + latDelta)
            .orderBy('location.latitude')
            .orderBy('createdAt', 'desc')
            .limit(50)
            .get();

        // Filter by longitude in memory (Firestore limitation)
        return snapshot.docs
            .map(doc => ({ id: doc.id, ...doc.data() }))
            .filter(report =>
                report.location.longitude >= longitude - lonDelta &&
                report.location.longitude <= longitude + lonDelta
            );
    }
}
