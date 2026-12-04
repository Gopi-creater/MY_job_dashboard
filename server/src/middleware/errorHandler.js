import { ZodError } from 'zod';
import multer from 'multer';
import mongoose from 'mongoose';
import { logger } from '../utils/logger.js';
import { config } from '../config/env.js';

export function notFound(req, res) {
  res.status(404).json({ error: `Route not found: ${req.method} ${req.originalUrl}` });
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, _next) {
  if (err instanceof ZodError) {
    return res.status(400).json({
      error: 'Invalid request',
      details: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
    });
  }
  if (err instanceof multer.MulterError) {
    const message = err.code === 'LIMIT_FILE_SIZE' ? 'Resume file is too large.' : err.message;
    return res.status(400).json({ error: message });
  }
  if (err instanceof mongoose.Error.CastError) {
    return res.status(400).json({ error: `Invalid ${err.path}: ${err.value}` });
  }
  const status = err.status || err.statusCode || 500;
  if (status >= 500) logger.error(`${req.method} ${req.originalUrl} failed:`, err);
  return res.status(status).json({
    error: status >= 500 && config.isProduction ? 'Internal server error' : err.message,
    ...(err.details ? { details: err.details } : {}),
  });
}
