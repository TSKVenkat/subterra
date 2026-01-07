import { GoogleGenerativeAI } from '@google/generative-ai';
import PDFDocument from 'pdfkit';
import { getFirestore } from '../config/firebase.js';
import { policyController } from '../controllers/policyController.js';
import { logger } from '../utils/logger.js';

/**
 * Policy Brief Service
 * Generates AI-powered policy briefs with PDF export
 */
export class PolicyBriefService {
    constructor() {
        this.genAI = null;
        this.model = null;
        this.initGemini();
    }

    initGemini() {
        const apiKey = process.env.GEMINI_API_KEY;
        if (apiKey) {
            this.genAI = new GoogleGenerativeAI(apiKey);
            this.model = this.genAI.getGenerativeModel({ model: 'gemini-3-flash-preview' });
            logger.info('Gemini AI initialized for policy briefs');
        } else {
            logger.warn('GEMINI_API_KEY not set - policy briefs will use fallback summaries');
        }
    }

    /**
     * Generate a complete policy brief
     */
    async generateBrief(regionCode, options = {}) {
        const stats = await policyController.getRegionStats('state', regionCode);
        const districts = await policyController.getDistrictComparison(regionCode);

        const summary = await this.generateAISummary(stats, districts, regionCode);

        const pdfBuffer = await this.createPDF({
            title: `Groundwater Status Report: ${regionCode}`,
            regionCode,
            stats,
            districts: districts.slice(0, 10),
            summary,
            generatedAt: new Date()
        });

        return {
            pdf: pdfBuffer,
            summary,
            stats,
            generatedAt: new Date().toISOString()
        };
    }

    /**
     * Generate AI summary using Gemini
     */
    async generateAISummary(stats, districts, regionCode) {
        if (!this.model) {
            return this.generateFallbackSummary(stats, districts, regionCode);
        }

        const topDistricts = districts.slice(0, 5);
        const criticalDistricts = districts.filter(d => d.riskScore > 50);

        const prompt = `You are a water resource policy analyst writing an executive summary for a government report on groundwater in ${regionCode}, India.

DATA:
- Total monitoring stations: ${stats.total}
- Critical zones (level < -20m): ${stats.critical} stations (${((stats.critical / stats.total) * 100).toFixed(1)}%)
- Over-exploited (level < -15m): ${stats.overExploited} stations
- Safe zones (level >= -5m): ${stats.safe} stations
- Average water level: ${stats.avgLevel ? stats.avgLevel.toFixed(2) : 'N/A'}m
- Overall trend: ${stats.trend}
- Risk score: ${stats.riskScore}/100

HIGH-RISK DISTRICTS:
${criticalDistricts.slice(0, 3).map(d => `- ${d.name}: ${d.critical} critical stations, risk score ${d.riskScore}`).join('\n')}

Generate a 200-word executive summary with:
1. KEY FINDINGS (3 bullet points)
2. RISK ASSESSMENT (1 paragraph)
3. RECOMMENDED ACTIONS (3 bullet points)

Use formal government report language. Be specific with numbers.`;

        try {
            const result = await this.model.generateContent(prompt);
            return result.response.text();
        } catch (error) {
            logger.error(`Gemini API error: ${error.message}`);
            return this.generateFallbackSummary(stats, districts, regionCode);
        }
    }

    /**
     * Generate fallback summary without AI
     */
    generateFallbackSummary(stats, districts, regionCode) {
        const criticalPercent = stats.total > 0 ? ((stats.critical / stats.total) * 100).toFixed(1) : 0;
        const safePercent = stats.total > 0 ? ((stats.safe / stats.total) * 100).toFixed(1) : 0;

        return `EXECUTIVE SUMMARY: ${regionCode} Groundwater Status

KEY FINDINGS:
• ${stats.total} monitoring stations analyzed across the region
• ${stats.critical} stations (${criticalPercent}%) are in critical condition with water levels below -20m
• ${stats.safe} stations (${safePercent}%) maintain safe water levels above -5m

RISK ASSESSMENT:
The overall risk score for ${regionCode} is ${stats.riskScore}/100, indicating ${stats.riskScore > 50 ? 'elevated concern requiring immediate attention' : 'moderate conditions with continued monitoring recommended'}. The regional trend is ${stats.trend.toLowerCase()}, with average groundwater level at ${stats.avgLevel ? stats.avgLevel.toFixed(2) : 'N/A'} meters.

RECOMMENDED ACTIONS:
• Prioritize intervention in high-risk districts with critical water levels
• Implement water harvesting structures in over-exploited zones
• Strengthen monitoring coverage and data collection frequency

Report generated: ${new Date().toISOString()}`;
    }

    /**
     * Create PDF document
     */
    async createPDF(data) {
        return new Promise((resolve, reject) => {
            try {
                const doc = new PDFDocument({
                    margin: 50,
                    size: 'A4'
                });
                const chunks = [];

                doc.on('data', chunk => chunks.push(chunk));
                doc.on('end', () => resolve(Buffer.concat(chunks)));
                doc.on('error', reject);

                // Header
                doc.fontSize(22).font('Helvetica-Bold')
                    .text(data.title, { align: 'center' });
                doc.moveDown(0.5);

                doc.fontSize(10).font('Helvetica')
                    .text(`Generated: ${data.generatedAt.toISOString().split('T')[0]}`, { align: 'right' });
                doc.moveDown(2);

                // Statistics Table
                doc.fontSize(14).font('Helvetica-Bold')
                    .text('Current Status Overview', { underline: true });
                doc.moveDown(0.5);

                doc.fontSize(10).font('Helvetica');
                const statsTable = [
                    ['Metric', 'Value'],
                    ['Total Stations', data.stats.total.toString()],
                    ['Critical Zones', data.stats.critical.toString()],
                    ['Over-Exploited', data.stats.overExploited.toString()],
                    ['Safe Zones', data.stats.safe.toString()],
                    ['Average Level', data.stats.avgLevel ? `${data.stats.avgLevel.toFixed(2)}m` : 'N/A'],
                    ['Risk Score', `${data.stats.riskScore}/100`],
                    ['Trend', data.stats.trend]
                ];

                statsTable.forEach((row, i) => {
                    const y = doc.y;
                    doc.text(row[0], 50, y, { width: 200 });
                    doc.text(row[1], 250, y, { width: 200 });
                    doc.moveDown(0.3);
                });
                doc.moveDown(1.5);

                // Executive Summary
                doc.fontSize(14).font('Helvetica-Bold')
                    .text('Executive Summary', { underline: true });
                doc.moveDown(0.5);

                doc.fontSize(10).font('Helvetica')
                    .text(data.summary, { align: 'justify', lineGap: 2 });
                doc.moveDown(1.5);

                // District Rankings
                if (data.districts && data.districts.length > 0) {
                    doc.fontSize(14).font('Helvetica-Bold')
                        .text('District Risk Rankings', { underline: true });
                    doc.moveDown(0.5);

                    doc.fontSize(9).font('Helvetica');
                    data.districts.slice(0, 10).forEach((d, i) => {
                        doc.text(`${i + 1}. ${d.name}: ${d.totalStations} stations, ${d.critical} critical, Risk: ${d.riskScore}/100`);
                        doc.moveDown(0.2);
                    });
                }

                // Footer
                doc.moveDown(2);
                doc.fontSize(8).font('Helvetica')
                    .text('This report was generated by SUBTERRA Groundwater Monitoring System', { align: 'center' });
                doc.text('Data Source: DWLR Stations via India-WRIS', { align: 'center' });

                doc.end();
            } catch (error) {
                reject(error);
            }
        });
    }
}

export const policyBriefService = new PolicyBriefService();
