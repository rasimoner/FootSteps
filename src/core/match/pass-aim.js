import SANTRA_DATA from '../../data/santra.json';

export function santraDirection(input) {
  const x = input.x ?? 0, y = input.y ?? 0;
  const length = Math.hypot(x, y);
  if (length <= SANTRA_DATA.stick.deadZone) return { x: 0, y: 0, strength: 0 };
  return { x: x / length, y: y / length, strength: Math.min(1, length) };
}

export function santraReceiver(session, input) {
  const player = session.team.players.find(p => p.id === session.selectedId);
  const aim = santraDirection(input), settings = SANTRA_DATA.pass;
  let best = -Infinity, choice = null;
  for (const mate of session.team.players) {
    if (mate === player || mate.sentOff || mate.slot === 'GK') continue;
    const dx = mate.position.x - player.position.x, dy = mate.position.y - player.position.y;
    const d = Math.hypot(dx, dy);
    if (d > settings.range || d < settings.minimum) continue;
    const priority = aim.strength ? settings.directionWeight * (dx * aim.x + dy * aim.y) / d
      : dx * session.team.direction * settings.progressWeight - Math.abs(dy) * settings.sideWeight;
    const score = priority - settings.distanceWeight * Math.abs(d - settings.ideal);
    if (score > best) { choice = mate; best = score; }
  }
  return choice;
}
