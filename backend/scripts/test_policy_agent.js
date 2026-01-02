import dotenv from 'dotenv';
import { GeminiService } from '../src/services/geminiService.js';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load env from backend/.env
dotenv.config({ path: path.join(__dirname, '../.env') });

async function testAgent() {
    console.log('Testing Policy Chat Agent...');

    if (!process.env.GEMINI_API_KEY) {
        console.error('ERROR: GEMINI_API_KEY not found in .env');
        // Don't exit, let it try (it might fail gracefully or use fallback if implemented, though chat has no fallback)
    } else {
        console.log('GEMINI_API_KEY found.');
    }

    const service = new GeminiService();

    const context = {
        state: 'Karnataka',
        regionCode: 'KA',
        regionStats: {
            total: 150,
            critical: 45,
            safe: 105,
            riskScore: 75
        },
        recentAlerts: [
            { id: '1', type: 'CRITICAL', message: 'Water level critical in Bangalore Urban' }
        ]
    };

    const queries = [
        "What is the current water status in Karnataka?",
        "Are there any active alerts I should be aware of?",
        "What policy recommendations do you have for the critical districts?"
    ];

    for (const query of queries) {
        console.log(`\n--------------------------------------------------`);
        console.log(`User: ${query}`);
        console.log('Agent thinking...');
        try {
            const result = await service.chatWithPolicyAgent(query, context);
            if (result.error) {
                console.error('Agent Error:', result.response);
            } else {
                console.log(`Agent: ${result.response}`);
                if (result.toolsCalled && result.toolsCalled.length > 0) {
                    console.log(`Tools used: ${result.toolsCalled.join(', ')}`);
                }
            }
        } catch (e) {
            console.error('Test failed:', e);
        }
    }
}

testAgent();
