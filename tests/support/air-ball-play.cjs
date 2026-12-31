/* The player's own man and a ball on its way to him through the air, and what the pad says meanwhile. */
const { aerialCareer, put, send } = require('./aerial-career.cjs');

const STEP = .1, TIMELY = .35;
const outfield = team => team.players.filter(({ slot }) => slot !== 'GK');

/* The player's man before the goal and a cross on its way to him. `side` is the team that plays: the match knows the player's by its id alone. */
const USUAL = { direction: 1, at: { x: 43, y: 1 }, from: { x: 44, y: 28 }, height: 2, seconds: 1.6, skill: 75, sent: 'cross', heading: 0, by: 'user', stands: { x: 42, y: 1 }, salt: 73 };

function crossTo(plan = {}) {
  const { direction, at, from, height, seconds, skill, sent, heading, by, stands, salt } = { ...USUAL, ...plan };
  const match = aerialCareer({ direction, salt, manual: true }), { user, opponent, simulation, controller } = match, [passer] = outfield(by === 'user' ? user : opponent).slice(-2), man = outfield(user).at(-1);
  const place = ({ x, y }) => ({ x: x * direction, y });
  put(man, place(stands), { heading: Math.atan2(Math.sin(heading), Math.cos(heading) * direction), skill });
  put(passer, place(from));
  send(match, { by: passer, sent, from: place(from), to: place(at), height, seconds });
  if (simulation.ball.flight && by === 'user') simulation.ball.flight.toId = man.id;
  Object.assign(controller, { selectedId: man.id, defending: by !== 'user' });
  return { ...match, man, contactIn: seconds };
}

// `inputAt` says what the pad gives in the step that begins so many seconds after the ball has been sent.
function play({ api, simulation, controller }, inputAt = () => ({}), seconds = 2.4) {
  const beganAt = simulation.time;
  for (let step = 0; step < seconds / STEP; step++) api.stepDerby(controller, inputAt(simulation.time - beganAt) ?? {});
  return simulation.events.filter(({ time, type }) => time >= beganAt && ['aerialContact', 'shot', 'clearance', 'bicyclePreparation', 'acrobaticPreparation', 'leap', 'pass'].includes(type));
}

const during = (time, at) => time >= at - 1e-6 && time < at + STEP - 1e-6;
// The thumb shows where it is to go from the tap on.
const tap = (action, at, { count = 1, ...input } = {}) => time => ({ ...(time >= at - 1e-6 ? input : {}), ...(during(time, at) ? { tapped: { action, count, secondsAgo: 0 } } : {}) });
const contactOf = (events, { id }) => events.find(({ type, fromId }) => type === 'aerialContact' && fromId === id);

module.exports = { STEP, TIMELY, contactOf, crossTo, during, outfield, play, tap };
