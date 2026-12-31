import AERIAL from '../../data/aerial-play.json';

const { timing: settings, volley } = AERIAL.asked;

/* How well a press for a ball in the air was timed, from 0 to 1: at best it comes as he has to go up for it. A little too early or too late is forgiven,
   and one that is farther off still counts, but has nothing in it. */
export function pressTiming({ pressedAt }, contactAt) {
  const late = pressedAt - (contactAt - settings.leadSeconds), off = Math.max(0, Math.abs(late) - settings.perfectSeconds);
  return Math.max(0, 1 - off / ((late < 0 ? settings.earlySeconds : settings.lateSeconds) - settings.perfectSeconds));
}

// What the press makes of how well he meets it with his head.
export const timedQuality = (quality, timing) => quality * (1 - settings.cost * (1 - timing)) + (1 - quality) * settings.gain * timing;

// And of a ball that he volleys: how much of its power it has, and how far it strays.
export const timedVolley = timing => ({ power: volley.poorestPower + (1 - volley.poorestPower) * timing, strays: volley.strays + (volley.timedStrays - volley.strays) * timing });
