import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../utils/http.js';
import { cancelCollection, getCollectionStatus, startCollection } from '../services/protocoljobs/collectionService.js';
import { CollectionRun } from '../models/CollectionRun.js';

const router = Router();

const startSchema = z.object({ resumeFromLastCursor: z.boolean().optional() }).strict().default({});

// POST /api/collection/start - kicks off a background run and returns immediately (202).
router.post(
  '/start',
  asyncHandler(async (req, res) => {
    const options = startSchema.parse(req.body ?? {});
    const run = await startCollection(options);
    res.status(202).json({ started: true, run });
  })
);

// GET /api/collection/status - live progress of the running job, or the last finished run.
router.get(
  '/status',
  asyncHandler(async (_req, res) => {
    res.json(await getCollectionStatus());
  })
);

router.post(
  '/cancel',
  asyncHandler(async (_req, res) => {
    res.json(cancelCollection());
  })
);

router.get(
  '/history',
  asyncHandler(async (_req, res) => {
    const runs = await CollectionRun.find({}, { pages: 0 }).sort({ startedAt: -1 }).limit(20).lean();
    res.json({ runs });
  })
);

export default router;
