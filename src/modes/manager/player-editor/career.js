/* The career side of the player editor: where every player is, how what was set is written into his record, and how a
   new man joins a club. An edit is free: no fee and no budget; his club simply has him as he now is. */
import { S } from '../../../core/state.js';
import { save } from '../../../core/save.js';
import { R, sessionRandom } from '../../../core/random.js';
import { SEASON_DEPARTED, isGK, seasonActive } from '../../../core/season/season.js';
import { allTeams } from '../../../core/league/league.js';
import { joinSquad, leaveSquad, settleInSquad } from '../../../core/league/rival-squad.js';
import { clubLevel, managedClubName } from '../../../core/clubs/clubs.js';
import { writeAbilities } from '../../../core/players/player-abilities.js';
import { giveIdentities } from '../../../core/players/player-identity.js';
import { assignPlayerProfile, hashProfileSeed } from '../../../core/players/player-profiles.js';
import { firstFreeShirtNumber, numberSquadKeepingShown, numbersFreeIn } from '../../../core/players/shirt-numbers.js';
import PLAYER_EDITOR from '../../../data/player-editor.json';
import { academyRecord, joinFromMarket, syncWonderOffers } from '../app.js';
import { seasonFillXI, seasonMarketPrice } from '../season-end.js';
import { MARKET_FIRST_NAMES, MARKET_LAST_NAMES } from '../market-names.js';
import { baseWage, startingValue } from '../wages.js';
import { draftOf, positionText } from './draft.js';

export const MARKET = 'market', ACADEMY = 'academy';
const CREATED = 'created', EDITED = 'edited', NOBODY_YET = 'new';
const LISTS = { [MARKET]: 'Transfer listesi', [ACADEMY]: 'Akademi' };

const isOurs = place => place === managedClubName();
export const isClub = place => !(place in LISTS);
export const placeLabel = place => LISTS[place] ?? place;
export const places = () => [...allTeams(), MARKET, ACADEMY];
export const isNew = draft => draft.id === NOBODY_YET;

// a wonderkid for sale is found at his club: one man, one record to change
export function playersAt(place) {
  if (isOurs(place)) return S.players.filter(seasonActive);
  if (place === MARKET) return S.v6.transferPool.filter(offer => !offer.squadRef);
  return place === ACADEMY ? S.v6.academy : S.opponentSquads[place];
}

export function findPlayer(id) {
  for (const place of places()) {
    const player = playersAt(place).find(candidate => String(candidate.id) === String(id));
    if (player) return { place, player };
  }
  return null;
}

// league clubs show a player's place in the squad as his number until someone there has a number of his own
function numberedSquad(place) {
  const squad = playersAt(place).map(player => ({ ...player }));
  numberSquadKeepingShown(squad);
  return squad;
}

export const freeNumbers = ({ place, id }) => (isClub(place) ? numbersFreeIn(numberedSquad(place), id) : []);

export function openDraft(id) {
  const { place, player } = findPlayer(id);
  const number = isClub(place) ? numberedSquad(place).find(mate => mate.id === player.id).number : null;
  return draftOf(place === ACADEMY ? { ...academyRecord(player), id: player.id } : player, { place, number });
}

const pick = (list, random) => list[Math.floor(random() * list.length)];
const between = ([lowest, highest], random) => lowest + Math.floor(random() * (highest - lowest + 1));

// somebody this club could really have, to start from
export function newDraft(place, pos = PLAYER_EDITOR.newcomer.pos) {
  const random = R(Math.floor(sessionRandom() * 2 ** 32)), { age, aboveClub, promise } = PLAYER_EDITOR.newcomer;
  const overall = clubLevel(place) + between(aboveClub, random);
  const man = { id: NOBODY_YET, name: `${pick(MARKET_FIRST_NAMES, random)} ${pick(MARKET_LAST_NAMES, random)}`, age: between(age, random), pos,
    overall, potential: overall + between(promise, random) };
  assignPlayerProfile(man, { seed: hashProfileSeed(`${man.name}|${random()}`) });
  giveIdentities([man], playersAt(place));
  return draftOf(man, { place, number: firstFreeShirtNumber(numberedSquad(place)) });
}

// a player who goes to another club wears a number that is free there
export const fittedTo = draft => (freeNumbers(draft).includes(draft.number) ? draft : { ...draft, number: firstFreeShirtNumber(numberedSquad(draft.place)) });

export function draftProblem(draft) {
  if (!draft.name) return 'Oyuncunun bir adı olmalı.';
  const goalkeepers = isClub(draft.place) ? playersAt(draft.place).filter(({ id, pos, position }) => id !== draft.id && isGK(pos ?? position)) : [];
  if (isClub(draft.place) && !isGK(draft.pos) && !goalkeepers.length) return 'Kulüpte başka kaleci yok. Önce bir kaleci ekle.';
  return '';
}

const looks = ({ name, age, face, body }) => ({ name, age, face, body });

const WRITERS = {
  ours(player, draft) {
    const before = player.overall;
    Object.assign(player, looks(draft), { pos: positionText(draft), number: draft.number });
    writeAbilities(player, draft.abilities);
    if (player.overall !== before) player.value = startingValue(player.overall);
  },
  league(player, draft) {
    const squad = S.opponentSquads[draft.place];
    numberSquadKeepingShown(squad);
    Object.assign(player, looks(draft), { position: draft.pos, number: draft.number, handmade: player.handmade ?? EDITED });
    writeAbilities(player, draft.abilities);
    settleInSquad(squad, player);
    syncWonderOffers();
  },
  [MARKET](offer, draft) {
    const { overall, potential } = draft.abilities;
    const samePrice = overall === offer.overall && potential === offer.potential && draft.age === offer.age;
    Object.assign(offer, looks(draft), { pos: draft.pos });
    writeAbilities(offer, draft.abilities);
    if (!samePrice) offer.price = seasonMarketPrice(overall, draft.age, potential, R(hashProfileSeed(`price|${offer.id}`)));
    offer.star = overall >= 75 && potential >= 84;
  },
  // an edited prospect is kept until something is decided about him: the next report does not replace him
  [ACADEMY](prospect, draft) {
    const record = { ...academyRecord(prospect), age: draft.age, pos: draft.pos };
    const { overall, potential, profile: { type, adj } } = writeAbilities(record, draft.abilities);
    Object.assign(prospect, looks(draft), { pos: draft.pos, overall, potential, type, adj, pinned: true });
  },
};

export function saveDraft(draft) {
  const { place, player } = findPlayer(draft.id);
  WRITERS[isOurs(place) ? 'ours' : isClub(place) ? 'league' : place](player, draft);
  save();
  return player;
}

function signForUs(draft) {
  const { overall, potential } = draft.abilities;
  const player = joinFromMarket({ ...looks(draft), pos: positionText(draft), overall, potential, price: startingValue(overall), profile: draft.profile }, baseWage(overall));
  Object.assign(player, { number: draft.number, status: 'Takımın parçası' });
  return writeAbilities(player, draft.abilities);
}

function joinLeagueClub(draft) {
  const squad = S.opponentSquads[draft.place];
  numberSquadKeepingShown(squad);
  const player = { id: `opp-own-${S.v796.rivalSerial++}`, ...looks(draft), position: draft.pos, number: draft.number, fitness: 100, form: 70, profile: { ...draft.profile } };
  writeAbilities(player, draft.abilities);
  joinSquad(squad, player);
  return player;
}

export function createPlayer(draft) {
  const player = isOurs(draft.place) ? signForUs(draft) : joinLeagueClub(draft);
  player.handmade = CREATED;
  save();
  return player;
}

const canPlay = player => seasonActive(player) && player.status !== 'Kirada';

// only someone made here can be taken out again, and never the man a club cannot do without
export function removalProblem(id) {
  const { place, player } = findPlayer(id), others = playersAt(place).filter(mate => mate !== player);
  if (!others.some(({ pos, position }) => isGK(pos ?? position))) return 'Kulübün tek kalecisi silinemez.';
  return others.filter(canPlay).length < 11 ? 'Kadroda on birden az oyuncu kalır.' : '';
}

export const wasCreated = ({ id }) => id !== NOBODY_YET && findPlayer(id).player.handmade === CREATED;

export function removePlayer(id) {
  const { place, player } = findPlayer(id);
  if (isOurs(place)) leaveUs(player); else leaveSquad(S.opponentSquads[place], player);
  save();
}

// like a sale, his record stays until the summer: a day's event or a promise may still speak of him
function leaveUs(player) {
  player.status = SEASON_DEPARTED;
  S.xi = S.xi.filter(id => id !== player.id);
  S.bench = S.bench?.filter(id => id !== player.id);
  delete S.positions[player.id];
  seasonFillXI();
}
