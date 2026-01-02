import express from 'express';
import multer from 'multer';
import { ReportController } from '../controllers/reportController.js';
import { logger } from '../utils/logger.js';

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage() });
const reportController = new ReportController();

router.post('/', upload.single('photo'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ error: 'No file uploaded' });
        }

        const userId = req.body.userId || 'anonymous';
        logger.info(`Processing upload for user: ${userId}`);

        const url = await reportController.uploadPhoto(req.file, userId);

        res.json({
            success: true,
            url,
            message: 'Photo uploaded successfully'
        });
    } catch (error) {
        logger.error(`Upload error: ${error.message}`);
        res.status(500).json({
            error: 'Upload failed',
            message: error.message
        });
    }
});

export default router;
