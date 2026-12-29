import MATCH_SIM_DATA from '../../data/match-sim.json';
import SAVES from '../../data/match-sim-keeper-saves.json';
import { bodyAtSave, fallsWith, kneelsWith } from './keeper-save-technique.js';

const { stepSeconds } = MATCH_SIM_DATA.clock, { body, down, hands } = SAVES;
const { ceil, min, max, sqrt } = Math;

export const isKeeperDown = ({ keeper }) => keeper?.down != null;

/* A dive carries him to where he lands and he is no use until he has got to his feet again. `mood` says how he gets up: at once
   while the ball is `live`, with it in his arms when he has `caught` it, slowly when he is `beaten`. */
export function fallAfterSave(simulation, keeper, { meeting, mood }) {
  if (fallsWith(meeting.technique) || kneelsWith(meeting.technique)) throwToGround(simulation, keeper, { meeting, mood, landing: landingOf(keeper, meeting) });
}

export function throwToGround(simulation, keeper, { meeting, mood, landing }) {
  const landsAt = max(simulation.time, meeting.time + secondsToGrass(meeting)), falls = fallsWith(meeting.technique);
  const risesAt = landsAt + (falls ? down.settleSeconds[mood] : 0), upTick = ceil((risesAt + (falls ? down.riseSeconds[mood] : down.kneelSeconds)) / stepSeconds);
  Object.assign(meeting, { landing, landsAt, risesAt, upAt: upTick * stepSeconds });
  Object.assign(keeper.duel, { state: 'grounded', untilTick: upTick, tackle: null });
  keeper.keeper.down = { ...landing, slideTicks: max(1, ceil((landsAt - simulation.time) / stepSeconds)) };
}

function landingOf({ position }, { technique, side, lateral, height, forward }) {
  if (!fallsWith(technique)) return { ...position };
  const slide = min(body.maximumSlideMetres, lateral * body.slideSharePerMetre);
  return { x: position.x + forward * hands.forwardMetres / 2, y: position.y + side * (bodyAtSave({ lateral, height }).lateral + slide) };
}

function secondsToGrass({ lateral, height }) {
  return sqrt(2 * max(0, bodyAtSave({ lateral, height }).hips - body.groundHips) / MATCH_SIM_DATA.ball.gravity);
}

// The match stands still after a goal, but nobody hangs in the air for that.
export function landBeatenKeepers({ teams }) {
  for (const keeper of teams.flatMap(({ players }) => players).filter(isKeeperDown)) slideToLanding(keeper);
}

// Taken to another place he is on his feet there, whatever he was doing where he lay.
export function standKeeperUp({ events, time }, { id, duel, keeper }) {
  const { meeting } = events.findLast(event => event.keeper?.meeting?.keeperId === id && event.keeper.meeting.upAt).keeper;
  meeting.upAt = min(meeting.upAt, time);
  duel.state = 'idle';
  delete keeper.down;
}

// Nobody steers a man in the air: he goes where the dive takes him and lies there.
export function slideToLanding(player) {
  const { down: fall } = player.keeper;
  if (!fall.slideTicks) { player.velocity = { x: 0, y: 0 }; return; }
  const seconds = fall.slideTicks * stepSeconds;
  player.velocity = { x: (fall.x - player.position.x) / seconds, y: (fall.y - player.position.y) / seconds };
  player.position.x += player.velocity.x * stepSeconds;
  player.position.y += player.velocity.y * stepSeconds;
  fall.slideTicks--;
}
