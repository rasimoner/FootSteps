import { resolveClubIdentity } from '../../clubs/clubs.js';
import { CLUBSTYLE } from '../../clubs/club-style.js';
import { matchBody, matchFace } from '../../match/match-looks.js';
import { simulationSceneKit } from './scene-kits.js';

export function careerSceneClubs(match) {
  return { user: resolveClubIdentity('goal', { teamId: match.userHome ? match.home : match.away }),
    opponent: resolveClubIdentity('goal', { teamId: match.userHome ? match.away : match.home }) };
}

export function buildCareerSceneCrowd(stadium, match, clubs) {
  const home = match.userHome ? clubs.user : clubs.opponent;
  const away = match.userHome ? clubs.opponent : clubs.user;
  return stadium.buildCrowd(home.primaryColor, home.secondaryColor, away.primaryColor, away.secondaryColor,
    CLUBSTYLE[match.home]?.[2] ?? 'v', CLUBSTYLE[match.away]?.[2] ?? 'v');
}

export function describeCareerActor(player, match, clubs) {
  return { key: `${player.teamId}:${player.id}`, id: player.id, side: player.teamId === 'user' ? 'user' : 'opp',
    name: match.simulationNames[player.id] ?? '', faceIndex: matchFace(match, player), stature: matchBody(match, player), role: player.slot, no: player.number,
    keeper: player.slot === 'GK', kit: { ...simulationSceneKit(clubs[player.teamId], player), crest: shirtCrest(clubs[player.teamId]) } };
}

export function shirtCrest({ name, primaryColor, secondaryColor, shortName }) {
  return { colors: [primaryColor, secondaryColor], pattern: CLUBSTYLE[name]?.[2] ?? 'v', initials: shortName };
}
