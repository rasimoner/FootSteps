/* A player's portrait: the head he wears in the match, in the shirt he wears there. The head is a picture of its own
   (face-picture.js); the shirt below it is shared and takes the club's colours in player-portrait.css. It only
   decorates: his name is always written next to it. */
import { managedClubName, resolveClubIdentity } from '../core/clubs/clubs.js';
import { faceOf } from '../core/players/player-faces.js';
import { simulationSceneKit } from '../core/presentation/sim/scene-kits.js';
import './face-picture.js';

const keepsGoal = player => (player.pos ?? player.position) === 'GK';

// the kit of the match
export function shirtOf(player, club) {
  const teamId = club === managedClubName() ? 'user' : 'opponent';
  return simulationSceneKit(resolveClubIdentity('goal', { teamId: club }), { teamId, slot: keepsGoal(player) ? 'GK' : '' });
}

export function playerPortrait(player, { size = 'md', club = managedClubName() } = {}) {
  const { shirt, trim, stripes } = shirtOf(player, club);
  return `<span class="portrait" data-size="${size}"${stripes ? ' data-striped' : ''} style="--shirt:${shirt};--shirt-trim:${trim}" aria-hidden="true">`
    + `<i></i><face-picture face="${faceOf(player)}"></face-picture></span>`;
}
