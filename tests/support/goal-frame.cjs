/* The last state of a match the ball has just gone in in: the men of both teams about the goal the way they may be then. */
const LINE = 52.5, FRAME_SECONDS = 1 / 60;
const SLOTS = ['GK', 'RB', 'CB', 'CB', 'LB', 'DM', 'CM', 'AM', 'RW', 'ST', 'LW'];

function frameAfterGoal(api, seed, { physicsTime = 600, scoresFrom = [5, 20] } = {}) {
  const random = api.R(seed), between = (least, most) => least + random() * (most - least), side = random() < 0.5 ? -1 : 1;
  const places = [], free = ({ x, y }) => places.every(other => Math.hypot(other.x - x, other.y - y) > 0.8);
  const placeIn = ([nearest, farthest], across) => { for (;;) { const place = { x: LINE - between(nearest, farthest), y: between(-across, across) }; if (free(place)) { places.push(place); return place; } } };
  const player = (teamId, slot, index) => {
    const isKeeper = slot === 'GK', isScorer = teamId === 'home' && slot === 'ST', attacks = teamId === 'home';
    const position = isKeeper ? (attacks ? { x: -40, y: 0 } : placeIn([0.8, 3], 2)) : isScorer ? placeIn(scoresFrom, Math.min(12, scoresFrom[1])) : placeIn(index < 5 === attacks ? [22, 50] : [4, 26], 24), pace = isKeeper ? 0 : between(0, 5), way = between(-Math.PI, Math.PI);
    return { id: `${teamId}-${index}`, teamId, slot, position, velocity: { x: pace * Math.cos(way), y: pace * Math.sin(way) }, heading: way, duel: { state: 'idle', untilTick: 0 } };
  };
  const players = ['home', 'away'].flatMap(teamId => SLOTS.map((slot, index) => player(teamId, slot, index))), scorer = players.find(({ teamId, slot }) => teamId === 'home' && slot === 'ST');
  const across = between(-3, 3), goal = { type: 'goal', time: physicsTime, fromId: scorer.id, teamId: 'home', toPos: { x: LINE, y: across }, height: between(0, 1.8), score: { home: 1, away: 0 }, matchTime: 900 };
  if (side < 0) for (const place of [goal.toPos, ...players.flatMap(({ position, velocity }) => [position, velocity])]) place.x *= -1;
  const ballAt = time => ({ x: side * (LINE + Math.min(1.7, (time - physicsTime) * 20)), y: 0.11, z: across });
  return { frame: { physicsTime, phase: 'goal', players }, goal, ballAt };
}

module.exports = { frameAfterGoal, FRAME_SECONDS };
