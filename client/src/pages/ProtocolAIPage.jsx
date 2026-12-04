import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, BarChart3, Lightbulb, Loader2, RefreshCw, Settings2, Target, Upload } from 'lucide-react';
import FreshnessTabs from '../components/FreshnessTabs.jsx';
import StatCards from '../components/StatCards.jsx';
import CollectionPanel from '../components/CollectionPanel.jsx';
import FiltersBar from '../components/FiltersBar.jsx';
import JobCard from '../components/JobCard.jsx';
import Pagination from '../components/Pagination.jsx';
import UnmatchedSection from '../components/UnmatchedSection.jsx';
import SetupModal from '../components/SetupModal.jsx';
import Modal from '../components/Modal.jsx';
import Spinner from '../components/Spinner.jsx';
import { dashboardApi, jobsApi, resumeApi, settingsApi } from '../api/client.js';
import { useCollection } from '../hooks/useCollection.js';
import { useDebounce } from '../hooks/useDebounce.js';
import { useToast } from '../context/ToastContext.jsx';
import { DEFAULT_FRESHNESS, FRESHNESS_OPTIONS, fmt } from '../utils/format.js';

const PAGE_SIZE = 10;
const EMPTY_FILTERS = { search: '', company: '', location: '', domain: '', status: '', minMatch: '', label: '', runId: '', sort: 'posted' };

export default function ProtocolAIPage() {
  const toast = useToast();
  const [freshness, setFreshness] = useState(DEFAULT_FRESHNESS);
  const [reloadKey, setReloadKey] = useState(0);
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ items: [], total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [stats, setStats] = useState(null);
  const [statsLoading, setStatsLoading] = useState(true);
  const [options, setOptions] = useState({ companies: [], locations: [], domains: [] });
  const [setup, setSetup] = useState({ open: false, tab: 'resume' });
  const [readiness, setReadiness] = useState({ resume: true, cookie: true, checked: false });
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [showSummary, setShowSummary] = useState(true);
  const debouncedSearch = useDebounce(filters.search, 350);
  const debouncedCompany = useDebounce(filters.company, 350);
  const requestId = useRef(0);

  // Filters shared by the matched list and the Unmatched box.
  const baseParams = useMemo(
    () => ({
      freshness,
      sort: filters.sort,
      search: debouncedSearch || undefined,
      company: debouncedCompany.trim() || undefined,
      location: filters.location || undefined,
      domain: filters.domain || undefined,
      status: filters.status || undefined,
      minMatch: filters.minMatch || undefined,
      label: filters.label || undefined,
      runId: filters.runId || undefined,
    }),
    [freshness, filters.sort, debouncedSearch, debouncedCompany, filters.location, filters.domain, filters.status, filters.minMatch, filters.label, filters.runId]
  );
  const params = useMemo(() => ({ ...baseParams, scope: 'matched', page, limit: PAGE_SIZE }), [baseParams, page]);

  const loadJobs = useCallback(async () => {
    const id = ++requestId.current;
    setLoading(true);
    setError(null);
    try {
      const res = await jobsApi.list(params);
      if (id !== requestId.current) return; // a newer request superseded this one
      setData(res);
      if (res.page > res.totalPages && res.totalPages >= 1 && res.total > 0) setPage(res.totalPages);
    } catch (e) {
      if (id === requestId.current) setError(e.message);
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, [params]);

  const loadStats = useCallback(async () => {
    setStatsLoading(true);
    try {
      const [s, o] = await Promise.all([dashboardApi.stats({ freshness }), jobsApi.filters({ freshness, scope: 'all' })]);
      setStats(s);
      setOptions(o);
    } catch (e) {
      toast.error(e.message);
    } finally {
      setStatsLoading(false);
    }
  }, [freshness, toast]);

  const loadReadiness = useCallback(async () => {
    const [p, s] = await Promise.allSettled([resumeApi.profile(), settingsApi.getProtocolJobs()]);
    setReadiness({
      resume: p.status === 'fulfilled' ? Boolean(p.value.profile) : true,
      cookie: s.status === 'fulfilled' ? s.value.cookieConfigured : true,
      checked: true,
    });
  }, []);

  const refreshAll = useCallback(() => {
    loadJobs();
    loadStats();
    setReloadKey((k) => k + 1);
  }, [loadJobs, loadStats]);

  const collection = useCollection({
    onFinished: (run) => {
      setShowSummary(true);
      if (run?.status === 'completed') toast.success(`Collection completed: ${fmt(run.progress?.newInserted)} new jobs.`);
      else if (run?.status === 'failed') toast.error(run.stopReason || 'Collection failed.');
      refreshAll();
    },
  });

  useEffect(() => {
    loadJobs();
  }, [loadJobs]);
  useEffect(() => {
    loadStats();
  }, [loadStats]);
  useEffect(() => {
    loadReadiness();
  }, [loadReadiness]);

  // While collecting, refresh the list every few pages so new jobs appear as they are saved.
  const pagesFetched = collection.run?.progress?.pagesFetched || 0;
  useEffect(() => {
    if (collection.running && pagesFetched && pagesFetched % 5 === 0) refreshAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pagesFetched, collection.running]);

  const updateFilters = (next) => {
    setFilters(next);
    setPage(1);
  };

  const changeFreshness = (value) => {
    setFreshness(value);
    setPage(1);
  };

  const onStatSelect = (f) => {
    if (f.newOnly) {
      if (!stats?.lastRun?.id) return toast.info('No collection run yet.');
      return updateFilters({ ...EMPTY_FILTERS, sort: filters.sort, runId: stats.lastRun.id });
    }
    return updateFilters({ ...EMPTY_FILTERS, sort: filters.sort, ...f });
  };

  const startCollection = async (options) => {
    try {
      await collection.start(options);
      setShowSummary(true);
      toast.info('Collection started. It keeps running on the server if you leave this page.');
    } catch (e) {
      toast.error(e.message);
      if (/cookie|session/i.test(e.message)) setSetup({ open: true, tab: 'session' });
    }
  };

  const patchItem = (id, patch) =>
    setData((d) => ({ ...d, items: d.items.map((j) => (j._id === id ? { ...j, ...patch } : j)) }));

  const onStatus = useCallback(
    async (id, status) => {
      try {
        const res = await jobsApi.updateStatus(id, status);
        patchItem(id, { applicationTracking: res.applicationTracking });
        loadStats();
      } catch (e) {
        toast.error(e.message);
      }
    },
    [loadStats, toast]
  );

  const onInsights = useCallback(
    async (id, insights) => {
      try {
        const res = await jobsApi.updateInsights(id, insights);
        patchItem(id, { applicationTracking: res.applicationTracking });
        toast.success('Insights saved.');
      } catch (e) {
        toast.error(e.message);
      }
    },
    [toast]
  );

  const onDelete = useCallback(async (job) => setConfirmDelete(job), []);

  const doDelete = async (permanent) => {
    const job = confirmDelete;
    setConfirmDelete(null);
    try {
      await jobsApi.remove(job._id, permanent);
      toast.success(permanent ? 'Job deleted permanently.' : 'Job removed from your tracker.');
      refreshAll();
    } catch (e) {
      toast.error(e.message);
    }
  };

  const freshnessLabel = FRESHNESS_OPTIONS.find((o) => o.value === freshness)?.label.toLowerCase();
  const windowPhrase = freshness === 'all' ? 'stored' : `posted in the last ${freshnessLabel}`;
  const w = stats?.window;

  return (
    <div className="space-y-6">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="grid h-14 w-14 place-items-center rounded-2xl bg-white shadow-card ring-1 ring-slate-100">
            <Target className="h-8 w-8 text-rose-500" />
          </div>
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">My Job Tracker</h1>
            <p className="text-slate-600">Collect. Review. Apply. Track your dream jobs! · <span className="font-semibold text-brand-700">ProtocolAI</span></p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button className="btn-secondary" onClick={() => setSetup({ open: true, tab: 'resume' })}>
            <Settings2 className="h-4 w-4" /> Setup
          </button>
          <button
            className="btn-primary px-5 py-3 text-base shadow-lg shadow-brand-200"
            disabled={collection.running || collection.starting}
            onClick={() => startCollection()}
          >
            {collection.running || collection.starting ? <Loader2 className="h-5 w-5 animate-spin" /> : <RefreshCw className="h-5 w-5" />}
            {collection.running ? 'Collecting…' : 'Collect Data'}
          </button>
        </div>
      </header>

      {readiness.checked && (!readiness.resume || !readiness.cookie) && (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <AlertTriangle className="h-5 w-5 shrink-0 text-amber-500" />
          <p className="flex-1">
            {!readiness.cookie && 'Add your ProtocolJobs session so the collector can call the API. '}
            {!readiness.resume && 'Upload your resume so every job gets a resume-based match score.'}
          </p>
          {!readiness.cookie && (
            <button className="btn-secondary py-1.5" onClick={() => setSetup({ open: true, tab: 'session' })}>
              Add session
            </button>
          )}
          {!readiness.resume && (
            <button className="btn-primary py-1.5" onClick={() => setSetup({ open: true, tab: 'resume' })}>
              <Upload className="h-4 w-4" /> Upload resume
            </button>
          )}
        </div>
      )}

      <FreshnessTabs value={freshness} onChange={changeFreshness} />

      {(collection.running || showSummary) && (
        <CollectionPanel
          running={collection.running}
          run={collection.run}
          onCancel={() => collection.cancel().catch((e) => toast.error(e.message))}
          onResume={() => startCollection({ resumeFromLastCursor: true })}
          onDismiss={() => setShowSummary(false)}
        />
      )}

      <StatCards stats={stats} loading={statsLoading} onSelect={onStatSelect} />

      <FiltersBar filters={filters} options={options} onChange={updateFilters} onReset={() => updateFilters({ ...EMPTY_FILTERS, sort: filters.sort })} />

      {/* Matched job list */}
      <section className="space-y-3" aria-busy={loading}>
        <div className="flex items-baseline justify-between gap-3 px-1">
          <h2 className="text-lg font-bold text-slate-900">
            Matched jobs <span className="text-sm font-semibold text-slate-500">· {fmt(data.total || 0)}</span>
          </h2>
          <p className="text-xs text-slate-500">Your target roles, in TN / Kerala / Karnataka, within your experience</p>
        </div>
        {error ? (
          <div className="card flex flex-col items-center gap-3 p-10 text-center">
            <AlertTriangle className="h-8 w-8 text-rose-500" />
            <p className="font-semibold text-slate-800">Could not load jobs</p>
            <p className="text-sm text-slate-500">{error}</p>
            <button className="btn-secondary" onClick={loadJobs}>
              <RefreshCw className="h-4 w-4" /> Try again
            </button>
          </div>
        ) : loading && !data.items.length ? (
          <div className="space-y-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="card h-40 animate-pulse bg-white/70" />
            ))}
          </div>
        ) : !data.items.length ? (
          <div className="card flex flex-col items-center gap-2 p-10 text-center">
            <BarChart3 className="h-8 w-8 text-slate-300" />
            <p className="font-semibold text-slate-800">No matched jobs {windowPhrase}</p>
            <p className="max-w-md text-sm text-slate-500">
              {w && stats?.allTime?.total
                ? 'Try a wider time window or clear the filters.'
                : 'Click “Collect Data” to fetch jobs from ProtocolJobs.'}
            </p>
          </div>
        ) : (
          <div className={`space-y-3 transition-opacity ${loading ? 'opacity-60' : ''}`}>
            {data.items.map((job) => (
              <JobCard key={job._id} job={job} onStatus={onStatus} onInsights={onInsights} onDelete={onDelete} />
            ))}
          </div>
        )}
        {loading && data.items.length > 0 && <Spinner label="Updating…" />}
      </section>

      <Pagination page={data.page || page} totalPages={data.totalPages || 1} total={data.total} limit={PAGE_SIZE} onChange={setPage} />

      <UnmatchedSection baseParams={baseParams} count={w?.unmatched} reloadKey={reloadKey} onChanged={loadStats} onDelete={onDelete} />

      {w && (
        <section className="flex items-center gap-4 rounded-2xl border border-brand-100 bg-gradient-to-r from-brand-50 to-violet-50 px-5 py-4">
          <Lightbulb className="h-8 w-8 shrink-0 text-amber-400" />
          <div className="flex-1">
            <p className="font-bold text-slate-900">Quick Insights</p>
            <p className="text-sm text-slate-600">
              {w.total
                ? `You have ${fmt(w.strong)} strong and ${fmt(w.moderate)} moderate matches among ${fmt(w.total)} matched jobs ${windowPhrase} (${fmt(w.unmatched)} more in Unmatched). ${fmt(w.applied)} applied, ${fmt(w.inProgress)} in progress, ${fmt(w.new)} not reviewed yet.`
                : `No jobs ${windowPhrase} yet. ${fmt(stats.allTime.total)} jobs stored in total.`}
            </p>
          </div>
          <BarChart3 className="hidden h-10 w-10 text-brand-400 sm:block" />
        </section>
      )}

      <SetupModal
        open={setup.open}
        initialTab={setup.tab}
        onClose={() => {
          setSetup((s) => ({ ...s, open: false }));
          loadReadiness();
        }}
        onProfileChanged={() => {
          loadReadiness();
          setTimeout(refreshAll, 2500);
        }}
      />

      <Modal open={Boolean(confirmDelete)} onClose={() => setConfirmDelete(null)} title="Delete this job?">
        <p className="text-sm text-slate-600">
          <span className="font-semibold text-slate-800">{confirmDelete?.derived?.title}</span> at {confirmDelete?.derived?.companyName}
        </p>
        <p className="mt-3 text-sm text-slate-600">
          <b>Remove</b> hides it and keeps it out of future collections. <b>Delete permanently</b> erases the record and its insights; it can come back as a new job on the next collection.
        </p>
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <button className="btn-secondary" onClick={() => setConfirmDelete(null)}>
            Cancel
          </button>
          <button className="btn-secondary text-rose-600" onClick={() => doDelete(true)}>
            Delete permanently
          </button>
          <button className="btn bg-rose-600 text-white hover:bg-rose-700" onClick={() => doDelete(false)}>
            Remove
          </button>
        </div>
      </Modal>
    </div>
  );
}
