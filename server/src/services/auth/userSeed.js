import bcrypt from 'bcryptjs';
import { User } from '../../models/User.js';
import { config } from '../../config/env.js';
import { logger } from '../../utils/logger.js';

/**
 * Creates the single personal account from ADMIN_EMAIL / ADMIN_PASSWORD, or updates its
 * password hash when ADMIN_PASSWORD in .env has changed. The password itself is never stored.
 */
export async function ensureAdminUser() {
  const { adminEmail, adminPassword } = config.auth;
  if (!adminEmail || !adminPassword) {
    logger.warn('ADMIN_EMAIL / ADMIN_PASSWORD not set - no login account was created.');
    return null;
  }
  const existing = await User.findOne({ email: adminEmail });
  if (!existing) {
    const user = await User.create({
      email: adminEmail,
      name: adminEmail.split('@')[0],
      passwordHash: await bcrypt.hash(adminPassword, 12),
    });
    logger.info(`Created login account ${adminEmail}`);
    return user;
  }
  if (!(await bcrypt.compare(adminPassword, existing.passwordHash))) {
    existing.passwordHash = await bcrypt.hash(adminPassword, 12);
    await existing.save();
    logger.info(`Updated password for ${adminEmail} from .env`);
  }
  return existing;
}
