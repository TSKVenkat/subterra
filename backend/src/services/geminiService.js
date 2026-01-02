import axios from 'axios';
import { logger } from '../utils/logger.js';

const GEMINI_URL = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent';

/**
 * Gemini API Service for AI-powered insights
 */
export class GeminiService {
    constructor() {
        this.axiosInstance = axios.create({
            timeout: 60000,
            headers: {
                'Content-Type': 'application/json'
            }
        });
    }

    get apiKey() {
        return process.env.GEMINI_API_KEY;
    }

    /**
     * Generate water management insight for a state
     */
    async generateInsight(stateCode, stateData, language = 'en') {
        if (!this.apiKey) {
            logger.warn('Gemini API key not configured - using fallback');
            return this.generateFallbackInsight(stateCode, stateData, language);
        }

        try {
            const prompt = this.buildInsightPrompt(stateCode, stateData, language);

            const response = await this.axiosInstance.post(
                `${GEMINI_URL}?key=${this.apiKey}`,
                {
                    contents: [{ parts: [{ text: prompt }] }],
                    generationConfig: {
                        temperature: 0.7,
                        maxOutputTokens: 2048,
                    }
                }
            );

            const content = response.data?.candidates?.[0]?.content?.parts?.[0]?.text;

            if (!content) {
                throw new Error('Empty response from Gemini API');
            }

            return this.parseInsightResponse(stateCode, content, language);

        } catch (error) {
            logger.error('Gemini API error:', error.message);
            return this.generateFallbackInsight(stateCode, stateData, language);
        }
    }

    /**
     * Generate seasonal report
     */
    async generateSeasonalReport(stateCode, historicalData, language = 'en') {
        const prompt = `
Analyze the following groundwater data for ${stateCode} and provide a seasonal water management report.
Language: ${this.getLanguageName(language)}

Data Summary:
- Total stations: ${historicalData.totalStations}
- Critical stations: ${historicalData.criticalStations}
- Average water level: ${historicalData.averageLevel}m
- Trend: ${historicalData.trend}
- Recent rainfall: ${historicalData.rainfall}mm

Provide:
1. Current Season Assessment
2. Comparison with Previous Year
3. Prediction for Next 3 Months
4. Recommended Actions for Farmers
5. Water Conservation Tips

Format as clear, actionable advice for rural farmers.
`;

        return this.callGemini(prompt, stateCode, language);
    }

    /**
     * Generate policy recommendations
     */
    async generatePolicyRecommendations(multiStateData, language = 'en') {
        const prompt = `
Based on groundwater data from multiple states in India, provide policy recommendations.
Language: ${this.getLanguageName(language)}

Regional Summary:
${JSON.stringify(multiStateData, null, 2)}

Provide recommendations for:
1. Water allocation priorities
2. Irrigation scheduling
3. Crop planning suggestions
4. Community action plans
5. Government policy suggestions

Focus on practical, implementable solutions.
`;

        return this.callGemini(prompt, 'NATIONAL', language);
    }

    async callGemini(prompt, stateCode, language) {
        if (!this.apiKey) {
            return this.generateFallbackInsight(stateCode, {}, language);
        }

        try {
            const response = await this.axiosInstance.post(
                `${GEMINI_URL}?key=${this.apiKey}`,
                {
                    contents: [{ parts: [{ text: prompt }] }],
                    generationConfig: {
                        temperature: 0.7,
                        maxOutputTokens: 2048,
                    }
                }
            );

            const content = response.data?.candidates?.[0]?.content?.parts?.[0]?.text;
            return this.parseInsightResponse(stateCode, content, language);

        } catch (error) {
            logger.error('Gemini API error:', error.message);
            throw error;
        }
    }

    buildInsightPrompt(stateCode, data, language) {
        return `
You are an expert water resource management advisor in India.
Analyze the following groundwater data and provide actionable insights.
Respond in ${this.getLanguageName(language)}.

State: ${stateCode}
Data Summary:
- Total DWLR Stations: ${data.totalStations || 'N/A'}
- Critical Level Stations: ${data.criticalStations || 'N/A'}
- Average Water Level: ${data.averageLevel || 'N/A'} meters below ground
- Trend: ${data.trend || 'N/A'}
- Recent Rainfall: ${data.rainfall || 'N/A'} mm

Provide:
1. Overall Assessment (2-3 sentences)
2. Risk Level (LOW/MODERATE/HIGH/CRITICAL)
3. Top 3 Recommendations for farmers
4. Water conservation tips
5. Predicted outlook for next month

Keep language simple for rural farmers.
`;
    }

    parseInsightResponse(stateCode, content, language) {
        // Extract risk level from content
        let riskLevel = 'MODERATE';
        if (content.toLowerCase().includes('critical')) riskLevel = 'CRITICAL';
        else if (content.toLowerCase().includes('high')) riskLevel = 'HIGH';
        else if (content.toLowerCase().includes('low')) riskLevel = 'LOW';

        // Extract recommendations
        const recommendations = this.extractRecommendations(content);

        return {
            stateCode,
            content,
            summary: content.substring(0, 200) + '...',
            recommendations,
            riskLevel,
            generatedAt: new Date().toISOString(),
            language
        };
    }

    extractRecommendations(content) {
        const recommendations = [];
        const lines = content.split('\n');

        for (const line of lines) {
            if (line.match(/^\d+\.|^-|^•/) && line.length > 10) {
                recommendations.push(line.replace(/^\d+\.|^-|^•/, '').trim());
            }
        }

        return recommendations.slice(0, 5);
    }

    generateFallbackInsight(stateCode, data, language) {
        const riskLevel = data.criticalStations > 5 ? 'HIGH' : 'MODERATE';

        return {
            stateCode,
            content: `Water level analysis for ${stateCode}. Current status requires attention. Please conserve water and follow local irrigation guidelines.`,
            summary: `Groundwater status for ${stateCode} - ${riskLevel} risk level`,
            recommendations: [
                'Monitor water levels regularly',
                'Use drip irrigation where possible',
                'Reduce pumping during peak hours',
                'Consider rainwater harvesting',
                'Follow crop rotation practices'
            ],
            riskLevel,
            generatedAt: new Date().toISOString(),
            language
        };
    }

    getLanguageName(code) {
        const languages = {
            en: 'English',
            hi: 'Hindi',
            ta: 'Tamil',
            te: 'Telugu',
            kn: 'Kannada',
            ml: 'Malayalam',
            bn: 'Bengali',
            gu: 'Gujarati',
            mr: 'Marathi',
            pa: 'Punjabi',
            or: 'Odia'
        };
        return languages[code] || 'English';
    }

    /**
     * Policy Chat Agent - chat with context and tool use
     */
    async chatWithPolicyAgent(message, context = {}) {
        if (!this.apiKey) {
            return {
                response: "I'm sorry, the AI service is not configured. Please contact your administrator.",
                toolsCalled: [],
                error: true
            };
        }

        // Query RAG for relevant document context
        let ragContext = '';
        const toolsCalled = [];
        try {
            const ragResults = await this.queryRAG(message);
            if (ragResults && ragResults.length > 0) {
                ragContext = '\n\n### Relevant Document Excerpts:\n' +
                    ragResults.map((r, i) => `[${i + 1}] From "${r.source}" (Page ${r.page}):\n${r.content}`).join('\n\n');
                toolsCalled.push('RAG_SEARCH');
            }
        } catch (ragError) {
            logger.warn('RAG query failed, proceeding without document context:', ragError.message);
        }

        const systemPrompt = `You are SubterraGPT, an AI assistant for water resource policy makers in India.
You have access to real-time groundwater data, scenario simulations, alert systems, and uploaded policy documents.
Current context: State: ${context.state || 'All India'}, Region: ${context.regionCode || 'National'}

When users ask about:
- Current water status: Provide statistics and risk levels
- Predictions: Explain trends and forecasts
- Simulations: Describe scenario outcomes
- Alerts: List active alerts and recommendations
- Documents/Reports: Reference the provided document excerpts

If document excerpts are provided, cite them in your response with [1], [2] etc.
Be concise, data-driven, and provide actionable insights.
If you don't have specific data, say so clearly.`;

        try {
            const response = await this.axiosInstance.post(
                `${GEMINI_URL}?key=${this.apiKey}`,
                {
                    contents: [
                        { role: 'user', parts: [{ text: systemPrompt }] },
                        { role: 'model', parts: [{ text: 'Understood. I am SubterraGPT, ready to assist with water resource management. How can I help you today?' }] },
                        { role: 'user', parts: [{ text: this.buildContextualMessage(message, context, ragContext) }] }
                    ],
                    generationConfig: {
                        temperature: 0.7,
                        maxOutputTokens: 1024,
                    }
                }
            );

            const content = response.data?.candidates?.[0]?.content?.parts?.[0]?.text;

            if (!content) {
                throw new Error('Empty response from Gemini API');
            }

            return {
                response: content,
                toolsCalled,
                error: false
            };

        } catch (error) {
            logger.error('Policy agent chat error:', error.message);
            return {
                response: `I encountered an error processing your request: ${error.message}. Please try again.`,
                toolsCalled,
                error: true
            };
        }
    }

    /**
     * Query RAG service for relevant document chunks
     */
    async queryRAG(query, topK = 3) {
        const ragUrl = process.env.RAG_SERVICE_URL || 'http://localhost:8001';
        try {
            const response = await this.axiosInstance.post(`${ragUrl}/query`, {
                query,
                top_k: topK
            }, { timeout: 5000 });

            return response.data?.results || [];
        } catch (error) {
            logger.warn('RAG service unavailable:', error.message);
            return [];
        }
    }

    buildContextualMessage(message, context, ragContext = '') {
        let contextInfo = '';

        if (context.regionStats) {
            contextInfo += `\nRegion Statistics:\n- Total stations: ${context.regionStats.total}\n- Critical: ${context.regionStats.critical}\n- Safe: ${context.regionStats.safe}\n- Risk Score: ${context.regionStats.riskScore}`;
        }

        if (context.recentAlerts && context.recentAlerts.length > 0) {
            contextInfo += `\nRecent Alerts: ${context.recentAlerts.length} active`;
        }

        return `${contextInfo}${ragContext}\n\nUser Question: ${message}`;
    }

    /**
     * Research AI Assistant - chat with data analysis context
     */
    async chatWithResearchAgent(message, context = {}) {
        if (!this.apiKey) {
            return {
                response: "I'm sorry, the AI service is not configured. Please contact your administrator.",
                toolsCalled: [],
                error: true
            };
        }

        // Query RAG for relevant research papers/reports
        let ragContext = '';
        const toolsCalled = [];
        try {
            const ragResults = await this.queryRAG(message, 5);
            if (ragResults && ragResults.length > 0) {
                ragContext = '\n\n### Relevant Research Documents:\n' +
                    ragResults.map((r, i) => `[${i + 1}] From "${r.source}" (Page ${r.page}):\n${r.content}`).join('\n\n');
                toolsCalled.push('RAG_SEARCH');
            }
        } catch (ragError) {
            logger.warn('RAG query failed:', ragError.message);
        }

        const systemPrompt = `You are SubterraGPT Research Assistant, an AI helper for water science researchers.
You specialize in:
- Groundwater data analysis and interpretation
- Statistical methodology suggestions (correlation, regression, time-series)
- Research hypothesis formulation and testing
- Literature review assistance
- Data quality assessment

Current research context:
- Dataset: ${context.datasetName || 'Groundwater readings'}
- Records: ${context.totalRecords || 'N/A'}
- Date Range: ${context.dateRange || 'N/A'}
- States: ${context.states?.join(', ') || 'All India'}

When providing analysis:
- Be scientifically rigorous
- Suggest appropriate statistical tests
- Cite document excerpts if provided [1], [2], etc.
- Recommend visualization approaches
- Point out potential confounding variables`;

        try {
            const response = await this.axiosInstance.post(
                `${GEMINI_URL}?key=${this.apiKey}`,
                {
                    contents: [
                        { role: 'user', parts: [{ text: systemPrompt }] },
                        { role: 'model', parts: [{ text: 'I am SubterraGPT Research Assistant, ready to help with your groundwater research. I can assist with data analysis, methodology, and literature review. What would you like to explore?' }] },
                        { role: 'user', parts: [{ text: `${ragContext}\n\nResearch Question: ${message}` }] }
                    ],
                    generationConfig: {
                        temperature: 0.5,
                        maxOutputTokens: 1500,
                    }
                }
            );

            const content = response.data?.candidates?.[0]?.content?.parts?.[0]?.text;

            if (!content) {
                throw new Error('Empty response from Gemini API');
            }

            return {
                response: content,
                toolsCalled,
                error: false
            };

        } catch (error) {
            logger.error('Research agent chat error:', error.message);
            return {
                response: `I encountered an error: ${error.message}. Please try again.`,
                toolsCalled,
                error: true
            };
        }
    }
}
