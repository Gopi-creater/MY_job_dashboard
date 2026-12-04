import crypto from 'node:crypto';
import { config } from '../../config/env.js';

/**
 * Helpers that read the raw ProtocolJobs job object defensively.
 * The original object is always stored untouched in jobData; these only build
 * the normalised "derived" fields used for filtering, display and matching.
 */

const NUMBER_WORDS = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8,
  nine: 9, ten: 10, eleven: 11, twelve: 12, fifteen: 15, twenty: 20,
};

/** "zeroThree" -> {min:0,max:3}, "fivePlus" -> {min:5,max:null}, "threeFive" -> {min:3,max:5} */
export function parseExperienceBand(band) {
  if (!band || typeof band !== 'string') return null;
  const words = band.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().split(/[\s_-]+/);
  const nums = words.map((w) => NUMBER_WORDS[w]).filter((n) => n !== undefined);
  if (words.includes('plus') && nums.length >= 1) return { min: nums[0], max: null };
  if (nums.length >= 2) return { min: nums[0], max: nums[1] };
  const digits = band.match(/(\d+)\D+(\d+)/);
  if (digits) return { min: +digits[1], max: +digits[2] };
  return null;
}

export function experienceRange(job) {
  const bands = Array.isArray(job.experienceBands) ? job.experienceBands : [];
  const ranges = bands.map(parseExperienceBand).filter(Boolean);
  // Same rule as the ProtocolJobs site: exact years when the API gives both min and max
  // (e.g. 2-3), otherwise the experience band (min 2 with no max but band zeroThree shows as 0-3).
  const explicitMin = job.experience?.minValue ?? job.experience?.min ?? job.minExperience ?? job.experienceMin;
  const explicitMax = job.experience?.maxValue ?? job.experience?.max ?? job.maxExperience ?? job.experienceMax;
  const hasMin = Number.isFinite(explicitMin);
  const hasMax = Number.isFinite(explicitMax);
  if (hasMin && hasMax) return { min: explicitMin, max: explicitMax };
  if (hasMax) return { min: null, max: explicitMax }; // "up to N yrs"
  if (!ranges.length) {
    return hasMin || hasMax ? { min: hasMin ? explicitMin : null, max: hasMax ? explicitMax : null } : { min: null, max: null };
  }
  // Several bands are listed (e.g. zeroOne + zeroThree): the job accepts the union.
  const min = Math.min(...ranges.map((r) => r.min));
  const max = ranges.some((r) => r.max === null) ? null : Math.max(...ranges.map((r) => r.max));
  return { min, max };
}

const titleCase = (s) =>
  String(s || '')
    .toLowerCase()
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());

export function cityNames(job) {
  const locations = Array.isArray(job.locations) ? job.locations : [];
  return locations
    .map((l) => (typeof l === 'string' ? l : l?.cityName || l?.city || l?.cityCode || l?.name))
    .filter(Boolean)
    .map(titleCase);
}

export function cityCodes(job) {
  const locations = Array.isArray(job.locations) ? job.locations : [];
  return locations
    .map((l) => (typeof l === 'string' ? l : l?.cityCode || l?.city || l?.name))
    .filter(Boolean)
    .map((c) => String(c).toUpperCase().replace(/\s+/g, '_'));
}

export function stateCodes(job) {
  const locations = Array.isArray(job.locations) ? job.locations : [];
  return locations
    .map((l) => (typeof l === 'object' && l ? l.stateCode : null))
    .filter(Boolean)
    .map((s) => String(s).toUpperCase().replace(/\s+/g, '_'));
}

/**
 * Splits a job's locations into those inside the allowed states and those outside.
 * "UNKNOWN" city codes are dropped from the display names.
 */
export function splitLocationsByRegion(job, allowedStates) {
  const locations = Array.isArray(job.locations) ? job.locations : [];
  const inRegion = [];
  const outside = [];
  for (const l of locations) {
    if (!l || typeof l !== 'object') continue;
    const state = String(l.stateCode || '').toUpperCase();
    const city = l.cityCode && l.cityCode !== 'UNKNOWN' ? titleCase(l.cityCode) : null;
    const label = city || (state && state !== 'UNKNOWN' ? titleCase(state) : null);
    if (!label) continue;
    (allowedStates.includes(state) ? inRegion : outside).push(label);
  }
  return { inRegion: [...new Set(inRegion)], outside: [...new Set(outside)] };
}

export function workMode(job) {
  const raw =
    job.workMode ?? job.workplaceType ?? job.workplace ?? job.workType ?? job.remoteType ?? job.locationType ?? job.mode ?? '';
  let mode = Array.isArray(raw) ? raw.join(', ') : String(raw || '');
  if (!mode && job.isRemote === true) mode = 'remote';
  const lower = mode.toLowerCase();
  if (!lower) return '';
  if (lower.includes('hybrid')) return 'Hybrid';
  if (lower.includes('remote')) return 'Remote';
  if (lower.includes('site') || lower.includes('office') || lower.includes('onsite') || lower.includes('in_person')) return 'On-site';
  return titleCase(mode);
}

const stripHtml = (s) =>
  String(s || '')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<br\s*\/?>|<\/(p|li|div|h\d)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"');

const DESCRIPTION_KEYS = [
  'description', 'descriptionText', 'descriptionHtml', 'jobDescription', 'summary', 'about',
  'responsibilities', 'requirements', 'qualifications', 'mustHave', 'niceToHave', 'details', 'content',
];
const SKILL_KEYS = ['skills', 'requiredSkills', 'mandatorySkills', 'mustHaveSkills', 'keySkills', 'techStack', 'technologies', 'tags', 'keywords'];
const OPTIONAL_SKILL_KEYS = ['optionalSkills', 'preferredSkills', 'niceToHaveSkills', 'goodToHaveSkills'];

function collectStrings(value, depth = 0) {
  if (value === null || value === undefined || depth > 3) return [];
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) return value.flatMap((v) => collectStrings(v, depth + 1));
  if (typeof value === 'object') {
    return Object.values(value).flatMap((v) => collectStrings(v, depth + 1));
  }
  return [];
}

/** Pulls whatever descriptive text the API returned. Never invents content. */
export function jobTextParts(job) {
  const description = DESCRIPTION_KEYS.flatMap((k) => collectStrings(job[k]))
    .map(stripHtml)
    .join('\n')
    .trim();
  const listedSkills = SKILL_KEYS.flatMap((k) => collectStrings(job[k])).map((s) => s.trim()).filter(Boolean);
  const listedOptional = OPTIONAL_SKILL_KEYS.flatMap((k) => collectStrings(job[k])).map((s) => s.trim()).filter(Boolean);
  return { title: String(job.title || ''), description, listedSkills, listedOptional };
}

export function companyLogo(job) {
  const c = job.company || {};
  return c.logoUrl || c.logo || c.logoURL || c.image || job.companyLogo || null;
}

/** Stable hash of the original object, used to detect when the API changed a job. */
export function hashJob(job) {
  const stable = JSON.stringify(job, Object.keys(flattenKeys(job)).sort());
  return crypto.createHash('sha1').update(stable).digest('hex');
}

function flattenKeys(obj, acc = {}) {
  if (obj && typeof obj === 'object') {
    for (const [k, v] of Object.entries(obj)) {
      acc[k] = true;
      flattenKeys(v, acc);
    }
  }
  return acc;
}

export function buildDerived(job) {
  const exp = experienceRange(job);
  const company = job.company || {};
  // Only cities inside the allowed states are shown and filterable; the rest are counted.
  const region = splitLocationsByRegion(job, config.jobFilters.allowedStates);
  const cities = region.inRegion;
  const salaryMin = Number.isFinite(job.salary?.minValue) ? job.salary.minValue : null;
  const salaryMax = Number.isFinite(job.salary?.maxValue) ? job.salary.maxValue : null;
  const { listedSkills } = jobTextParts(job);
  const derived = {
    title: String(job.title || '').trim(),
    companyName: String(company.name || job.companyName || '').trim(),
    companyDomain: String(company.domain || '').trim(),
    cities,
    otherCities: region.outside,
    domain: String(job.domain || '').toLowerCase(),
    workMode: workMode(job),
    experienceMin: exp.min,
    experienceMax: exp.max,
    salaryMin,
    salaryMax,
    apiMatchScore: Number.isFinite(job.matchScore) ? job.matchScore : null,
    apiMatchLabel: job.matchLabel || null,
    dataHash: hashJob(job),
  };
  derived.searchText = [derived.title, derived.companyName, derived.domain, ...cities, ...listedSkills]
    .join(' ')
    .toLowerCase();
  return derived;
}
