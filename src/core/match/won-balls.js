/* What an event says about the defending of one man: how he has won the ball, `lost` when he has put his foot in for nothing or fouled, or null
   when it is none of his. */
export function defendingOf({ type, fromId, toId, kind, success }, manId) {
  if (type === 'interception') return toId === manId && success ? 'interception' : null;
  if (fromId !== manId) return null;
  if (type === 'foul') return 'lost';
  if (type !== 'tackle') return null;
  return success ? kind : 'lost';
}
