import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../utils/http.js';
import { getSetting, setSetting } from '../models/AppSetting.js';
import {
  getProtocolJobsSettings,
  PROTOCOL_SETTINGS_KEY,
  testConnection,
} from '../services/protocoljobs/protocolJobsClient.js';

const router = Router();

const describe = (s) => ({
  cookieConfigured: Boolean(s.cookie),
  cookieSource: s.cookieSource, // "app" | "env" | null - the value itself is never sent to the browser
  cookiePreview: s.cookie ? `${s.cookie.slice(0, 6)}… (${s.cookie.length} chars)` : null,
  filters: s.filters,
  updatedAt: s.updatedAt,
});

router.get(
  '/protocoljobs',
  asyncHandler(async (_req, res) => {
    res.json(describe(await getProtocolJobsSettings()));
  })
);

const list = z.array(z.string().trim().min(1).max(60)).max(30);
const updateSchema = z
  .object({
    cookie: z.string().trim().max(20000).optional(),
    clearCookie: z.boolean().optional(),
    filters: z
      .object({
        domain: list.optional(),
        experienceBands: list.optional(),
        locations: list.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

router.put(
  '/protocoljobs',
  asyncHandler(async (req, res) => {
    const body = updateSchema.parse(req.body);
    const current = await getSetting(PROTOCOL_SETTINGS_KEY, {});
    delete current.updatedAt;
    const next = { ...current };
    if (body.clearCookie) next.cookie = '';
    else if (body.cookie) next.cookie = body.cookie.replace(/^cookie:\s*/i, '');
    if (body.filters) next.filters = { ...(current.filters || {}), ...body.filters, jobFreshness: [] };
    await setSetting(PROTOCOL_SETTINGS_KEY, next);
    res.json(describe(await getProtocolJobsSettings()));
  })
);

router.post(
  '/protocoljobs/test',
  asyncHandler(async (_req, res) => {
    try {
      res.json(await testConnection());
    } catch (err) {
      res.status(err.status && err.status < 500 ? 400 : 502).json({ ok: false, error: err.message, status: err.status ?? null });
    }
  })
);

export default router;
