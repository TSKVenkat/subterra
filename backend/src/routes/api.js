import express from 'express';
import { apiKeyAuth, requireRole, requirePermission } from '../middleware/apiKeyAuth.js';
import { WaterController } from '../controllers/waterController.js';
import { ResearchController } from '../controllers/researchController.js';
import { PolicyController } from '../controllers/policyController.js';
import { ScenarioController } from '../controllers/scenarioController.js';
import { ExportService } from '../services/exportService.js';
import { AnalyticsService } from '../services/analyticsService.js';
import { logger } from '../utils/logger.js';

const router = express.Router();

const waterController = new WaterController();
const researchController = new ResearchController();
const policyController = new PolicyController();
const scenarioController = new ScenarioController();
const exportService = new ExportService();
const analyticsService = new AnalyticsService();

router.use(apiKeyAuth);

router.get('/stations', async (req, res) => {
    try {
        const { state, district, limit } = req.query;
        const stations = await waterController.getStations({
            state,
            district,
            limit: parseInt(limit) || 100
        });
        res.json({
            success: true,
            data: stations,
            count: stations.length
        });
    } catch (error) {
        logger.error(`API /stations error: ${error.message}`);
        res.status(500).json({ error: 'Internal server error', message: error.message });
    }
});

router.get('/stations/:stationCode', async (req, res) => {
    try {
        const station = await waterController.getStation(req.params.stationCode);
        if (!station) {
            return res.status(404).json({ error: 'Station not found' });
        }
        res.json({ success: true, data: station });
    } catch (error) {
        logger.error(`API /stations/:code error: ${error.message}`);
        res.status(500).json({ error: 'Internal server error', message: error.message });
    }
});

router.get('/readings/:stationCode', async (req, res) => {
    try {
        const { days } = req.query;
        const readings = await waterController.getReadings(
            req.params.stationCode,
            parseInt(days) || 30
        );
        res.json({
            success: true,
            data: readings,
            count: readings.length
        });
    } catch (error) {
        logger.error(`API /readings error: ${error.message}`);
        res.status(500).json({ error: 'Internal server error', message: error.message });
    }
});

router.get('/predictions/:stationCode', async (req, res) => {
    try {
        const { horizon } = req.query;
        const predictions = await waterController.getPredictions(
            req.params.stationCode,
            parseInt(horizon) || 30
        );
        res.json({
            success: true,
            data: predictions
        });
    } catch (error) {
        logger.error(`API /predictions error: ${error.message}`);
        res.status(500).json({ error: 'Internal server error', message: error.message });
    }
});

router.get('/stats/region', requireRole('RESEARCHER', 'POLICY_MAKER'), async (req, res) => {
    try {
        const { level, code } = req.query;
        if (!level || !code) {
            return res.status(400).json({ error: 'level and code parameters required' });
        }
        const stats = await policyController.getRegionStats(level, code);
        res.json({ success: true, data: stats });
    } catch (error) {
        logger.error(`API /stats/region error: ${error.message}`);
        res.status(500).json({ error: 'Internal server error', message: error.message });
    }
});

router.get('/heatmap/:stateCode', requireRole('POLICY_MAKER'), async (req, res) => {
    try {
        const data = await policyController.getHeatmapData(req.params.stateCode);
        res.json({ success: true, data, count: data.length });
    } catch (error) {
        logger.error(`API /heatmap error: ${error.message}`);
        res.status(500).json({ error: 'Internal server error', message: error.message });
    }
});

router.post('/scenario', requireRole('POLICY_MAKER'), async (req, res) => {
    try {
        const { regionCode, interventions, horizonMonths } = req.body;
        if (!regionCode || !interventions) {
            return res.status(400).json({ error: 'regionCode and interventions required' });
        }
        const result = await scenarioController.runScenario({
            regionCode,
            interventions,
            horizonMonths: horizonMonths || 12
        });
        res.json({ success: true, data: result });
    } catch (error) {
        logger.error(`API /scenario error: ${error.message}`);
        res.status(500).json({ error: 'Internal server error', message: error.message });
    }
});

router.post('/export', requireRole('RESEARCHER'), async (req, res) => {
    try {
        const { filters, format } = req.body;
        const data = await researchController.getDataset(filters || {});

        if (format === 'csv') {
            const csv = researchController.toCSV(data);
            res.setHeader('Content-Type', 'text/csv');
            res.setHeader('Content-Disposition', 'attachment; filename=subterra_export.csv');
            return res.send(csv);
        }

        res.json({
            success: true,
            data,
            count: data.length
        });
    } catch (error) {
        logger.error(`API /export error: ${error.message}`);
        res.status(500).json({ error: 'Internal server error', message: error.message });
    }
});

router.get('/export/cgwb/:regionCode', requireRole('POLICY_MAKER'), async (req, res) => {
    try {
        const csv = await exportService.exportCGWBFormat(req.params.regionCode);
        res.setHeader('Content-Type', 'text/csv');
        res.setHeader('Content-Disposition', `attachment; filename=cgwb_${req.params.regionCode}.csv`);
        res.send(csv);
    } catch (error) {
        logger.error(`API /export/cgwb error: ${error.message}`);
        res.status(500).json({ error: 'Internal server error', message: error.message });
    }
});

router.get('/export/jalshakti/:regionCode', requireRole('POLICY_MAKER'), async (req, res) => {
    try {
        const data = await exportService.exportJalShaktiFormat(req.params.regionCode);
        res.json(data);
    } catch (error) {
        logger.error(`API /export/jalshakti error: ${error.message}`);
        res.status(500).json({ error: 'Internal server error', message: error.message });
    }
});

router.get('/analytics/correlations', requireRole('RESEARCHER'), async (req, res) => {
    try {
        const { state } = req.query;
        const data = await researchController.getDataset({ states: state ? [state] : [], limit: 10000 });
        const correlations = analyticsService.calculateCorrelations(data);
        res.json({ success: true, data: correlations });
    } catch (error) {
        logger.error(`API /analytics/correlations error: ${error.message}`);
        res.status(500).json({ error: 'Internal server error', message: error.message });
    }
});

router.get('/analytics/anomalies', requireRole('RESEARCHER'), async (req, res) => {
    try {
        const { state, threshold } = req.query;
        const data = await researchController.getDataset({ states: state ? [state] : [], limit: 10000 });
        const anomalies = analyticsService.detectAnomalies(data, parseFloat(threshold) || 2.5);
        res.json({ success: true, data: anomalies, count: anomalies.length });
    } catch (error) {
        logger.error(`API /analytics/anomalies error: ${error.message}`);
        res.status(500).json({ error: 'Internal server error', message: error.message });
    }
});

router.get('/analytics/stats', requireRole('RESEARCHER'), async (req, res) => {
    try {
        const stats = await researchController.getDataStats(req.query);
        res.json({ success: true, data: stats });
    } catch (error) {
        logger.error(`API /analytics/stats error: ${error.message}`);
        res.status(500).json({ error: 'Internal server error', message: error.message });
    }
});

export default router;
