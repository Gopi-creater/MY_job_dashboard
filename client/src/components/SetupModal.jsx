import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, FileText, KeyRound, Loader2, RefreshCw, Upload, XCircle } from 'lucide-react';
import Modal from './Modal.jsx';
import { resumeApi, settingsApi } from '../api/client.js';
import { useToast } from '../context/ToastContext.jsx';
import { formatDateTime } from '../utils/format.js';

const CATEGORY_LABELS = {
  languages: 'Languages',
  frontend: 'Frontend',
  backend: 'Backend',
  frameworks: 'Frameworks',
  databases: 'Databases',
  cloud: 'Cloud',
  devops: 'DevOps',
  tools: 'Tools',
  testing: 'Testing',
  practices: 'Practices',
  ai: 'AI tooling',
};

function ResumeTab({ onProfileChanged }) {
  const toast = useToast();
  const fileRef = useRef(null);
  const [profile, setProfile] = useState(null);
  const [reanalysis, setReanalysis] = useState(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);

  const load = () =>
    resumeApi
      .profile()
      .then((d) => {
        setProfile(d.profile);
        setReanalysis(d.reanalysis);
      })
      .catch((e) => toast.error(e.message))
      .finally(() => setLoading(false));

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!reanalysis?.running) return undefined;
    const t = setInterval(load, 2000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reanalysis?.running]);

  const upload = async (file, force = false) => {
    if (!file) return;
    setUploading(true);
    try {
      const d = await resumeApi.upload(file, force);
      setProfile(d.profile);
      setReanalysis(d.reanalysis);
      toast.success(d.reprocessed ? 'Resume analysed. Re-scoring stored jobs…' : 'Same resume as before - using the stored profile.');
      onProfileChanged?.();
    } catch (e) {
      toast.error(e.message);
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  if (loading) return <Loader2 className="mx-auto h-6 w-6 animate-spin text-slate-400" />;

  return (
    <div className="space-y-5">
      <label className="flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-brand-200 bg-brand-50/50 px-4 py-6 text-center hover:bg-brand-50">
        {uploading ? <Loader2 className="h-6 w-6 animate-spin text-brand-600" /> : <Upload className="h-6 w-6 text-brand-600" />}
        <span className="font-semibold text-slate-800">{profile ? 'Upload a new resume' : 'Upload your resume'}</span>
        <span className="text-xs text-slate-500">PDF, DOCX or TXT · analysed once and reused for every job</span>
        <input ref={fileRef} type="file" accept=".pdf,.docx,.txt" className="hidden" disabled={uploading} onChange={(e) => upload(e.target.files?.[0])} />
      </label>

      {reanalysis?.running && (
        <p className="flex items-center gap-2 text-sm text-brand-700">
          <Loader2 className="h-4 w-4 animate-spin" /> Re-scoring stored jobs against this resume…
        </p>
      )}
      {!reanalysis?.running && reanalysis?.finishedAt && !reanalysis.error && (
        <p className="text-sm text-emerald-700">Re-scored {reanalysis.processed} jobs.</p>
      )}

      {!profile ? (
        <p className="text-sm text-slate-500">No resume yet. Jobs are still collected; they get resume scores after you upload.</p>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl bg-slate-50 p-4">
            <div>
              <p className="flex items-center gap-2 font-semibold text-slate-900">
                <FileText className="h-4 w-4 text-slate-400" /> {profile.candidate?.name || profile.fileName}
              </p>
              <p className="text-sm text-slate-600">
                {profile.experience?.currentTitle}
                {profile.experience?.currentCompany ? ` · ${profile.experience.currentCompany}` : ''}
              </p>
              <p className="text-xs text-slate-400">
                {profile.fileName} · processed {formatDateTime(profile.updatedAt)}
              </p>
            </div>
            <div className="text-right">
              <p className="text-2xl font-bold text-brand-700">{profile.experience?.totalYears ?? 0} yrs</p>
              <p className="text-xs text-slate-500">experience ({profile.experience?.totalMonths ?? 0} months)</p>
            </div>
          </div>

          <div>
            <p className="mb-2 text-sm font-semibold text-slate-700">Extracted skills ({profile.skills?.all?.length || 0})</p>
            <div className="space-y-1.5">
              {Object.entries(CATEGORY_LABELS).map(([key, label]) =>
                profile.skills?.[key]?.length ? (
                  <div key={key} className="flex flex-wrap items-center gap-1.5 text-sm">
                    <span className="w-24 shrink-0 text-xs font-semibold text-slate-500">{label}</span>
                    {profile.skills[key].map((s) => (
                      <span key={s} className="chip bg-brand-50 text-brand-700 ring-1 ring-brand-100">{s}</span>
                    ))}
                  </div>
                ) : null
              )}
            </div>
          </div>

          {profile.experience?.responsibilities?.length > 0 && (
            <details className="rounded-xl border border-slate-200 p-3 text-sm">
              <summary className="cursor-pointer font-semibold text-slate-700">
                Responsibilities ({profile.experience.responsibilities.length})
              </summary>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-slate-600">
                {profile.experience.responsibilities.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            </details>
          )}

          <div className="grid gap-3 text-sm sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200 p-3">
              <p className="mb-1 font-semibold text-slate-700">Industry / domain</p>
              <p className="text-slate-600">{profile.industryDomains?.join(', ') || '—'}</p>
            </div>
            <div className="rounded-xl border border-slate-200 p-3">
              <p className="mb-1 font-semibold text-slate-700">Education</p>
              {profile.education?.length ? (
                profile.education.map((e) => (
                  <p key={e.raw} className="text-slate-600">
                    {[e.degree, e.institution, e.years, e.score].filter(Boolean).join(' · ')}
                  </p>
                ))
              ) : (
                <p className="text-slate-600">—</p>
              )}
            </div>
            {profile.projects?.length > 0 && (
              <div className="rounded-xl border border-slate-200 p-3 sm:col-span-2">
                <p className="mb-1 font-semibold text-slate-700">Projects</p>
                {profile.projects.map((p) => (
                  <p key={p.name} className="text-slate-600">
                    <span className="font-medium text-slate-800">{p.name}</span>
                    {p.skills?.length ? ` — ${p.skills.join(', ')}` : ''}
                  </p>
                ))}
              </div>
            )}
            <div className="rounded-xl border border-slate-200 p-3 sm:col-span-2">
              <p className="mb-1 font-semibold text-slate-700">Matching preferences</p>
              <p className="text-slate-600">
                Roles: {profile.preferences?.targetRoles?.join(', ')}
                <br />
                Cities: {profile.preferences?.preferredCities?.join(', ')} · Experience {profile.preferences?.experienceRange?.min}–
                {profile.preferences?.experienceRange?.max} yrs
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function SessionTab() {
  const toast = useToast();
  const [settings, setSettings] = useState(null);
  const [cookie, setCookie] = useState('');
  const [filters, setFilters] = useState({ domain: '', experienceBands: '', locations: '' });
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState(null);

  const apply = (s) => {
    setSettings(s);
    setFilters({
      domain: (s.filters?.domain || []).join(', '),
      experienceBands: (s.filters?.experienceBands || []).join(', '),
      locations: (s.filters?.locations || []).join(', '),
    });
  };

  useEffect(() => {
    settingsApi.getProtocolJobs().then(apply).catch((e) => toast.error(e.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const split = (v) => v.split(',').map((s) => s.trim()).filter(Boolean);

  const save = async () => {
    setSaving(true);
    try {
      const body = {
        filters: { domain: split(filters.domain), experienceBands: split(filters.experienceBands), locations: split(filters.locations).map((l) => l.toUpperCase()) },
      };
      if (cookie.trim()) body.cookie = cookie.trim();
      apply(await settingsApi.saveProtocolJobs(body));
      setCookie('');
      toast.success('ProtocolJobs settings saved.');
    } catch (e) {
      toast.error(e.message);
    } finally {
      setSaving(false);
    }
  };

  const test = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      setTestResult(await settingsApi.testProtocolJobs());
    } catch (e) {
      setTestResult({ ok: false, error: e.message });
    } finally {
      setTesting(false);
    }
  };

  if (!settings) return <Loader2 className="mx-auto h-6 w-6 animate-spin text-slate-400" />;

  return (
    <div className="space-y-5 text-sm">
      <div className={`flex items-center gap-2 rounded-xl px-3 py-2 ${settings.cookieConfigured ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-800'}`}>
        <KeyRound className="h-4 w-4" />
        {settings.cookieConfigured
          ? `Session configured (${settings.cookieSource === 'env' ? 'from server .env' : 'saved in app'}): ${settings.cookiePreview}`
          : 'No ProtocolJobs session yet - the API returns 401 without one.'}
      </div>

      <div className="space-y-2">
        <label htmlFor="pj-cookie" className="font-semibold text-slate-700">
          Paste a new session cookie
        </label>
        <textarea
          id="pj-cookie"
          rows={4}
          className="input font-mono text-xs"
          placeholder="name=value; other=value; …"
          value={cookie}
          onChange={(e) => setCookie(e.target.value)}
        />
        <ol className="list-decimal space-y-0.5 pl-5 text-xs text-slate-500">
          <li>Sign in at app.protocoljobs.ai in Chrome/Edge and open the Jobs dashboard.</li>
          <li>Press F12 → Network, filter by <code className="rounded bg-slate-100 px-1">search</code>, click “Load more roles”.</li>
          <li>Select the <code className="rounded bg-slate-100 px-1">jobs/search</code> request → Headers → Request Headers → copy the whole <b>cookie</b> value.</li>
          <li>Paste it here and Save. It is stored only in your local MongoDB and never sent to the browser again.</li>
        </ol>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {[
          ['domain', 'Domains', 'fullstack, backend, frontend'],
          ['experienceBands', 'Experience bands', 'zeroThree'],
          ['locations', 'Locations', 'BENGALURU, CHENNAI, COIMBATORE, KOCHI, TRIVANDRUM'],
        ].map(([key, label, ph]) => (
          <div key={key}>
            <label className="mb-1 block text-xs font-semibold text-slate-600" htmlFor={`f-${key}`}>
              {label}
            </label>
            <input id={`f-${key}`} className="input" placeholder={ph} value={filters[key]} onChange={(e) => setFilters({ ...filters, [key]: e.target.value })} />
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button className="btn-primary" onClick={save} disabled={saving}>
          {saving && <Loader2 className="h-4 w-4 animate-spin" />} Save
        </button>
        <button className="btn-secondary" onClick={test} disabled={testing || !settings.cookieConfigured}>
          {testing ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />} Test connection
        </button>
        {settings.cookieSource === 'app' && (
          <button
            className="btn-ghost text-rose-600"
            onClick={async () => apply(await settingsApi.saveProtocolJobs({ clearCookie: true }))}
          >
            Remove saved cookie
          </button>
        )}
      </div>

      {testResult && (
        <div className={`flex items-start gap-2 rounded-xl px-3 py-2 ${testResult.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-800'}`}>
          {testResult.ok ? <CheckCircle2 className="mt-0.5 h-4 w-4" /> : <XCircle className="mt-0.5 h-4 w-4" />}
          <p>
            {testResult.ok
              ? `Connected. The API reports ${testResult.totalCount ?? '?'} jobs for these filters${testResult.sampleTitle ? ` (e.g. “${testResult.sampleTitle}”)` : ''}.`
              : testResult.error}
          </p>
        </div>
      )}
    </div>
  );
}

export default function SetupModal({ open, onClose, initialTab = 'resume', onProfileChanged }) {
  const [tab, setTab] = useState(initialTab);
  useEffect(() => {
    if (open) setTab(initialTab);
  }, [open, initialTab]);

  return (
    <Modal open={open} onClose={onClose} title="Setup" wide>
      <div className="mb-5 flex gap-1 rounded-xl bg-slate-100 p-1 text-sm font-semibold">
        {[
          ['resume', 'Resume profile'],
          ['session', 'ProtocolJobs session'],
        ].map(([key, label]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`flex-1 rounded-lg px-3 py-2 transition ${tab === key ? 'bg-white text-brand-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
          >
            {label}
          </button>
        ))}
      </div>
      {tab === 'resume' ? <ResumeTab onProfileChanged={onProfileChanged} /> : <SessionTab />}
    </Modal>
  );
}
