import mongoose from 'mongoose';

const { Schema } = mongoose;

export const RUN_STATUSES = ['running', 'completed', 'failed', 'cancelled', 'interrupted'];

const pageLogSchema = new Schema(
  {
    page: Number,
    cursor: String,
    nextCursor: String,
    received: Number,
    uniqueNew: Number,
    inserted: Number,
    updated: Number,
    attempts: Number,
    durationMs: Number,
    at: Date,
  },
  { _id: false }
);

const collectionRunSchema = new Schema(
  {
    source: { type: String, required: true },
    status: { type: String, enum: RUN_STATUSES, default: 'running' },
    phase: { type: String, default: 'starting' },
    message: { type: String, default: '' },
    stopReason: { type: String, default: '' },

    startedAt: { type: Date, required: true },
    finishedAt: { type: Date, default: null },
    durationMs: { type: Number, default: 0 },

    requestFilters: { type: Schema.Types.Mixed },
    resumedFromRunId: { type: Schema.Types.ObjectId, default: null },
    profileVersion: { type: String, default: null },

    progress: {
      pagesFetched: { type: Number, default: 0 },
      jobsReceived: { type: Number, default: 0 },
      uniqueJobsFetched: { type: Number, default: 0 },
      duplicatesInRun: { type: Number, default: 0 },
      newInserted: { type: Number, default: 0 },
      existingUpdated: { type: Number, default: 0 },
      existingUnchanged: { type: Number, default: 0 },
      skippedDeleted: { type: Number, default: 0 },
      // New jobs not stored because they fail the location / experience filters.
      filteredOut: { type: Number, default: 0 },
      filteredByLocation: { type: Number, default: 0 },
      filteredByExperience: { type: Number, default: 0 },
      reportedTotalCount: { type: Number, default: null },
      retries: { type: Number, default: 0 },
    },

    // Breakdown of the newly inserted jobs.
    summary: {
      relevant: { type: Number, default: 0 },
      strong: { type: Number, default: 0 },
      moderate: { type: Number, default: 0 },
      low: { type: Number, default: 0 },
      notRelevant: { type: Number, default: 0 },
      notAnalyzed: { type: Number, default: 0 },
    },

    lastCursor: { type: String, default: null }, // cursor of the last page saved successfully
    nextCursor: { type: String, default: null }, // cursor to continue from
    pages: { type: [pageLogSchema], default: [] },
    runErrors: { type: [{ _id: false, at: Date, message: String, page: Number }], default: [] },
  },
  { timestamps: true }
);

collectionRunSchema.index({ source: 1, startedAt: -1 });
collectionRunSchema.index({ status: 1 });

export const CollectionRun =
  mongoose.models.CollectionRun || mongoose.model('CollectionRun', collectionRunSchema, 'collection_runs');
