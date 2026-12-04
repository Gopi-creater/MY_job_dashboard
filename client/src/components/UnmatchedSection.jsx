import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronDown, EyeOff, Loader2 } from 'lucide-react';
import JobCard from './JobCard.jsx';
import Pagination from './Pagination.jsx';
import { jobsApi } from '../api/client.js';
import { useToast } from '../context/ToastContext.jsx';
import { fmt } from '../utils/format.js';

const PAGE_SIZE = 10;

/**
 * Separate box for stored jobs that don't fit you: more experience than you have,
 * not a target role, or a senior/lead title. Collapsed by default; same filters as the main list.
 */
export default function UnmatchedSection({ baseParams, count, reloadKey, onChanged, onDelete }) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ items: [], total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(false);
  const requestId = useRef(0);

  // Filters changed -> back to page 1.
  const paramsKey = JSON.stringify(baseParams);
  useEffect(() => setPage(1), [paramsKey]);

  const load = useCallback(async () => {
    const id = ++requestId.current;
    setLoading(true);
    try {
      const res = await jobsApi.list({ ...baseParams, scope: 'unmatched', page, limit: PAGE_SIZE });
      if (id === requestId.current) setData(res);
    } catch (e) {
      if (id === requestId.current) toast.error(e.message);
    } finally {
      if (id === requestId.current) setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paramsKey, page, toast]);

  useEffect(() => {
    if (open) load();
  }, [open, load, reloadKey]);

  const patchItem = (id, patch) => setData((d) => ({ ...d, items: d.items.map((j) => (j._id === id ? { ...j, ...patch } : j)) }));

  const onStatus = useCallback(
    async (id, status) => {
      try {
        const res = await jobsApi.updateStatus(id, status);
        patchItem(id, { applicationTracking: res.applicationTracking });
        onChanged?.();
      } catch (e) {
        toast.error(e.message);
      }
    },
    [onChanged, toast]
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

  const total = open ? data.total : count;

  return (
    <section className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/70">
      <button
        className="flex w-full flex-wrap items-center justify-between gap-3 px-5 py-4 text-left"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
      >
        <span className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-white ring-1 ring-slate-200">
            <EyeOff className="h-5 w-5 text-slate-500" />
          </span>
          <span>
            <span className="block font-bold text-slate-800">
              Unmatched jobs <span className="ml-1 rounded-full bg-slate-200 px-2 py-0.5 text-xs font-semibold text-slate-600">{fmt(total ?? 0)}</span>
            </span>
            <span className="block text-sm text-slate-500">
              Need more experience than you have, not one of your target roles, or a senior/lead title. Kept apart so they don't mix with your matches.
            </span>
          </span>
        </span>
        <span className="flex items-center gap-1 text-sm font-semibold text-brand-700">
          {loading && <Loader2 className="h-4 w-4 animate-spin" />}
          {open ? 'Hide' : 'Show'}
          <ChevronDown className={`h-4 w-4 transition ${open ? 'rotate-180' : ''}`} />
        </span>
      </button>

      {open && (
        <div className="space-y-3 border-t border-slate-200 px-3 pb-4 pt-3 sm:px-4">
          {!data.items.length && !loading ? (
            <p className="py-6 text-center text-sm text-slate-500">No unmatched jobs for these filters.</p>
          ) : (
            <div className={`space-y-3 transition-opacity ${loading ? 'opacity-60' : ''}`}>
              {data.items.map((job) => (
                <JobCard key={job._id} job={job} onStatus={onStatus} onInsights={onInsights} onDelete={onDelete} />
              ))}
            </div>
          )}
          <Pagination page={data.page || page} totalPages={data.totalPages || 1} total={data.total} limit={PAGE_SIZE} onChange={setPage} />
        </div>
      )}
    </section>
  );
}
