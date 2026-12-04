import { config } from '../../config/env.js';
import { experienceRange, stateCodes, workMode } from './jobNormalizer.js';

/**
 * Hard filters this app applies on top of ProtocolJobs, which returns many jobs
 * "beyond your filters":
 *
 *  - location: at least one location in the allowed states (Tamil Nadu, Kerala, Karnataka),
 *    or a remote job when JOB_ALLOW_REMOTE is on
 *  - experience: minimum required experience <= JOB_MAX_MIN_EXPERIENCE_YEARS (default 2),
 *    so 3-5 / 3-10 year roles are dropped
 *
 * Jobs that fail are not stored by the collector and are hidden from the dashboard.
 */
export function checkEligibility(job, filters = config.jobFilters) {
  const reasons = [];

  const states = stateCodes(job);
  const remote = workMode(job) === 'Remote';
  const inRegion = states.some((s) => filters.allowedStates.includes(s));
  const locationOk = inRegion || (filters.allowRemote && remote);
  if (!locationOk) {
    const known = states.filter((s) => s !== 'UNKNOWN');
    reasons.push(known.length ? `location outside allowed states (${[...new Set(known)].join(', ')})` : 'location not listed');
  }

  const { min } = experienceRange(job);
  const minYears = min ?? 0; // "up to N years" has no minimum
  const experienceOk = minYears <= filters.maxMinExperienceYears;
  if (!experienceOk) reasons.push(`needs ${minYears}+ years`);

  return {
    eligible: locationOk && experienceOk,
    locationOk,
    experienceOk,
    reasons,
  };
}
