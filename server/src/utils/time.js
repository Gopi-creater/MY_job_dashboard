/**
 * Converts an ISO-8601 timestamp (e.g. "2026-12-03T11:22:16.683Z") to Unix epoch milliseconds.
 * Date.parse treats the trailing "Z" / offset correctly, so the result is always UTC-based.
 * Returns null for missing or unparseable values instead of NaN.
 */
export function isoToEpoch(value) {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (value instanceof Date) {
    const t = value.getTime();
    return Number.isFinite(t) ? t : null;
  }
  const t = Date.parse(String(value));
  return Number.isFinite(t) ? t : null;
}

export function isoToDate(value) {
  const epoch = isoToEpoch(value);
  return epoch === null ? null : new Date(epoch);
}

/** Freshness options shown on the dashboard, keyed by the value the client sends. */
export const FRESHNESS_WINDOWS = {
  '1h': 1 * 60 * 60 * 1000,
  '5h': 5 * 60 * 60 * 1000,
  '12h': 12 * 60 * 60 * 1000,
  '24h': 24 * 60 * 60 * 1000,
  '48h': 48 * 60 * 60 * 1000,
  '72h': 72 * 60 * 60 * 1000,
  '1w': 7 * 24 * 60 * 60 * 1000,
  '2w': 14 * 24 * 60 * 60 * 1000,
};

export const DEFAULT_FRESHNESS = '5h';

/** Returns the epoch-ms lower bound for a freshness key, or null for "all". */
export function freshnessCutoff(key, now = Date.now()) {
  if (!key || key === 'all') return null;
  const windowMs = FRESHNESS_WINDOWS[key];
  return windowMs ? now - windowMs : null;
}
