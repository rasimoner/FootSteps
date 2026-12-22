// Historical V1-only stress fixture. The public engine-audit command now runs V2.
const { harness, PROBES, playToEnd } = require('../engine-harness.cjs');

function auditMatch(index) {
  const h = harness();
  h.run(`S=fresh();init();S.fixture=${index % 34};startLegacyMatch();`);
  const row = { problems: {}, minPair: 99, collapse: 0, finalizations: 0, afterFullTime: 0, crash: null };
  try {
    h.run('resumeLive()');
    playToEnd(h, kind => recordSample(h, row, kind));
    Object.assign(row, reportEvents(h), { result: h.run('[M.hg,M.ag]') });
  } catch (error) {
    row.crash = String(error.stack || error).split('\n').slice(0, 3).join(' | ');
  }
  return row;
}

function recordSample(h, row, kind) {
  const p = h.run(PROBES);
  if (kind === 'secondHalf') {
    row.secondHalfShapeInverted = h.run("(function(){const gk=M.active.find(id=>M.matchRoles[id]==='GK');const back=M.active.filter(id=>['CB','LB','RB'].includes(M.matchRoles[id]));const bx=back.length?back.reduce((n,id)=>n+eventPoint(id,'user')[0],0)/back.length:50;return (gk!=null&&eventPoint(gk,'user')[0]<50)||bx<50})()");
    return;
  }
  for (const problem of p.problems) row.problems[problem] = (row.problems[problem] || 0) + 1;
  row.minPair = Math.min(row.minPair, p.minPair);
  if (!p.setPiece && Math.max(p.nearUser, p.nearOpp) >= 7) row.collapse++;
}

function reportEvents(h) {
  const events = h.run('M.events.map(e=>({t:e.type,f:e.fromId,to:e.toId,fs:e.fromSide,ts:e.toSide,succ:e.success,cs:e.chaseSeconds,sd:e.startDistance}))');
  const passes = events.filter(e => e.t === 'pass' && e.succ !== false && e.fs === e.ts);
  const gkPasses = passes.filter(e => (typeof e.to === 'string' ? e.to === 'o0' : h.run(`M.matchRoles[${JSON.stringify(e.to)}]==='GK'`)) && e.f !== e.to).length;
  const recoveries = events.filter(e => e.t === 'recovery' && e.sd != null);
  const end = events.findIndex(e => e.t === 'end');
  return { passes: passes.length, gkPasses, recoveries: recoveries.length,
    chased: recoveries.filter(e => e.sd > 2.2 && e.cs > 0).length,
    finalizations: events.filter(e => e.t === 'end').length, afterFullTime: end >= 0 ? events.length - end - 1 : 0 };
}

function summarize(runs) {
  const sum = key => runs.reduce((total, row) => total + (row[key] || 0), 0);
  const problems = {};
  for (const row of runs) for (const [key, value] of Object.entries(row.problems)) problems[key] = (problems[key] || 0) + value;
  const goals = runs.reduce((total, row) => total + (row.result || [0,0])[0] + (row.result || [0,0])[1], 0);
  return { matches: runs.length, crashes: runs.filter(row => row.crash).length, problems,
    minPairDistance: Math.min(...runs.map(row => row.minPair)), collapseSamples: sum('collapse'),
    gkPassShare: +(sum('gkPasses') / Math.max(1, sum('passes'))).toFixed(3),
    recoveries: sum('recoveries'), recoveriesAfterRealChase: sum('chased'),
    secondHalfInverted: runs.filter(row => row.secondHalfShapeInverted).length,
    eventsAfterFullTime: sum('afterFullTime'), matchesWithBadFinalization: runs.filter(row => row.finalizations !== 1).length,
    goalsPerMatch: +(goals / runs.length).toFixed(2), firstCrash: runs.find(row => row.crash)?.crash || null };
}

const count = Number(process.argv[2]) || 100;
console.log(JSON.stringify(summarize(Array.from({ length: count }, (_, index) => auditMatch(index)))));
