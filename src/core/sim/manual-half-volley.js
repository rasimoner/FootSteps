import RESTART_DATA from '../../data/match-sim-restarts.json';
import SANTRA_DATA from '../../data/santra.json';
import AERIAL from '../../data/aerial-play.json';
import { strikeAsAsked, volleyRules } from './aerial-choice.js';
import { strikeFirstTime } from './aerial-contact.js';
import { shotLetGo } from './first-time-strike.js';
import { manualShotOption } from './manual-shot.js';
import { pressTiming, timedVolley } from './press-timing.js';
import { simulationRuntime } from './simulation-runtime.js';
import { airRequestOf } from './steered-man.js';

const settings = RESTART_DATA.aerial, { leastPower } = AERIAL.asked.volley, { errorShare, mostTurn } = SANTRA_DATA.playerShot.halfVolley;

/* The player who has asked for a shot before the ball has come to him strikes it as it comes up off the grass or down out of the air, at the corner he shows,
   where the match by itself does so only off a cross. It is harder to hit clean than a ball that he has taken down, and easier with the press well timed. */
export function strikeManualHalfVolley(simulation, player, { touching, time }) {
  const runtime = simulationRuntime(simulation), request = runtime.heldButton?.playerId === player.id ? shotLetGo(simulation, runtime) : null, kind = strikeAsAsked(touching, volleyRules(simulation));
  if (!request || !kind) return false;
  Object.assign(simulation.ball, touching);
  const { option, timing } = optionFor(simulation, player, { request, time });
  if (option.distance > settings.maximumShotDistance || option.body.turn > mostTurn) return false;
  strikeFirstTime(simulation, player, { choice: { kind, result: 'shot', timing, option: { ...option, style: kind, power: option.power * settings.powerFactors[kind] } }, touching, time });
  return true;
}

// A tap for a ball in the air means a volley with all he has, and how well it was timed says what comes of it.
function optionFor(simulation, player, { request, time }) {
  const asked = airRequestOf(simulation, player), timing = asked && pressTiming(asked, time), timed = asked ? timedVolley(timing) : { power: 1, strays: errorShare };
  const option = manualShotOption(simulation, player, asked ? { ...request, power: Math.max(leastPower, request.power ?? 0) } : request), { angle, height } = option.errorShares;
  return { timing, option: { ...option, power: option.power * timed.power, errorShares: { angle: angle * timed.strays, height: height * timed.strays } } };
}
