import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { graphqlHTTP } from 'express-graphql';
import { schema } from './graphql/schema.js';
import { resolvers } from './graphql/resolvers.js';
import { initializeFirebase } from './config/firebase.js';
import { initializeRedis } from './config/redis.js';
import { CronManager } from './services/cronManager.js';
import { logger } from './utils/logger.js';

dotenv.config();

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
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'healthy', timestamp: new Date().toISOString() });
});

// GraphQL endpoint
app.use('/graphql', graphqlHTTP({
  schema,
  rootValue: resolvers,
  graphiql: process.env.NODE_ENV === 'development',
}));

// Start server
async function startServer() {
  await initializeServices();
  
  app.listen(PORT, () => {
    logger.info(`🚀 Subterra Backend running on port ${PORT}`);
    logger.info(`📊 GraphQL Playground: http://localhost:${PORT}/graphql`);
  });
}

startServer();
