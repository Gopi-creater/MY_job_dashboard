import { config } from '../../config/env.js';
import { CollectionRun } from '../../models/CollectionRun.js';
import { logger } from '../../utils/logger.js';
import { HttpError, sleep } from '../../utils/http.js';
import { getActiveProfile } from '../resume/profileService.js';
import { upsertJobsPage } from '../jobs/jobRepository.js';
import { fetchPageWithRetry, getProtocolJobsSettings } from './protocolJobsClient.js';

const SOURCE = 'protocoljobs';

/**
 * Runs in the server process, independent of any HTTP request, so a collection keeps going
 * after the browser navigates away. Only one run may be active at a time: guarded in memory
 * and by a "running" CollectionRun document (stale ones are marked interrupted on boot).
 */
let active = null; // { runId, abort: AbortController, doc }

export function isCollectionRunning() {
  return Boolean(active);
}

export async function markInterruptedRuns() {
  const res = await CollectionRun.updateMany(
    { status: 'running' },
    { $set: { status: 'interrupted', phase: 'interrupted', message: 'Server restarted during collection', finishedAt: new Date() } }
  );
  if (res.modifiedCount) logger.warn(`Marked ${res.modifiedCount} unfinished collection run(s) as interrupted`);
}

export async function startCollection({ resumeFromLastCursor = false } = {}) {
  if (active) throw new HttpError(409, 'A collection run is already in progress.');
  const running = await CollectionRun.findOne({ status: 'running', source: SOURCE }).lean();
  if (running) throw new HttpError(409, 'A collection run is already in progress.');

  const settings = await getProtocolJobsSettings();
  if (!settings.cookie) {
    throw new HttpError(400, 'ProtocolJobs session cookie is not configured. Open Setup and paste it first.');
  }

  let startCursor = null;
  let resumedFromRunId = null;
  if (resumeFromLastCursor) {
    const last = await CollectionRun.findOne({ source: SOURCE, status: { $in: ['failed', 'interrupted', 'cancelled'] } })
      .sort({ startedAt: -1 })
      .lean();
    if (last?.nextCursor) {
      startCursor = last.nextCursor;
      resumedFromRunId = last._id;
    }
  }

  const profile = await getActiveProfile({ fresh: true });
  const run = await CollectionRun.create({
    source: SOURCE,
    status: 'running',
    phase: 'starting',
    message: profile ? 'Starting collection' : 'Starting collection (no resume uploaded yet - jobs will be scored after upload)',
    startedAt: new Date(),
    requestFilters: settings.filters,
    resumedFromRunId,
    profileVersion: profile?.version ?? null,
  });

  // Claim the slot synchronously before any further await to close the race window.
  active = { runId: run._id, abort: new AbortController(), doc: run.toObject() };

  runLoop({ run, settings, profile, startCursor }).catch((err) => {
    logger.error('Collection loop crashed', err);
  });

  return active.doc;
}

export function cancelCollection() {
  if (!active) throw new HttpError(409, 'No collection run is in progress.');
  active.cancelRequested = true;
  active.abort.abort();
  return { cancelling: true, runId: active.runId };
}

export async function getCollectionStatus() {
  if (active) {
    return { running: true, run: active.doc };
  }
  const last = await CollectionRun.findOne({ source: SOURCE }).sort({ startedAt: -1 }).lean();
  return { running: false, run: last || null };
}

async function runLoop({ run, settings, profile, startCursor }) {
  const { pageLimit, maxPages, maxDurationMs, requestDelayMs } = config.collection;
  const startedAt = Date.now();
  const state = active.doc;
  const usedCursors = new Set();
  const seenIds = new Set();
  let cursor = startCursor;
  let stopReason = '';
  let finalStatus = 'completed';

  const persist = async (extra = {}) => {
    state.durationMs = Date.now() - startedAt;
    Object.assign(state, extra);
    // eslint-disable-next-line no-unused-vars
    const { _id, __v, createdAt, updatedAt, ...fields } = state;
    await CollectionRun.updateOne({ _id: run._id }, { $set: fields }).catch((e) =>
      logger.error('Failed to persist collection progress', e.message)
    );
  };

  logger.info(`Collection ${run._id} started (filters: ${JSON.stringify(settings.filters)}${cursor ? ', resuming from saved cursor' : ''})`);

  try {
    for (let page = 1; ; page += 1) {
      if (active.cancelRequested) {
        stopReason = 'Cancelled by user';
        finalStatus = 'cancelled';
        break;
      }
      if (page > maxPages) {
        stopReason = `Reached the configured page limit (${maxPages} pages)`;
        break;
      }
      if (Date.now() - startedAt > maxDurationMs) {
        stopReason = `Reached the configured maximum duration (${Math.round(maxDurationMs / 60000)} min)`;
        break;
      }
      const cursorKey = cursor ?? '__first__';
      if (usedCursors.has(cursorKey)) {
        stopReason = 'Cursor repeated - stopping to avoid an infinite loop';
        break;
      }
      usedCursors.add(cursorKey);

      state.phase = 'fetching';
      state.message = `Fetching page ${page}…`;
      const pageStart = Date.now();
      const { data, attempts } = await fetchPageWithRetry({
        filters: settings.filters,
        cursor,
        limit: pageLimit,
        cookie: settings.cookie,
        signal: active.abort.signal,
        onRetry: ({ attempt, wait, error }) => {
          state.progress.retries += 1;
          state.message = `Page ${page}: ${error.message} - retry ${attempt} in ${Math.round(wait / 1000)}s`;
        },
      });

      const items = Array.isArray(data.items) ? data.items.filter((j) => j && j.id) : [];
      const nextCursor = data.pageInfo?.nextCursor ?? null;
      if (page === 1 || state.progress.reportedTotalCount === null) {
        state.progress.reportedTotalCount = Number.isFinite(data.totalCount) ? data.totalCount : null;
      }

      // De-duplicate within this run (the API may repeat records across pages).
      const fresh = items.filter((j) => !seenIds.has(String(j.id)));
      fresh.forEach((j) => seenIds.add(String(j.id)));
      state.progress.pagesFetched = page;
      state.progress.jobsReceived += items.length;
      state.progress.duplicatesInRun += items.length - fresh.length;
      state.progress.uniqueJobsFetched = seenIds.size;

      // Save this page before requesting the next one, so a later failure loses nothing.
      state.phase = 'saving';
      state.message = `Saving page ${page} (${fresh.length} jobs)…`;
      let saved = {
        inserted: 0,
        updated: 0,
        unchanged: 0,
        deletedSkipped: 0,
        filteredOut: { total: 0, location: 0, experience: 0 },
        newAnalyses: [],
      };
      if (fresh.length) {
        saved = await upsertJobsPage({ source: SOURCE, items: fresh, runId: run._id, profile });
        state.progress.newInserted += saved.inserted;
        state.progress.existingUpdated += saved.updated;
        state.progress.existingUnchanged += saved.unchanged;
        state.progress.skippedDeleted += saved.deletedSkipped;
        state.progress.filteredOut += saved.filteredOut.total;
        state.progress.filteredByLocation += saved.filteredOut.location;
        state.progress.filteredByExperience += saved.filteredOut.experience;
        for (const a of saved.newAnalyses) {
          if (!a || a.resumeMatchScore === null) state.summary.notAnalyzed += 1;
          else if (!a.isRelevant) state.summary.notRelevant += 1;
          else {
            state.summary.relevant += 1;
            state.summary[a.resumeMatchLabel] += 1;
          }
        }
      }

      state.lastCursor = cursor;
      state.nextCursor = nextCursor;
      state.pages.push({
        page,
        cursor,
        nextCursor,
        received: items.length,
        uniqueNew: fresh.length,
        inserted: saved.inserted,
        updated: saved.updated,
        attempts,
        durationMs: Date.now() - pageStart,
        at: new Date(),
      });
      if (state.pages.length > 1000) state.pages.shift();

      logger.info(
        `Collection ${run._id}: page ${page} -> ${items.length} items (${fresh.length} unique, +${saved.inserted} new, ${saved.updated} updated, ${saved.filteredOut.total} filtered out). ` +
          `Total unique ${seenIds.size}${state.progress.reportedTotalCount ? ` / reported ${state.progress.reportedTotalCount}` : ''}. ` +
          `nextCursor: ${nextCursor ? 'yes' : 'none'}`
      );
      await persist({ message: `Saved page ${page}` });

      if (!items.length) {
        stopReason = 'API returned an empty page';
        break;
      }
      if (!fresh.length) {
        stopReason = 'API returned only records already fetched in this run';
        break;
      }
      if (!nextCursor) {
        stopReason = 'No further pages (nextCursor is empty)';
        break;
      }
      cursor = nextCursor;
      if (requestDelayMs) await sleep(requestDelayMs);
    }
  } catch (err) {
    if (active?.cancelRequested) {
      finalStatus = 'cancelled';
      stopReason = 'Cancelled by user';
    } else {
      finalStatus = 'failed';
      stopReason = err.message;
      state.runErrors.push({ at: new Date(), message: err.message, page: state.progress.pagesFetched + 1 });
      logger.error(`Collection ${run._id} failed on page ${state.progress.pagesFetched + 1}: ${err.message}`);
    }
  }

  const finishedAt = new Date();
  await persist({
    status: finalStatus,
    phase: finalStatus,
    stopReason,
    finishedAt,
    message:
      finalStatus === 'completed'
        ? `Collection completed: ${stopReason}`
        : finalStatus === 'cancelled'
          ? 'Collection cancelled - pages fetched so far are saved'
          : `Collection failed: ${stopReason}. Pages fetched so far are saved; you can resume from the last cursor.`,
  });
  logger.info(
    `Collection ${run._id} ${finalStatus}: ${state.progress.uniqueJobsFetched} unique jobs, ${state.progress.newInserted} new, ` +
      `${state.progress.existingUpdated} updated, ${state.progress.existingUnchanged} unchanged. Reason: ${stopReason}`
  );
  active = null;
}
