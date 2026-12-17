import express from 'express';
import cors from 'cors';
import { config } from './config.js';
import { analysisRouter } from './routes/analysis.js';
import { errorHandler } from './middleware/errorHandler.js';

export function createApp() {
  const app = express();

  app.use(
    cors({
      origin: config.clientOrigin,
      methods: ['GET', 'POST', 'OPTIONS'],
    }),
  );
  app.use(express.json({ limit: '1mb' }));

  app.get('/', (_req, res) => {
    res.json({
      name: 'Multi-Document Intelligence Workbench API',
      version: '1.0.0',
      docs: '/api/health',
    });
  });

  app.use('/api', analysisRouter);

  app.use(errorHandler);
  return app;
}
