// The net gives where the ball has run into it, and swings for a moment.
export function createGoalNets({ updateNets }) {
  let strike = null;
  const paint = time => updateNets(strike && time >= strike.t ? strike : null, time);
  return {
    observe({ ball: { netStrike }, physicsTime }) {
      if (netStrike && netStrike.time !== strike?.t) strike = { t: netStrike.time, ...netStrike.position, v: netStrike.pace, pocketAt: netStrike.pocketAt };
      paint(physicsTime);
    },
    paint,
    reset() { strike = null; paint(0); },
  };
}
