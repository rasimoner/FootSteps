/* Test-only recordings of actual motor states: each event is earned by physics. */
const assert = require('node:assert/strict');
const { skillFixture } = require('./ground-skills.cjs');
const { bicycleCareer } = require('./bicycle-career.cjs');
const { receivingFixture } = require('../reproductions/receiving-turn-fixture.cjs');
const { plain } = require('./lab.cjs');
const { loadGame } = require('./game.cjs');
const framesApi = loadGame({ quiet: true }).api;

function capture({ simulation, player, advance }, kind) {
  const frames = [plain(framesApi.captureSimulationFrame(simulation))];
  for (let tick = 0; tick < 45; tick++) { advance(); frames.push(plain(framesApi.captureSimulationFrame(simulation))); }
  const event = simulation.events.find(item => item.kind === kind && item.type === 'skill' && item.observed === false
    || kind === 'bicycle' && item.type === 'shot' && item.style === kind);
  assert.ok(event, kind + ' must be a real event');
  const contact = firstContact({ kind, frames, simulation });
  return { label: kind, keeperId: player.id, frames, contact };
}

function firstContact({ kind, frames, simulation }) {
  if (kind === 'bicycle' || kind === 'pirouette') {
    const event = simulation.events.find(item => (item.type === 'shot' || item.type === 'firstTouch') && item.style === kind);
    assert.ok(event && event.fromPos && Number.isFinite(event.height), 'actual fractional contact');
    return { time: event.time, point: [event.fromPos.x, event.height + .11, event.fromPos.y] };
  }
  const phase = kind === 'rainbow' ? 3 : kind === 'juggle' ? 2 : 1;
  const frame = frames.find(item => item.ball.carry?.skill?.kind === kind && item.ball.carry.skill.phase === phase
    && item.ball.carry.touchTick === item.tick);
  assert.ok(frame, kind + ' actual boot contact tick');
  return { time: frame.physicsTime, point: [frame.ball.position.x, frame.ball.height + .11, frame.ball.position.y] };
}

function carryRecording(kind, direction) {
  const { api, simulation, owner, defender } = skillFixture(direction);
  if (kind === 'flairnutmeg') {
    defender.position.y = 0; defender.target = { ...defender.position };
    defender.motionMode = defender.duel.state = 'jockey'; defender.duel.nextPlanTick = 10;
    defender.heading = direction < 0 ? 0 : Math.PI;
    assert.ok(api.beginSimulationGroundSkill(simulation, owner, { kind, defenderId: defender.id }));
  } else assert.ok(api.beginSimulationAirSkill(simulation, owner, { kind, defenderId: defender.id }));
  return capture({ api, simulation, player: owner, advance: () => api.stepSimulation(simulation) }, kind);
}

function overheadRecording(direction) {
  const { game, simulation, player, controller } = bicycleCareer(direction);
  const api = game.api; api.resumeLive();
  return capture({ api, simulation, player, advance: () => api.stepDerby(controller,{}) }, 'bicycle');
}

function receivingRecording(direction) {
  const { api, simulation, player, defender } = receivingFixture(direction);
  simulation.clock = api.createSimulationClock(420);
  player.velocity = { x: 0, y: 1.8 };
  defender.velocity = { x: -1.5 * direction, y: 0 };
  defender.position = { x: 31.8 * direction, y: .6 };
  defender.target = { ...defender.position };
  defender.duel.nextTackleTick = 0;
  return capture({ api, simulation, player, advance: () => api.stepSimulation(simulation) }, 'pirouette');
}

function nightSkillRecording(kind, direction) {
  if (kind === 'bicycle') return overheadRecording(direction);
  if (kind === 'pirouette') return receivingRecording(direction);
  return carryRecording(kind, direction);
}
module.exports = { nightSkillRecording };
