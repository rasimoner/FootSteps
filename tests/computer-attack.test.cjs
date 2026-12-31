const test = require('node:test');
const assert = require('node:assert/strict');
const { defendingSide } = require('./support/defending-side.cjs');
const { holder, waysOut, support, fastBreak, keeperDuel, chance, lane } = require('../src/data/match-sim-attack.json');

const EASY = 1e-9, ATTRIBUTES = ['finishing', 'technique', 'composure', 'strength', 'passing', 'vision', 'dribbling'];

/* The computer's side with the ball, `metres` from the goal it attacks and `y` from the middle of the pitch. Everybody is far away until he is
   placed: `mate` and `rival` put one of them so many metres from that same goal. */
function withTheBall({ metres = 50, y = 0, skill = 70, side = 0 } = {}) {
  const scene = defendingSide({ side, ball: [metres, y] }), { api, simulation, carrier, team, rivals } = scene, ball = simulation.ball.position;
  const outfield = players => players.filter(player => player !== carrier && player.slot !== 'GK');
  outfield(team.players).forEach((player, index) => scene.place(player, scene.at(95, -30 + index * 6)));
  outfield(rivals.players).forEach((player, index) => scene.place(player, scene.at(100, -30 + index * 6)));
  for (const player of [...team.players, ...rivals.players]) for (const attribute of ATTRIBUTES) player.attributes[attribute] = skill;
  const mates = outfield(rivals.players), opponents = outfield(team.players);
  const put = players => (index, spot, velocity = [0, 0]) => scene.place(players[index], scene.at(...spot), { x: -velocity[0] * team.direction, y: velocity[1] });
  return { ...scene, api, ball, owner: carrier, mate: put(mates), rival: put(opponents), decide: () => api.evaluateSimulationOwnerOptions(simulation, carrier),
    passTo: receiver => api.evaluateSimulationPass(simulation, { fromId: carrier.id, toId: receiver.id, target: { ...receiver.position } }) };
}

for (const side of [0, 1]) test(`a man with somebody on him still plays the ball to a team-mate who is free (team ${side})`, () => {
  const scene = withTheBall({ side }), mate = scene.mate(0, [44, 9]);
  scene.rival(0, [48.6, -1.2]);
  assert.ok(scene.passTo(mate).safe);
  const { selected, pass } = scene.decide();
  assert.deepEqual([selected, pass.option.toId], ['pass', mate.id]);
});

test('a boot in the way shuts a pass, and one that comes too late does not', () => {
  const shut = withTheBall(), marked = shut.mate(0, [35, 0]);
  shut.rival(0, [42, 0.4]);
  assert.equal(shut.passTo(marked).safe, false);
  const open = withTheBall(), free = open.mate(0, [35, 0]);
  open.rival(0, [42, 9]);
  assert.ok(open.passTo(free).safe);
});

test('a pass needs more room before the own goal than before the other one, and the farther it goes; whoever plays it', () => {
  const room = ({ metres, skill = 70, length = 15 }) => {
    const scene = withTheBall({ metres }), mate = scene.mate(0, [metres - length, 0]);
    scene.owner.attributes.passing = skill;
    for (let y = 0; y < 12; y += 0.1) { scene.rival(0, [metres - length / 2, y]); if (scene.passTo(mate).safe) return y; }
    return Infinity;
  };
  assert.ok(room({ metres: 95 }) > room({ metres: 30 }));
  assert.ok(room({ metres: 50, length: 25 }) > room({ metres: 50, length: 10 }));
  assert.equal(room({ metres: 50, skill: 30 }), room({ metres: 50, skill: 90 }), 'the better foot is to find his man more often, not to try more');
  assert.ok(lane.clearMetres.ownGoal > lane.clearMetres.theirGoal);
});

test('whoever is pressed looks for a short ball, a wall and the way back; the far side counts for everybody', () => {
  const scene = withTheBall(), { api, simulation, rivals, owner, ball } = scene, forward = rivals.direction;
  const option = (metres, aside, space = 0) => ({ fromPos: { ...ball }, target: { x: ball.x + metres * forward, y: ball.y + aside }, distance: Math.hypot(metres, aside), space });
  const worth = wanted => api.pressedOutletPreference(simulation, rivals, owner)(wanted);
  const [ahead, behind, farSide] = [option(8, 0), option(-10, 0), option(0, waysOut.switch.acrossMetres + 1, waysOut.switch.spaceMetres)];
  scene.rival(0, [40, 8]);
  assert.deepEqual([worth(ahead), worth(behind), worth(farSide)], [0, 0, waysOut.switch.value]);
  scene.rival(0, [49, 1]);
  assert.equal(worth(ahead), waysOut.short.value + waysOut.wall.value);
  assert.ok(worth(behind) > waysOut.short.value && worth(behind) < worth(ahead) + waysOut.back.metres * waysOut.back.metreValue);
  assert.ok(worth(farSide) >= waysOut.switch.value);
});

test('he covers the ball longer from the man whom the player himself leads than from any other', () => {
  const scene = withTheBall({ side: 1 }), { api, simulation, owner } = scene, player = scene.rival(0, [47, 0]), led = strength => api.noteLedMan(simulation, { career: true, defend: true, playerId: player.id, stick: { strength }, action: null });
  const shielding = () => api.holdingWeights(simulation, owner, 1).shieldValue;
  led(0);
  const fromTheComputer = shielding();
  led(1);
  assert.deepEqual([fromTheComputer, shielding()], [holder.shieldPressureWeight, holder.facedByPlayer.shieldPressureWeight]);
  scene.rival(0, [50 - holder.facedByPlayer.withinMetres - 1, 0]);
  assert.equal(shielding(), fromTheComputer, 'not from one who is still far off');
  led(0);
  assert.equal(simulation.defending.ledId, undefined);
});

test('team-mates show themselves on different sides of the ball, out of the shadow of the man in between', () => {
  const scene = withTheBall(), { api, simulation, rivals, ball } = scene, mates = [0, 1, 2, 3].map(index => scene.mate(index, [48 + index * 3, -14 + index * 9]));
  scene.rival(0, [44, 0]);
  const helpers = api.supportSpots({ simulation, team: rivals, shape: {}, available: mates }), bearing = ({ target }) => Math.atan2(target.y - ball.y, (target.x - ball.x) * rivals.direction) * 180 / Math.PI;
  assert.equal(helpers.length, support.helpers);
  assert.equal(new Set(helpers.map(({ player }) => player.id)).size, support.helpers);
  for (const one of helpers) for (const other of helpers) if (one !== other) assert.ok(Math.abs(bearing(one) - bearing(other)) >= support.apartDegrees - EASY);
  assert.ok(helpers.every(helper => Math.abs(bearing(helper)) > 10), 'nobody stands behind the one who presses');
});

test('whom a pass is on its way to waits for it and helps nobody else', () => {
  const scene = withTheBall(), { api, simulation, rivals, owner } = scene, mates = [0, 1, 2, 3].map(index => scene.mate(index, [46 + index * 2, -12 + index * 8]));
  const helpers = () => api.careerHelpers({ simulation, team: rivals, shape: {}, available: mates }).map(({ player }) => player), [receiver] = helpers();
  simulation.ball.flight = { toId: receiver.id, fromId: owner.id, teamId: rivals.id };
  assert.ok(!helpers().includes(receiver));
});

test('a team that has just won the ball goes at once while the others are ahead of it, and only then', () => {
  const scene = withTheBall({ metres: 60 }), { api, simulation, rivals } = scene;
  simulation.tick = 300;
  rivals.ownershipChangedTick = 290;
  assert.ok(api.isFastBreak(simulation, rivals), 'they are all behind the ball');
  const settled = Array.from({ length: fastBreak.mostBehindBall + 1 }, (_, index) => scene.rival(index, [20 + index, index * 3 - 12]));
  assert.equal(api.isFastBreak(simulation, rivals), false, `${settled.length} of them are back`);
  scene.rival(0, [95, 0]);
  rivals.ownershipChangedTick = 300 - (fastBreak.seconds + 1) * 10;
  assert.equal(api.isFastBreak(simulation, rivals), false, 'it is too long ago');
});

test('alone with the keeper he comes nearer first and then puts it past him; a defender in the way makes it another matter', () => {
  const far = withTheBall({ metres: 24 });
  assert.equal(far.decide().selected, 'dribble');
  const near = withTheBall({ metres: keeperDuel.shootsWithinMetres - 2 });
  assert.equal(near.decide().selected, 'shot');
  near.rival(0, [6, 1]);
  assert.equal(near.api.planKeeperDuel(near.simulation, near.owner), null);
});

test('the calmer he is, the nearer to the post and the surer he puts it past the keeper', () => {
  const placed = skill => {
    const { api, simulation, owner } = withTheBall({ metres: 12, skill });
    return api.placedPastKeeper(simulation, owner, api.evaluateSimulationShot(simulation, owner));
  };
  const [nervous, calm] = [45, 90].map(placed);
  assert.equal(calm.style, 'placed');
  assert.ok(Math.abs(calm.target.y) > Math.abs(nervous.target.y));
  assert.ok(calm.errorShares.angle < nervous.errorShares.angle);
});

test('before goal he gives it to a team-mate who is clearly better placed, but not to one who is offside', () => {
  const scene = withTheBall({ metres: 16, y: 13 }), mate = scene.mate(0, [11, 0]);
  scene.rival(0, [5, 8]);
  scene.rival(1, [4, -9]);
  const { selected, pass } = scene.decide();
  assert.deepEqual([selected, pass.option.toId], ['pass', mate.id]);
  const flagged = withTheBall({ metres: 16, y: 13 }), offside = flagged.mate(0, [9, 0]);
  flagged.rival(0, [14, 11]);
  assert.notEqual(flagged.decide().pass.option?.toId === offside.id && flagged.decide().selected, 'pass');
});

test('a man who strikes a ball well has a go from far out now and then, one who does not never', () => {
  const tries = skill => {
    const scene = withTheBall({ metres: 23, skill }), { api, simulation, owner } = scene;
    for (const [index, y] of [-9, -4, 5, 10].entries()) scene.rival(index, [9, y]);
    let shots = 0;
    for (let time = 0; time < 200; time++) {
      const plan = api.chooseWithChance(simulation, owner, { shot: api.evaluateSimulationShot(simulation, owner), dribble: { progress: 0, safeSeconds: 0 }, passes: [] });
      if (plan?.selected === 'shot') shots++;
    }
    return shots;
  };
  assert.equal(tries(55), 0);
  assert.ok(tries(80) > 0 && tries(90) > tries(75) && tries(90) < 200, `${tries(75)}, ${tries(80)}, ${tries(90)} of 200`);
  assert.ok(chance.fromFar.nearestMetres >= 18);
});

test('a poor chance is let go while there is somebody to play it to', () => {
  const scene = withTheBall({ metres: 17, y: 15 });
  scene.rival(0, [12, 11]);
  scene.rival(1, [11, 12.5]);
  const shot = scene.api.evaluateSimulationShot(scene.simulation, scene.owner), dribble = { progress: 0, safeSeconds: 0 };
  assert.ok(shot.xg < chance.patience.poorXg, `${shot.xg}`);
  const pass = { visible: true, reachable: true, safe: true, toId: scene.mate(0, [26, 6]).id, target: scene.at(26, 6) };
  assert.ok(scene.api.chooseWithChance(scene.simulation, scene.owner, { shot, dribble, passes: [pass] }).isTooPoor);
  assert.equal(scene.api.chooseWithChance(scene.simulation, scene.owner, { shot, dribble, passes: [{ ...pass, safe: false }] }), null);
});

// How much room he wants for a ball in the air: an opponent stands farther and farther away from the man it is for until he plays it.
function leastMarginOfLob({ metres, y, to }) {
  for (let away = 2; away < 12; away += 0.5) {
    const scene = withTheBall({ metres, y }), mate = scene.mate(0, to), { api, simulation, owner } = scene;
    scene.rival(0, [to[0] - away, to[1]]);
    simulation.clock.pauseHalfPreparation = true;
    const { safe, minimumMargin } = api.evaluateSimulationPass(simulation, { fromId: owner.id, toId: mate.id, target: { ...mate.position }, lofted: true });
    if (safe) return minimumMargin;
  }
  return Infinity;
}

const OVER_THE_TOP = leastMarginOfLob({ metres: 50, y: 0, to: [28, 2] });

test('a cross needs less room than a ball over the top', () => {
  assert.ok(leastMarginOfLob({ metres: 10, y: 26, to: [12, 2] }) < OVER_THE_TOP);
});

test('a ball over to the far side needs less room than one over the top', () => {
  assert.ok(leastMarginOfLob({ metres: 50, y: -14, to: [48, -14 + waysOut.switch.acrossMetres + 2] }) < OVER_THE_TOP);
  assert.ok(lane.lobMetres.moreRoomAcross < lane.lobMetres.moreRoom);
});

const told = (instruction, value) => {
  const scene = withTheBall(), { api, simulation, rivals, ball } = scene;
  rivals.tactics[instruction] = value;
  const preference = api.characterPassPreference(simulation, rivals), pass = metres => ({ fromPos: { ...ball }, target: { x: ball.x + metres * rivals.direction, y: ball.y }, distance: Math.abs(metres) });
  return { worth: metres => preference?.(pass(metres)) ?? 0, room: api.teamCharacter(rivals, 'roomMetres'), airRoom: api.teamCharacter(rivals, 'lobRoomMetres'), hold: api.extraHoldSeconds(simulation, scene.owner) };
};

test('mentality, tempo and passing style change what a man sees in a pass', () => {
  const [careful, bold] = ['Temkinli', 'Cesur'].map(value => told('mentality', value));
  assert.ok(careful.worth(20) < 0 && bold.worth(20) > 0 && careful.room > bold.room);
  const [slow, quick] = ['Düşük', 'Yüksek'].map(value => told('tempo', value));
  assert.ok(slow.hold > 0 && quick.hold < 0);
  const [short, direct] = ['Kısa', 'Direkt'].map(value => told('passingStyle', value));
  assert.ok(direct.worth(25) > 0 && direct.worth(5) < 0 && direct.airRoom < short.airRoom);
  assert.deepEqual([told('mentality', 'Dengeli'), told('tempo', 'Normal')].map(({ worth, hold }) => [worth(20), hold]), [[0, 0], [0, 0]]);
});
