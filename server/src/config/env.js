import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const list = (value, fallback) =>
  (value ?? fallback)
    .split(',')
    .map((v) => v.trim())
    .filter(Boolean);

const int = (value, fallback) => {
  const n = Number.parseInt(value, 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
};

function required(name) {
  const value = process.env[name];
  if (!value || !value.trim()) {
    throw new Error(`Missing required environment variable ${name}. Copy server/.env.example to server/.env and fill it in.`);
  }
  return value.trim();
}

export const config = {
  port: int(process.env.PORT, 5000),
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction: process.env.NODE_ENV === 'production',
  // Allowed browser origins (comma separated), e.g. your Vercel URL in production.
  clientOrigins: list(process.env.CLIENT_ORIGIN, 'http://localhost:5173,http://localhost:5174'),
  // Proxy hops in front of the app. Render puts one load balancer in front; locally there is none.
  trustProxy: (() => {
    const v = (process.env.TRUST_PROXY || '').trim();
    if (!v) return process.env.NODE_ENV === 'production' ? 1 : 'loopback';
    return /^d+$/.test(v) ? Number(v) : v === 'true' ? true : v === 'false' ? false : v;
  })(),

  mongoUri: required('MONGODB_URI'),
  // Database name. Lets you paste an Atlas connection string that has no "/dbname" in it.
  mongoDbName: (process.env.MONGODB_DB_NAME || '').trim() || undefined,
  collections: {
    protocoljobs: process.env.PROTOCOL_JOBS_COLLECTION || 'protocol_ai',
  },

  auth: {
    adminEmail: (process.env.ADMIN_EMAIL || '').trim().toLowerCase(),
    adminPassword: process.env.ADMIN_PASSWORD || '',
    jwtSecret: required('JWT_SECRET'),
    jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
    cookieName: 'jt_session',
  },

  protocolJobs: {
    apiUrl: process.env.PROTOCOL_JOBS_API_URL || 'https://api.protocoljobs.ai/api/jobs/search',
    cookie: (process.env.PROTOCOL_JOBS_COOKIE || '').trim(),
    filters: {
      domain: list(process.env.PROTOCOL_JOBS_DOMAINS, 'fullstack,backend,frontend'),
      experienceBands: list(process.env.PROTOCOL_JOBS_EXPERIENCE_BANDS, 'zeroThree'),
      jobFreshness: [],
      locations: list(process.env.PROTOCOL_JOBS_LOCATIONS, 'BENGALURU,CHENNAI,COIMBATORE,KOCHI,TRIVANDRUM,ERODE'),
    },
  },

  collection: {
    pageLimit: Math.min(int(process.env.COLLECTION_PAGE_LIMIT, 20), 20),
    maxPages: int(process.env.COLLECTION_MAX_PAGES, 500),
    maxDurationMs: int(process.env.COLLECTION_MAX_DURATION_MINUTES, 30) * 60 * 1000,
    requestDelayMs: int(process.env.COLLECTION_REQUEST_DELAY_MS, 700),
    maxRetries: int(process.env.COLLECTION_MAX_RETRIES, 5),
    retryBaseMs: int(process.env.COLLECTION_RETRY_BASE_MS, 1000),
    requestTimeoutMs: int(process.env.COLLECTION_REQUEST_TIMEOUT_MS, 30000),
  },

  resume: {
    maxSizeBytes: int(process.env.RESUME_MAX_SIZE_MB, 5) * 1024 * 1024,
  },

  // Hard filters applied by this app. ProtocolJobs returns many jobs "beyond your filters"
  // (other states, 3+ years), so jobs failing these are not stored and not shown.
  jobFilters: {
    allowedStates: list(process.env.JOB_ALLOWED_STATES, 'TAMIL_NADU,KERALA,KARNATAKA').map((s) =>
      s.toUpperCase().replace(/\s+/g, '_')
    ),
    // A job is kept only if its minimum required experience is at most this many years.
    maxMinExperienceYears: (() => {
      const n = Number.parseFloat(process.env.JOB_MAX_MIN_EXPERIENCE_YEARS);
      return Number.isFinite(n) && n >= 0 ? n : 2;
    })(),
    allowRemote: (process.env.JOB_ALLOW_REMOTE || 'true').toLowerCase() !== 'false',
  },

  // The candidate's search preferences. Used by the matcher alongside the parsed resume.
  preferences: {
    targetRoles: [
      'Full Stack Developer',
      'Backend Developer',
      'Frontend Developer',
      'Software Engineer',
      '.NET Developer',
      'React Developer',
      'Node.js Developer',
      'JavaScript Developer',
    ],
    preferredCities: ['BENGALURU', 'CHENNAI'],
    preferredDomains: ['fullstack', 'backend', 'frontend'],
    experienceRange: { min: 0, max: 3 },
  },
};

if (config.isProduction && config.auth.jwtSecret.length < 32) {
  throw new Error('JWT_SECRET is too short for production. Use at least 32 random characters.');
}
