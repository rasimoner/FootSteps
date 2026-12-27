import RESTART_DATA from '../../data/match-sim-restarts.json';
import SANTRA_DATA from '../../data/santra.json';
import { strikeOnTheRise } from './aerial-choice.js';
import { strikeFirstTime } from './aerial-contact.js';
import { shotLetGo } from './first-time-strike.js';
import { manualShotOption } from './manual-shot.js';
import { simulationRuntime } from './simulation-runtime.js';

const settings = RESTART_DATA.aerial, { errorShare, mostTurn } = SANTRA_DATA.playerShot.halfVolley;

/* The player who has let go of the shot button before the ball has come to him strikes it as it comes up off the grass, at the corner he
   shows, where the match by itself does so only off a cross. It is harder to hit clean than a ball that he has taken down. */
export function strikeManualHalfVolley(simulation, player, { touching, time }) {
  const runtime = simulationRuntime(simulation), request = runtime.heldButton?.playerId === player.id ? shotLetGo(simulation, runtime) : null, kind = strikeOnTheRise(touching);
  if (!request || !kind) return false;
  Object.assign(simulation.ball, touching);
  const option = manualShotOption(simulation, player, request), { angle, height } = option.errorShares;
  if (option.distance > settings.maximumShotDistance || option.body.turn > mostTurn) return false;
  strikeFirstTime(simulation, player, { choice: { kind, result: 'shot', option: { ...option, style: kind,
    power: option.power * settings.powerFactors[kind], errorShares: { angle: angle * errorShare, height: height * errorShare } } }, touching, time });
  return true;
}
