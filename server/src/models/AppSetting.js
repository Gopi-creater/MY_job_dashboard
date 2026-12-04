import mongoose from 'mongoose';

/** Small key/value store for settings edited from the UI (e.g. the ProtocolJobs session cookie). */
const appSettingSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true },
    value: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: true, minimize: false }
);

export const AppSetting =
  mongoose.models.AppSetting || mongoose.model('AppSetting', appSettingSchema, 'app_settings');

export async function getSetting(key, fallback = {}) {
  const doc = await AppSetting.findOne({ key }).lean();
  return doc ? { ...fallback, ...doc.value, updatedAt: doc.updatedAt } : { ...fallback };
}

export async function setSetting(key, value) {
  const doc = await AppSetting.findOneAndUpdate(
    { key },
    { $set: { value } },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  ).lean();
  return doc;
}
