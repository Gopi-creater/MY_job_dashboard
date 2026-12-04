import { memo, useEffect, useState } from 'react';
import {
  BadgeCheck,
  Briefcase,
  CalendarDays,
  ChevronDown,
  ExternalLink,
  Info,
  Loader2,
  MapPin,
  Trash2,
} from 'lucide-react';
import CompanyLogo from './CompanyLogo.jsx';
import StatusSelect from './StatusSelect.jsx';
import {
  domainLabel,
  formatDateTime,
  formatExperience,
  formatSalary,
  labelColor,
  scoreColor,
  timeAgo,
} from '../utils/format.js';

function Score({ label, value, hint }) {
  return (
    <div className="flex-1 text-center" title={hint}>
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className={`text-2xl font-bold ${scoreColor(value)}`}>{value == null ? '—' : `${value}%`}</p>
    </div>
  );
}

function SkillChips({ title, skills, cls }) {
  if (!skills?.length) return null;
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="text-xs font-semibold text-slate-500">{title}</span>
      {skills.map((s) => (
        <span key={s} className={`chip ${cls}`}>
          {s}
        </span>
      ))}
    </div>
  );
}

function JobCard({ job, onStatus, onInsights, onDelete }) {
  const d = job.derived || {};
  const raw = job.jobData || {};
  const ra = job.resumeAnalysis || {};
  const tracking = job.applicationTracking || {};
  const ts = job.timestamps || {};

  const [insights, setInsights] = useState(tracking.insights || '');
  const [savingInsights, setSavingInsights] = useState(false);
  const [savingStatus, setSavingStatus] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => setInsights(tracking.insights || ''), [tracking.insights]);
  const dirty = insights !== (tracking.insights || '');

  const salary = formatSalary(d.salaryMin, d.salaryMax);
  const applyUrl = raw.applyUrl || raw.url;
  const postingUrl = raw.url || raw.applyUrl;
  const logo = raw.company?.logoUrl || raw.company?.logo || null;
  const apiLabel = d.apiMatchLabel || raw.matchLabel;

  const changeStatus = async (status) => {
    setSavingStatus(true);
    try {
      await onStatus(job._id, status);
    } finally {
      setSavingStatus(false);
    }
  };
  const saveInsights = async () => {
    setSavingInsights(true);
    try {
      await onInsights(job._id, insights);
    } finally {
      setSavingInsights(false);
    }
  };
  const remove = async () => {
    setDeleting(true);
    try {
      await onDelete(job);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <article className="card overflow-hidden">
      <div className="grid gap-4 p-4 sm:p-5 lg:grid-cols-[minmax(0,2.2fr)_minmax(200px,1.1fr)_minmax(180px,0.95fr)_minmax(220px,1.5fr)] lg:divide-x lg:divide-slate-100">
        {/* Company & role */}
        <div className="flex min-w-0 gap-4">
          <CompanyLogo name={d.companyName} domain={d.companyDomain} logoUrl={logo} />
          <div className="min-w-0 space-y-1">
            <h3 className="text-[17px] font-bold leading-snug text-slate-900">
              {postingUrl ? (
                <a href={postingUrl} target="_blank" rel="noreferrer noopener" className="hover:text-brand-700">
                  {d.title}
                </a>
              ) : (
                d.title
              )}
            </h3>
            <p className="flex items-center gap-1 text-sm font-medium text-slate-600">
              {d.companyName}
              {d.companyDomain && <BadgeCheck className="h-4 w-4 text-brand-500" aria-label={d.companyDomain} />}
            </p>
            <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm text-slate-600">
              <MapPin className="h-4 w-4 text-slate-400" />
              <span>{d.cities?.length ? d.cities.join(', ') : 'Location not listed'}</span>
              {d.workMode && <span className="text-slate-400">•</span>}
              {d.workMode && <span>{d.workMode}</span>}
              {d.domain && <span className="text-slate-400">•</span>}
              {d.domain && <span>{domainLabel(d.domain)}</span>}
            </p>
            <p className="flex flex-wrap items-center gap-x-2 text-sm text-slate-600">
              <Briefcase className="h-4 w-4 text-slate-400" />
              <span>{formatExperience(d.experienceMin, d.experienceMax)}</span>
              {salary && <span className="text-slate-400">•</span>}
              {salary && <span>{salary}</span>}
            </p>
            <p className="flex flex-wrap items-center gap-x-2 text-sm text-slate-600" title={`Posted ${formatDateTime(ts.firstPublishedTime)}`}>
              <CalendarDays className="h-4 w-4 text-slate-400" />
              <span>
                Posted <span className="font-semibold text-slate-800">{timeAgo(ts.firstPublishedEpoch)}</span>
              </span>
              <span className="text-slate-400">•</span>
              <span>{formatDateTime(ts.firstPublishedTime)}</span>
              {ts.lastPublishedEpoch && ts.lastPublishedEpoch !== ts.firstPublishedEpoch && (
                <>
                  <span className="text-slate-400">•</span>
                  <span className="text-slate-400">Updated {timeAgo(ts.lastPublishedEpoch)}</span>
                </>
              )}
            </p>
          </div>
        </div>

        {/* Match scores */}
        <div className="flex flex-col items-center justify-center gap-2 lg:px-4">
          <p className="text-sm font-semibold text-slate-700">Match Scores</p>
          <div className="flex w-full divide-x divide-slate-200">
            <Score label="API Match" value={d.apiMatchScore} hint={apiLabel ? `ProtocolJobs label: ${apiLabel}` : 'Score returned by ProtocolJobs'} />
            <Score label="Resume Match" value={ra.resumeMatchScore} hint="Scored against your uploaded resume" />
          </div>
          {ra.resumeMatchLabel ? (
            <span className="flex flex-col items-center gap-0.5">
              <span className={`chip capitalize ${labelColor(ra.resumeMatchLabel)}`}>{ra.resumeMatchLabel} match</span>
              {ra.confidence && <span className="text-[11px] text-slate-400">{ra.confidence} confidence</span>}
            </span>
          ) : (
            <span className="chip bg-slate-100 text-slate-500">Upload resume to score</span>
          )}
        </div>

        {/* Status */}
        <div className="flex flex-col justify-center gap-2 lg:px-4">
          <p className="text-sm font-semibold text-slate-700">Status</p>
          <StatusSelect value={tracking.status || 'new'} onChange={changeStatus} saving={savingStatus} />
          {tracking.appliedAt && <p className="text-xs text-slate-500">Applied {formatDateTime(tracking.appliedAt)}</p>}
          {applyUrl && (
            <a href={applyUrl} target="_blank" rel="noreferrer noopener" className="btn-secondary mt-1 whitespace-nowrap px-3 py-1.5 text-xs">
              Open job <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
        </div>

        {/* Insights */}
        <div className="flex flex-col gap-2 lg:pl-4">
          <div className="flex items-center justify-between">
            <label htmlFor={`ins-${job._id}`} className="text-sm font-semibold text-slate-700">
              Insights
            </label>
            <button
              onClick={remove}
              disabled={deleting}
              className="rounded-lg p-1.5 text-rose-500 transition hover:bg-rose-50 hover:text-rose-700"
              aria-label="Delete job"
              title="Delete job"
            >
              {deleting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
            </button>
          </div>
          <textarea
            id={`ins-${job._id}`}
            rows={3}
            className="input resize-y text-sm"
            placeholder="Referral contacted, interview scheduled, follow-up…"
            value={insights}
            maxLength={10000}
            onChange={(e) => setInsights(e.target.value)}
          />
          <div className="flex items-center justify-end gap-2">
            {dirty && <span className="text-xs text-amber-600">Unsaved</span>}
            <button className="btn-primary px-3 py-1.5 text-xs" disabled={!dirty || savingInsights} onClick={saveInsights}>
              {savingInsights && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Save
            </button>
          </div>
        </div>
      </div>

      {/* Skills & explanation */}
      <div className="border-t border-slate-100 bg-slate-50/60 px-4 py-3 sm:px-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <SkillChips title="Unmatched:" skills={ra.unmatchedReasons} cls="bg-amber-50 text-amber-800 ring-1 ring-amber-200" />
            <SkillChips title="Matching:" skills={ra.matchingSkills} cls="bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200" />
            <SkillChips title="Missing required:" skills={ra.missingMandatorySkills} cls="bg-rose-50 text-rose-700 ring-1 ring-rose-200" />
            {!ra.matchingSkills?.length && !ra.missingMandatorySkills?.length && (
              <p className="text-xs text-slate-500">No skills listed by the API for this job.</p>
            )}
          </div>
          {ra.matchExplanation && (
            <button className="btn-ghost px-2 py-1 text-xs" onClick={() => setExpanded((v) => !v)} aria-expanded={expanded}>
              <Info className="h-3.5 w-3.5" /> Why this score
              <ChevronDown className={`h-3.5 w-3.5 transition ${expanded ? 'rotate-180' : ''}`} />
            </button>
          )}
        </div>
        {expanded && (
          <div className="mt-3 space-y-2 rounded-xl bg-white p-3 text-sm text-slate-600 ring-1 ring-slate-200">
            <p>{ra.matchExplanation}</p>
            {ra.transferableSkills?.length > 0 && <SkillChips title="Transferable:" skills={ra.transferableSkills} cls="bg-sky-50 text-sky-700 ring-1 ring-sky-200" />}
            {ra.missingOptionalSkills?.length > 0 && <SkillChips title="Optional gaps:" skills={ra.missingOptionalSkills} cls="bg-slate-100 text-slate-600" />}
            {ra.scoreBreakdown && (
              <p className="text-xs text-slate-400">
                Role {ra.scoreBreakdown.role}/30 · Skills {ra.scoreBreakdown.skills}/35 · Experience {ra.scoreBreakdown.experience}/20 · Location{' '}
                {ra.scoreBreakdown.location}/10 · Domain {ra.scoreBreakdown.domain}/5
                {ra.scoreBreakdown.seniorityPenalty ? ` · Seniority −${ra.scoreBreakdown.seniorityPenalty}` : ''}
              </p>
            )}
          </div>
        )}
      </div>
    </article>
  );
}

export default memo(JobCard);
