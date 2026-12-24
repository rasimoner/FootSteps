// Which of the 24 fictional faces a player wears. It never changes during his career or in archived matches.
const variantCount = 23;

export function rosterFaceIndex(player) {
  if (player.id === 6 && player.side === 'user' && /^Burak\b/i.test(player.name)) return 0;
  // Opponent slot IDs can change after a substitution. Their club/name remains stable in live and archived matches.
  let hash = 2166136261;
  const identity = player.appearanceClub ? player.appearanceClub + ':' + player.name : String(player.name) + ':' + player.id;
  for (const letter of identity) hash = Math.imul(hash ^ letter.charCodeAt(0), 16777619);
  return 1 + (hash >>> 0) % variantCount;
}
