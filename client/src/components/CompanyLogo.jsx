import { useState } from 'react';

const PALETTE = ['bg-sky-500', 'bg-violet-500', 'bg-emerald-500', 'bg-amber-500', 'bg-rose-500', 'bg-indigo-500', 'bg-teal-500'];

/** Logo from the API if present, else the company's site icon, else coloured initials. */
export default function CompanyLogo({ name = '', domain = '', logoUrl = null, size = 56 }) {
  const candidates = [logoUrl, domain ? `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=128` : null].filter(Boolean);
  const [idx, setIdx] = useState(0);
  const src = candidates[idx];
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('');
  const color = PALETTE[(name.charCodeAt(0) || 0) % PALETTE.length];

  return (
    <div
      className="grid shrink-0 place-items-center overflow-hidden rounded-xl border border-slate-100 bg-white"
      style={{ width: size, height: size }}
    >
      {src ? (
        <img
          src={src}
          alt={`${name} logo`}
          className="h-full w-full object-contain p-1.5"
          loading="lazy"
          onError={() => setIdx((i) => i + 1)}
        />
      ) : (
        <span className={`grid h-full w-full place-items-center text-lg font-bold text-white ${color}`}>{initials || '?'}</span>
      )}
    </div>
  );
}
