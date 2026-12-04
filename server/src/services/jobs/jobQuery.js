import mongoose from 'mongoose';
import { z } from 'zod';
import { APPLICATION_STATUSES, MATCH_LABELS } from '../../models/Job.js';
import { DEFAULT_FRESHNESS, FRESHNESS_WINDOWS, freshnessCutoff } from '../../utils/time.js';

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const csv = z
  .union([z.string(), z.array(z.string())])
  .optional()
  .transform((v) => (v === undefined ? [] : (Array.isArray(v) ? v : v.split(',')).map((s) => s.trim()).filter(Boolean)));

export const jobListQuerySchema = z.object({
  source: z.string().trim().default('protocoljobs'),
  freshness: z.enum([...Object.keys(FRESHNESS_WINDOWS), 'all']).default(DEFAULT_FRESHNESS),
  search: z.string().trim().max(200).optional(),
  // Part of a company name, any case ("kla" finds "KLA Corporation"). Not comma-split: names contain commas.
  company: z.string().trim().max(120).optional(),
  location: csv,
  domain: csv,
  status: csv.refine((arr) => arr.every((s) => APPLICATION_STATUSES.includes(s)), 'Unknown status'),
  label: csv.refine((arr) => arr.every((s) => MATCH_LABELS.includes(s)), 'Unknown match label'),
  minMatch: z.coerce.number().min(0).max(100).optional(),
  // matched: target roles you qualify for (default). unmatched: everything else that was stored. all: both.
  scope: z
    .enum(['matched', 'unmatched', 'all', 'relevant'])
    .default('matched')
    .transform((v) => (v === 'relevant' ? 'matched' : v)),
  runId: z
    .string()
    .regex(/^[a-f0-9]{24}$/i, 'Invalid run id')
    .optional(),
  sort: z.enum(['posted', 'match', 'apiMatch', 'collected', 'updated']).default('posted'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

/** Builds the MongoDB filter shared by the job list, filter options and dashboard stats. */
export function buildJobFilter(q, { now = Date.now(), includeStatus = true } = {}) {
  const filter = { isDeleted: { $ne: true } };
  const and = [];
  // Jobs you have already acted on (status changed or notes written) always stay visible.
  const tracked = [{ 'applicationTracking.status': { $ne: 'new' } }, { 'applicationTracking.insights': { $nin: ['', null] } }];
  // Jobs outside Tamil Nadu / Kerala / Karnataka or needing 3+ years are hidden.
  and.push({ $or: [{ 'eligibility.eligible': { $ne: false } }, ...tracked] });

  const cutoff = freshnessCutoff(q.freshness, now);
  // Freshness uses the original posting time from the API, not when we collected it.
  if (cutoff !== null) filter['timestamps.firstPublishedEpoch'] = { $gte: cutoff };

  if (q.search) {
    const words = q.search.toLowerCase().split(/\s+/).filter(Boolean).slice(0, 6);
    for (const w of words) {
      and.push({
        $or: [
          { 'derived.searchText': { $regex: escapeRegex(w) } },
          { 'resumeAnalysis.matchingSkills': { $regex: escapeRegex(w), $options: 'i' } },
        ],
      });
    }
  }
  if (q.company) filter['derived.companyName'] = { $regex: escapeRegex(q.company), $options: 'i' };
  if (q.location?.length) filter['derived.cities'] = { $in: q.location };
  if (q.domain?.length) filter['derived.domain'] = { $in: q.domain };
  if (includeStatus && q.status?.length) filter['applicationTracking.status'] = { $in: q.status };
  if (q.label?.length) filter['resumeAnalysis.resumeMatchLabel'] = { $in: q.label };
  if (q.minMatch !== undefined && q.minMatch > 0) filter['resumeAnalysis.resumeMatchScore'] = { $gte: q.minMatch };
  if (q.scope === 'matched') {
    // Before a resume is uploaded nothing is scored yet, so unscored jobs stay in the main list.
    and.push({ $or: [{ 'resumeAnalysis.isRelevant': true }, { 'resumeAnalysis.resumeMatchScore': null }] });
  } else if (q.scope === 'unmatched') {
    and.push({ 'resumeAnalysis.isRelevant': false, 'resumeAnalysis.resumeMatchScore': { $ne: null } });
  }
  if (q.runId) filter.firstCollectionRunId = new mongoose.Types.ObjectId(q.runId);
  filter.$and = and;
  return filter;
}

export const SORTS = {
  posted: { 'timestamps.firstPublishedEpoch': -1, _id: -1 },
  match: { 'resumeAnalysis.resumeMatchScore': -1, 'timestamps.firstPublishedEpoch': -1 },
  apiMatch: { 'derived.apiMatchScore': -1, 'timestamps.firstPublishedEpoch': -1 },
  collected: { 'timestamps.collectedAtEpoch': -1, _id: -1 },
  updated: { 'applicationTracking.lastUpdatedAt': -1, _id: -1 },
};
