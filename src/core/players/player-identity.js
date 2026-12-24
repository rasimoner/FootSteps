/* Who a player is to look at: his face and his body. Everyone who appears in a career comes through here once, and what
   he gets goes with him to another club, onto the transfer list or up from the academy. Pure. */
import { giveFaces, ownFaceOf } from './player-faces.js';
import { bodyOf, giveBody } from './player-body.js';

export function giveIdentities(players, alongside) {
  players.forEach(giveBody);
  return giveFaces(players, alongside);
}

export function identityOf(player) {
  const body = { ...bodyOf(player) };
  return { face: ownFaceOf({ ...player, body }), body };
}
