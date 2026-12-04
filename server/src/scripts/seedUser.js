// Creates or updates the login account from ADMIN_EMAIL / ADMIN_PASSWORD in server/.env.
// The server does this on every start too; this script is for doing it on demand.
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { ensureAdminUser } from '../services/auth/userSeed.js';

await connectDatabase();
const user = await ensureAdminUser();
console.log(user ? `Login account ready: ${user.email}` : 'ADMIN_EMAIL / ADMIN_PASSWORD are not set in server/.env');
await disconnectDatabase();
