export const FRESHNESS_OPTIONS = [
  { value: '1h', label: '1 Hour' },
  { value: '5h', label: '5 Hours' },
  { value: '12h', label: '12 Hours' },
  { value: '24h', label: '24 Hours' },
  { value: '48h', label: '48 Hours' },
  { value: '72h', label: '72 Hours' },
  { value: '1w', label: '1 Week' },
  { value: '2w', label: '2 Weeks' },
  { value: 'all', label: 'All time' },
];
export const DEFAULT_FRESHNESS = '5h';

export const STATUS_OPTIONS = [
  { value: 'new', label: 'New' },
  { value: 'viewed', label: 'Viewed' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'applied', label: 'Applied' },
];
export const statusLabel = (s) => STATUS_OPTIONS.find((o) => o.value === s)?.label || 'New';

/** "2h ago" style relative time from epoch milliseconds. */
export function timeAgo(epochMs, now = Date.now()) {
  if (!epochMs) return '—';
  const diff = Math.max(0, now - epochMs);
  const m = Math.floor(diff / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 14) return `${d}d ago`;
  return `${Math.floor(d / 7)}w ago`;
}

export function shortAge(epochMs, now = Date.now()) {
  return timeAgo(epochMs, now).replace(' ago', '');
}

export function formatDateTime(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

export function formatExperience(min, max) {
  if (min === null || min === undefined) return max ? `Up to ${max} yrs` : 'Not specified';
  if (max === null || max === undefined) return `${min}+ yrs`;
  return `${min}–${max} yrs`;
}

export function formatSalary(min, max) {
  if (min == null && max == null) return null;
  if (min != null && max != null) return `₹${min}L – ${max}L`;
  return `₹${min ?? max}L`;
}

const DOMAIN_LABELS = { fullstack: 'Fullstack', backend: 'Backend', frontend: 'Frontend' };
export const domainLabel = (d) => DOMAIN_LABELS[d] || (d ? d.charAt(0).toUpperCase() + d.slice(1) : '');

export const labelColor = (label) =>
  ({
    strong: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200',
    moderate: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200',
    low: 'bg-slate-100 text-slate-600 ring-1 ring-slate-200',
  })[label] || 'bg-slate-100 text-slate-500 ring-1 ring-slate-200';

export const scoreColor = (score) =>
  score == null ? 'text-slate-400' : score >= 75 ? 'text-emerald-600' : score >= 55 ? 'text-amber-600' : 'text-slate-500';

export const fmt = (n) => (n == null ? '—' : Number(n).toLocaleString('en-IN'));
