import { useEffect, useRef, useState } from 'react';
import { NavLink } from 'react-router-dom';
import { Briefcase, ChevronDown, LogOut, Sparkles, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

// One entry per job source. Add another source (its own collection) here later.
const NAV = [{ to: '/protocol-ai', label: 'ProtocolAI', icon: Sparkles }];

export default function Sidebar({ open, onClose }) {
  const { user, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    const close = (e) => menuRef.current && !menuRef.current.contains(e.target) && setMenuOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const name = user?.name || user?.email?.split('@')[0] || 'Me';
  const display = name.charAt(0).toUpperCase() + name.slice(1);

  return (
    <>
      <div
        className={`fixed inset-0 z-30 bg-slate-900/40 transition-opacity lg:hidden ${open ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
        onClick={onClose}
      />
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-navy-900 text-slate-200 transition-transform lg:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-start justify-between px-6 pb-6 pt-7">
          <div className="flex flex-col items-center gap-2 text-center">
            <div className="grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-brand-400 to-brand-600 shadow-lg shadow-brand-900/40">
              <Briefcase className="h-7 w-7 text-white" />
            </div>
            <div>
              <p className="text-lg font-bold leading-tight text-white">My Job Tracker</p>
              <p className="text-sm text-slate-400">Collect · Review · Apply</p>
            </div>
          </div>
          <button className="rounded-lg p-1 text-slate-400 hover:text-white lg:hidden" onClick={onClose} aria-label="Close menu">
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="px-6 pb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">Sources</p>
        <nav className="flex flex-col gap-1 px-3">
          {NAV.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              onClick={onClose}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold transition ${
                  isActive ? 'bg-brand-600 text-white shadow-lg shadow-brand-900/40' : 'text-slate-300 hover:bg-white/5 hover:text-white'
                }`
              }
            >
              <Icon className="h-5 w-5" />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="mt-auto p-4" ref={menuRef}>
          {menuOpen && (
            <div className="mb-2 overflow-hidden rounded-xl border border-white/10 bg-navy-800 shadow-xl">
              <p className="truncate px-4 pt-3 text-xs text-slate-400">{user?.email}</p>
              <button onClick={logout} className="flex w-full items-center gap-2 px-4 py-3 text-sm text-slate-200 hover:bg-white/5">
                <LogOut className="h-4 w-4" /> Sign out
              </button>
            </div>
          )}
          <button
            onClick={() => setMenuOpen((v) => !v)}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-white/5"
          >
            <span className="grid h-9 w-9 place-items-center rounded-full bg-brand-400 text-sm font-bold text-white">
              {display.charAt(0)}
            </span>
            <span className="flex-1 truncate text-sm font-medium">{display}</span>
            <ChevronDown className={`h-4 w-4 text-slate-400 transition ${menuOpen ? 'rotate-180' : ''}`} />
          </button>
        </div>
      </aside>
    </>
  );
}
