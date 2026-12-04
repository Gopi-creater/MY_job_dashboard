import mongoose from 'mongoose';
import { config } from '../config/env.js';

export const APPLICATION_STATUSES = ['new', 'viewed', 'in_progress', 'applied'];
export const MATCH_LABELS = ['strong', 'moderate', 'low'];

const { Schema } = mongoose;

const resumeAnalysisSchema = new Schema(
  {
    resumeMatchScore: { type: Number, min: 0, max: 100, default: null },
    resumeMatchLabel: { type: String, enum: [...MATCH_LABELS, null], default: null },
    isRelevant: { type: Boolean, default: false },
    unmatchedReasons: { type: [String], default: [] },
    confidence: { type: String, enum: ['high', 'medium', 'low', null], default: null },
    matchingSkills: { type: [String], default: [] },
    transferableSkills: { type: [String], default: [] },
    missingMandatorySkills: { type: [String], default: [] },
    missingOptionalSkills: { type: [String], default: [] },
    scoreBreakdown: { type: Schema.Types.Mixed, default: null },
    matchExplanation: { type: String, default: '' },
    profileVersion: { type: String, default: null },
    analyzedAt: { type: Date, default: null },
  },
  { _id: false }
);

const statusHistorySchema = new Schema(
  {
    status: { type: String, enum: APPLICATION_STATUSES, required: true },
    at: { type: Date, required: true },
  },
  { _id: false }
);

const jobSchema = new Schema(
  {
    externalJobId: { type: String, required: true },
    source: { type: String, required: true },

    // Complete original API job object, stored exactly as received.
    jobData: { type: Schema.Types.Mixed, required: true },

    timestamps: {
      firstPublishedTime: { type: Date, default: null },
      lastPublishedTime: { type: Date, default: null },
      firstPublishedEpoch: { type: Number, default: null },
      lastPublishedEpoch: { type: Number, default: null },
      collectedAt: { type: Date, required: true },
      collectedAtEpoch: { type: Number, required: true },
      lastSeenAt: { type: Date, default: null },
      lastSeenAtEpoch: { type: Number, default: null },
      dataUpdatedAt: { type: Date, default: null },
    },

    // Normalised copies of a few fields so the dashboard can filter and search efficiently.
    // Always rebuilt from jobData; never edited by hand.
    derived: {
      title: { type: String, default: '' },
      companyName: { type: String, default: '' },
      companyDomain: { type: String, default: '' },
      cities: { type: [String], default: [] }, // cities inside the allowed states
      otherCities: { type: [String], default: [] }, // locations outside the allowed states
      domain: { type: String, default: '' },
      workMode: { type: String, default: '' },
      experienceMin: { type: Number, default: null },
      experienceMax: { type: Number, default: null },
      salaryMin: { type: Number, default: null },
      salaryMax: { type: Number, default: null },
      apiMatchScore: { type: Number, default: null },
      apiMatchLabel: { type: String, default: null },
      searchText: { type: String, default: '' },
      dataHash: { type: String, default: '' },
    },

    // Location / experience hard filters (see services/matching/eligibility.js).
    eligibility: {
      eligible: { type: Boolean, default: true },
      locationOk: { type: Boolean, default: true },
      experienceOk: { type: Boolean, default: true },
      reasons: { type: [String], default: [] },
    },

    resumeAnalysis: { type: resumeAnalysisSchema, default: () => ({}) },

    applicationTracking: {
      status: { type: String, enum: APPLICATION_STATUSES, default: 'new' },
      insights: { type: String, default: '', maxlength: 10000 },
      appliedAt: { type: Date, default: null },
      lastUpdatedAt: { type: Date, default: null },
      insightsUpdatedAt: { type: Date, default: null },
      statusHistory: { type: [statusHistorySchema], default: [] },
    },

    // Soft delete: hidden from the dashboard and never re-inserted by later collection runs.
    isDeleted: { type: Boolean, default: false },
    deletedAt: { type: Date, default: null },

    firstCollectionRunId: { type: Schema.Types.ObjectId, default: null },
    lastCollectionRunId: { type: Schema.Types.ObjectId, default: null },
  },
  {
    timestamps: { createdAt: 'createdAt', updatedAt: 'updatedAt' },
    minimize: false,
  }
);

// Duplicate prevention: one document per external job id.
jobSchema.index({ externalJobId: 1 }, { unique: true, name: 'uniq_externalJobId' });
jobSchema.index({ isDeleted: 1, 'timestamps.firstPublishedEpoch': -1 });
jobSchema.index({ 'eligibility.eligible': 1, 'resumeAnalysis.isRelevant': 1, 'timestamps.firstPublishedEpoch': -1 });
jobSchema.index({ 'applicationTracking.status': 1 });
jobSchema.index({ 'resumeAnalysis.resumeMatchScore': -1 });
jobSchema.index({ 'derived.companyName': 1 });
jobSchema.index({ 'derived.cities': 1 });
jobSchema.index({ firstCollectionRunId: 1 });

const modelCache = new Map();

/**
 * Each job source lives in its own collection (ProtocolJobs -> protocol_ai).
 * Add a source to config.collections to support another provider later.
 */
export function getJobModel(source = 'protocoljobs') {
  const collectionName = config.collections[source];
  if (!collectionName) {
    const err = new Error(`Unknown job source "${source}"`);
    err.status = 400;
    throw err;
  }
  if (!modelCache.has(source)) {
    const modelName = `Job_${source}`;
    modelCache.set(source, mongoose.models[modelName] || mongoose.model(modelName, jobSchema, collectionName));
  }
  return modelCache.get(source);
}

export const JOB_SOURCES = Object.keys(config.collections);
