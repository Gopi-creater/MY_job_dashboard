import { Briefcase, CheckCircle2, Eye, PlayCircle, Sparkles, Star } from 'lucide-react';
import { fmt } from '../utils/format.js';

const CARDS = [
  { key: 'total', label: 'Total Jobs', icon: Briefcase, tint: 'from-sky-50 to-white border-sky-100', iconCls: 'bg-sky-500', filter: {} },
  { key: 'newFromLastRun', label: 'Newly Collected', icon: Sparkles, tint: 'from-indigo-50 to-white border-indigo-100', iconCls: 'bg-indigo-500', filter: { newOnly: true }, hint: 'from last run' },
  { key: 'strong', label: 'Strong Matches', icon: Star, tint: 'from-emerald-50 to-white border-emerald-100', iconCls: 'bg-emerald-500', filter: { label: 'strong' } },
  { key: 'viewed', label: 'Viewed', icon: Eye, tint: 'from-violet-50 to-white border-violet-100', iconCls: 'bg-violet-500', filter: { status: 'viewed' } },
  { key: 'inProgress', label: 'In Progress', icon: PlayCircle, tint: 'from-orange-50 to-white border-orange-100', iconCls: 'bg-orange-500', filter: { status: 'in_progress' } },
  { key: 'applied', label: 'Applied', icon: CheckCircle2, tint: 'from-teal-50 to-white border-teal-100', iconCls: 'bg-teal-500', filter: { status: 'applied' } },
];

export default function StatCards({ stats, loading, onSelect }) {
  const w = stats?.window;
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
      {CARDS.map(({ key, label, icon: Icon, tint, iconCls, filter, hint }) => {
        const value = w?.[key];
        const pct = key === 'strong' && w?.total ? Math.round((w.strong / w.total) * 100) : null;
        return (
          <button
            key={key}
            type="button"
            onClick={() => onSelect?.(filter)}
            className={`flex items-center gap-3 rounded-2xl border bg-gradient-to-br p-4 text-left shadow-card transition hover:-translate-y-0.5 hover:shadow-md ${tint}`}
          >
            <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full text-white shadow ${iconCls}`}>
              <Icon className="h-5 w-5" />
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-medium leading-tight text-slate-600">{label}</span>
              <span className="flex items-baseline gap-1.5">
                <span className={`text-2xl font-bold text-slate-900 ${loading ? 'animate-pulse text-slate-300' : ''}`}>
                  {loading && value === undefined ? '—' : fmt(value ?? 0)}
                </span>
                {pct !== null && <span className="text-xs font-semibold text-emerald-600">({pct}%)</span>}
              </span>
              {hint && <span className="block text-[11px] text-slate-400">{hint}</span>}
            </span>
          </button>
        );
      })}
    </div>
  );
}
