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
  const carrier = usersTeam({ teams }).players.find(player => player.id === (ball.ownerId ?? ball.carry?.playerId));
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
const LONGEST_SHOT_SECONDS = 5, LOOKS_UP_STEPS = 6, STEPS_BETWEEN_TAPS = 2, LONGEST_CORNER_SECONDS = 8;
const shotAndSave = events => ({ shot: events.find(({ type }) => type === 'shot'), save: events.find(({ type }) => type === 'save') });

const afterShot = (api, { stick, power }) => shotAndSave(playOn(api, { input: step => step === LOOKS_UP_STEPS ? { ...stick, action: 'shot', power } : stick, seconds: LONGEST_SHOT_SECONDS, until: events => !!shotAndSave(events).save }));

/* A button is tapped so many seconds after the scene has begun, twice in a row for a `count` of 2, and the thumb shows the way from then on: before that it
   would lead him away. */
function tapsForHighBall(api, { stick = {}, tapAt, count = 1, action = 'shot', seconds = LONGEST_SHOT_SECONDS, until }) {
  const tapSteps = Array.from({ length: count }, (_, index) => Math.round(tapAt / clock.stepSeconds) + index * STEPS_BETWEEN_TAPS);
  const tapped = step => tapSteps.includes(step) ? { tapped: { action, count: tapSteps.indexOf(step) + 1, secondsAgo: 0 } } : {};
  return playOn(api, { input: step => step < tapSteps[0] ? {} : { ...stick, ...tapped(step) }, seconds, until });
}

const afterCross = (api, { stick, tapAt }) => {
  const events = tapsForHighBall(api, { stick, tapAt, until: seen => seen.some(({ type }) => ['save', 'goal', 'wide'].includes(type)) });
  return { ...shotAndSave(events), goal: events.find(({ type }) => type === 'goal') };
};

// The corner goes where the thumb is when Pas is pressed; gives what is said of the ball once it is on its way.
function servesCorner(api, stick) {
  playOn(api, { input: step => step === LOOKS_UP_STEPS ? { ...stick, action: 'pass', power: 0.5 } : stick, seconds: LONGEST_CORNER_SECONDS, until: () => !!api.M.simulation.ball.flight });
  return api.M.simulation.ball.flight;
}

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

/* The opponent has the ball: the user holds the button of the pressing man and taps it as the ring round the ball lights up, puts his foot in as
   soon as he is anywhere near, or does nothing. Whether the ball is his team's by the end, and whether a team-mate was behind him on the way. */
function winsBallBack(api, { presses, isHasty = false, afterSeconds = 0, seconds }) {
  const { simulation } = api.M, { ball } = simulation, team = usersTeam(simulation), taps = isHasty ? ['open', 'covered', 'behind', 'far'] : ['open'];
  api.setCareerControl(api.M, true);
  const presser = () => team.players.find(({ id }) => id === api.careerControl(api.M).selectedId);
  let isCovered = false;
  const press = step => {
    if (step * clock.stepSeconds < afterSeconds) return {};
    isCovered ||= team.players.some(({ role }) => role === 'cover');
    return taps.includes(api.tackleMoment(simulation, presser())) ? { action: 'tackle', footOnly: true } : { action: 'press' };
  };
  playOn(api, { input: presses ? press : undefined, seconds, until: () => ball.ownerId != null && ball.teamId === team.id });
  return { isWon: ball.teamId === team.id, isCovered };
}

// Which way the thumb pushes the stick at the opponent with the ball, or at the ball that nobody has, seen from the man in his hand, and that many degrees beside him.
function towardsOpponent({ simulation: { ball }, team, selectedId }, offDegrees) {
  const { position } = team.players.find(({ id }) => id === selectedId), way = Math.atan2(ball.position.y - position.y, ball.position.x - position.x) + offDegrees * Math.PI / 180;
  return { x: Math.cos(way), y: Math.sin(way) };
}

/* The user pushes the stick at the opponent, corrects it now and then, off by some degrees to one side and the other, and puts a foot in once:
   some steps after the ring round the ball has lit up, or that many seconds from the start, whether it is lit or not. */
const STEPS_BETWEEN_CORRECTIONS = 5;

function tacklesOnce(api, { stepsLate = 0, afterSeconds, offDegrees = 0, seconds }) {
  const { simulation } = api.M, { ball } = simulation, team = usersTeam(simulation), presser = () => team.players.find(({ id }) => id === api.careerControl(api.M).selectedId);
  let litFor = -1, hasTackled = false, stick;
  api.setCareerControl(api.M, true);
  const events = playOn(api, { seconds, until: () => ball.teamId === team.id && ball.ownerId != null, input: step => {
    const corrections = step / STEPS_BETWEEN_CORRECTIONS;
    if (Number.isInteger(corrections)) stick = towardsOpponent(api.careerControl(api.M), corrections % 2 ? -offDegrees : offDegrees);
    if (litFor >= 0 || api.tackleMoment(simulation, presser()) === 'open') litFor++;
    if (hasTackled || (afterSeconds == null ? litFor < stepsLate : step * clock.stepSeconds < afterSeconds)) return stick;
    hasTackled = true;
    return { ...stick, action: 'tackle', footOnly: true };
  } });
  return { isWon: ball.teamId === team.id && ball.ownerId != null, isFoul: events.some(({ type }) => type === 'foul') };
}

// The button for the second man is pressed once then, or never: who has come to help, and whether the ball is won.
function callsSecondMan(api, { afterSeconds = Infinity, seconds }) {
  const { simulation } = api.M, { ball } = simulation, helpers = new Set();
  api.setCareerControl(api.M, true);
  const control = api.careerControl(api.M), own = control.selectedId;
  let isCalled = false;
  playOn(api, { seconds, until: () => ball.teamId === usersTeam(simulation).id && ball.ownerId != null, input: step => {
    if (control.helperId != null) helpers.add(control.helperId);
    if (isCalled || step * clock.stepSeconds < afterSeconds) return {};
    isCalled = true;
    return { togglesHelp: true };
  } });
  return { isWon: ball.teamId === usersTeam(simulation).id && ball.ownerId != null, helpers: [...helpers].filter(id => id !== own) };
}

/* A throw-in the user has just been given: `Throw` is pressed after so many seconds, or that long after he has been asked. After how long the
   ball is in play, and who gets it. */
function throwsIn(api, { stick = { x: 0, y: 0 }, afterSeconds, onceAsked = false }) {
  const { simulation } = api.M, { ball } = simulation, begins = simulation.time;
  api.setCareerControl(api.M, true);
  const control = api.careerControl(api.M);
  let waits = 0, inPlay = null, isPressed = false;
  const events = playOn(api, { seconds: LONGEST_PASS_SECONDS, until: () => { if (!ball.restart) inPlay ??= simulation.time; return inPlay != null; }, input: () => {
    if (!onceAsked || control.waiting) waits++;
    if (isPressed || (waits - 1) * clock.stepSeconds < afterSeconds) return stick;
    isPressed = true;
    return { ...stick, action: 'pass', power: 0.2 };
  } });
  return { seconds: inPlay - begins, toId: events.find(({ restartKind, type }) => type === 'pass' && restartKind === 'throwIn')?.toId };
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

/* He pushes the stick at the opponent and presses the button that often, all the time: whether his team has the ball by the end. */
function hammersButton(api, { everySeconds, seconds }) {
  const { simulation } = api.M, { ball } = simulation, team = usersTeam(simulation), every = Math.round(everySeconds / clock.stepSeconds), isTheirs = () => ball.teamId === team.id && ball.ownerId != null;
  api.setCareerControl(api.M, true);
  playOn(api, { seconds, until: isTheirs, input: step => ({ ...towardsOpponent(api.careerControl(api.M), 0), ...(step % every ? {} : { action: 'tackle', footOnly: true }) }) });
  return { isWon: isTheirs() };
}

/* The user only watches: both teams play by themselves for so long. Gives what has happened, and how near to the goal his team has had the ball
   without losing it. */
function watchesHisTeam(api, seconds) {
  const { simulation } = api.M, { ball } = simulation, team = usersTeam(simulation), from = simulation.events.length, goalX = team.direction * pitch.length / 2;
  const toGoal = () => Math.hypot(goalX - ball.position.x, ball.position.y), begins = toGoal();
  let nearest = begins, isLost = false;
  api.resumeLive();
  for (let step = 0; step < Math.round(seconds / clock.stepSeconds); step++) {
    api.stepSimulation(simulation);
    isLost ||= ball.teamId !== team.id;
    if (!isLost) nearest = Math.min(nearest, toGoal());
  }
  return { events: simulation.events.slice(from), gainedMetres: begins - nearest, isLost };
}

/* The user's team defends by itself against a pass: how far the nearest man is from the one it is meant for as it is struck and as it comes to him, whether
   somebody stands in the way of another pass meanwhile, what becomes of the feet put in, and whether a star's move would break in with its replay. */
function pressesPass(api, seconds) {
  const { simulation } = api.M, { events } = simulation, { players } = usersTeam(simulation), from = events.length, isOurs = ({ fromId }) => players.some(({ id }) => id === fromId);
  const since = type => events.slice(from).filter(event => event.type === type);
  let struck, met, isShut = false;
  api.resumeLive();
  for (let step = 0; step < Math.round(seconds / clock.stepSeconds); step++) {
    api.stepSimulation(simulation);
    const [pass] = since('pass'), receiver = pass && theOthers(simulation).find(({ id }) => id === pass.toId);
    if (receiver) struck ??= { metres: nearestMetres(players, receiver), time: simulation.time };
    if (receiver && !met && since('firstTouch').some(({ toId, time }) => toId === receiver.id && time > pass.time)) met = { metres: nearestMetres(players, receiver), time: simulation.time };
    isShut ||= players.some(({ role }) => role === 'pressLane');
  }
  return { presser: { metres: struck.metres, metresLater: met.metres }, passSeconds: met.time - struck.time, isShut, isFoul: since('foul').some(isOurs), hasStarMove: events.slice(from).some(event => api.starRecordingMove(event)),
    tackles: since('tackle').filter(isOurs).map(({ kind, result }) => ({ kind, result })) };
}

const nearestMetres = (players, { position }) => Math.min(...players.map(player => Math.hypot(player.position.x - position.x, player.position.y - position.y)));

// He lets go of the stick and presses nothing: whether his man wins the ball by himself, and with what.
function letsGo(api, seconds) {
  const { simulation } = api.M, { ball } = simulation, team = usersTeam(simulation);
  const events = playOn(api, { seconds, until: () => ball.teamId === team.id && ball.ownerId != null }), { selectedId } = api.careerControl(api.M);
  const isWon = ball.teamId === team.id && ball.ownerId != null, tackle = events.findLast(({ type, success, fromId }) => type === 'tackle' && success && team.players.some(({ id }) => id === fromId));
  return { isWon, isFoul: events.some(({ type }) => type === 'foul'), isByHisMan: isWon && tackle?.fromId === selectedId };
}

// The stick points at a ball that nobody has, that many degrees off, wherever it rolls: whether the man in his hand gets it.
function runsForBall(api, { offDegrees, seconds, run = false }) {
  const { simulation } = api.M, { ball } = simulation;
  api.setCareerControl(api.M, true);
  const { selectedId } = api.careerControl(api.M);
  playOn(api, { seconds, until: () => ball.ownerId != null, input: () => ({ ...towardsOpponent(api.careerControl(api.M), offDegrees), run }) });
  return ball.ownerId === selectedId;
}

module.exports = { tapsForHighBall, servesCorner, watchesHisTeam, pressesPass, letsGo, runsForBall, tacklesOnce, hammersButton, callsSecondMan, throwsIn, winsBallBack, goesRoundKeeper, turnsWithBall, runsAtHisMan, takesPassAlong, givesPass, defendersBehind, takesBallInTheAir, shootsAt, usersCarrier, holds, roomAround, goalInView, touchesAnOpponent, standsStill, defendersInHisWay, keeperOffHisLine, afterShot, afterCross };
