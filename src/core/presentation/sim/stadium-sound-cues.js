import MATCH_SIM_DATA from '../../../data/match-sim.json';
import SIM_VIEW_DATA from '../../../data/match-sim-view.json';
import { scoringCrowdSide } from '../crowd/reaction.js';

const AUDIO = SIM_VIEW_DATA.stadiumAudio;

function nearMissShot(frame, event) {
  const point = event.toPos;
  if (!point || Math.abs(point.x) < MATCH_SIM_DATA.pitch.length / 2 - 0.1
    || Math.abs(point.y) > MATCH_SIM_DATA.pitch.goalWidth / 2 + AUDIO.missMarginMetres) return null;
  const shot = frame.contacts.findLast(entry => entry.type === 'shot' && entry.fromId === event.fromId
    && entry.time <= event.time && event.time - entry.time < AUDIO.shotHistorySeconds);
  if (!shot || frame.contacts.some(entry => ['post', 'goal', 'save'].includes(entry.type)
    && entry.time >= shot.time && entry.time <= event.time)) return null;
  return shot;
}

function audibleEvent(frame, event) {
  if (event.type === 'ballOut') {
    const shot = nearMissShot(frame, event);
    return shot && { sound: 'miss', source: shot };
  }
  if (event.type === 'save' && !(event.onTarget && (event.lastMoment || event.reachDifficulty >= AUDIO.saveDifficulty))) return null;
  if (!Object.hasOwn(AUDIO.volume, event.type)) return null;
  return { sound: event.type, source: event };
}

export function stadiumSoundCues(frame, { from, userHome }) {
  return frame.contacts.filter(event => event.time > from && event.time <= frame.physicsTime).flatMap(event => {
    const cue = audibleEvent(frame, event);
    if (!cue) return [];
    const side = scoringCrowdSide(frame, cue.source, userHome);
    return side ? [{ sound: cue.sound, side, time: event.time }] : [];
  });
}

function moodFromScore(level, difference) {
  const loss = Math.max(0, -difference - 1) * AUDIO.chasePenalty;
  const joy = difference > 1 ? AUDIO.leaderLift : 0;
  const resistance = level > .43 ? .34 : 1;
  return Math.min(AUDIO.pressureCeiling, Math.max(AUDIO.noiseFloor, level + joy - loss * resistance));
}

function homeMood(level, difference) {
  const mood = moodFromScore(level, difference);
  if (difference > 0) return Math.max(mood, AUDIO.homeLeadMood);
  if (difference < 0) return Math.max(AUDIO.noiseFloor, mood - AUDIO.homeTrailPenalty);
  return mood;
}

export function stadiumCrowdMix(response, [home, away]) {
  if (response.time >= 0) return response;
  const difference = home - away;
  return { ...response, home: homeMood(response.home, difference), away: moodFromScore(response.away, -difference),
    homeSurge: difference > 0 ? Math.max(response.homeSurge, AUDIO.homeLeadSurge) : response.homeSurge };
}

function accentReady(frame, response, { since, sequence }) {
  const { firstSeconds, gaps } = AUDIO.accents;
  const gap = sequence ? gaps[(sequence - 1) % gaps.length] : firstSeconds;
  return frame.phase === 'playing' && !frame.ball?.restart && response.time < 0 && frame.physicsTime - since >= gap;
}

export function crowdAccent(frame, response, history) {
  if (!accentReady(frame, response, history)) return null;
  const { normal, pressure, quietThreshold, pressureThreshold } = AUDIO.accents;
  const side = response.away > response.home ? 'away' : 'home';
  const mood = response[side];
  if (mood < quietThreshold) return null;
  const sound = mood >= pressureThreshold ? pressure : normal[history.sequence % normal.length];
  return { sound, side };
}

export function stadiumBedChoice([home, away]) {
  const { leading, trailing, tied } = AUDIO.beds.score;
  if (home > away) return leading;
  return home < away ? trailing : tied;
}
