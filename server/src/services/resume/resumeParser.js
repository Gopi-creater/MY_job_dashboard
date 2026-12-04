import crypto from 'node:crypto';
import mammoth from 'mammoth';
// Import the library entry directly: the package index runs a debug self-test that reads a missing file.
import pdfParse from 'pdf-parse/lib/pdf-parse.js';
import { detectSkills, categorizeSkills } from '../matching/skillTaxonomy.js';
import { HttpError } from '../../utils/http.js';

/* ------------------------------------------------------------------ */
/* Text extraction                                                     */
/* ------------------------------------------------------------------ */

export async function extractResumeText(buffer, mimeType, fileName = '') {
  const lower = fileName.toLowerCase();
  try {
    if (mimeType === 'application/pdf' || lower.endsWith('.pdf')) {
      const result = await pdfParse(buffer);
      return normalizeText(result.text);
    }
    if (
      mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
      lower.endsWith('.docx')
    ) {
      const result = await mammoth.extractRawText({ buffer });
      return normalizeText(result.value);
    }
    if (mimeType?.startsWith('text/') || lower.endsWith('.txt')) {
      return normalizeText(buffer.toString('utf8'));
    }
  } catch (err) {
    throw new HttpError(422, `Could not read the resume file: ${err.message}`);
  }
  throw new HttpError(415, 'Unsupported resume format. Upload a PDF, DOCX or TXT file.');
}

/**
 * Designed resumes often letter-space their headings: "P R O F E S S I O N A L   E X P E R I E N C E".
 * Collapse such runs back into words ("PROFESSIONAL EXPERIENCE") so headings and names are recognised.
 */
function collapseLetterSpacing(line) {
  const chunks = line.trim().split(/\s{2,}/);
  const spaced = (chunk) => /^(?:\S ){2,}\S$/.test(chunk);
  if (!chunks.length || !chunks.some(spaced)) return line;
  // Only collapse when the spaced chunks make up most of the line (avoid touching normal prose).
  const spacedChars = chunks.filter(spaced).join('').length;
  if (spacedChars < line.trim().length * 0.6) return line;
  return chunks.map((chunk) => (spaced(chunk) ? chunk.replace(/ /g, '') : chunk)).join(' ');
}

export function normalizeText(text) {
  return String(text || '')
    .replace(/\r\n?/g, '\n')
    .replace(/ /g, ' ')
    .replace(/[•●▪‣⁃]/g, '•')
    .split('\n')
    .map(collapseLetterSpacing)
    .join('\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/* ------------------------------------------------------------------ */
/* Sections                                                            */
/* ------------------------------------------------------------------ */

const SECTION_HEADINGS = {
  summary: ['about me', 'summary', 'professional summary', 'profile', 'profile summary', 'career objective', 'objective', 'career summary'],
  experience: ['experience', 'professional experience', 'work experience', 'employment history', 'employment', 'work history', 'internships', 'internship'],
  education: ['education', 'academic background', 'academics', 'education details', 'qualifications'],
  skills: ['skills', 'technical skills', 'key skills', 'core skills', 'technologies', 'tech stack', 'skills & tools'],
  projects: ['projects', 'personal project', 'personal projects', 'academic projects', 'key projects', 'side projects'],
  certifications: ['certifications', 'certificates', 'courses', 'licenses & certifications'],
  achievements: ['achievements', 'awards', 'accomplishments'],
};

const HEADING_LOOKUP = new Map(
  Object.entries(SECTION_HEADINGS).flatMap(([section, names]) => names.map((n) => [n, section]))
);

function splitSections(text) {
  const lines = text.split('\n');
  const sections = { header: [] };
  let current = 'header';
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    const key = line.replace(/[:\-–—|]+$/, '').trim().toLowerCase();
    if (key.length <= 40 && HEADING_LOOKUP.has(key)) {
      current = HEADING_LOOKUP.get(key);
      sections[current] = sections[current] || [];
      continue;
    }
    sections[current] = sections[current] || [];
    sections[current].push(line);
  }
  return sections;
}

/* ------------------------------------------------------------------ */
/* Dates & experience                                                  */
/* ------------------------------------------------------------------ */

const MONTHS = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, sept: 8, oct: 9, nov: 10, dec: 11 };
const DATE_TOKEN = String.raw`(?:(?:jan|feb|mar|apr|may|jun|jul|aug|sept?|oct|nov|dec)[a-z]*\.?\s*,?\s*\d{4}|\d{1,2}\s*[/.-]\s*\d{4}|\d{4})`;
const RANGE_REGEX = new RegExp(
  String.raw`(${DATE_TOKEN})\s*(?:–|—|-|to|till|until)\s*(${DATE_TOKEN}|present|current|now|till date|today|ongoing)`,
  'gi'
);

function parseDateToken(token, isEnd, now) {
  const t = token.trim().toLowerCase();
  if (/present|current|now|till date|today|ongoing/.test(t)) return { date: now, isCurrent: true };
  let m = t.match(/^([a-z]+)\.?\s*,?\s*(\d{4})$/);
  if (m) {
    const month = MONTHS[m[1].slice(0, 4)] ?? MONTHS[m[1].slice(0, 3)];
    if (month !== undefined) return { date: new Date(Date.UTC(+m[2], month, 1)) };
  }
  m = t.match(/^(\d{1,2})\s*[/.-]\s*(\d{4})$/);
  if (m) return { date: new Date(Date.UTC(+m[2], Math.min(Math.max(+m[1] - 1, 0), 11), 1)) };
  m = t.match(/^(\d{4})$/);
  if (m) return { date: new Date(Date.UTC(+m[1], isEnd ? 11 : 0, 1)) };
  return null;
}

const monthsBetween = (a, b) =>
  Math.max(0, (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + (b.getUTCMonth() - a.getUTCMonth()) + 1);

const ROLE_WORDS = /(developer|engineer|intern|analyst|consultant|lead|manager|architect|designer|programmer|trainee|specialist|associate|administrator|sde)/i;

function parseExperienceHeader(line, rangeText) {
  const withoutRange = line.replace(rangeText, ' ').replace(/[\t]+/g, ' | ');
  const parts = withoutRange
    .split(/\s+[—–|•]\s+|\s*\|\s*|\s+-\s+|\s+at\s+/i)
    .map((p) => p.replace(/[•|—–,]+$/g, '').trim())
    .filter((p) => p && p.length > 1);
  const titleIdx = parts.findIndex((p) => ROLE_WORDS.test(p));
  const title = titleIdx >= 0 ? parts[titleIdx] : parts[0] || '';
  const company = parts.find((p, i) => i !== titleIdx) || '';
  return { title, company };
}

function extractExperience(sections, now) {
  const lines = sections.experience?.length ? sections.experience : [];
  const entries = [];
  const responsibilities = [];

  // PDFs wrap long bullets over several lines; join the continuation lines back to their bullet.
  const logical = [];
  for (const line of lines) {
    const prev = logical[logical.length - 1];
    const isBullet = /^[•\-*▪◦]\s*/.test(line);
    if (prev && !isBullet && prev.bullet && !/[.!?]$/.test(prev.text)) {
      prev.text = `${prev.text} ${line}`;
    } else {
      logical.push({ text: line, bullet: isBullet });
    }
  }

  let expectCompanyLine = false;
  for (const { text: line, bullet } of logical) {
    RANGE_REGEX.lastIndex = 0;
    const match = RANGE_REGEX.exec(line);
    if (match) {
      const start = parseDateToken(match[1], false, now);
      const end = parseDateToken(match[2], true, now);
      if (start && end && end.date >= start.date) {
        const { title, company } = parseExperienceHeader(line, match[0]);
        entries.push({
          title,
          company,
          startDate: start.date,
          endDate: end.date,
          isCurrent: Boolean(end.isCurrent),
          months: monthsBetween(start.date, end.date),
          rawHeader: line,
        });
        expectCompanyLine = !company;
        continue;
      }
    }
    // "Full Stack Developer  Oct 2025 – Present" followed by "Daacoworks Technologies  Bengaluru, Karnataka".
    if (expectCompanyLine && !bullet && line.length < 100) {
      const last = entries[entries.length - 1];
      last.company = line
        .split(/\s{2,}|\s+[|•—–]\s+/)[0]
        // Drop a trailing "City, State" (e.g. "Bengaluru, Karnataka" / "Chennai, Tamil Nadu").
        .replace(/\s+[A-Z][a-z]+,\s*[A-Z][a-z]+(?:\s[A-Z][a-z]+)?$/, '')
        .trim();
      expectCompanyLine = false;
      continue;
    }
    expectCompanyLine = false;
    // Everything else under Experience is a responsibility. Long paragraphs are split into sentences.
    const sentences = line.length > 220 ? line.split(/(?<=[.;])\s+(?=[A-Z])/) : [line];
    for (const s of sentences) {
      const clean = s.replace(/^[•\-*\s]+/, '').trim();
      if (clean.length >= 25) responsibilities.push(clean);
    }
  }

  // Merge overlapping date ranges before totalling so parallel roles are not double counted.
  const intervals = entries
    .map((e) => [e.startDate.getTime(), e.endDate.getTime()])
    .sort((a, b) => a[0] - b[0]);
  const merged = [];
  for (const iv of intervals) {
    const last = merged[merged.length - 1];
    if (last && iv[0] <= last[1]) last[1] = Math.max(last[1], iv[1]);
    else merged.push([...iv]);
  }
  const totalMonths = merged.reduce((sum, [a, b]) => sum + monthsBetween(new Date(a), new Date(b)), 0);

  return { entries, responsibilities, totalMonths };
}

function extractStatedYears(text) {
  const m = text.match(/(\d+(?:\.\d+)?)\s*\+?\s*(?:years?|yrs?)\s+(?:of\s+)?(?:industry\s+|professional\s+|hands[-\s]on\s+|work\s+)?experience/i);
  return m ? Number.parseFloat(m[1]) : null;
}

/* ------------------------------------------------------------------ */
/* Other sections                                                      */
/* ------------------------------------------------------------------ */

function extractEducation(lines = []) {
  const joined = lines.join('\n');
  if (!joined) return [];
  const blocks = joined.split(/\n(?=[A-Z][^\n]*(?:college|university|institute|school|b\.?\s?tech|b\.?e\.?|m\.?tech|bsc|msc|mca|bca|bachelor|master))/i);
  return blocks
    .map((block) => {
      const flat = block.replace(/\n/g, ' | ');
      const degree = flat.match(/(b\.?\s?tech[^|,]*|b\.?e\.?\s[^|,]*|m\.?\s?tech[^|,]*|bachelor[^|,]*|master[^|,]*|b\.?sc[^|,]*|m\.?sc[^|,]*|mca|bca|diploma[^|,]*)/i)?.[0]?.trim();
      const institution = flat.match(/([A-Z][A-Za-z.&' ]*(?:College|University|Institute|School)[A-Za-z.&' ]*)/)?.[0]?.trim();
      const years = flat.match(/\d{4}\s*[–—-]\s*(?:\d{4}|present)/i)?.[0];
      const score = flat.match(/(?:cgpa|gpa|percentage)\s*[:\-]?\s*[\d.]+(?:\s*\/\s*\d+)?%?/i)?.[0];
      return { degree: degree?.replace(/\s*\d{4}\s*[–—-]\s*(?:\d{4}|present)\s*$/i, '').trim(), institution, years, score, raw: flat.trim() };
    })
    .filter((e) => e.degree || e.institution)
    // A degree line followed by an institution line on the next row is one education entry.
    .reduce((acc, e) => {
      const prev = acc[acc.length - 1];
      if (prev && prev.degree && !prev.institution && e.institution && !e.degree) {
        Object.assign(prev, {
          institution: e.institution,
          years: prev.years || e.years,
          score: prev.score || e.score,
          raw: `${prev.raw} | ${e.raw}`,
        });
      } else acc.push(e);
      return acc;
    }, []);
}

function extractProjects(lines = []) {
  if (!lines.length) return [];
  const projects = [];
  let current = null;
  for (const line of lines) {
    const looksLikeTitle = line.length < 140 && (/[|–—]/.test(line) || /^\S.*\s(?:19|20)\d{2}$/.test(line)) && !/[.]$/.test(line);
    if (looksLikeTitle || !current) {
      current = { name: line.split(/\s*[|–—]\s*/)[0].trim(), description: '' };
      if (!looksLikeTitle) current.description = line;
      projects.push(current);
    } else {
      current.description = `${current.description} ${line}`.trim();
    }
  }
  return projects.map((p) => ({ ...p, skills: detectSkills(`${p.name} ${p.description}`) }));
}

const INDUSTRY_KEYWORDS = [
  ['Maintenance Management (CMMS)', /\bcmms\b|maintenance management/i],
  ['Asset Management', /asset[-\s](?:management|related|operations)/i],
  ['Enterprise Software', /enterprise/i],
  ['Agritech / Commodity Trading', /agri|commodit|market price/i],
  ['Fintech / Payments', /fintech|payments?|banking|lending/i],
  ['E-commerce', /e-?commerce|retail/i],
  ['Healthcare', /health ?care|hospital|clinical/i],
  ['Logistics / Supply Chain', /logistics|supply chain|fleet/i],
  ['EdTech', /edtech|e-?learning|lms\b/i],
  ['SaaS / Multi-tenant', /saas|multi-tenant/i],
];

/* ------------------------------------------------------------------ */
/* Public API                                                          */
/* ------------------------------------------------------------------ */

const titleCaseIfUpper = (s) =>
  s && s === s.toUpperCase() ? s.toLowerCase().replace(/(^|[\s.-])(\w)/g, (_m, sep, ch) => sep + ch.toUpperCase()) : s;

export function buildCandidateProfile(text, { preferences, now = new Date() } = {}) {
  const sections = splitSections(text);
  const headerLines = sections.header || [];

  const email = text.match(/[\w.+-]+@[\w-]+\.[\w.-]+/)?.[0] || '';
  const phone = text.match(/(?:\+?\d{1,3}[\s-]?)?(?:\d[\s-]?){10}/)?.[0]?.trim() || '';
  const links = [...new Set(text.match(/(?:https?:\/\/)?(?:www\.)?(?:linkedin\.com|github\.com|[a-z0-9-]+\.vercel\.app|[a-z0-9-]+\.netlify\.app)\/?[\w\-./]*/gi) || [])];
  const rawName = headerLines[0] && headerLines[0].length < 60 ? headerLines[0] : '';
  // "GOPINESH V" -> "Gopinesh V"
  const name = titleCaseIfUpper(rawName);
  const headlineRaw = headerLines.find((l, i) => i > 0 && l.length < 60 && ROLE_WORDS.test(l) && !/@|\d{4}/.test(l)) || '';
  const headline = titleCaseIfUpper(headlineRaw);
  const location = headerLines.find((l) => /tamil nadu|india|chennai|bengaluru|bangalore|hyderabad|pune|mumbai|delhi/i.test(l))?.split('|')[0]?.trim() || '';

  const allSkills = detectSkills(text);
  const categorized = categorizeSkills(allSkills);

  const { entries, responsibilities, totalMonths } = extractExperience(sections, now);
  const statedYears = extractStatedYears(text);
  const computedYears = Math.round((totalMonths / 12) * 10) / 10;
  const totalYears = computedYears > 0 ? computedYears : statedYears ?? 0;
  const current = entries.find((e) => e.isCurrent) || entries[0];

  const industryDomains = INDUSTRY_KEYWORDS.filter(([, re]) => re.test(text)).map(([label]) => label);

  return {
    version: crypto.createHash('sha256').update(text).digest('hex'),
    candidate: { name, email, phone, headline, location, links },
    summary: (sections.summary || []).join(' '),
    skills: { all: allSkills, ...categorized },
    experience: {
      totalYears,
      totalMonths,
      statedYears,
      entries,
      currentTitle: current?.title || headline,
      currentCompany: current?.company || '',
      responsibilities: responsibilities.slice(0, 30),
    },
    projects: extractProjects(sections.projects),
    industryDomains,
    education: extractEducation(sections.education),
    preferences,
    rawText: text,
    sections,
  };
}
