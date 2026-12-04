import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import mongoose from 'mongoose';
import { config } from './config/env.js';
import { requireAuth } from './middleware/auth.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import authRoutes from './routes/auth.routes.js';
import collectionRoutes from './routes/collection.routes.js';
import jobsRoutes from './routes/jobs.routes.js';
import dashboardRoutes from './routes/dashboard.routes.js';
import resumeRoutes from './routes/resume.routes.js';
import settingsRoutes from './routes/settings.routes.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', config.trustProxy);

  app.use(helmet());
  app.use(cors({ origin: config.clientOrigins, credentials: true }));
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, db: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected', time: new Date().toISOString() });
  });

  app.use('/api/auth', authRoutes);

  // Everything below requires a signed-in session.
  app.use('/api/collection', requireAuth, collectionRoutes);
  app.use('/api/jobs', requireAuth, jobsRoutes);
  app.use('/api/dashboard', requireAuth, dashboardRoutes);
  app.use('/api/resume', requireAuth, resumeRoutes);
  app.use('/api/settings', requireAuth, settingsRoutes);

  app.use('/api', notFound);
  app.use(errorHandler);
  return app;
}
