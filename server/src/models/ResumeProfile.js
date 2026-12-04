import mongoose from 'mongoose';

const { Schema } = mongoose;

const experienceEntrySchema = new Schema(
  {
    title: String,
    company: String,
    startDate: Date,
    endDate: Date,
    isCurrent: Boolean,
    months: Number,
    rawHeader: String,
  },
  { _id: false }
);

/**
 * The candidate profile extracted from the uploaded resume. Only one is active at a time;
 * every job is scored against the active profile, so the resume is parsed once per upload.
 */
const resumeProfileSchema = new Schema(
  {
    isActive: { type: Boolean, default: true },
    version: { type: String, required: true }, // sha256 of the resume text
    fileName: String,
    mimeType: String,
    fileSize: Number,

    candidate: {
      name: String,
      email: String,
      phone: String,
      headline: String,
      location: String,
      links: [String],
    },
    summary: String,

    skills: {
      all: [String],
      languages: [String],
      frontend: [String],
      backend: [String],
      frameworks: [String],
      databases: [String],
      cloud: [String],
      devops: [String],
      tools: [String],
      practices: [String],
      testing: [String],
      ai: [String],
    },

    experience: {
      totalYears: Number,
      totalMonths: Number,
      statedYears: Number,
      entries: [experienceEntrySchema],
      currentTitle: String,
      currentCompany: String,
      responsibilities: [String],
    },
    projects: [{ _id: false, name: String, description: String, skills: [String] }],
    industryDomains: [String],
    education: [{ _id: false, degree: String, institution: String, years: String, score: String, raw: String }],

    preferences: {
      targetRoles: [String],
      preferredCities: [String],
      preferredDomains: [String],
      experienceRange: { min: Number, max: Number },
    },

    rawText: { type: String, select: false },
    sections: { type: Schema.Types.Mixed, select: false },
  },
  { timestamps: true }
);

resumeProfileSchema.index({ isActive: 1, updatedAt: -1 });

export const ResumeProfile =
  mongoose.models.ResumeProfile || mongoose.model('ResumeProfile', resumeProfileSchema, 'resume_profiles');
