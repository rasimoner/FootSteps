// Which head and which body an actor wears: the match gives him his player's (match/match-looks.js); an extra of a
// staged scene has steady ones by his name.
import { bodyOf } from '../../players/player-body.js';
import { faceOf } from '../../players/player-faces.js';

export const rosterFaceIndex = ({ faceIndex, id, name }) => faceIndex ?? faceOf({ id, name });

export const rosterLooks = actor => ({ face: rosterFaceIndex(actor), stature: actor.stature ?? bodyOf({ id: actor.id, name: actor.name, pos: actor.role }) });
