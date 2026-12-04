import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { APPLICATION_STATUSES, getJobModel } from '../models/Job.js';
import { asyncHandler, HttpError } from '../utils/http.js';
import { buildJobFilter, jobListQuerySchema, SORTS } from '../services/jobs/jobQuery.js';

const router = Router();

const sourceOf = (req) => (typeof req.query.source === 'string' && req.query.source) || 'protocoljobs';

function objectId(id) {
  if (!mongoose.isValidObjectId(id)) throw new HttpError(400, 'Invalid job id');
  return new mongoose.Types.ObjectId(id);
}

// GET /api/jobs - filtered, paginated list straight from MongoDB.
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const q = jobListQuerySchema.parse(req.query);
    const Job = getJobModel(q.source);
    const filter = buildJobFilter(q);
    const [items, total] = await Promise.all([
      Job.find(filter)
        .sort(SORTS[q.sort])
        .skip((q.page - 1) * q.limit)
        .limit(q.limit)
        .select({ 'derived.searchText': 0, 'derived.dataHash': 0 })
        .lean(),
      Job.countDocuments(filter),
    ]);
    res.json({
      items,
      page: q.page,
      limit: q.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / q.limit)),
      freshness: q.freshness,
    });
  })
);

// GET /api/jobs/filters - distinct values for the filter dropdowns within the freshness window.
router.get(
  '/filters',
  asyncHandler(async (req, res) => {
    const q = jobListQuerySchema.parse({ freshness: req.query.freshness, source: req.query.source, scope: req.query.scope });
    const Job = getJobModel(q.source);
    const filter = buildJobFilter(q);
    const [companies, cities, domains] = await Promise.all([
      Job.distinct('derived.companyName', filter),
      Job.distinct('derived.cities', filter),
      Job.distinct('derived.domain', filter),
    ]);
    const sort = (arr) => arr.filter(Boolean).sort((a, b) => a.localeCompare(b));
    res.json({ companies: sort(companies), locations: sort(cities), domains: sort(domains), statuses: APPLICATION_STATUSES });
  })
);

// GET /api/jobs/:id - full document including the original API object.
router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const job = await getJobModel(sourceOf(req)).findById(objectId(req.params.id)).lean();
    if (!job) throw new HttpError(404, 'Job not found');
    res.json({ job });
  })
);

const statusSchema = z.object({ status: z.enum(APPLICATION_STATUSES) }).strict();

// PATCH /api/jobs/:id/status
router.patch(
  '/:id/status',
  asyncHandler(async (req, res) => {
    const { status } = statusSchema.parse(req.body);
    const now = new Date();
    // Single atomic pipeline update: set status, keep the first appliedAt, append to history.
    const job = await getJobModel(sourceOf(req)).findOneAndUpdate(
      { _id: objectId(req.params.id), isDeleted: { $ne: true } },
      [
        {
          $set: {
            'applicationTracking.status': status,
            'applicationTracking.lastUpdatedAt': now,
            'applicationTracking.appliedAt':
              status === 'applied'
                ? { $ifNull: ['$applicationTracking.appliedAt', now] }
                : { $ifNull: ['$applicationTracking.appliedAt', null] },
            'applicationTracking.statusHistory': {
              $concatArrays: [{ $ifNull: ['$applicationTracking.statusHistory', []] }, [{ status, at: now }]],
            },
          },
        },
      ],
      { new: true, projection: { applicationTracking: 1 } }
    ).lean();
    if (!job) throw new HttpError(404, 'Job not found');
    res.json({ id: job._id, applicationTracking: job.applicationTracking });
  })
);

const insightsSchema = z.object({ insights: z.string().max(10000, 'Insights are limited to 10,000 characters') }).strict();

// PATCH /api/jobs/:id/insights
router.patch(
  '/:id/insights',
  asyncHandler(async (req, res) => {
    const { insights } = insightsSchema.parse(req.body);
    const now = new Date();
    const job = await getJobModel(sourceOf(req)).findOneAndUpdate(
      { _id: objectId(req.params.id), isDeleted: { $ne: true } },
      {
        $set: {
          'applicationTracking.insights': insights,
          'applicationTracking.insightsUpdatedAt': now,
          'applicationTracking.lastUpdatedAt': now,
        },
      },
      { new: true, projection: { applicationTracking: 1 } }
    ).lean();
    if (!job) throw new HttpError(404, 'Job not found');
    res.json({ id: job._id, applicationTracking: job.applicationTracking });
  })
);

// DELETE /api/jobs/:id
// Default: soft delete (hidden, and later collection runs will not bring it back).
// ?permanent=true removes the document; a later collection would then insert it again as new.
router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const Job = getJobModel(sourceOf(req));
    const _id = objectId(req.params.id);
    if (req.query.permanent === 'true') {
      const result = await Job.deleteOne({ _id });
      if (!result.deletedCount) throw new HttpError(404, 'Job not found');
      return res.json({ id: _id, deleted: 'permanent' });
    }
    const job = await Job.findOneAndUpdate(
      { _id, isDeleted: { $ne: true } },
      { $set: { isDeleted: true, deletedAt: new Date() } },
      { new: true, projection: { _id: 1 } }
    ).lean();
    if (!job) throw new HttpError(404, 'Job not found');
    return res.json({ id: _id, deleted: 'soft' });
  })
);

export default router;
