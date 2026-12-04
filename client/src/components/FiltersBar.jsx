import { Building2, Search, SlidersHorizontal, X } from 'lucide-react';
import { STATUS_OPTIONS, domainLabel } from '../utils/format.js';

function Select({ value, onChange, children, label }) {
  return (
    <select aria-label={label} className="input cursor-pointer pr-8 font-medium text-slate-700" value={value} onChange={(e) => onChange(e.target.value)}>
      {children}
    </select>
  );
}

export default function FiltersBar({ filters, options, onChange, onReset }) {
  const set = (key) => (value) => onChange({ ...filters, [key]: value });
  const active =
    filters.search || filters.company || filters.location || filters.domain || filters.status || filters.minMatch || filters.label || filters.runId;

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6 min-[1700px]:grid-cols-[minmax(260px,2fr)_repeat(6,minmax(0,1fr))]">
        <div className="relative col-span-full min-[1700px]:col-span-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            className="input pl-9"
            placeholder="Search jobs (title, company, skills…)"
            value={filters.search}
            onChange={(e) => set('search')(e.target.value)}
          />
        </div>
        <div className="relative">
          <Building2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            aria-label="Search company"
            className={`input pl-9 ${filters.company ? 'pr-8' : ''}`}
            placeholder="Search company…"
            list="company-options"
            value={filters.company}
            onChange={(e) => set('company')(e.target.value)}
          />
          {filters.company && (
            <button
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700"
              onClick={() => set('company')('')}
              aria-label="Clear company"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
          <datalist id="company-options">
            {options.companies.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </div>
        <Select label="Location" value={filters.location} onChange={set('location')}>
          <option value="">All Locations</option>
          {options.locations.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </Select>
        <Select label="Domain" value={filters.domain} onChange={set('domain')}>
          <option value="">All Domains</option>
          {options.domains.map((d) => (
            <option key={d} value={d}>{domainLabel(d)}</option>
          ))}
        </Select>
        <Select label="Status" value={filters.status} onChange={set('status')}>
          <option value="">All Status</option>
          {STATUS_OPTIONS.map((s) => (
            <option key={s.value} value={s.value}>{s.label}</option>
          ))}
        </Select>
        <Select label="Minimum resume match" value={filters.minMatch} onChange={set('minMatch')}>
          <option value="">Min Match %</option>
          {[90, 80, 75, 70, 60, 55, 50, 40].map((n) => (
            <option key={n} value={String(n)}>{n}%+</option>
          ))}
        </Select>
        <Select label="Sort" value={filters.sort} onChange={set('sort')}>
          <option value="posted">Newest posted</option>
          <option value="match">Best resume match</option>
          <option value="apiMatch">Best API match</option>
          <option value="updated">Recently updated</option>
        </Select>
      </div>
      {active && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <SlidersHorizontal className="h-4 w-4 text-slate-400" />
          {filters.label && <span className="chip bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200">Strong matches only</span>}
          {filters.runId && <span className="chip bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200">Collected in last run</span>}
          <button className="font-semibold text-brand-600 hover:text-brand-800" onClick={onReset}>
            <X className="mr-0.5 inline h-3.5 w-3.5" /> Clear filters
          </button>
        </div>
      )}
    </div>
  );
}
