// Keep the original "verify" required check as a barrier across all independent PR jobs.
const REQUIRED_CHECKS = Object.freeze([
  'current-tests', 'legacy-compatibility', 'browser-smoke', 'simulation-balance',
  'simulation-duration', 'continuous-mobile', 'simulation-3d-mobile',
]);

function assertSuccessfulNeeds(needs, draft = false) {
  for (const name of REQUIRED_CHECKS) {
    const result = needs?.[name]?.result;
    if (result === 'success' || (draft && name === 'continuous-mobile' && result === 'skipped')) continue;
    throw new Error(name + ' did not pass: ' + (result || 'missing'));
  }
}

if (require.main === module) {
  assertSuccessfulNeeds(JSON.parse(process.env.NEEDS_JSON || '{}'), process.env.PR_DRAFT === 'true');
  console.log('All required verification jobs passed.');
}

module.exports = { REQUIRED_CHECKS, assertSuccessfulNeeds };
