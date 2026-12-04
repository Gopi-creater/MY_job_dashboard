import { getJobModel } from '../../models/Job.js';
import { isoToDate, isoToEpoch } from '../../utils/time.js';
import { buildDerived } from '../matching/jobNormalizer.js';
import { analyzeJob } from '../matching/jobMatcher.js';
import { checkEligibility } from '../matching/eligibility.js';
import { logger } from '../../utils/logger.js';

/**
 * Saves one page of jobs atomically per document.
 *
 *  - Filter on externalJobId (unique index) + upsert -> a job can never be inserted twice,
 *    even if two writes race: the loser gets E11000 and is retried as a plain update.
 *  - $set touches only API-owned fields (jobData, publish timestamps, derived, resumeAnalysis).
 *  - $setOnInsert sets applicationTracking / collectedAt only for new documents, so
 *    status, insights, appliedAt and soft-delete flags are never overwritten.
 */
export async function upsertJobsPage({ source, items, runId, profile, now = new Date() }) {
  const Job = getJobModel(source);
  const ids = items.map((j) => String(j.id));
  const existingDocs = await Job.find(
    { externalJobId: { $in: ids } },
    { externalJobId: 1, 'derived.dataHash': 1, isDeleted: 1, 'resumeAnalysis.profileVersion': 1 }
  ).lean();
  const existing = new Map(existingDocs.map((d) => [d.externalJobId, d]));

  const nowEpoch = now.getTime();
  const ops = [];
  const newAnalyses = [];
  let unchanged = 0;
  let changedExisting = 0;
  let deletedSkipped = 0;
  const filteredOut = { total: 0, location: 0, experience: 0 };

  for (const job of items) {
    const externalJobId = String(job.id);
    const prev = existing.get(externalJobId);
    const eligibility = checkEligibility(job);
    // New jobs outside the allowed states or needing too much experience are not stored.
    // Jobs already stored (maybe tracked by you) are kept and just flagged.
    if (!eligibility.eligible && !prev) {
      filteredOut.total += 1;
      if (!eligibility.locationOk) filteredOut.location += 1;
      if (!eligibility.experienceOk) filteredOut.experience += 1;
      continue;
    }
    const derived = buildDerived(job);
    const dataChanged = !prev || prev.derived?.dataHash !== derived.dataHash;
    const needsAnalysis = !prev || dataChanged || (profile && prev.resumeAnalysis?.profileVersion !== profile.version);
    const analysis = needsAnalysis ? analyzeJob(job, profile, { now }) : null;
    if (!prev) newAnalyses.push(analysis);
    if (prev?.isDeleted) deletedSkipped += 1;

    const set = {
      source,
      'timestamps.lastSeenAt': now,
      'timestamps.lastSeenAtEpoch': nowEpoch,
      lastCollectionRunId: runId,
      derived,
      eligibility,
    };
    if (dataChanged) {
      Object.assign(set, {
        jobData: job,
        'timestamps.firstPublishedTime': isoToDate(job.firstPublishedTime),
        'timestamps.lastPublishedTime': isoToDate(job.lastPublishedTime),
        'timestamps.firstPublishedEpoch': isoToEpoch(job.firstPublishedTime),
        'timestamps.lastPublishedEpoch': isoToEpoch(job.lastPublishedTime),
        'timestamps.dataUpdatedAt': now,
      });
      if (prev) changedExisting += 1;
    } else {
      unchanged += 1;
    }
    if (analysis) set.resumeAnalysis = analysis;

    ops.push({
      updateOne: {
        filter: { externalJobId },
        update: {
          $set: set,
          $setOnInsert: {
            externalJobId,
            'timestamps.collectedAt': now,
            'timestamps.collectedAtEpoch': nowEpoch,
            applicationTracking: {
              status: 'new',
              insights: '',
              appliedAt: null,
              lastUpdatedAt: null,
              insightsUpdatedAt: null,
              statusHistory: [],
            },
            isDeleted: false,
            deletedAt: null,
            firstCollectionRunId: runId,
          },
        },
        upsert: true,
      },
    });
  }

  if (!ops.length) {
    return { inserted: 0, updated: 0, unchanged: 0, deletedSkipped: 0, filteredOut, newAnalyses: [] };
  }

  let result;
  try {
    result = await Job.bulkWrite(ops, { ordered: false });
  } catch (err) {
    // A duplicate-key error means another writer inserted the same job first. Re-run those
    // ops: the document now exists, so the upsert simply updates it.
    const dupIndexes = (err.writeErrors || []).filter((e) => e.code === 11000).map((e) => e.index);
    if (!dupIndexes.length) throw err;
    logger.warn(`Retrying ${dupIndexes.length} upserts after duplicate-key race`);
    await Job.bulkWrite(dupIndexes.map((i) => ops[i]), { ordered: false });
    result = err.result;
  }

  const inserted = result?.upsertedCount ?? 0;
  return {
    inserted,
    updated: changedExisting,
    unchanged,
    deletedSkipped,
    filteredOut,
    newAnalyses: newAnalyses.slice(0, inserted || newAnalyses.length),
  };
}

/**
 * Re-scores every job against the active profile and re-applies the location/experience
 * filters (derived fields + eligibility). Batched to keep memory flat.
 */
export async function reanalyzeAll({ source = 'protocoljobs', profile, batchSize = 500 }) {
  const Job = getJobModel(source);
  const now = new Date();
  let processed = 0;
  const cursor = Job.find({}, { jobData: 1 }).lean().cursor({ batchSize });
  let ops = [];
  for await (const doc of cursor) {
    ops.push({
      updateOne: {
        filter: { _id: doc._id },
        update: {
          $set: {
            resumeAnalysis: analyzeJob(doc.jobData, profile, { now }),
            derived: buildDerived(doc.jobData),
            eligibility: checkEligibility(doc.jobData),
          },
        },
      },
    });
    if (ops.length >= batchSize) {
      await Job.bulkWrite(ops, { ordered: false });
      processed += ops.length;
      ops = [];
    }
  }
  if (ops.length) {
    await Job.bulkWrite(ops, { ordered: false });
    processed += ops.length;
  }
  return { processed };
}
