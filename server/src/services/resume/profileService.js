import { ResumeProfile } from '../../models/ResumeProfile.js';
import { config } from '../../config/env.js';
import { buildCandidateProfile, extractResumeText, normalizeText } from './resumeParser.js';

let cached = null; // the active profile, kept in memory so jobs are scored without re-reading it

export async function getActiveProfile({ fresh = false } = {}) {
  if (cached && !fresh) return cached;
  cached = await ResumeProfile.findOne({ isActive: true }).sort({ updatedAt: -1 }).lean();
  return cached;
}

/**
 * Parses an uploaded resume once and stores the resulting candidate profile.
 * Re-uploading the same file (same text hash) returns the stored profile without reprocessing.
 */
export async function processResumeUpload(file, { force = false } = {}) {
  const text = await extractResumeText(file.buffer, file.mimetype, file.originalname);
  if (text.length < 200) {
    const err = new Error('The resume text could not be read (is it a scanned image?). Upload a text-based PDF or DOCX.');
    err.status = 422;
    throw err;
  }

  const parsed = buildCandidateProfile(text, { preferences: config.preferences });
  const existing = await ResumeProfile.findOne({ version: parsed.version }).lean();
  if (existing && !force) {
    await ResumeProfile.updateMany({ _id: { $ne: existing._id } }, { $set: { isActive: false } });
    await ResumeProfile.updateOne({ _id: existing._id }, { $set: { isActive: true } });
    cached = null;
    return { profile: await getActiveProfile({ fresh: true }), reprocessed: false };
  }

  await ResumeProfile.updateMany({}, { $set: { isActive: false } });
  await ResumeProfile.findOneAndUpdate(
    { version: parsed.version },
    {
      $set: {
        ...parsed,
        isActive: true,
        fileName: file.originalname,
        mimeType: file.mimetype,
        fileSize: file.size,
      },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
  cached = null;
  return { profile: await getActiveProfile({ fresh: true }), reprocessed: true };
}

/**
 * Re-runs the parser on the stored text of the active resume (no re-upload needed).
 * Used after parser improvements.
 */
export async function reparseActiveProfile() {
  const current = await ResumeProfile.findOne({ isActive: true }).select('+rawText').lean();
  if (!current?.rawText) return null;
  const parsed = buildCandidateProfile(normalizeText(current.rawText), { preferences: config.preferences });
  await ResumeProfile.deleteMany({ version: parsed.version, _id: { $ne: current._id } });
  await ResumeProfile.updateOne({ _id: current._id }, { $set: { ...parsed, isActive: true } });
  cached = null;
  return getActiveProfile({ fresh: true });
}
