import { CheckCircle2, Circle, Eye, Hourglass, Loader2 } from 'lucide-react';
import { STATUS_OPTIONS } from '../utils/format.js';

const STYLE = {
  new: { cls: 'bg-slate-50 text-slate-700 ring-slate-200', icon: Circle },
  viewed: { cls: 'bg-sky-50 text-sky-700 ring-sky-200', icon: Eye },
  in_progress: { cls: 'bg-orange-50 text-orange-700 ring-orange-200', icon: Hourglass },
  applied: { cls: 'bg-emerald-50 text-emerald-700 ring-emerald-200', icon: CheckCircle2 },
};

export default function StatusSelect({ value, onChange, saving }) {
  const { cls, icon: Icon } = STYLE[value] || STYLE.new;
  return (
    <div className={`relative flex items-center rounded-xl ring-1 ${cls}`}>
      <span className="pointer-events-none absolute left-3">
        {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Icon className="h-4 w-4" />}
      </span>
      <select
        aria-label="Application status"
        className="w-full cursor-pointer appearance-none rounded-xl bg-transparent py-2 pl-9 pr-7 text-sm font-semibold focus:outline-none"
        value={value}
        disabled={saving}
        onChange={(e) => onChange(e.target.value)}
      >
        {STATUS_OPTIONS.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <svg className="pointer-events-none absolute right-3 h-3 w-3" viewBox="0 0 12 12" fill="currentColor" aria-hidden>
        <path d="M2 4l4 4 4-4" stroke="currentColor" strokeWidth="1.6" fill="none" />
      </svg>
    </div>
  );
}
