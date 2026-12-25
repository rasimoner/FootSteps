/* The matches the preview page opens (`npm run build:preview` writes them to dist-preview/saves/). A Player scene is no
   staged picture: it is the first moment of the first match in which the user's carrier stands as the scene needs, so
   it stays right when the engine changes. The shot goes on from there until the goal is on the screen. Open play starts from the moment the 0.36.0 page starts from, to compare.
     node --experimental-vm-modules tools/preview/scene-saves.cjs [folder=dist-preview/saves] */
const fs = require('node:fs');
const path = require('node:path');
const { loadGame } = require('../../tests/support/game.cjs');
const { runAtGoal } = require('./run-at-goal.cjs');
const { pitch } = require('../../src/data/match-sim.json');

const OPEN_PLAY = path.join(__dirname, 'open-play-0.36.0.json');
const MATCH_MINUTES = 7, LOOK_EVERY_SECONDS = 0.25, LOOK_FOR_SECONDS = 150, MATCHES = 40;
const DEGREES = 180 / Math.PI;
const between = (value, [low, high]) => value >= low && value <= high;
const wrap = angle => Math.atan2(Math.sin(angle), Math.cos(angle));

/* What the carrier of each scene sees. A mate or the goal is `metres` away at `degrees` from where he faces; `space`
   is the distance to the nearest opponent, his own and each mate's, `across` how far he is from the middle. */
const FREE_METRES = 3;
const freeMate = (mates, metres, degrees) => mates.some(mate => mate.space > FREE_METRES && between(mate.metres, metres) && between(Math.abs(mate.degrees), degrees));
const SCENES = {
  shot: ({ goal, space }) => between(goal.metres, [18, 26]) && Math.abs(goal.degrees) < 60 && space >= 3,
  'running-pass': ({ goal, space, speed, mates }) => goal.metres > 30 && space > 5 && speed > 5 && Math.abs(goal.degrees) < 40
    && freeMate(mates, [8, 20], [0, 50]),
  'heel-pass': ({ facing, space, speed, mates }) => Math.abs(facing) < 30 && space > 4 && speed < 2
    && freeMate(mates, [4, 12], [145, 180]) && freeMate(mates, [6, 16], [50, 115]),
};

// What the shot scene still has to offer once he has run at goal.
const readyToShoot = ({ goal, across, space, speed }) => between(goal.metres, [12, 18]) && across < 10 && space > 4 && speed > 4;
const FOLLOW_UPS = { shot: async save => {
  const ran = await runAtGoal(save);
  return ran && readyToShoot(carrierView(ran.simulation)) ? ran.save : null;
} };

async function sceneSaves() {
  const saves = {};
  for (let salt = 1; salt <= MATCHES && Object.keys(saves).length < Object.keys(SCENES).length; salt++) await lookThroughMatch(salt, saves);
  const missing = Object.keys(SCENES).filter(name => !saves[name]);
  if (missing.length) throw new Error(`no match has the moment for: ${missing.join(', ')}`);
  return { ...saves, 'open-play': fs.readFileSync(OPEN_PLAY, 'utf8') };
}

async function lookThroughMatch(salt, saves) {
  const game = loadGame({ quiet: true });
  game.run(`S=fresh();init();S.matchSalt=${salt};S.matchDurationMinutes=${MATCH_MINUTES};startMatch();setMatchView("3d")`);
  for (let seconds = 0; seconds < LOOK_FOR_SECONDS && canGoOn(game); seconds += LOOK_EVERY_SECONDS) {
    game.api.advanceExperimentalSeconds(LOOK_EVERY_SECONDS);
    const { simulation } = game.api.M, view = simulation.ball.control ? null : carrierView(simulation);
    if (!view) continue;
    for (const [name, fits] of Object.entries(SCENES)) if (!saves[name] && fits(view)) await keepMoment(name, saves, saveNow(game));
  }
}

async function keepMoment(name, saves, save) {
  const kept = FOLLOW_UPS[name] ? await FOLLOW_UPS[name](save) : save;
  if (kept) saves[name] = kept;
}

function canGoOn({ api, run }) {
  if (api.M.pause && api.M.reason !== 'half' && !api.M.requiredSubstitution) run('resumeLive()');
  return !api.M.pause && !api.M.finished;
}

function saveNow({ run, storage }) {
  run('pauseLive();save()');
  return storage.get('msv4');
}

// The user's outfield player with the ball at his feet in open play, or null.
function carrierView({ ball, match, teams }) {
  const team = teams.find(candidate => candidate.id === 'user'), carrier = team.players.find(player => player.id === ball.ownerId);
  const busy = ball.restart || ball.strike || ball.height > 0.05 || match.phase !== 'playing';
  if (!carrier || carrier.slot === 'GK' || busy) return null;
  const opponents = teams.find(other => other !== team).players.filter(player => !player.sentOff);
  const space = player => Math.min(...opponents.map(opponent => seenFrom(player, opponent.position).metres));
  const mates = team.players.filter(player => player !== carrier && player.slot !== 'GK' && !player.sentOff);
  return { facing: wrap(carrier.heading - (team.direction > 0 ? 0 : Math.PI)) * DEGREES, goal: seenFrom(carrier, { x: team.direction * pitch.length / 2, y: 0 }), across: Math.abs(carrier.position.y), space: space(carrier),
    speed: Math.hypot(carrier.velocity.x, carrier.velocity.y),
    mates: mates.map(mate => ({ ...seenFrom(carrier, mate.position), space: space(mate) })) };
}

function seenFrom({ position, heading }, target) {
  const x = target.x - position.x, y = target.y - position.y;
  return { metres: Math.hypot(x, y), degrees: wrap(Math.atan2(y, x) - heading) * DEGREES };
}

async function writeSceneSaves(folder) {
  fs.mkdirSync(folder, { recursive: true });
  for (const [name, save] of Object.entries(await sceneSaves())) fs.writeFileSync(path.join(folder, `${name}.json`), save);
}

if (require.main === module) writeSceneSaves(process.argv[2] ?? path.join(__dirname, '../../dist-preview/saves'));

module.exports = { writeSceneSaves, sceneSaves, carrierView };
