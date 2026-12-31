import LEAP_VIEW from '../../../data/match-sim-leap-view.json';
import { simulationWorldHeading } from './scene-frame.js';

const { moments } = LEAP_VIEW;
// What the ball does off his head shows in his neck and shoulders; a defender who gets it away does that with all of his body.
const MANNERS = { clear: 'headerClear', down: 'headerDown', glance: 'headerGlance', flickOn: 'headerGlance' };

/* A leap for the ball: the motor says beforehand when he leaves the ground, when he is highest and when his forehead is at the ball. He is shown to do it
   from then on until he has his feet under him again, whatever the motor has him do meanwhile. scene-leap-body.js draws it. */
export function followLeap(actor, { sample, frame }) {
  const { leap } = sample;
  if (leap && !leap.kind) noteLeap(actor, { sample, frame });
  const cue = actor.sceneLeap;
  if (!cue) return;
  listen(actor, { sample, frame });
  if (isOver(cue, { sample, frame })) actor.sceneLeap = null;
}

function noteLeap(actor, { sample, frame }) {
  const { leap } = sample;
  if (isSame(actor.sceneLeap?.leap, leap)) actor.sceneLeap.leap = leap;
  else actor.sceneLeap = beginLeap(actor, { sample, frame });
}

const isOver = ({ times }, { sample, frame }) => frame.physicsTime > times.at(-1) || !!sample.unsteady || !!sample.celebration;

// Whose head is at the ball, and what for.
function listen(actor, { sample, frame }) {
  const { sceneLeap: cue } = actor, time = frame.physicsTime;
  aimAt(cue, { strike: strikeOf(cue, frame), time });
  const { leap: { isLost }, strike: { byId, contactAt } } = cue;
  cue.isBeaten = isLost || (byId ? byId !== sample.id : time > contactAt);
  if (!cue.manner && (byId || cue.isBeaten)) cue.manner = { name: mannerName(actor, cue), since: time };
}

const isSame = (last, leap) => last?.contactAt === leap.contactAt && last.takeoffAt === leap.takeoffAt;

function beginLeap(actor, { sample, frame: { physicsTime, ball } }) {
  const { leap } = sample, defends = !!ball.teamId && ball.teamId !== sample.teamId;
  return { leap, since: actor.sceneSampled ? physicsTime : -Infinity, name: leapName(actor, { leap, defends }), manner: null, share: 0, isInAir: false, hasLanded: false, flight: null };
}

function leapName(actor, { leap, defends }) {
  if (leap.lift === 0) return 'headerGrounded';
  if (leap.runs) return isRightAhead(actor) ? 'headerRunningRight' : 'headerRunning';
  return defends ? 'headerClear' : 'headerStanding';
}

// Whoever comes with a run goes up off the foot that he has ahead of him.
function isRightAhead({ sceneBoots, heading, pos }) {
  if (!sceneBoots) return false;
  const ahead = side => (sceneBoots[side].x - pos.x) * Math.sin(heading) + (sceneBoots[side].z - pos.z) * Math.cos(heading);
  return ahead('Right') > ahead('Left');
}

/* Where and when a head is at the ball: that of whoever of them up there is to be there first, and exactly once the picture hears of the header itself, a
   moment before it. */
function strikeOf({ leap, strike }, { contacts, players }) {
  if (strike?.byId) return strike;
  const isOfThisBall = time => Math.abs(time - leap.contactAt) < LEAP_VIEW.withinSeconds;
  const header = contacts.find(({ type, kind, time }) => type === 'aerialContact' && kind === 'header' && isOfThisBall(time));
  if (header) return { contactAt: header.time, place: header.fromPos, height: header.height, facing: header.facing, manner: header.manner, byId: header.fromId };
  const { contactAt, place, height } = players.map(({ duel }) => duel?.leap).filter(other => other && !other.isLost && isOfThisBall(other.contactAt)).reduce((first, other) => other.contactAt < first.contactAt ? other : first, leap);
  return { contactAt, place, height, facing: Math.atan2(leap.face.y - leap.place.y, leap.face.x - leap.place.x) };
}

// What was found out about his way up there before is gone over from by the time he meets the ball.
function aimAt(cue, { strike, time }) {
  if (cue.strike?.contactAt === strike.contactAt && cue.strike.byId === strike.byId) return;
  Object.assign(cue, { strike, times: momentsOf({ ...cue.leap, contactAt: strike.contactAt }), flight: cue.flight && { ...cue.flight, before: cue.flight.top, changedAt: time, top: null } });
}

// When each of the moments of a leap is (leap-actions.js).
function momentsOf({ takeoffAt, contactAt, landsAt }) {
  const { readyBefore, lowestBefore, leastRise, bentBefore, throughAfter, leastFall, takenUpAfter, onAfter } = moments;
  const off = Math.min(takeoffAt, contactAt - leastRise), through = contactAt + throughAfter, down = Math.max(landsAt, through + leastFall);
  return [off - readyBefore, off - lowestBefore, off, Math.max(contactAt - bentBefore, (off + contactAt) / 2), contactAt, through, down, down + takenUpAfter, down + onAfter];
}

function mannerName(actor, { leap, isBeaten, strike }) {
  if (leap.lift === 0) return null;
  if (isBeaten) return 'headerBeaten';
  const name = MANNERS[strike.manner] ?? null;
  return name === 'headerGlance' && turnTo(actor, strike.facing) < 0 ? 'headerGlanceRight' : name;
}

function turnTo({ heading }, facing) {
  const turn = simulationWorldHeading(facing) - heading;
  return Math.atan2(Math.sin(turn), Math.cos(turn));
}
