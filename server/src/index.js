import { config } from './config/env.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';
import { createApp } from './app.js';
import { ensureAdminUser } from './services/auth/userSeed.js';
import { markInterruptedRuns } from './services/protocoljobs/collectionService.js';
import { getJobModel, JOB_SOURCES } from './models/Job.js';
import { logger } from './utils/logger.js';

async function main() {
  await connectDatabase();
  // Make sure the unique externalJobId index exists before any collection runs.
  await Promise.all(JOB_SOURCES.map((s) => getJobModel(s).syncIndexes()));
  await ensureAdminUser();
  await markInterruptedRuns();

  const app = createApp();
  const server = app.listen(config.port, () => {
    logger.info(`API listening on http://localhost:${config.port}`);
  });

  const shutdown = async (signal) => {
    logger.info(`${signal} received, shutting down`);
    server.close();
    await markInterruptedRuns().catch(() => {});
    await disconnectDatabase().catch(() => {});
    process.exit(0);
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

main().catch((err) => {
  logger.error('Failed to start server:', err.message);
  process.exit(1);
});
