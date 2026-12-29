/* What a preview scene is about: who has the ball, whether a phone held upright has the goal on it from the first
   picture on, and whether the opponent gets at him. The view is the game's own broadcast camera. */
const { loadScene } = require('./simulation-scene.cjs');
const { clock, duels, pitch } = require('../../src/data/match-sim.json');

const PHONE_ASPECT = 390 / 844;
// Beyond this share of the half width a post would stand on the very edge of the screen.
const POST_INSIDE = 0.94;

const usersTeam = ({ teams }) => teams.find(team => team.id === 'user');

// The user's outfield player with the ball at his feet in open play, if that is where the match stands.
function usersCarrier({ ball, match, teams }) {
  const carrier = usersTeam({ teams }).players.find(player => player.id === ball.ownerId);
  const openPlay = match.phase === 'playing' && !ball.restart && !ball.strike;
  return openPlay && carrier?.slot !== 'GK' ? carrier : undefined;
}

// How far the nearest opponent is from the user's man on the ball.
function roomAround(simulation) {
  const { position } = usersCarrier(simulation), opponents = simulation.teams.find(({ id }) => id !== 'user').players.filter(({ sentOff }) => !sentOff);
  return Math.min(...opponents.map(opponent => Math.hypot(opponent.position.x - position.x, opponent.position.y - position.y)));
}

// Where the two posts stand on the phone's screen: -1 is its left edge, 1 its right one.
async function postsOnScreen({ captureSimulationFrame, sampleSimulationScene }, simulation) {
  const { followBall } = await loadScene(), { PerspectiveCamera, Vector3 } = await import('three');
  const frame = captureSimulationFrame(simulation), camera = new PerspectiveCamera(), goalLine = usersTeam(simulation).direction * pitch.length / 2;
  camera.aspect = PHONE_ASPECT;
  followBall(camera, { x: 0, z: 0, time: Infinity, full: true }, sampleSimulationScene({ previousFrame: frame, frame, accumulatorSeconds: 0 }));
  return [-1, 1].map(side => new Vector3(goalLine, 0, side * pitch.goalWidth / 2).project(camera).x);
}

const goalInView = async (api, simulation) => (await postsOnScreen(api, simulation)).every(x => Math.abs(x) <= POST_INSIDE);

// Whether his body meets an opponent's while the user holds the stick like this.
function touchesAnOpponent(api, { stick, seconds }) {
  api.resumeLive();
  api.setCareerControl(api.M, true);
  const { simulation } = api.M, carrier = usersCarrier(simulation), control = api.careerControl(api.M);
  const bodies = simulation.teams.flatMap(({ players }) => players);
  const pushes = () => carrier.push?.lastTick === simulation.tick || bodies.some(({ push }) => push?.byId === carrier.id && push.lastTick === simulation.tick);
  const leansOnHim = ({ motionMode, position }) => motionMode === 'shoulderRun' && Math.hypot(position.x - carrier.position.x, position.y - carrier.position.y) <= duels.ownedBallShoulder.touchMetres;
  for (let step = 0; step < Math.round(seconds / clock.stepSeconds); step++) {
    api.stepDerby(control, stick);
    if (pushes() || bodies.some(leansOnHim)) return true;
  }
  return false;
}

// How long the user keeps the ball when he touches nothing, and how near the two nearest opponents have come by then.
function standsStill(api, longestSeconds) {
  api.resumeLive();
  api.setCareerControl(api.M, true);
  const { simulation } = api.M, carrier = usersCarrier(simulation), control = api.careerControl(api.M), { ball, referee } = simulation;
  const opponents = simulation.teams.find(({ id }) => id !== 'user').players;
  let steps = 0;
  while (ball.ownerId === carrier.id && !referee.stoppage && steps < longestSeconds / clock.stepSeconds) { api.stepDerby(control, { x: 0, y: 0 }); steps++; }
  const nearest = opponents.map(({ position }) => Math.hypot(position.x - carrier.position.x, position.y - carrier.position.y)).toSorted((left, right) => left - right).slice(0, 2);
  return { nearest, seconds: steps * clock.stepSeconds };
}

const theOthers = ({ teams }) => teams.find(({ id }) => id !== 'user').players, itsKeeper = simulation => theOthers(simulation).find(({ slot }) => slot === 'GK');

// Opponents nearer to the goal than the user's man on the ball; their keeper is not one of them.
function defendersInHisWay(simulation) {
  const { direction } = usersTeam(simulation), toGoal = ({ x, y }) => Math.hypot(direction * pitch.length / 2 - x, y), his = toGoal(usersCarrier(simulation).position);
  return theOthers(simulation).filter(({ slot, sentOff, position }) => slot !== 'GK' && !sentOff && toGoal(position) < his);
}

// The match goes on under the user's hand for so long, or until something has happened. Gives what has happened since.
function playOn(api, { input = () => ({}), seconds, until = () => false }) {
  api.resumeLive();
  api.setCareerControl(api.M, true);
  const { simulation } = api.M, control = api.careerControl(api.M), from = simulation.events.length, events = () => simulation.events.slice(from);
  for (let step = 0; step < Math.round(seconds / clock.stepSeconds) && !until(events()); step++) api.stepDerby(control, input(step));
  return events();
}

function keeperOffHisLine(api, { stick, seconds }) {
  playOn(api, { input: () => stick, seconds });
  return pitch.length / 2 - Math.abs(itsKeeper(api.M.simulation).position.x);
}

// A person reads the hint and looks up before he shoots.
const LONGEST_SHOT_SECONDS = 5, LOOKS_UP_STEPS = 6;
const shotAndSave = events => ({ shot: events.find(({ type }) => type === 'shot'), save: events.find(({ type }) => type === 'save') });

const afterShot = (api, { stick, power }) => shotAndSave(playOn(api, { input: step => step === LOOKS_UP_STEPS ? { ...stick, action: 'shot', power } : stick, seconds: LONGEST_SHOT_SECONDS, until: events => !!shotAndSave(events).save }));

const afterCross = (api, stick) => shotAndSave(playOn(api, { input: () => stick, seconds: LONGEST_SHOT_SECONDS, until: events => !!shotAndSave(events).save }));

/* What becomes of his shot when the thumb stays on one spot of the goal, given to the shooter's right of its middle. `kind` is the way
   the thumb slides off the button: `placed` is down. */
function shootsAt(api, { metresToTheRight, afterSeconds, power, kind }) {
  const { simulation } = api.M, { direction } = usersTeam(simulation), ends = events => events.find(({ type }) => ['goal', 'save', 'wide', 'block', 'post'].includes(type));
  const thumb = () => {
    const { x, y } = simulation.ball.position, way = { x: direction * pitch.length / 2 - x, y: direction * metresToTheRight - y }, distance = Math.hypot(way.x, way.y);
    return { x: way.x / distance, y: way.y / distance };
  };
  const events = playOn(api, { input: step => ({ ...thumb(), ...(step === Math.round(afterSeconds / clock.stepSeconds) ? { action: 'shot', power, kind } : {}) }), seconds: LONGEST_SHOT_SECONDS, until: events => !!ends(events) });
  return ends(events)?.type;
}

/* What the user's men do with a ball that is in the air when the scene opens, the stick untouched: with nothing pressed, or with the shot
   let go after a while. */
function takesBallInTheAir(api, { shotAfterSeconds, seconds }) {
  const shotStep = Math.round(shotAfterSeconds / clock.stepSeconds), events = playOn(api, { input: step => step === shotStep ? { action: 'shot', power: 0.45 } : {}, seconds });
  const of = type => events.find(event => event.type === type);
  return { touch: of('firstTouch'), shot: of('shot'), goal: of('goal'), save: of('save') };
}

/* What becomes of one press of a pass button, `kind` being the button's own ('through'): the thumb is on that team-mate until the ball has
   gone, or off the stick. Gives the pass, who touched the ball before it and who has the first touch after it. */
function givesPass(api, { kind, mateId, afterSeconds, power }) {
  const { simulation } = api.M, pressStep = Math.round(afterSeconds / clock.stepSeconds), mate = usersTeam(simulation).players.find(({ id }) => id === mateId);
  const passOf = events => events.find(({ type }) => type === 'pass'), touchesOf = events => events.filter(({ type }) => type === 'firstTouch');
  const events = playOn(api, { input: step => ({ ...(mate ? towards(simulation, mate) : {}), ...(step === pressStep ? { action: 'pass', kind, power } : {}) }),
    seconds: LONGEST_PASS_SECONDS, until: since => !!passOf(since) && touchesOf(since).at(-1)?.time > passOf(since).time });
  const pass = passOf(events), touches = touchesOf(events);
  return { pass, touchBefore: touches.find(({ time }) => time <= pass?.time), touch: touches.find(({ time }) => time > pass?.time) };
}

const LONGEST_PASS_SECONDS = 6;

// The ball is still coming to him, or he has it already.
function towards({ ball, teams }, { position }) {
  const { toPos } = ball.flight ?? {}, from = toPos ?? usersTeam({ teams }).players.find(({ id }) => id === ball.lastTouchId)?.position ?? ball.position;
  const way = { x: position.x - from.x, y: position.y - from.y }, distance = Math.hypot(way.x, way.y);
  return distance ? { x: way.x / distance, y: way.y / distance } : { x: 0, y: 0 };
}

const speedOf = ({ velocity }, { x, y }) => velocity.x * x + velocity.y * y, FAST_AGAIN = 0.7;

/* He runs one way with the ball and then the stick goes another: after how many seconds he is nearly as fast again that way, and whether
   the ball is still his by then. */
function turnsWithBall(api, { from, to, afterSeconds, longestSeconds }) {
  const { simulation } = api.M, carrier = usersCarrier(simulation), turnStep = Math.round(afterSeconds / clock.stepSeconds);
  let speed, steps = 0;
  playOn(api, { input: step => { if (step === turnStep) speed = speedOf(carrier, from); steps = step - turnStep; return step < turnStep ? from : to; }, seconds: afterSeconds + longestSeconds,
    until: () => speed && speedOf(carrier, to) >= FAST_AGAIN * speed });
  return { seconds: (steps + 1) * clock.stepSeconds, isHis: holds(simulation, carrier) };
}

const holds = ({ ball }, { id }) => (ball.ownerId ?? ball.carry?.playerId) === id;

// He runs at the man before him and does a move once that man is so near; without a `kind` he just runs on.
function runsAtHisMan(api, { kind, metres, seconds }) {
  const { simulation } = api.M, carrier = usersCarrier(simulation), { ball } = simulation, { direction } = usersTeam(simulation), ahead = { x: direction, y: 0 };
  const distance = ({ position }) => Math.hypot(position.x - ball.position.x, position.y - ball.position.y), rival = theOthers(simulation).filter(({ position }) => (position.x - ball.position.x) * direction > 0).toSorted((left, right) => distance(left) - distance(right))[0];
  let pressed = !kind;
  playOn(api, { input: () => { if (pressed || distance(rival) > metres) return ahead; pressed = true; return { ...ahead, action: 'skill', kind }; }, seconds });
  return { isHis: holds(simulation, carrier), isPast: (carrier.position.x - rival.position.x) * direction > 0 };
}

// The stick shows a way while the pass is still coming: how he goes that way one second after his touch.
function takesPassAlong(api, stick) {
  const { simulation } = api.M, touched = events => events.find(({ type }) => type === 'firstTouch');
  const touch = touched(playOn(api, { input: () => stick, seconds: LONGEST_PASS_SECONDS, until: touched })), receiver = usersTeam(simulation).players.find(({ id }) => id === touch.toId);
  playOn(api, { input: () => stick, seconds: 1 });
  return { speed: speedOf(receiver, stick), isHis: holds(simulation, receiver) };
}

const PUTS_FOOT_IN_METRES = 1, LETS_GO_STEPS = 2;

/* The opponent has the ball: the user holds the button of the pressing man, lets go when he is near and taps it once, or does nothing. Whether
   the ball is his team's by the end, and whether a team-mate was behind him on the way there. */
function winsBallBack(api, { presses, afterSeconds = 0, seconds }) {
  const { simulation } = api.M, { ball } = simulation, team = usersTeam(simulation);
  api.setCareerControl(api.M, true);
  const presser = () => team.players.find(({ id }) => id === api.careerControl(api.M).selectedId), metresToBall = ({ position }) => Math.hypot(position.x - ball.position.x, position.y - ball.position.y);
  let near = 0, isCovered = false;
  const press = step => {
    if (step * clock.stepSeconds < afterSeconds) return {};
    if (near || metresToBall(presser()) < PUTS_FOOT_IN_METRES) near++;
    isCovered ||= team.players.some(({ role }) => role === 'cover');
    if (!near || near > LETS_GO_STEPS + 1) return { action: 'press' };
    return near > LETS_GO_STEPS ? { action: 'tackle', footOnly: true } : {};
  };
  playOn(api, { input: presses ? press : undefined, seconds, until: () => ball.ownerId != null && ball.teamId === team.id });
  return { isWon: ball.teamId === team.id, isCovered };
}

const CORNER_METRES = 3, OPEN_METRES = 1.7, ASIDE = { ahead: 0.45, across: 0.9 };

/* He runs at the goal, steps aside once the keeper is so near (1 is to his right) and shoots at the corner that opens; straight on without
   any `metres`. What becomes of it. */
function goesRoundKeeper(api, { metres, side }) {
  const { simulation } = api.M, { ball } = simulation, keeper = itsKeeper(simulation), goalX = usersTeam(simulation).direction * pitch.length / 2;
  const metresTo = ({ x, y }) => Math.hypot(x - keeper.position.x, y - keeper.position.y), thumbTo = ({ x, y }) => { const away = Math.hypot(x - ball.position.x, y - ball.position.y); return { x: (x - ball.position.x) / away, y: (y - ball.position.y) / away }; };
  const corners = [-CORNER_METRES, CORNER_METRES].map(y => ({ x: goalX, y })), isOpen = corner => metresTo(api.projectOntoSegment(keeper.position, ball.position, corner)) > OPEN_METRES;
  let isAside = false, corner;
  const events = playOn(api, { seconds: LONGEST_SHOT_SECONDS, until: since => !!endOf(since), input: () => {
    isAside ||= metresTo(ball.position) < metres;
    if (corner) return thumbTo(corner);
    corner = isAside ? corners.find(isOpen) : undefined;
    if (corner) return { ...thumbTo(corner), action: 'shot', power: 0.35 };
    const { x, y } = thumbTo({ x: goalX, y: 0 });
    return isAside ? { x: x * ASIDE.ahead - y * side * ASIDE.across, y: y * ASIDE.ahead + x * side * ASIDE.across } : { x, y };
  } });
  return endOf(events)?.type;
}

const endOf = events => events.find(({ type }) => ['goal', 'save', 'wide', 'block', 'post', 'keeperClaim', 'ballOut'].includes(type));

// How many of the opponents but their keeper are still nearer to their goal than this spot.
const defendersBehind = (simulation, { x }) => theOthers(simulation).filter(({ slot, sentOff, position }) => slot !== 'GK' && !sentOff && position.x * usersTeam(simulation).direction > x * usersTeam(simulation).direction).length;

module.exports = { winsBallBack, goesRoundKeeper, turnsWithBall, runsAtHisMan, takesPassAlong, givesPass, defendersBehind, takesBallInTheAir, shootsAt, usersCarrier, holds, roomAround, goalInView, touchesAnOpponent, standsStill, defendersInHisWay, keeperOffHisLine, afterShot, afterCross };
