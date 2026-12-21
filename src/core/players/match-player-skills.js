/* A player's unlocked skill repertoire comes from his career attributes. */
import MOVE_DATA from '../../data/moves.json';
import { M } from '../state.js';
import { finite } from '../engine/match-support.js';
import { isKeeper, playerAtMarker, playerRecord } from '../match/match-roster.js';
import { movesFor } from './move-eligibility.js';

function attributeFallbacks(player, fallback) {
  const overall = finite(player.overall, 65);
  const pace = finite(player.pace, fallback ?? 68);
  const dribbling = finite(player.dribbling, overall);
  const passing = finite(player.passing, overall);
  const stamina = finite(player.stamina, 70);
  const tackling = finite(player.tackling, finite(player.defending, overall));
  return { overall, pace, dribbling, passing, stamina, tackling };
}

function strengthFallback(player, { overall, stamina }) {
  const role = String(player.pos || player.position || 'CM').split('/')[0];
  const roleBonus = { CB: 6, ST: 6, GK: 6, LW: -5, RW: -5, CAM: -5 }[role] || 0;
  return finite(player.physical, overall * .6 + stamina * .2 + roleBonus + 8);
}

function physicalDefaults(player, values, fallback) {
  const { overall, pace, dribbling, stamina } = values;
  return {
    pace, stamina,
    acceleration: finite(player.acceleration, pace * .68 + dribbling * .22 + stamina * .1),
    finishing: finite(player.finishing, finite(player.shooting, fallback ?? 65)),
    dribbling: finite(player.dribbling, fallback ?? 65),
    strength: finite(player.strength, strengthFallback(player, { overall, stamina })),
  };
}

function technicalDefaults(player, { overall, dribbling, passing, tackling }) {
  const technique = finite(player.technique, (dribbling + passing) / 2);
  return {
    passing, tackling, technique,
    positioning: finite(player.positioning, (tackling + overall) / 2),
    vision: finite(player.vision, overall * .5 + passing * .3 + finite(player.technique, dribbling) * .2),
    offBall: finite(player.offBall, finite(player.positioning, overall)),
    composure: finite(player.composure, technique),
  };
}

export function recordAttribute(player, name, fallback) {
  if (!player) return fallback;
  const values = attributeFallbacks(player, fallback);
  const physical = physicalDefaults(player, values, fallback);
  const attributes = { ...physical, physical: physical.strength, ...technicalDefaults(player, values) };
  return Object.hasOwn(attributes, name) ? attributes[name] : finite(player[name], fallback);
}

function liveRole(id, side) {
  if (!M) return null;
  return side === 'user' ? M.matchRoles?.[id] : playerAtMarker(id, side)?.position;
}

function playerRole(id, side, record) {
  return liveRole(id, side) || String(record?.pos || record?.position || '').split('/')[0];
}

function keeperMoves(record) {
  const keeper = MOVE_DATA.keeper;
  return { stars: keeper.stars, moves: (record?.overall ?? 0) >= keeper.minOverall ? [...keeper.moves] : [] };
}

export function skillMoves(id, side, record = playerRecord(id, side)) {
  const role = playerRole(id, side, record);
  if (role === 'GK' || (M && isKeeper(side, id))) return keeperMoves(record);
  return movesFor(name => recordAttribute(record, name, MOVE_DATA.rating.defaultAttribute), role);
}
