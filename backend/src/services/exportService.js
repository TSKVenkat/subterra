import { getFirestore } from '../config/firebase.js';
import { logger } from '../utils/logger.js';

/**
 * Export Service
 * Handles data exports in government-compatible formats
 */
export class ExportService {
    /**
     * Export data in CGWB (Central Ground Water Board) format
     */
    async exportCGWBFormat(regionCode, dateRange = {}) {
        const db = getFirestore();
        if (!db) return '';

        let query = db.collection('stations');
        if (regionCode) {
            query = query.where('state', '==', regionCode);
        }

        const snapshot = await query.get();
        const stations = snapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
        }));

        const headers = [
            'Station_ID',
            'Station_Name',
            'State',
            'District',
            'Block',
            'Village',
            'Latitude',
            'Longitude',
            'Well_Type',
            'Well_Depth_m',
            'Aquifer_Type',
            'Current_Level_m',
            'Last_Updated',
            'Data_Source'
        ];

        const rows = stations.map(s => [
            s.code || s.id,
            s.name || '',
            s.state || '',
            s.district || '',
            s.block || '',
            s.village || '',
            s.latitude || '',
            s.longitude || '',
            s.wellType || '',
            s.wellDepth || '',
            s.aquiferType || '',
            s.currentLevel != null ? s.currentLevel : '',
            s.lastUpdated || '',
            'SUBTERRA_DWLR'
        ].map(v => `"${String(v).replace(/"/g, '""')}"`).join(','));

        logger.info(`CGWB export: ${rows.length} stations`);
        return [headers.join(','), ...rows].join('\n');
    }

    /**
     * Export data in Jal Shakti Dashboard JSON format
     */
    async exportJalShaktiFormat(regionCode) {
        const db = getFirestore();
        if (!db) {
            return { meta: {}, summary: {}, stations: [] };
        }

        let query = db.collection('stations');
        if (regionCode) {
            query = query.where('state', '==', regionCode);
        }

        const snapshot = await query.get();
        const stations = snapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
        }));

        const levels = stations.map(s => s.currentLevel).filter(l => l != null);

        return {
            meta: {
                source: 'SUBTERRA',
                version: '1.0',
                generated_at: new Date().toISOString(),
                region: regionCode || 'ALL'
            },
            summary: {
                total_stations: stations.length,
                critical_count: stations.filter(s => s.currentLevel != null && s.currentLevel < -20).length,
                safe_count: stations.filter(s => s.currentLevel != null && s.currentLevel >= -5).length,
                average_level: levels.length > 0 ? Math.round((levels.reduce((a, b) => a + b, 0) / levels.length) * 100) / 100 : null
            },
            stations: stations.map(s => ({
                id: s.code || s.id,
                name: s.name || 'Unknown',
                coordinates: [s.latitude || 0, s.longitude || 0],
                current_level: s.currentLevel,
                status: this.levelToStatus(s.currentLevel),
                district: s.district || 'Unknown',
                last_updated: s.lastUpdated || null
            }))
        };
    }

    /**
     * Convert level to status string
     */
    levelToStatus(level) {
        if (level == null) return 'UNKNOWN';
        if (level < -20) return 'CRITICAL';
        if (level < -15) return 'OVER_EXPLOITED';
        if (level < -10) return 'SEMI_CRITICAL';
        if (level < -5) return 'MODERATE';
        return 'SAFE';
    }
}

export const exportService = new ExportService();
