const NEAR_METRES = 0.35, INSIDE_METRES = 0.15;
const PUT_ELSEWHERE_METRES = 2; // nobody runs this far in one step: half-time or a kick-off has put him there
const HIGH_BALL_METRES = 1, HIGH_BALL_REACH_METRES = 2.5;

/* Follows the bodies through a match, as points on the grass, and keeps every time two of them came closer than they can
   be. Between two steps a man is drawn along a straight line, so the distance is asked all along it. */
function createMeetings() {
  const open = new Map(), meetings = [];
  let before = null, seconds = 0;
  return {
    meetings,
    get seconds() { return seconds; },
    observe(simulation) {
      const players = simulation.teams.flatMap(team => team.players).filter(player => !player.sentOff);
      const now = new Map(players.map(player => [player.id, { x: player.position.x, y: player.position.y }]));
      if (before) followPairs(players, { before, now, open, meetings, simulation });
      before = now;
      if (isOpenPlay(simulation)) seconds += 0.1;
    },
  };
}

function followPairs(players, context) {
  const { before, now, open, meetings, simulation } = context;
  players.forEach((left, index) => players.slice(index + 1).forEach(right => {
    if (Math.abs(left.position.x - right.position.x) > 2) return;
    const key = `${left.id}|${right.id}`, distance = closest(before, now, [left.id, right.id]);
    if (!(distance < NEAR_METRES)) { open.delete(key); return; }
    const meeting = open.get(key) ?? startMeeting(simulation, { left, right });
    if (!open.has(key)) { open.set(key, meeting); meetings.push(meeting); }
    meeting.steps++;
    meeting.excused ||= isExcused(simulation, [left, right]);
    if (distance < meeting.metres) Object.assign(meeting, { metres: distance, at: simulation.time });
  }));
}

function startMeeting(simulation, { left, right }) {
  return { ids: [left.id, right.id], opponents: left.teamId !== right.teamId, openPlay: isOpenPlay(simulation), restart: simulation.ball.restart?.kind ?? null,
    time: simulation.time, tick: simulation.tick, metres: Infinity, steps: 0, excused: false,
    carrier: [left, right].some(({ id }) => id === (simulation.ball.ownerId ?? simulation.ball.carry?.playerId)) };
}

function closest(before, now, [left, right]) {
  const from = [left, right].map(id => before.get(id)), to = [left, right].map(id => now.get(id));
  if (from.some((place, index) => !place || Math.hypot(to[index].x - place.x, to[index].y - place.y) > PUT_ELSEWHERE_METRES)) return Math.hypot(to[0].x - to[1].x, to[0].y - to[1].y);
  const x = from[0].x - from[1].x, y = from[0].y - from[1].y, dx = to[0].x - to[1].x - x, dy = to[0].y - to[1].y - y;
  const squared = dx * dx + dy * dy, share = squared ? Math.min(1, Math.max(0, -(x * dx + y * dy) / squared)) : 0;
  return Math.hypot(x + dx * share, y + dy * share);
}

// Two men under a high ball, a man on the grass and a man sliding along it may be anywhere.
function isExcused({ ball }, pair) {
  const underHighBall = ball.height > HIGH_BALL_METRES && pair.every(({ position }) => Math.hypot(position.x - ball.position.x, position.y - ball.position.y) < HIGH_BALL_REACH_METRES);
  return underHighBall || pair.some(({ duel }) => duel.state === 'grounded' || duel.tackle?.kind === 'sliding');
}

const isOpenPlay = ({ match, ball, referee }) => match.phase === 'playing' && !ball.restart && !referee.stoppage;

function summarizeMeetings(meetings, seconds) {
  const counted = meetings.filter(({ openPlay, excused }) => openPlay && !excused), still = meetings.filter(({ openPlay, excused }) => !openPlay && !excused);
  const inside = list => list.filter(({ metres }) => metres < INSIDE_METRES).length;
  return { openMinutes: round(seconds / 60), meetings: counted.length, perMinute: round(counted.length / (seconds / 60)), inside: inside(counted), opponents: counted.filter(({ opponents }) => opponents).length,
    teamMates: counted.filter(({ opponents }) => !opponents).length, withCarrier: counted.filter(({ carrier }) => carrier).length, excused: meetings.filter(({ openPlay, excused }) => openPlay && excused).length,
    stoppedPlay: still.length, stoppedPlayInside: inside(still) };
}

const round = value => Math.round(value * 100) / 100;

module.exports = { createMeetings, summarizeMeetings };
