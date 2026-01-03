import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { createHandler } from 'graphql-http/lib/use/express';
import { schema } from './graphql/schema.js';
import { resolvers } from './graphql/resolvers.js';
import { initializeFirebase } from './config/firebase.js';
import { initializeRedis } from './config/redis.js';
import { CronManager } from './services/cronManager.js';
import { logger } from './utils/logger.js';
import apiRoutes from './routes/api.js';
import uploadRoutes from './routes/upload.js';

const app = express();
const PORT = process.env.PORT || 5000;

// Initialize services
async function initializeServices() {
  try {
    await initializeFirebase();
    logger.info('✅ Firebase initialized');

    await initializeRedis();
    logger.info('✅ Redis initialized');

    const cronManager = new CronManager();
    await cronManager.initializeJobs();
    logger.info('✅ Cron jobs initialized');
  } catch (error) {
    logger.error('❌ Failed to initialize services:', error);
  }
}

// Middleware
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'healthy', timestamp: new Date().toISOString() });
});

// REST API routes (for external API key access)
app.use('/api/v1', apiRoutes);
app.use('/upload', uploadRoutes);

// GraphQL endpoint using graphql-http - pass resolvers as rootValue
// Include auth context extraction for authenticated queries
app.all('/graphql', createHandler({
  schema,
  rootValue: resolvers,
  context: (req) => ({
    headers: req.headers,
    userId: null, // Will be set by resolver if auth needed
    authenticated: false
  })
}));

// Simple GraphiQL interface (for development)
if (process.env.NODE_ENV !== 'production') {
  app.get('/', (req, res) => {
    res.send(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Subterra GraphQL</title>
          <style>
            body { font-family: sans-serif; max-width: 600px; margin: 50px auto; padding: 20px; }
            h1 { color: #0077B6; }
            pre { background: #f5f5f5; padding: 15px; border-radius: 8px; overflow-x: auto; }
            a { color: #0077B6; }
          </style>
        </head>
        <body>
          <h1>🌊 Subterra GraphQL API</h1>
          <p>The GraphQL endpoint is available at <a href="/graphql">/graphql</a></p>
          <p>Example query:</p>
          <pre>
{
  stations(state: "PUNJAB", limit: 10) {
    id
    name
    currentLevel
    state
  }
}
          </pre>
          <p>Use a GraphQL client like <a href="https://altairgraphql.dev/" target="_blank">Altair</a> or send POST requests to /graphql</p>
        </body>
      </html>
    `);
  });
}

// Start server
async function startServer() {
  await initializeServices();

  app.listen(PORT, () => {
    logger.info(`🚀 Subterra Backend running on port ${PORT}`);
    logger.info(`📊 GraphQL endpoint: http://localhost:${PORT}/graphql`);
  });
}

startServer();
