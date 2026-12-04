import mongoose from 'mongoose';
import { config } from './env.js';
import { logger } from '../utils/logger.js';

export async function connectDatabase() {
  mongoose.set('strictQuery', true);
  mongoose.connection.on('disconnected', () => logger.warn('MongoDB disconnected'));
  mongoose.connection.on('reconnected', () => logger.info('MongoDB reconnected'));

  await mongoose.connect(config.mongoUri, {
    serverSelectionTimeoutMS: 15000,
    autoIndex: true,
    ...(config.mongoDbName ? { dbName: config.mongoDbName } : {}),
  });
  const { host, name } = mongoose.connection;
  logger.info(`MongoDB connected (${host}/${name})`);
}

export async function disconnectDatabase() {
  await mongoose.disconnect();
}
