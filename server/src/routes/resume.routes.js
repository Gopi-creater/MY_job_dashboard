import { Router } from 'express';
import multer from 'multer';
import { config } from '../config/env.js';
import { asyncHandler, HttpError } from '../utils/http.js';
import { getActiveProfile, processResumeUpload } from '../services/resume/profileService.js';
import { reanalyzeAll } from '../services/jobs/jobRepository.js';
import { isCollectionRunning } from '../services/protocoljobs/collectionService.js';
import { logger } from '../utils/logger.js';

const router = Router();

const ALLOWED = new Set([
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain',
]);

// Kept in memory only: the parsed profile is stored, the file itself is not written to disk.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.resume.maxSizeBytes, files: 1 },
  fileFilter: (_req, file, cb) => {
    const okExt = /\.(pdf|docx|txt)$/i.test(file.originalname);
    if (ALLOWED.has(file.mimetype) || okExt) return cb(null, true);
    return cb(new HttpError(415, 'Upload a PDF, DOCX or TXT resume.'));
  },
});

let reanalysis = { running: false, processed: 0, finishedAt: null, error: null };

function startReanalysis(profile) {
  if (reanalysis.running) return;
  reanalysis = { running: true, processed: 0, finishedAt: null, error: null };
  reanalyzeAll({ profile })
    .then(({ processed }) => {
      reanalysis = { running: false, processed, finishedAt: new Date(), error: null };
      logger.info(`Re-scored ${processed} jobs against resume profile ${profile.version.slice(0, 8)}`);
    })
    .catch((err) => {
      reanalysis = { running: false, processed: 0, finishedAt: new Date(), error: err.message };
      logger.error('Re-analysis failed', err);
    });
}

const publicProfile = (p) => (p ? { ...p, rawText: undefined, sections: undefined } : null);

// POST /api/resume/upload  (multipart field "resume")
router.post(
  '/upload',
  upload.single('resume'),
  asyncHandler(async (req, res) => {
    if (!req.file) throw new HttpError(400, 'Attach a resume file in the "resume" field.');
    const force = req.query.force === 'true';
    const { profile, reprocessed } = await processResumeUpload(req.file, { force });
    // Existing jobs are re-scored once in the background against the new profile.
    if (!isCollectionRunning()) startReanalysis(profile);
    res.status(reprocessed ? 201 : 200).json({ profile: publicProfile(profile), reprocessed, reanalysis });
  })
);

// GET /api/resume/profile
router.get(
  '/profile',
  asyncHandler(async (_req, res) => {
    const profile = await getActiveProfile();
    res.json({ profile: publicProfile(profile), reanalysis });
  })
);

// POST /api/resume/reanalyze - re-score all stored jobs with the active profile.
router.post(
  '/reanalyze',
  asyncHandler(async (_req, res) => {
    const profile = await getActiveProfile({ fresh: true });
    if (!profile) throw new HttpError(400, 'Upload a resume first.');
    if (isCollectionRunning()) throw new HttpError(409, 'Wait for the collection run to finish first.');
    startReanalysis(profile);
    res.status(202).json({ reanalysis });
  })
);

export default router;
