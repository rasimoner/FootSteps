// The V1-only engine/clock tests are isolated for compatibility. Mixed career and shared renderer tests stay current.
const LEGACY_MATCH_TESTS = Object.freeze([
  'characterization-matches.test.cjs',
  'match-clock.test.cjs',
  'match-clock-fixtures.test.cjs',
  'matchengine-phase1.test.cjs',
  'matchengine-phase2.test.cjs',
  'matchengine-phase3.test.cjs',
  'matchengine-phase3-restarts.test.cjs',
  'matchengine-stress.test.cjs',
]);
const PERFORMANCE_TEST = 'match-sim-performance.test.cjs';
const SLOW_FIRST = ['match-clock', 'matchengine-phase3', 'matchengine-phase1', 'matchengine-stress', 'newview-director',
  'match-clock-fixtures', 'matchengine-phase3-restarts', 'matchengine-phase2'];
const rank = file => {
  const index = SLOW_FIRST.indexOf(file.replace('.test.cjs', ''));
  return index < 0 ? SLOW_FIRST.length : index;
};
const predicates = {
  all: () => true,
  fast: file => !/^(match-clock|matchengine-|newview-director)/.test(file),
  current: file => !LEGACY_MATCH_TESTS.includes(file),
  legacy: file => LEGACY_MATCH_TESTS.includes(file),
};

function planTests(files, suite) {
  if (!Object.hasOwn(predicates, suite)) throw new Error('Unknown test suite: ' + suite);
  return {
    files: files.filter(file => file.endsWith('.test.cjs') && file !== PERFORMANCE_TEST)
      .filter(predicates[suite]).sort().sort((a, b) => rank(a) - rank(b)),
    performance: suite !== 'legacy',
  };
}

module.exports = { planTests, LEGACY_MATCH_TESTS, PERFORMANCE_TEST };
