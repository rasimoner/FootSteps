const percent = (part, whole) => whole ? Number((100 * part / whole).toFixed(1)) : 0;
const share = (passes, holds) => percent(passes.filter(holds).length, passes.length);

function median(values) {
  const sorted = values.filter(value => value != null).toSorted((left, right) => left - right);
  return sorted.length ? Number(sorted[Math.floor(sorted.length / 2)].toFixed(2)) : null;
}

const PRESSED_METRES = 2, NEAR_METRES = 20;
const DISTANCES = { '5-12 m': [5, 12], '12-20 m': [12, 20], '20-30 m': [20, 30] };
const isNear = ({ metres }) => metres < NEAR_METRES, isPressed = ({ pressedMetres }) => pressedMetres < PRESSED_METRES;

function summarizePasses(passes) {
  return { passes: passes.length, 'to the one he shows %': share(passes, ({ isToHim }) => isToHim), 'kept %': share(passes, ({ wentTo }) => wentTo === 'own'), 'to an opponent %': share(passes, ({ wentTo }) => wentTo === 'opponent'),
    'whistle %': share(passes, ({ wentTo }) => wentTo === 'whistle'), 'offside %': share(passes, ({ isOffside }) => isOffside), 'taken by him %': share(passes, ({ isTakenByHim }) => isTakenByHim), 'speed m/s': median(passes.map(({ speed }) => speed)), 'metres': median(passes.map(({ passMetres }) => passMetres)),
    'let go to contact s': median(passes.map(({ secondsToContact }) => secondsToContact)), 'speed at touch m/s': median(passes.filter(({ touchedBy }) => touchedBy === 'own').map(({ touchSpeed }) => touchSpeed)),
    ...(passes.some(({ isShot }) => isShot != null) ? { 'behind their line %': share(passes, ({ isBehindThem }) => isBehindThem), 'got there %': share(passes.filter(({ isBehindThem }) => isBehindThem), ({ isTakenByHim }) => isTakenByHim), 'leads to a shot %': share(passes, ({ isShot }) => isShot) } : {}) };
}

const rows = (passes, groups) => Object.fromEntries(Object.entries(groups).map(([name, belongs]) => [name, summarizePasses(passes.filter(belongs))]));

function summarize(passes) {
  const own = passes.filter(({ by, kind }) => by === 'player' && kind === 'pass'), team = passes.filter(({ by }) => by === 'team');
  const kinds = [...new Set(passes.filter(({ by }) => by === 'player').map(({ kind }) => kind))];
  return {
    all: rows(passes, { 'the player': pass => own.includes(pass), 'the team itself': pass => team.includes(pass) }),
    lane: rows(own, { 'open, under 20 m': pass => pass.isOpen && isNear(pass), 'open, 20 m +': pass => pass.isOpen && !isNear(pass), 'closed': ({ isOpen }) => !isOpen }),
    'the team, lane': rows(team, { 'open, under 20 m': pass => pass.isOpen && isNear(pass), 'open, 20 m +': pass => pass.isOpen && !isNear(pass), 'closed': ({ isOpen }) => !isOpen }),
    distance: rows(own, Object.fromEntries(Object.entries(DISTANCES).map(([name, [least, most]]) => [name, ({ metres }) => metres >= least && metres < most]))),
    press: rows(own, Object.fromEntries([...new Set(own.map(({ pressSeconds }) => pressSeconds))].map(press => [`${press} s`, ({ pressSeconds }) => pressSeconds === press]))),
    pressure: rows(own, { 'opponent under 2 m': isPressed, 'opponent farther': pass => !isPressed(pass) }),
    phone: rows(own, Object.fromEntries(['upright', 'sideways'].map(name => [name, ({ phone }) => phone === name]))),
    kind: rows(passes.filter(({ by }) => by === 'player'), Object.fromEntries(kinds.map(name => [name, ({ kind }) => kind === name]))),
  };
}

module.exports = { summarize, summarizePasses };
