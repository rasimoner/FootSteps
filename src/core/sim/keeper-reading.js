import KEEPER_DECISIONS from '../../data/match-sim-keeper-decisions.json';
import { pointDistance, projectOntoSegment } from './geometry.js';
import { drawSimulationRandom } from './simulation-runtime.js';

const settings = KEEPER_DECISIONS.reading, { abs, min } = Math;

/* How long he takes to see where a shot goes, on top of what his reflexes ask for. Nobody is as quick twice; a ball that bends looks at
   first as if it went somewhere else; and past the men who stand before him he sees it late. At a penalty he has made up his mind before. */
export function readShot(simulation, keeper, arrival) {
  if (simulation.ball.shot.penalty) return { bent: 0, hidden: 0, seconds: 0 };
  const varies = (drawSimulationRandom(simulation) + drawSimulationRandom(simulation) - 1) * settings.variesSeconds;
  const bent = bentMetres(simulation, arrival), hidden = menInTheWay(simulation, keeper);
  return { bent, hidden, seconds: varies + min(settings.mostBentSeconds, bent * settings.secondsPerBentMetre) + min(settings.mostHiddenSeconds, hidden * settings.secondsPerManInTheWay) };
}

// Between where the ball seems to go as it leaves the foot and where it comes in.
function bentMetres({ ball: { position, velocity } }, arrival) {
  if (!velocity.x) return 0;
  return abs(position.y + velocity.y * (arrival.position.x - position.x) / velocity.x - arrival.position.y);
}

function menInTheWay({ teams, ball }, keeper) {
  const men = teams.flatMap(({ players }) => players).filter(({ id, sentOff }) => !sentOff && id !== keeper.id && id !== ball.shot.fromId);
  return men.filter(({ position }) => hides(position, ball.position, keeper.position)).length;
}

function hides(position, ball, eyes) {
  const nearest = projectOntoSegment(position, ball, eyes);
  return pointDistance(position, nearest) <= settings.hidesWithinMetres && pointDistance(nearest, eyes) > settings.hidesWithinMetres && pointDistance(nearest, ball) > settings.hidesWithinMetres;
}
