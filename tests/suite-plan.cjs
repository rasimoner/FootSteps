// All remaining tests exercise the current simulation or shared career/presentation behavior.
const PERFORMANCE_TEST = 'match-sim-performance.test.cjs';
function planTests(files, suite) {
  if (!['all','current','fast'].includes(suite)) throw new Error('Unknown test suite: ' + suite);
  return { files: files.filter(file => file.endsWith('.test.cjs') && file !== PERFORMANCE_TEST).sort(), performance: true };
}
module.exports = { planTests, PERFORMANCE_TEST };
