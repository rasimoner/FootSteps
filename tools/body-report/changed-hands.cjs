const BEFORE_STEPS = 10, AFTER_STEPS = 25; // one second before, two and a half after
const STEP_SECONDS = 0.1, TOLERANCE_SECONDS = 0.01, RECENT_EVENTS = 12;

/* Every time the ball goes from one team to the other while it rolls: who took it and how, how far from him it was, and
   the steps around that moment, to be drawn. */
function createChangedHands(captureFrame) {
  const history = [], changes = [];
  let teamId = null;
  return {
    changes,
    observe(simulation) {
      history.push(structuredClone(captureFrame(simulation)));
      if (history.length > BEFORE_STEPS + 1) history.shift();
      for (const change of changes) if (change.frames.length < BEFORE_STEPS + 1 + AFTER_STEPS && change.half === simulation.match.half) change.frames.push(history.at(-1));
      const { ball } = simulation, owner = simulation.teams.flatMap(team => team.players).find(player => player.id === ball.ownerId);
      if (owner && teamId && ball.teamId !== teamId && ball.heldBy == null && !ball.restart) changes.push(readChange(simulation, { owner, frames: [...history] }));
      teamId = ball.teamId;
    },
  };
}

function readChange(simulation, { owner, frames }) {
  const { ball, match } = simulation, metres = Math.hypot(owner.position.x - ball.position.x, owner.position.y - ball.position.y);
  return { winnerId: owner.id, half: match.half, metres, height: ball.height, frames, ...howWon(simulation, owner) };
}

// The event that gave it to him says how and at what moment within the step.
function howWon({ events, time }, { id }) {
  const recent = events.slice(-RECENT_EVENTS).filter(event => time - (event.time ?? time) < STEP_SECONDS + TOLERANCE_SECONDS);
  const tackle = recent.findLast(event => event.type === 'tackle' && event.fromId === id && event.result === 'won');
  const shoulder = recent.findLast(event => event.type === 'duel' && event.kind === 'shoulder' && event.fromId === id && event.success);
  const touch = recent.findLast(event => event.type === 'firstTouch' && event.toId === id);
  const [how, event] = tackle ? ['tackle', tackle] : shoulder ? ['shoulder', shoulder] : touch ? [touch.kind, touch] : ['other', null];
  return { how, time: event?.time ?? time };
}

module.exports = { createChangedHands };
