const { playFirstHalf } = require('../body-report/career-half.cjs');

const BEFORE_FRAMES = 15, AFTER_FRAMES = 42;

/* Keeps the frames round every shot that a keeper had to deal with: from a second and a half before it until he is up again. Show it
   every step of a match. */
function createShotRecorder(fixture) {
  const recent = [], open = [], shots = [];
  let seen = 0, match = null;
  return {
    shots,
    get match() { return match; },
    observe(simulation, api) {
      match ??= pictured(api.M);
      const frame = plainCopy(api.captureSimulationFrame(simulation));
      for (const shot of open) shot.frames.push(frame);
      for (const [offset, event] of simulation.events.slice(seen).entries()) if (event.type === 'shot') open.push({ fixture, event: seen + offset, frames: [...recent, frame] });
      seen = simulation.events.length;
      recent.push(frame);
      if (recent.length > BEFORE_FRAMES) recent.shift();
      while (open[0]?.frames.length > BEFORE_FRAMES + AFTER_FRAMES) shots.push(told(open.shift(), simulation));
    },
  };
}

function recordShots({ fixture, view }) {
  const recorder = createShotRecorder(fixture);
  playFirstHalf({ fixture, view }, recorder.observe);
  return { match: recorder.match, shots: recorder.shots };
}

const plainCopy = value => JSON.parse(JSON.stringify(value));

// What the view needs to know about the match to dress the players.
const pictured = ({ userHome, home, away, simulationNames, simulationFaces, simulationBodies }) => plainCopy({ userHome, home, away, simulationNames, simulationFaces, simulationBodies });

function told({ fixture, event: index, frames }, { events, teams }) {
  const shot = events[index], outcome = events.slice(index + 1).find(({ type }) => ['save', 'goal', 'wide', 'block', 'shot', 'keeperClaim'].includes(type));
  const keeperId = teams.find(({ id }) => id !== shot.teamId).players.find(({ slot, sentOff }) => slot === 'GK' && !sentOff)?.id;
  return plainCopy({ fixture, frames, keeperId, shooterId: shot.fromId, shot: { time: shot.time, from: shot.fromPos, style: shot.style, kind: shot.kind, power: shot.power, height: shot.height ?? null, keeper: shot.keeper ?? null },
    outcome: outcome && { type: outcome.type, kind: outcome.kind, technique: outcome.technique, time: outcome.time, from: outcome.fromPos, to: outcome.toPos, height: outcome.height, difficulty: outcome.difficulty } });
}

module.exports = { createShotRecorder, recordShots };
