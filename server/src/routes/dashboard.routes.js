import { Router } from 'express';
import { getJobModel } from '../models/Job.js';
import { CollectionRun } from '../models/CollectionRun.js';
import { asyncHandler } from '../utils/http.js';
import { buildJobFilter, jobListQuerySchema } from '../services/jobs/jobQuery.js';

const router = Router();

/**
 * GET /api/dashboard/stats?freshness=5h
 * Counts for the selected freshness window plus all-time totals and the last run's numbers.
 */
router.get(
  '/stats',
  asyncHandler(async (req, res) => {
    // Stats cover both boxes: "total"/labels count matched jobs, statuses count every job you can see.
    const q = jobListQuerySchema.parse({ freshness: req.query.freshness, source: req.query.source, scope: 'all' });
    const Job = getJobModel(q.source);
    const windowFilter = buildJobFilter(q, { includeStatus: false });

    const MATCHED = { $or: [{ 'resumeAnalysis.isRelevant': true }, { 'resumeAnalysis.resumeMatchScore': null }] };
    const UNMATCHED = { 'resumeAnalysis.isRelevant': false, 'resumeAnalysis.resumeMatchScore': { $ne: null } };
    const facet = (match) => [
      { $match: match },
      {
        $facet: {
          total: [{ $match: MATCHED }, { $count: 'n' }],
          unmatched: [{ $match: UNMATCHED }, { $count: 'n' }],
          byStatus: [{ $group: { _id: '$applicationTracking.status', n: { $sum: 1 } } }],
          byLabel: [
            { $match: { 'resumeAnalysis.isRelevant': true } },
            { $group: { _id: '$resumeAnalysis.resumeMatchLabel', n: { $sum: 1 } } },
          ],
          relevant: [{ $match: { 'resumeAnalysis.isRelevant': true } }, { $count: 'n' }],
        },
      },
    ];

    const lastRun = await CollectionRun.findOne({ source: q.source, status: { $ne: 'running' } }, { pages: 0 })
      .sort({ startedAt: -1 })
      .lean();

    const [windowAgg, allAgg, newFromLastRunInWindow] = await Promise.all([
      Job.aggregate(facet(windowFilter)),
      Job.aggregate(facet(buildJobFilter({ ...q, freshness: 'all' }, { includeStatus: false }))),
      lastRun ? Job.countDocuments({ ...windowFilter, ...MATCHED, firstCollectionRunId: lastRun._id }) : 0,
    ]);

    const shape = ([agg]) => {
      const byStatus = Object.fromEntries(agg.byStatus.map((s) => [s._id || 'new', s.n]));
      const byLabel = Object.fromEntries(agg.byLabel.map((s) => [s._id || 'unscored', s.n]));
      const total = agg.total[0]?.n ?? 0;
      return {
        total,
        relevant: agg.relevant[0]?.n ?? 0,
        unmatched: agg.unmatched[0]?.n ?? 0,
        strong: byLabel.strong ?? 0,
        moderate: byLabel.moderate ?? 0,
        low: byLabel.low ?? 0,
        new: byStatus.new ?? 0,
        viewed: byStatus.viewed ?? 0,
        inProgress: byStatus.in_progress ?? 0,
        applied: byStatus.applied ?? 0,
      };
    };

    res.json({
      freshness: q.freshness,
      window: { ...shape(windowAgg), newFromLastRun: newFromLastRunInWindow },
      allTime: shape(allAgg),
      lastRun: lastRun
        ? {
            id: lastRun._id,
            status: lastRun.status,
            startedAt: lastRun.startedAt,
            finishedAt: lastRun.finishedAt,
            progress: lastRun.progress,
            summary: lastRun.summary,
          }
        : null,
    });
  })
);

export default router;
