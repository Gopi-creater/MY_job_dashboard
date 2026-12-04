import { AlertTriangle, CheckCircle2, Loader2, RotateCcw, Square, X } from 'lucide-react';
import { fmt, formatDateTime } from '../utils/format.js';

function Metric({ label, value, accent = 'text-slate-900' }) {
  return (
    <div className="rounded-xl bg-slate-50 px-3 py-2">
      <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">{label}</p>
      <p className={`text-lg font-bold ${accent}`}>{fmt(value)}</p>
    </div>
  );
}

/** Live progress while a run is active, and the summary of the last finished run. */
export default function CollectionPanel({ running, run, onCancel, onResume, onDismiss }) {
  if (!run) return null;
  const p = run.progress || {};
  const s = run.summary || {};
  const reported = p.reportedTotalCount;
  const pct = reported ? Math.min(100, Math.round((p.uniqueJobsFetched / reported) * 100)) : null;

  if (running) {
    return (
      <section className="card border-brand-200 p-5" aria-live="polite">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Loader2 className="h-5 w-5 animate-spin text-brand-600" />
            <div>
              <p className="font-semibold text-slate-900">Collecting jobs from ProtocolJobs</p>
              <p className="text-sm text-slate-500">{run.message || 'Working…'} · runs on the server, safe to leave this page</p>
            </div>
          </div>
          <button className="btn-secondary" onClick={onCancel}>
            <Square className="h-4 w-4" /> Stop
          </button>
        </div>
        <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-100">
          <div
            className={`h-full rounded-full bg-gradient-to-r from-brand-400 to-brand-600 transition-all ${pct === null ? 'w-1/3 animate-pulse' : ''}`}
            style={pct !== null ? { width: `${Math.max(pct, 3)}%` } : undefined}
          />
        </div>
        <p className="mt-1 text-xs text-slate-400">
          {pct !== null ? `${pct}% of the ${fmt(reported)} jobs the API reports (the real number retrievable may differ)` : 'Waiting for the first page…'}
        </p>
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-6">
          <Metric label="Pages" value={p.pagesFetched} />
          <Metric label="Jobs fetched" value={p.uniqueJobsFetched} />
          <Metric label="New inserted" value={p.newInserted} accent="text-brand-700" />
          <Metric label="Updated" value={p.existingUpdated} />
          <Metric label="Unchanged" value={p.existingUnchanged} />
          <Metric label="Retries" value={p.retries} />
        </div>
      </section>
    );
  }

  const failed = run.status === 'failed' || run.status === 'interrupted';
  const cancelled = run.status === 'cancelled';
  return (
    <section className={`card p-5 ${failed ? 'border-rose-200' : cancelled ? 'border-amber-200' : 'border-emerald-200'}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          {failed ? (
            <AlertTriangle className="mt-0.5 h-5 w-5 text-rose-500" />
          ) : (
            <CheckCircle2 className={`mt-0.5 h-5 w-5 ${cancelled ? 'text-amber-500' : 'text-emerald-500'}`} />
          )}
          <div>
            <p className="font-semibold text-slate-900">
              {failed ? 'Collection stopped with an error' : cancelled ? 'Collection cancelled' : 'Collection completed'}
            </p>
            <p className="text-sm text-slate-500">
              {formatDateTime(run.finishedAt || run.startedAt)} · {Math.round((run.durationMs || 0) / 1000)}s · {run.stopReason || run.message}
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          {(failed || cancelled) && run.nextCursor && (
            <button className="btn-secondary" onClick={onResume}>
              <RotateCcw className="h-4 w-4" /> Resume from last page
            </button>
          )}
          <button className="btn-ghost px-2" onClick={onDismiss} aria-label="Hide summary">
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-9">
        <Metric label="Total fetched" value={p.uniqueJobsFetched} />
        <Metric label="New inserted" value={p.newInserted} accent="text-brand-700" />
        <Metric label="Existing skipped" value={(p.existingUnchanged || 0) + (p.existingUpdated || 0)} />
        <Metric label="Existing updated" value={p.existingUpdated} />
        <Metric label="Filtered out" value={p.filteredOut} accent="text-slate-500" />
        <Metric label="Relevant (new)" value={s.relevant} />
        <Metric label="Strong" value={s.strong} accent="text-emerald-600" />
        <Metric label="Moderate" value={s.moderate} accent="text-amber-600" />
        <Metric label="Low" value={s.low} accent="text-slate-500" />
      </div>
      {p.filteredOut > 0 && (
        <p className="mt-3 text-sm text-slate-500">
          Not stored: {fmt(p.filteredOut)} jobs outside Tamil Nadu / Kerala / Karnataka ({fmt(p.filteredByLocation)}) or needing 3+ years ({fmt(p.filteredByExperience)}). ProtocolJobs returns these even with filters set.
        </p>
      )}
      {s.notAnalyzed > 0 && (
        <p className="mt-3 text-sm text-amber-700">{fmt(s.notAnalyzed)} new jobs were not scored because no resume is uploaded yet.</p>
      )}
    </section>
  );
}
