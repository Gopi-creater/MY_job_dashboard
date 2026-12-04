import { detectSkills, isTransferable, SKILL_BY_NAME } from './skillTaxonomy.js';
import { cityCodes, experienceRange, jobTextParts, stateCodes, workMode } from './jobNormalizer.js';
import { checkEligibility } from './eligibility.js';
import { config } from '../../config/env.js';

/**
 * Scores one job against the candidate profile (0-100).
 *
 *   Role / title fit    30
 *   Skills              35
 *   Experience          20
 *   Location            10
 *   Domain               5
 *
 * The API's own matchScore is deliberately not used here; it is stored separately.
 * When the API gives no description, only the title/domain are analysed and the
 * confidence is reported as "low" - requirements are never invented.
 */

const WEIGHTS = { role: 30, skills: 35, experience: 20, location: 10, domain: 5 };

// Title patterns for the roles the candidate is targeting.
const TARGET_ROLE_PATTERNS = [
  { re: /full[\s-]?stack|mern|mean\s+stack/i, label: 'Full Stack', strength: 1 },
  { re: /\.net|dot\s?net|c#|asp\.net/i, label: '.NET', strength: 1 },
  { re: /\breact(\.js|js)?\b/i, label: 'React', strength: 1 },
  { re: /\bnode(\.js|js)?\b/i, label: 'Node.js', strength: 1 },
  { re: /javascript|\bjs\b|typescript/i, label: 'JavaScript', strength: 0.95 },
  { re: /back[\s-]?end/i, label: 'Backend', strength: 0.95 },
  { re: /front[\s-]?end|\bui\s+(developer|engineer)/i, label: 'Frontend', strength: 0.9 },
  { re: /software\s+(development\s+)?engineer|software\s+developer|\bsde\b|\bswe\b/i, label: 'Software Engineer', strength: 0.9 },
  { re: /web\s+(developer|engineer)|application\s+(developer|engineer)|associate\s+(software\s+)?engineer|programmer|member of technical staff|\bmts\b|graduate engineer|engineer\s+trainee|developer/i, label: 'Developer', strength: 0.7 },
];

// Roles that are clearly a different track. Matching any of these marks the job as not relevant
// unless the title also names one of the candidate's core stacks.
const OFF_TRACK_PATTERNS = [
  /\b(ios|android|mobile|flutter|react native)\b/i,
  /data\s+(scien|analy|engineer)|machine learning|\bml\b|\bai\s+(engineer|scientist)|computer vision|\bnlp\b/i,
  /devops|\bsre\b|site reliability|cloud\s+(engineer|architect)|infrastructure|network|security|cyber/i,
  /\b(qa|sdet|test|testing|quality)\b/i,
  /embedded|firmware|hardware|vlsi|asic|fpga|electrical|mechanical/i,
  /\b(sap|salesforce|servicenow|oracle\s+(apps|ebs)|workday|mainframe|cobol|pega)\b/i,
  /\b(product\s+manager|program\s+manager|project\s+manager|designer|ux|business\s+analyst|sales|marketing|support|recruiter|recruitment|hr|accountant|accounts)\b/i,
  /\b(golang|go\s+developer|rust|scala|ruby|php|python|java\s+developer|java\s+engineer|spring)\b/i,
  // Research / quant / analyst tracks ("Programmer Analyst" is a developer title, so it is excluded).
  /\b(quant|quantitative|research|researcher|scientist|analytics)\b|(?<!programmer\s)\banalyst\b/i,
];
// A generic title only counts in a target domain when it is clearly an engineering/developer role.
const ENGINEERING_TITLE = /\bengineer\b|\bdeveloper\b|\bsde\b|\bswe\b|programmer|member of technical staff|\bmts\b/i;
const CORE_STACK = /full[\s-]?stack|\.net|c#|react|node|javascript|typescript|mern|front[\s-]?end|back[\s-]?end/i;

// Seniority signals in the title.
const SENIOR_PATTERNS = [
  { re: /\b(principal|staff|distinguished|director|head of|vp)\b/i, penalty: 30, label: 'principal/staff level' },
  { re: /\b(architect|manager)\b/i, penalty: 25, label: 'architect/manager level' },
  { re: /\b(lead|tech lead|team lead)\b/i, penalty: 18, label: 'lead level' },
  { re: /\b(senior|sr\.?|sde[\s-]?(iii|3)|engineer\s+(iii|3)|level\s*3)\b/i, penalty: 15, label: 'senior level' },
];

const MANDATORY_CUES = /\b(must|required|requirement|mandatory|need to have|should have|strong|proficien|expert|minimum|essential|solid|hands[-\s]on|experience (with|in))\b/i;
const OPTIONAL_CUES = /\b(nice to have|good to have|preferred|bonus|plus|advantage|desirable|familiarity|exposure|optional|added advantage|is a plus)\b/i;

function splitSentences(text) {
  return text
    .split(/\n+|(?<=[.;:])\s+(?=[A-Z•\-*])/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/** Splits skills mentioned in the job into mandatory vs optional using sentence-level cues. */
function classifyJobSkills({ title, description, listedSkills, listedOptional }) {
  const mandatory = new Set();
  const optional = new Set();

  detectSkills(title).forEach((s) => mandatory.add(s));
  detectSkills(listedSkills.join(', ')).forEach((s) => mandatory.add(s));
  detectSkills(listedOptional.join(', ')).forEach((s) => optional.add(s));

  let section = 'neutral';
  for (const sentence of splitSentences(description)) {
    const lower = sentence.toLowerCase();
    if (/^(nice|good)\s+to\s+have|^preferred|^bonus|^plus/.test(lower)) section = 'optional';
    else if (/^(requirements|required|must have|qualifications|what you('| wi)ll need|what we('| a)re looking for|skills)/.test(lower)) section = 'mandatory';

    const skills = detectSkills(sentence);
    if (!skills.length) continue;
    let bucket;
    if (OPTIONAL_CUES.test(sentence)) bucket = 'optional';
    else if (MANDATORY_CUES.test(sentence)) bucket = 'mandatory';
    else bucket = section === 'optional' ? 'optional' : section === 'mandatory' ? 'mandatory' : 'neutral';

    for (const s of skills) {
      if (bucket === 'mandatory') mandatory.add(s);
      else if (bucket === 'optional') optional.add(s);
      else if (!mandatory.has(s)) optional.add(s); // unclassified mentions count as optional
    }
  }
  for (const s of mandatory) optional.delete(s);

  // Generic practices are rarely decisive; never treat them as hard requirements.
  const SOFT = new Set(['Agile / Scrum', 'Git', 'Jira', 'OOP', 'Data Structures & Algorithms', 'AI-assisted Development', 'Responsive Design', 'Postman']);
  for (const s of [...mandatory]) {
    if (SOFT.has(s)) {
      mandatory.delete(s);
      optional.add(s);
    }
  }
  return { mandatory: [...mandatory], optional: [...optional] };
}

function scoreRole(job, title) {
  const hits = TARGET_ROLE_PATTERNS.filter((p) => p.re.test(title));
  const offTrack = OFF_TRACK_PATTERNS.some((re) => re.test(title)) && !CORE_STACK.test(title);
  const domain = String(job.domain || '').toLowerCase();
  const domainIsTarget = ['fullstack', 'backend', 'frontend'].includes(domain);

  let strength = hits.length ? Math.max(...hits.map((h) => h.strength)) : 0;
  if (!strength && domainIsTarget && ENGINEERING_TITLE.test(title)) strength = 0.55; // e.g. "Engineer II" in a target domain
  if (offTrack) strength = Math.min(strength, 0.15);
  return {
    points: Math.round(WEIGHTS.role * strength),
    labels: hits.map((h) => h.label),
    offTrack,
    relevant: strength >= 0.5 && !offTrack,
  };
}

function scoreSkills(jobSkills, profile, hasDescription) {
  const candidate = new Set(profile.skills?.all || []);
  const matching = [];
  const transferable = [];
  const missingMandatory = [];
  const missingOptional = [];

  let earned = 0;
  let possible = 0;
  const consider = (skill, weight, missingList) => {
    possible += weight;
    if (candidate.has(skill) || (skill === 'ASP.NET Core' && candidate.has('.NET'))) {
      earned += weight;
      matching.push(skill);
      return;
    }
    const via = isTransferable(skill, candidate);
    if (via) {
      earned += weight * 0.5;
      transferable.push(`${skill} (via ${via})`);
      return;
    }
    missingList.push(skill);
  };
  jobSkills.mandatory.forEach((s) => consider(s, 1, missingMandatory));
  jobSkills.optional.forEach((s) => consider(s, 0.35, missingOptional));

  const detected = jobSkills.mandatory.length + jobSkills.optional.length;
  let ratio;
  if (!detected) {
    ratio = 0.6; // nothing to compare against: neutral, flagged as low confidence
  } else {
    ratio = possible ? earned / possible : 0.6;
    // Few detected skills (title only) -> pull toward neutral so one keyword doesn't decide.
    if (!hasDescription && detected < 3) ratio = 0.6 + (ratio - 0.6) * 0.6;
  }
  // A missing mandatory skill costs more than its share; optional gaps never sink a job alone.
  const mandatoryGapPenalty = Math.min(missingMandatory.length * 3, 12);
  const points = Math.max(0, Math.round(WEIGHTS.skills * ratio) - mandatoryGapPenalty);
  return { points, matching, transferable, missingMandatory, missingOptional, detected };
}

function extractYearsFromText(text) {
  const m = text.match(/(\d+)\s*(?:\+|-|–|to)?\s*(\d+)?\s*\+?\s*(?:years?|yrs?)/i);
  if (!m) return null;
  return { min: +m[1], max: m[2] ? +m[2] : null };
}

function scoreExperience(job, profile, title, description, seniorPenalty) {
  const candidateYears = profile.experience?.totalYears ?? 0;
  let range = experienceRange(job);
  if (range.min === null && range.max === null && description) {
    range = extractYearsFromText(description) || range;
  }
  let points;
  let note;
  if (range.min === null && range.max === null) {
    points = Math.round(WEIGHTS.experience * 0.6);
    note = 'experience requirement not stated';
  } else {
    const min = range.min ?? 0;
    const max = range.max ?? Math.max(min + 3, candidateYears);
    const gap = min - candidateYears; // years short of the minimum
    if (candidateYears >= min - 0.25 && candidateYears <= max + 1) {
      points = WEIGHTS.experience;
      note = `asks ${min}–${range.max ?? `${min}+`} yrs, you have ~${candidateYears}`;
    } else if (gap > 0 && gap <= 1) {
      points = Math.round(WEIGHTS.experience * 0.7);
      note = `asks ${min}+ yrs, ~${gap.toFixed(1)} yr short`;
    } else if (gap > 1 && gap <= 2) {
      points = Math.round(WEIGHTS.experience * 0.35);
      note = `asks ${min}+ yrs, ~${gap.toFixed(1)} yrs short`;
    } else if (gap > 2) {
      points = 0;
      note = `asks ${min}+ yrs, well above your ~${candidateYears}`;
    } else {
      points = Math.round(WEIGHTS.experience * 0.8);
      note = `targets up to ${max} yrs, you have ~${candidateYears}`;
    }
    range = { min, max: range.max };
  }
  points = Math.max(0, points - Math.round(seniorPenalty * 0.5));
  // Fits when you already have the job's minimum (1.3 yrs fits 0–3, 1–4, 0–5; not 2–4 or 2+).
  const fits = (range.min ?? 0) <= candidateYears;
  return { points, note, range, gap: (range.min ?? 0) - candidateYears, fits, candidateYears };
}

function scoreLocation(job, preferredCities) {
  const codes = cityCodes(job);
  const normalized = codes.map((c) => (c === 'BANGALORE' ? 'BENGALURU' : c));
  const states = stateCodes(job);
  const remote = workMode(job) === 'Remote' || normalized.includes('REMOTE');
  if (normalized.some((c) => preferredCities.includes(c))) return { points: WEIGHTS.location, note: 'preferred city' };
  if (states.some((s) => config.jobFilters.allowedStates.includes(s))) {
    return { points: 8, note: 'in Tamil Nadu / Kerala / Karnataka' };
  }
  if (remote) return { points: 8, note: 'remote' };
  return { points: 0, note: 'outside your allowed states' };
}

export function analyzeJob(job, profile, { now = new Date() } = {}) {
  if (!profile) {
    return {
      resumeMatchScore: null,
      resumeMatchLabel: null,
      isRelevant: false,
      unmatchedReasons: [],
      confidence: null,
      matchingSkills: [],
      transferableSkills: [],
      missingMandatorySkills: [],
      missingOptionalSkills: [],
      scoreBreakdown: null,
      matchExplanation: 'Upload your resume to get a resume-based match score.',
      profileVersion: null,
      analyzedAt: now,
    };
  }

  const parts = jobTextParts(job);
  const title = parts.title;
  const hasDescription = parts.description.replace(/\s+/g, ' ').length >= 200;
  const jobSkills = classifyJobSkills(parts);

  const role = scoreRole(job, title);
  const senior = SENIOR_PATTERNS.find((p) => p.re.test(title));
  const seniorPenalty = senior?.penalty ?? 0;
  const skills = scoreSkills(jobSkills, profile, hasDescription);
  const experience = scoreExperience(job, profile, title, parts.description, seniorPenalty);
  const preferredCities = profile.preferences?.preferredCities || ['BENGALURU', 'CHENNAI'];
  const location = scoreLocation(job, preferredCities);
  const preferredDomains = profile.preferences?.preferredDomains || ['fullstack', 'backend', 'frontend'];
  const domainPoints = preferredDomains.includes(String(job.domain || '').toLowerCase()) ? WEIGHTS.domain : 0;

  let score = role.points + skills.points + experience.points + location.points + domainPoints - Math.round(seniorPenalty * 0.5);

  // Hard caps: a role far above the candidate's experience, or a different track, can't be a strong match.
  const eligibility = checkEligibility(job);
  if (experience.gap > 2) score = Math.min(score, 45);
  if (!eligibility.experienceOk) score = Math.min(score, 40);
  if (!eligibility.locationOk) score = Math.min(score, 40);
  if (role.offTrack) score = Math.min(score, 35);
  if (seniorPenalty >= 25) score = Math.min(score, 40);
  if (!experience.fits) score = Math.min(score, 65); // needs more experience than you have: never "strong"
  score = Math.max(0, Math.min(100, Math.round(score)));

  const label = score >= 75 ? 'strong' : score >= 55 ? 'moderate' : 'low';
  const confidence = hasDescription && skills.detected >= 4 ? 'high' : skills.detected >= 2 || parts.listedSkills.length ? 'medium' : 'low';

  // Why a job lands in the Unmatched box (empty = matched).
  const unmatchedReasons = [];
  if (!eligibility.locationOk) unmatchedReasons.push('Outside Tamil Nadu / Kerala / Karnataka');
  if (!experience.fits) {
    unmatchedReasons.push(`Needs ${experience.range.min}+ yrs, you have ${experience.candidateYears}`);
  }
  if (role.offTrack) unmatchedReasons.push('Different role track');
  else if (!role.relevant) unmatchedReasons.push('Not one of your target roles');
  if (seniorPenalty >= 15) unmatchedReasons.push(`Title is ${senior.label}`);

  const reasons = [];
  if (role.offTrack) reasons.push('Title points to a different track than your target roles.');
  else if (role.labels.length) reasons.push(`Title fits your target roles (${[...new Set(role.labels)].join(', ')}).`);
  else if (role.relevant) reasons.push('Generic engineering title in one of your target domains.');
  else reasons.push('Title does not clearly match your target roles.');
  if (senior) reasons.push(`Title signals ${senior.label}.`);
  if (!eligibility.eligible) reasons.push(`Outside your filters: ${eligibility.reasons.join('; ')}.`);
  reasons.push(`Experience: ${experience.note}.`);
  if (skills.matching.length) reasons.push(`Matches your skills: ${skills.matching.join(', ')}.`);
  if (skills.transferable.length) reasons.push(`Transferable: ${skills.transferable.join(', ')}.`);
  if (skills.missingMandatory.length) reasons.push(`Missing required: ${skills.missingMandatory.join(', ')}.`);
  if (skills.missingOptional.length) reasons.push(`Optional gaps: ${skills.missingOptional.join(', ')}.`);
  reasons.push(`Location: ${location.note}.`);
  if (!hasDescription) {
    reasons.push('The API returned no full job description, so skills were judged from the title and listed fields only (low confidence). Open the posting to confirm requirements.');
  }

  return {
    resumeMatchScore: score,
    resumeMatchLabel: label,
    // Matched = a target role, inside your states, minimum experience within yours, not senior/lead.
    isRelevant: unmatchedReasons.length === 0,
    unmatchedReasons,
    confidence,
    matchingSkills: skills.matching,
    transferableSkills: skills.transferable,
    missingMandatorySkills: skills.missingMandatory,
    missingOptionalSkills: skills.missingOptional,
    scoreBreakdown: {
      role: role.points,
      skills: skills.points,
      experience: experience.points,
      location: location.points,
      domain: domainPoints,
      seniorityPenalty: Math.round(seniorPenalty * 0.5),
      hasDescription,
      detectedJobSkills: skills.detected,
    },
    matchExplanation: reasons.join(' '),
    profileVersion: profile.version,
    analyzedAt: now,
  };
}

export const __test = { classifyJobSkills, scoreRole, SKILL_BY_NAME };
