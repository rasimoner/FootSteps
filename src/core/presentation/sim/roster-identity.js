// Which head an actor wears: the match gives him his player's face (match/match-faces.js); an extra of a staged scene
// has a steady one by his name.
import { faceOf } from '../../players/player-faces.js';

export const rosterFaceIndex = ({ faceIndex, id, name }) => faceIndex ?? faceOf({ id, name });
