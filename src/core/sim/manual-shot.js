import MATCH_SIM_DATA from '../../data/match-sim.json';
import SANTRA_DATA from '../../data/santra.json';
import { evaluateSimulationShot, flatShotPower, shotCornerMetres, simulationShotBody } from './shot-evaluation.js';
import { flawlessShotFlight, releaseOpenPlayShot, shotSpread } from './shot-execution.js';
import { predictSimulationBall, simulationBallSecondsToLine } from './ball-physics.js';
import { aimedLateral, isStickHeld } from './manual-shot-aim.js';
import { clampSimValue } from './geometry.js';

const settings = SANTRA_DATA.derby, { press, placed } = SANTRA_DATA.playerShot;
const isPlaced = ({ kind }) => kind === 'placed';
const powerOf = input => clampSimValue(input.power ?? .4, 0, 1);

/* The player's shot in open play: the stick says where, the press how hard and how high. `settledLateral` is the spot he had chosen
   when he let go of the button, for he runs on until his boot meets the ball. */
export function manualShotOption(simulation, player, input) {
  const option = evaluateSimulationShot(simulation, player), { target } = option;
  const chosen = isStickHeld(input) ? input.settledLateral ?? aimedLateral(simulation.ball.position, { stick:input, direction:Math.sign(target.x), corner:shotCornerMetres(player, isPlaced(input) ? placed.caution : 1) }) : null;
  const struck = { ...option, power:pressedPower(player, option, input), target:{ ...target, y:chosen ?? target.y, height:pressedHeight(input) } };
  return { ...strikeShot(player, struck, input), errorShares:pressedErrors(input) };
}

// The match itself would lift the ball over a keeper who has come out, and softly; the player does so only when he asks for a chip.
const pressedPower = (player, { distance, power }, { kind }) => kind === 'chip' ? power : flatShotPower(player, distance);

export function finishManualShot(simulation, player, input) {
  releaseOpenPlayShot(simulation, player, manualShotOption(simulation, player, input));
}

/* What would become of the shot if he let go now, for the picture to show: where the ball comes to the goal line, how far beside that it
   may end up, whether it may go over the bar, and the way a placed one bends there. It asks and changes nothing. */
export function foreseeManualShot(simulation, player, input) {
  const { strike } = simulation.ball, option = { ...manualShotOption(simulation, player, input), ...(strike?.technique ? { strike } : {}) }, spread = shotSpread(player, option);
  const flight = flawlessShotFlight(simulation, player, option), seconds = simulationBallSecondsToLine(flight, option.target.x);
  const { position:{ y }, height } = Number.isFinite(seconds) ? predictSimulationBall(flight, seconds) : { position:option.target, height:0 }, highest = height + spread.heightShare * MATCH_SIM_DATA.shooting.heightError;
  return { x:option.target.x, y, height, strayMetres:spread.angle * (option.range?.spread ?? 1) * option.distance, mayGoOver:highest > MATCH_SIM_DATA.pitch.goalHeight,
    bend:isPlaced(input) && Number.isFinite(seconds) ? wayOf(flight, seconds) : [] };
}

const wayOf = (flight, seconds) => Array.from({ length:placed.wayPoints + 1 }, (_, index) => {
  const { position, height } = predictSimulationBall(flight, seconds * index / placed.wayPoints);
  return { ...position, height };
});

// How full the bar is, from the tap that starts it to the end.
const pressedShare = input => clampSimValue((powerOf(input) - settings.minimumCharge) / (1 - settings.minimumCharge), 0, 1);

// A short press keeps the ball on the ground; a full one sends it so high that it may go over. A chip is meant to be high.
function pressedHeight(input) {
  if (input.kind === 'chip') return settings.shotHeight * powerOf(input);
  return press.lowestMetres + (press.highestMetres - press.lowestMetres) * pressedShare(input) ** press.rise;
}

// The harder he hits it, the less he has it under control. The inside of the boot is surer than the laces.
function pressedErrors(input) {
  const share = pressedShare(input), between = ([tap, full]) => tap + (full - tap) * share;
  return { angle:between(press.angleErrors) * (isPlaced(input) ? placed.errorShare : 1), height:between(press.heightErrors) };
}

// At long range the available launch angle limits carry. A weak strike can land short.
function longShotProfile(distance, style) {
  const range = settings.longShot;
  const weight = clampSimValue((distance - range.start) / range.ramp, 0, 1);
  if (!weight) return null;
  const slope = style === 'chip' ? range.chipSlope : range.driveSlope;
  return { weight, slope, spread: 1 + weight * range.angleGain, lineDepth:range.lineDepth };
}

/* How the player's boot sends the ball to the target already chosen for it, in open play and off a dead ball alike. */
export function strikeShot(player, option, input) {
  const style = { chip:'chip', hard:'drive', placed:'placed' }[input.kind] ?? 'drive';
  const factor = { chip:settings.chipSpeed, drive:input.kind === 'hard' ? settings.driveSpeed : 1, placed:settings.placedSpeed };
  return { ...option, style, isHard:input.kind === 'hard', power:option.power * factor[style] * (settings.shotBase + settings.shotGain * powerOf(input)),
    body:simulationShotBody(player, option.target), range:longShotProfile(option.distance, style) };
}
