import axios from 'axios';
import { config } from '../../config/env.js';
import { getSetting } from '../../models/AppSetting.js';
import { logger } from '../../utils/logger.js';
import { sleep } from '../../utils/http.js';

export const PROTOCOL_SETTINGS_KEY = 'protocoljobs';

export class ProtocolJobsError extends Error {
  constructor(message, { status = null, retryable = false, body = null } = {}) {
    super(message);
    this.status = status;
    this.retryable = retryable;
    this.body = body;
  }
}

/** Session cookie + filters: the value saved from the UI wins over .env. */
export async function getProtocolJobsSettings() {
  const saved = await getSetting(PROTOCOL_SETTINGS_KEY, {});
  return {
    cookie: (saved.cookie || config.protocolJobs.cookie || '').trim(),
    cookieSource: saved.cookie ? 'app' : config.protocolJobs.cookie ? 'env' : null,
    filters: { ...config.protocolJobs.filters, ...(saved.filters || {}) },
    updatedAt: saved.updatedAt || null,
  };
}

function buildHeaders(cookie) {
  const headers = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    Origin: 'https://app.protocoljobs.ai',
    Referer: 'https://app.protocoljobs.ai/dashboard',
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
  };
  if (cookie) {
    // Accept either a raw "cookie" header value or a pasted "Bearer xyz" token.
    if (/^bearer\s+/i.test(cookie)) headers.Authorization = cookie;
    else headers.Cookie = cookie.replace(/^cookie:\s*/i, '');
  }
  return headers;
}

function retryAfterMs(headerValue) {
  if (!headerValue) return null;
  const seconds = Number(headerValue);
  if (Number.isFinite(seconds)) return seconds * 1000;
  const date = Date.parse(headerValue);
  return Number.isFinite(date) ? Math.max(0, date - Date.now()) : null;
}

/** One POST to the search endpoint. Throws ProtocolJobsError with a retryable flag. */
async function searchOnce({ filters, cursor, limit, cookie, signal }) {
  try {
    const response = await axios.post(
      config.protocolJobs.apiUrl,
      { filters, page: { limit, cursor: cursor ?? null } },
      {
        headers: buildHeaders(cookie),
        timeout: config.collection.requestTimeoutMs,
        signal,
        validateStatus: () => true,
      }
    );
    const { status, data, headers } = response;
    if (status >= 200 && status < 300) {
      if (!data || !Array.isArray(data.items)) {
        throw new ProtocolJobsError('Unexpected response from ProtocolJobs: "items" array missing', { status, body: data });
      }
      return data;
    }
    const apiMessage = typeof data === 'object' ? data?.error || data?.message : String(data || '').slice(0, 200);
    if (status === 401 || status === 403) {
      throw new ProtocolJobsError(
        `ProtocolJobs rejected the request (${status}${apiMessage ? `: ${apiMessage}` : ''}). Your session cookie is missing or expired - paste a fresh one in Setup.`,
        { status, retryable: false, body: data }
      );
    }
    if (status === 429 || status >= 500) {
      const err = new ProtocolJobsError(`ProtocolJobs returned ${status}${apiMessage ? `: ${apiMessage}` : ''}`, {
        status,
        retryable: true,
        body: data,
      });
      err.retryAfterMs = retryAfterMs(headers['retry-after']);
      throw err;
    }
    throw new ProtocolJobsError(`ProtocolJobs returned ${status}${apiMessage ? `: ${apiMessage}` : ''}`, { status, body: data });
  } catch (err) {
    if (err instanceof ProtocolJobsError) throw err;
    if (axios.isCancel(err) || err.name === 'CanceledError') throw new ProtocolJobsError('Request cancelled', { retryable: false });
    // Network errors / timeouts are worth retrying.
    throw new ProtocolJobsError(`Network error calling ProtocolJobs: ${err.code || ''} ${err.message}`.trim(), { retryable: true });
  }
}

/**
 * Fetches one page with exponential backoff (1s, 2s, 4s, ... + jitter), honouring Retry-After.
 * Returns { data, attempts }.
 */
export async function fetchPageWithRetry({ filters, cursor, limit, cookie, signal, onRetry }) {
  const { maxRetries, retryBaseMs } = config.collection;
  let attempt = 0;
  for (;;) {
    attempt += 1;
    try {
      const data = await searchOnce({ filters, cursor, limit, cookie, signal });
      return { data, attempts: attempt };
    } catch (err) {
      if (!err.retryable || attempt > maxRetries || signal?.aborted) throw err;
      const backoff = retryBaseMs * 2 ** (attempt - 1);
      const jitter = Math.round(Math.random() * retryBaseMs * 0.3);
      const wait = Math.min(Math.max(err.retryAfterMs ?? 0, backoff + jitter), 60_000);
      logger.warn(`ProtocolJobs page request failed (attempt ${attempt}/${maxRetries + 1}): ${err.message}. Retrying in ${wait}ms`);
      onRetry?.({ attempt, wait, error: err });
      await sleep(wait);
    }
  }
}

/** Single small request used by the Setup screen to check the session works. */
export async function testConnection() {
  const settings = await getProtocolJobsSettings();
  if (!settings.cookie) {
    throw new ProtocolJobsError('No ProtocolJobs session cookie configured yet.', { status: 400 });
  }
  const data = await searchOnce({ filters: settings.filters, cursor: null, limit: 1, cookie: settings.cookie });
  return {
    ok: true,
    totalCount: data.totalCount ?? null,
    personalization: data.personalization?.status ?? null,
    sampleTitle: data.items?.[0]?.title ?? null,
    hasNextCursor: Boolean(data.pageInfo?.nextCursor),
  };
}
