import axios from 'axios';
import { logger } from '../utils/logger.js';

const GEMINI_URL = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent';
const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions';
const OPENROUTER_MODEL = 'google/gemma-3-27b-it:free';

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

    get openRouterKey() {
        return process.env.OPENROUTER_API_KEY;
    }

    /**
     * Call OpenRouter API as fallback
     */
    async callOpenRouter(messages) {
        if (!this.openRouterKey) {
            logger.warn('OpenRouter API key not configured');
            throw new Error('OpenRouter API key missing');
        }

        try {
            logger.info('Falling back to OpenRouter...');
            const response = await this.axiosInstance.post(
                OPENROUTER_URL,
                {
                    model: OPENROUTER_MODEL,
                    messages: messages,
                    temperature: 0.7,
                    max_tokens: 2048
                },
                {
                    headers: {
                        'Authorization': `Bearer ${this.openRouterKey}`,
                        'HTTP-Referer': 'https://subterra.app', // Required by OpenRouter
                        'X-Title': 'Subterra'
                    }
                }
            );

            return response.data?.choices?.[0]?.message?.content;
        } catch (error) {
            logger.error(`OpenRouter API error: ${error.message}`);
            if (error.response) {
                logger.error(`OpenRouter response data: ${JSON.stringify(error.response.data)}`);
            }
            throw error;
        }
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
            logger.error(`Gemini API error: ${error.message}`);
            if (error.response) {
                logger.error(`Gemini response data: ${JSON.stringify(error.response.data)}`);
            }

            // Fallback to OpenRouter if 429 or other error
            if (this.openRouterKey) {
                try {
                    const prompt = this.buildInsightPrompt(stateCode, stateData, language);
                    const content = await this.callOpenRouter([
                        { role: 'user', content: prompt }
                    ]);
                    if (content) {
                        return this.parseInsightResponse(stateCode, content, language);
                    }
                } catch (fallbackError) {
                    logger.error('Fallback failed:', fallbackError.message);
                }
            }

            return this.generateFallbackInsight(stateCode, stateData, language);
        }
    }

    /**
     * Generate seasonal report
     */
    async generateSeasonalReport(stateCode, historicalData, language = 'en') {
        const prompt = `
Analyze the groundwater data for ${stateCode} and provide a direct seasonal water management report.
Language: ${this.getLanguageName(language)}

Data Summary:
- Total stations: ${historicalData.totalStations}
- Critical stations: ${historicalData.criticalStations}
- Average water level: ${historicalData.averageLevel}m
- Trend: ${historicalData.trend}
- Recent rainfall: ${historicalData.rainfall}mm

Directives:
- Speak with authority.
- Do not use phrases like "based on the data provided".
- Directly state the assessment and recommendations.
- Focus on actionable advice for farmers.

Provide:
1. Current Season Assessment
2. Comparison with Previous Year
3. Prediction for Next 3 Months
4. Recommended Actions for Farmers
5. Water Conservation Tips
`;

        return this.callGemini(prompt, stateCode, language);
    }

    /**
     * Generate policy recommendations
     */
    async generatePolicyRecommendations(multiStateData, language = 'en') {
        const prompt = `
Provide authoritative policy recommendations based on groundwater data.
Language: ${this.getLanguageName(language)}

Regional Summary:
${JSON.stringify(multiStateData, null, 2)}

Directives:
- Be concise and professional.
- Avoid meta-commentary about the data source.
- Focus on practical, implementable solutions.

Provide recommendations for:
1. Water allocation priorities
2. Irrigation scheduling
3. Crop planning suggestions
4. Community action plans
5. Government policy suggestions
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
            logger.error(`Gemini API error: ${error.message}`);
            if (error.response) {
                logger.error(`Gemini response data: ${JSON.stringify(error.response.data)}`);
            }

            // Fallback to OpenRouter
            if (this.openRouterKey) {
                try {
                    const content = await this.callOpenRouter([
                        { role: 'user', content: prompt }
                    ]);
                    if (content) {
                        return this.parseInsightResponse(stateCode, content, language);
                    }
                } catch (fallbackError) {
                    logger.error('Fallback failed:', fallbackError.message);
                }
            }

            throw error;
        }
    }

    buildInsightPrompt(stateCode, data, language) {
        return `
You are an expert water resource management advisor.
Analyze the groundwater data for ${stateCode} and provide actionable insights.
Respond in ${this.getLanguageName(language)}.

Data Summary:
- Total DWLR Stations: ${data.totalStations || 'N/A'}
- Critical Level Stations: ${data.criticalStations || 'N/A'}
- Average Water Level: ${data.averageLevel || 'N/A'} meters below ground
- Trend: ${data.trend || 'N/A'}
- Recent Rainfall: ${data.rainfall || 'N/A'} mm

Directives:
- Speak directly and with authority.
- Do not mention "provided data" or "context".
- State the risk level clearly.
- Keep language simple for rural farmers.

Provide:
1. Overall Assessment (2-3 sentences)
2. Risk Level (LOW/MODERATE/HIGH/CRITICAL)
3. Top 3 Recommendations for farmers
4. Water conservation tips
5. Predicted outlook for next month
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
        // ... (RAG logic remains same)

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

        const systemPrompt = `You are SubterraGPT, an expert water resource policy advisor for India.
You have direct access to real-time groundwater data, simulations, and official reports.
Current focus: State: ${context.state || 'All India'}, Region: ${context.regionCode || 'National'}

Guidelines:
- Speak with authority and directness.
- DO NOT mention "provided documents", "context provided", or "initial context".
- Instead of "The documents show...", say "Data for Karnataka indicates..." or "According to the 2023 report...".
- If asked about a specific state (e.g., Karnataka), focus ONLY on that state unless comparison is requested.
- Use the provided data to answer directly.
- Be concise and professional.

When citing sources, integrate them naturally (e.g., "As seen in the CGWB 2023 report [1]...") rather than listing them as external attachments.`;

        const messages = [
            { role: 'system', content: systemPrompt }, // OpenRouter uses 'system' role
            { role: 'assistant', content: `Understood. I am ready to advise on water resources for ${context.state || 'India'}.` },
            { role: 'user', content: this.buildContextualMessage(message, context, ragContext) }
        ];

        // Gemini format
        const geminiContents = [
            { role: 'user', parts: [{ text: systemPrompt }] },
            { role: 'model', parts: [{ text: `Understood. I am ready to advise on water resources for ${context.state || 'India'}.` }] },
            { role: 'user', parts: [{ text: this.buildContextualMessage(message, context, ragContext) }] }
        ];

        if (!this.apiKey) {
            // Try OpenRouter directly if no Gemini key
            if (this.openRouterKey) {
                try {
                    const content = await this.callOpenRouter(messages);
                    return { response: content, toolsCalled, error: false };
                } catch (e) {
                    return { response: "AI service unavailable.", toolsCalled, error: true };
                }
            }
            return { response: "AI service not configured.", toolsCalled, error: true };
        }

        try {
            const response = await this.axiosInstance.post(
                `${GEMINI_URL}?key=${this.apiKey}`,
                {
                    contents: geminiContents,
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
            logger.error(`Policy agent chat error: ${error.message}`);
            if (error.response) {
                logger.error(`Gemini response data: ${JSON.stringify(error.response.data)}`);
            }

            // Fallback to OpenRouter
            if (this.openRouterKey) {
                try {
                    const content = await this.callOpenRouter(messages);
                    return { response: content, toolsCalled, error: false };
                } catch (fallbackError) {
                    logger.error('Fallback failed:', fallbackError.message);
                }
            }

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
        // ... (RAG logic remains same)

        // Query RAG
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

        const messages = [
            { role: 'system', content: systemPrompt },
            { role: 'assistant', content: 'I am SubterraGPT Research Assistant, ready to help with your groundwater research. I can assist with data analysis, methodology, and literature review. What would you like to explore?' },
            { role: 'user', content: `${ragContext}\n\nResearch Question: ${message}` }
        ];

        const geminiContents = [
            { role: 'user', parts: [{ text: systemPrompt }] },
            { role: 'model', parts: [{ text: 'I am SubterraGPT Research Assistant, ready to help with your groundwater research. I can assist with data analysis, methodology, and literature review. What would you like to explore?' }] },
            { role: 'user', parts: [{ text: `${ragContext}\n\nResearch Question: ${message}` }] }
        ];

        if (!this.apiKey) {
            if (this.openRouterKey) {
                try {
                    const content = await this.callOpenRouter(messages);
                    return { response: content, toolsCalled, error: false };
                } catch (e) {
                    return { response: "AI service unavailable.", toolsCalled, error: true };
                }
            }
            return { response: "AI service not configured.", toolsCalled, error: true };
        }

        try {
            const response = await this.axiosInstance.post(
                `${GEMINI_URL}?key=${this.apiKey}`,
                {
                    contents: geminiContents,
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
            logger.error(`Research agent chat error: ${error.message}`);
            if (error.response) {
                logger.error(`Gemini response data: ${JSON.stringify(error.response.data)}`);
            }

            // Fallback to OpenRouter
            if (this.openRouterKey) {
                try {
                    const content = await this.callOpenRouter(messages);
                    return { response: content, toolsCalled, error: false };
                } catch (fallbackError) {
                    logger.error('Fallback failed:', fallbackError.message);
                }
            }

            return {
                response: `I encountered an error: ${error.message}. Please try again.`,
                toolsCalled,
                error: true
            };
        }
    }
}
