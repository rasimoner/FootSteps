const assert = require('node:assert/strict');
const { loadGame } = require('./game.cjs');

const USUAL_SALT = 73;

function startSceneCareer(kind = 'league', matchSalt = USUAL_SALT) {
  const game = loadGame({ quiet: true });
  game.run(`S=fresh();init();S.matchSalt=${matchSalt}`);
  if (kind === 'derby') game.run(`S.fixture = S.leagueSchedule.findIndex(round => round.some(game =>
    [game.home, game.away].includes('Anadolu Hisarı') && [game.home, game.away].includes('Boğaz Yıldızı')))`);
  game.run('startMatch();setMatchView("3d")');
  return game;
}

function sceneCareerSnapshot(game) {
  game.api.pauseLive();
  game.api.save();
  const snapshot = game.storage.get('msv4');
  game.api.resumeLive();
  return snapshot;
}

const FIRST_HALF_TICKS = 2000;

function recordedSceneCareers() {
  const game = startSceneCareer(), scenes = { kickoff: sceneCareerSnapshot(game) };
  const labels = { pass: 'passing', shot: 'shot', save: 'save' };
  // The first real shot of the fixed seed depends on the engine's random stream, so scan the whole first half.
  for (let tick = 0; tick < FIRST_HALF_TICKS && !scenes.save; tick++) {
    game.api.advanceExperimentalPlayback(.1, { maxSteps: 1 });
    for (const event of game.api.M.simulationPlayback.frame.contacts) {
      const label = labels[event.type];
      if (label && !scenes[label]) scenes[label] = sceneCareerSnapshot(game);
    }
  }
  for (const label of Object.values(labels)) assert.ok(scenes[label], `fixed career seed produced ${label}`);
  game.run(`for(let guard=0;M.reason!=='half'&&guard<10;guard++){
    if(M.requiredSubstitution){const incoming=eligibleSubstitutes()[0];if(incoming)queueExperimentalSubstitution({outId:M.requiredSubstitution.playerId,inId:incoming.id});}
    if(M.pause)resumeLive();
    advanceExperimentalSeconds(60);
  }`);
  assert.equal(game.api.M.reason, 'half');
  scenes.halftime = sceneCareerSnapshot(game);
  scenes.goal = syntheticGoalCareer();
  return scenes;
}

function syntheticGoalCareer() {
  const game = startSceneCareer();
  // This isolated fixture supplies the same geometry as the core goal-line acceptance test.
  // No fixture flag, changed seed selection or forced result is shipped to product matches.
  game.run(`
    for(const [side,team] of M.simulation.teams.entries())for(const [index,player] of team.players.entries())player.position={x:-25+side*4,y:-28+index*5};
    const shooter=M.simulation.teams[0].players.find(player=>player.slot==='ST');
    shooter.position={x:48,y:0};
    M.simulation.teams[1].players[0].position={x:51,y:-3};
    placeSimulationBall(M.simulation,{position:{...shooter.position},teamId:'user',ownerId:shooter.id});
    requestSimulationShot(M.simulation);
    const duration=Math.hypot(4.5,3)/32;
    M.simulation.ball.velocity={x:4.5/duration,y:3/duration};
    M.simulation.ball.verticalVelocity=0;
    for(let tick=0;tick<20&&!M.simulation.events.some(event=>event.type==='goal');tick++)advanceExperimentalPlayback(.1,{maxSteps:1});
  `);
  assert.equal(game.api.M.hg, 1);
  return sceneCareerSnapshot(game);
}

// The replay of a goal needs the best part of a second from before it.
const BUILD_UP_TICKS = { 'knee-slide': 10, other: 33 }, LATE_GOAL_SHARE = .955;

/* Every change of the engine moves the goals: the first match is looked for that the away team opens the score of before the break, late enough for a
   fixture clock that ends soon after it to leave the celebration its time. A late clock also changes what the players decide, so the goal has to come
   in the fixture too. */
const TRIED_SALTS = Array.from({ length: 40 }, (_, index) => USUAL_SALT + index), EARLIEST_GOAL_TICKS = 1200;
const goals = new Map();

function awayGoalOf(matchSalt) {
  if (!goals.has(matchSalt)) goals.set(matchSalt, playUntilGoal(matchSalt));
  return goals.get(matchSalt);
}

function playUntilGoal(matchSalt) {
  const { api } = startSceneCareer('league', matchSalt), { M } = api;
  while (M.simulation.tick < FIRST_HALF_TICKS && M.hg + M.ag === 0) api.advanceExperimentalPlayback(.1, { maxSteps: 1 });
  return M.ag > 0 && M.simulation.tick >= EARLIEST_GOAL_TICKS ? { matchSalt, tick: M.simulation.tick } : null;
}

function recordedGoalReplayCareer(kind = 'fist-pump', { pausedOnCelebration = false, stillTicks = 40 } = {}) {
  for (const matchSalt of TRIED_SALTS) {
    const goal = awayGoalOf(matchSalt), game = goal && careerBefore(goal, kind);
    if (!game || !stillScores(sceneCareerSnapshot(game))) continue;
    if (pausedOnCelebration) game.run(`for(let tick=0;tick<${stillTicks};tick++)advanceExperimentalPlayback(.1,{maxSteps:1});`);
    return sceneCareerSnapshot(game);
  }
  throw new Error(`none of the ${TRIED_SALTS.length} fixture matches opens with a late away goal in the first half`);
}

function careerBefore({ matchSalt, tick: goalTick }, kind) {
  const game = startSceneCareer('league', matchSalt);
  game.run(`for(let tick=0;tick<${goalTick - (BUILD_UP_TICKS[kind] ?? BUILD_UP_TICKS.other)};tick++)advanceExperimentalPlayback(.1,{maxSteps:1});`);
  assert.equal(game.api.M.hg + game.api.M.ag, 0, 'the fixture starts before the goal');
  configureCelebrationScore(game, kind, goalTick);
  return game;
}

function stillScores(save) {
  const { api } = loadGame({ quiet: true, storage: new Map([['msv4', save]]) });
  api.resumeLive();
  for (let tick = 0; tick <= BUILD_UP_TICKS.other && api.M.ag === 0; tick++) api.advanceExperimentalPlayback(.1, { maxSteps: 1 });
  return api.M.ag > 0;
}

function recordedScrubReplayCareer() {
  const base = recordedGoalReplayCareer();
  const open = () => loadGame({ quiet:true, storage:new Map([['msv4',base]]) });
  const scan = open(), simulation = scan.api.M.simulation;
  const cursor = simulation.events.length;
  let goal;
  while (!goal && simulation.match.phase !== 'ended') {
    stepReplayFixture(scan.api, simulation);
    goal = simulation.events.slice(cursor).find(event => event.type === 'goal');
  }
  assert.ok(goal, 'the fixture match produces a real goal');
  return beforeReplayGoal(open(), goal.tick);
}

function stepReplayFixture(api, simulation) {
  simulation.paused = false;
  api.stepSimulation(simulation);
}

function beforeReplayGoal(game, goalTick) {
  const { api } = game, match = api.M, simulation = match.simulation;
  // Record enough time before the real shot once the browser starts playing.
  while (simulation.tick < goalTick - 40) stepReplayFixture(api, simulation);
  match.secondHalf = simulation.match.half === 2;
  match.simulationCursor = simulation.events.length;
  match.simulationPlayback = api.createSimulationPlayback(simulation);
  api.synchronizeExperimentalMatch({ forcePlayers:true });
  simulation.paused = true;
  match.pause = true; match.reason = 'manual';
  api.save();
  return game.storage.get('msv4');
}

function configureCelebrationScore(game, kind, goalTick) {
  const { stepSeconds } = game.api.MATCH_SIM_DATA.clock, durationSeconds = Math.ceil(goalTick * stepSeconds / LATE_GOAL_SHARE);
  if (kind === 'retrieve') game.run('M.hg=2;M.simulation.match.score.user=2;M.simulation.statistics.teams.user.goals=2;');
  // Retain the shot and the physics steps. Only the test fixture clock makes it a late goal.
  if (kind === 'knee-slide') game.run(`
    M.simulation.clock.durationSeconds=${durationSeconds};
    M.simulation.clock.totalTicks=${Math.round(durationSeconds / stepSeconds)};
    M.simulation.match.half=2;
    M.simulation.matchTime=(M.simulation.tick-M.simulation.clock.stoppedTicks)*5400/M.simulation.clock.totalTicks;
    M.matchElapsedSeconds=M.simulation.matchTime;
    M.min=Math.floor(M.matchElapsedSeconds/60);
  `);
}

function recordedMatchIntroCareer(kind) {
  return sceneCareerSnapshot(startSceneCareer(kind));
}

module.exports = { recordedSceneCareers, recordedGoalReplayCareer, recordedScrubReplayCareer, recordedMatchIntroCareer };
