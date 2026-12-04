// Re-parses the active resume with the current parser, then re-scores every stored job and
// re-applies the location / experience filters. Safe to run any time; tracking data is untouched.
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { getActiveProfile, reparseActiveProfile } from '../services/resume/profileService.js';
import { reanalyzeAll } from '../services/jobs/jobRepository.js';
import { getJobModel } from '../models/Job.js';

await connectDatabase();
await getJobModel('protocoljobs').syncIndexes();
const reparsed = await reparseActiveProfile();
const profile = reparsed || (await getActiveProfile({ fresh: true }));
if (profile) {
  console.log(
    `Resume: ${profile.candidate?.name} - ${profile.experience?.currentTitle} @ ${profile.experience?.currentCompany}, ` +
      `${profile.experience?.totalYears} yrs, ${profile.skills?.all?.length} skills, ${profile.education?.length} education entries`
  );
} else {
  console.log('No resume uploaded yet - jobs get filters applied but no resume score.');
}
const { processed } = await reanalyzeAll({ profile });
const Job = getJobModel('protocoljobs');
const [eligible, relevant] = await Promise.all([
  Job.countDocuments({ 'eligibility.eligible': true }),
  Job.countDocuments({ 'eligibility.eligible': true, 'resumeAnalysis.isRelevant': true }),
]);
console.log(`Re-scored ${processed} jobs: ${eligible} pass the location/experience filters, ${relevant} are relevant roles.`);
await disconnectDatabase();
