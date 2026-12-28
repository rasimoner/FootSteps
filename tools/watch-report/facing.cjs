const STEP_SECONDS = 0.1, KEEPER_METRES = 35, DEFENDER_METRES = 20, STANDING_SPEED = 0.5, SETS_OFF_METRES = 2;

/* Follows a match step by step and keeps how far everybody who defends has turned away from the ball: the keeper while the
   other team has it within 35 metres of him, a defender who marks a man, one who is near the ball. Who is wanted somewhere
   else runs there from his first step on: he does not stand any more. */
function createWatchers() {
  const kept = { keeper: [], marker: [], near: [] }, shots = [], away = createStretches();
  let before = null, seconds = 0, seen = 0;
  return {
    kept, shots, away: away.lengths,
    get seconds() { return seconds; },
    observe(simulation) {
      const now = lookOf(simulation);
      for (const event of simulation.events.slice(seen)) if (event.type === 'shot' && before) shots.push(shotSeen(event, { before, now, simulation }));
      seen = simulation.events.length;
      if (now.isOpen) { seconds += STEP_SECONDS; keepStep(kept, { now, away }); }
      else away.end();
      before = now;
    },
  };
}

function lookOf({ ball, teams, match, referee, time }) {
  const isOpen = match.phase === 'playing' && !ball.restart && !referee.stoppage;
  const men = teams.flatMap(({ id: teamId, players }) => players.filter(({ sentOff }) => !sentOff).map(player => ({ id: player.id, teamId, slot: player.slot, role: player.role, line: player.line, x: player.position.x, y: player.position.y, heading: player.heading,
    speed: Math.hypot(player.velocity.x, player.velocity.y), setsOff: Math.hypot(player.target.x - player.position.x, player.target.y - player.position.y) > SETS_OFF_METRES, isDown: player.duel.state === 'grounded' })));
  return { time, isOpen, men, ball: { ...ball.position, teamId: ball.teamId, heldBy: ball.heldBy } };
}

function keepStep(kept, { now: { men, ball, time }, away }) {
  for (const man of men) {
    if (man.teamId === ball.teamId || man.isDown) { away.end(man.id); continue; }
    const metres = Math.hypot(ball.x - man.x, ball.y - man.y), look = { degrees: turnedAway(man, ball), stands: man.speed < STANDING_SPEED && !man.setsOff };
    if (man.slot === 'GK') {
      if (metres < KEEPER_METRES) { kept.keeper.push(look); away.follow(man.id, look.degrees > 90, time); } else away.end(man.id);
      continue;
    }
    if (man.role === 'mark') kept.marker.push(look);
    if (metres < DEFENDER_METRES) kept.near.push(look);
  }
}

function shotSeen(event, { before, now, simulation }) {
  const shooter = now.men.find(({ id }) => id === event.fromId), isKeeper = ({ slot, teamId }) => slot === 'GK' && teamId !== (event.teamId ?? shooter?.teamId);
  const from = before.men.find(isKeeper), to = now.men.find(isKeeper);
  if (!from || !to) return { degrees: null };
  const share = Math.min(1, Math.max(0, (event.time - before.time) / (now.time - before.time || 1))), turn = wrap(to.heading - from.heading);
  const keeper = { x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share, heading: from.heading + turn * share };
  return { time: event.time, eventIndex: simulation.events.indexOf(event), isDead: !now.isOpen && !before.isOpen, speed: from.speed, set: event.keeper?.set ?? null, degrees: turnedAway(keeper, event.fromPos), metres: Math.hypot(event.fromPos.x - keeper.x, event.fromPos.y - keeper.y) };
}

// How long each man goes on with his back to the ball.
function createStretches() {
  const open = new Map(), lengths = [];
  const end = id => { if (open.has(id)) { lengths.push(open.get(id)); open.delete(id); } };
  return {
    lengths,
    follow(id, isAway) { if (isAway) open.set(id, (open.get(id) ?? 0) + STEP_SECONDS); else end(id); },
    end(id) { if (id === undefined) [...open.keys()].forEach(end); else end(id); },
  };
}

const turnedAway = ({ x, y, heading }, ball) => Math.abs(wrap(Math.atan2(ball.y - y, ball.x - x) - heading)) * 180 / Math.PI;
const wrap = angle => Math.atan2(Math.sin(angle), Math.cos(angle));

module.exports = { createWatchers };
