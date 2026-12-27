import MATCH_SIM_DATA from '../../data/match-sim.json';

const { rollingDeceleration } = MATCH_SIM_DATA.ball;

// What the grass does to a ball that rolls: it takes the same pace from it every second.
export const secondsToStop = pace => pace / rollingDeceleration;

export const paceLeft = (pace, seconds) => Math.max(0, pace - rollingDeceleration * seconds);

export function metresRolled(pace, seconds) {
  const rolls = Math.min(seconds, secondsToStop(pace));
  return pace * rolls - rollingDeceleration * rolls ** 2 / 2;
}

// How far a ball rolls that starts at this pace, and how fast it has to start to have gone so many metres after that time.
export const metresUntilStop = pace => pace ** 2 / (2 * rollingDeceleration);

export const paceToRoll = (metres, seconds) => metres / seconds + rollingDeceleration * seconds / 2;
