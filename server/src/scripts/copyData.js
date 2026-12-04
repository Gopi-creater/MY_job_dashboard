// Copies your data from one MongoDB (default: the local one) into the database in server/.env
// (e.g. your Atlas cluster). Existing documents in the target are never overwritten.
//
//   npm run copy-data                                  (from mongodb://127.0.0.1:27017/company)
//   npm run copy-data -- mongodb://127.0.0.1:27017/company
import mongoose from 'mongoose';
import { config } from '../config/env.js';

const fromUri = process.argv[2] || 'mongodb://127.0.0.1:27017/company';
const source = await mongoose.createConnection(fromUri).asPromise();
const target = await mongoose
  .createConnection(config.mongoUri, config.mongoDbName ? { dbName: config.mongoDbName } : {})
  .asPromise();

if (source.host === target.host && source.name === target.name && String(source.port) === String(target.port)) {
  console.error('Source and target are the same database - nothing to copy.');
  process.exit(1);
}
console.log(`Copying ${source.host}/${source.name} -> ${target.host}/${target.name}`);

async function copy(name, keyOf, filter = {}) {
  const docs = await source.db.collection(name).find(filter).toArray();
  if (!docs.length) return console.log(`  ${name}: nothing to copy`);
  const ops = docs.map((doc) => ({
    updateOne: { filter: keyOf(doc), update: { $setOnInsert: doc }, upsert: true },
  }));
  const res = await target.db.collection(name).bulkWrite(ops, { ordered: false });
  console.log(`  ${name}: ${res.upsertedCount} copied, ${docs.length - res.upsertedCount} already there`);
}

const jobsCollection = config.collections.protocoljobs;
// Jobs that pass the location/experience rules, plus any job you have already tracked.
await copy(jobsCollection, (d) => ({ externalJobId: d.externalJobId }), {
  $or: [
    { 'eligibility.eligible': { $ne: false } },
    { 'applicationTracking.status': { $ne: 'new' } },
    { 'applicationTracking.insights': { $nin: ['', null] } },
  ],
});
await copy('resume_profiles', (d) => ({ version: d.version }));
await copy('app_settings', (d) => ({ key: d.key }));
await copy('collection_runs', (d) => ({ _id: d._id }));

await source.close();
await target.close();
console.log('Done. Restart the server so it uses the new database.');
