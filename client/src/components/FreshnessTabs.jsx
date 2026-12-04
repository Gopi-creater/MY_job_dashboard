import { Clock } from 'lucide-react';
import { FRESHNESS_OPTIONS } from '../utils/format.js';

export default function FreshnessTabs({ value, onChange }) {
  return (
    <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 py-1" role="tablist" aria-label="Posted within">
      {FRESHNESS_OPTIONS.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            role="tab"
            aria-selected={active}
            onClick={() => onChange(o.value)}
            className={`flex shrink-0 items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition ${
              active
                ? 'border-brand-600 bg-brand-600 text-white shadow-md shadow-brand-200'
                : 'border-slate-200 bg-white text-slate-700 hover:border-brand-200 hover:bg-brand-50'
            }`}
          >
            <Clock className="h-4 w-4" />
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
