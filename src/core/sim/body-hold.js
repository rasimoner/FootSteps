import { effectiveCareerSkill } from './career-attributes.js';
import MATCH_SIM_DATA from '../../data/match-sim.json';
import BODY_DATA from '../../data/match-sim-bodies.json';

const settings = BODY_DATA.hold;

/* How hard it is to move a man off his place: his weight and his strength, and whether he faces the one who pushes. A man
   who shields the ball has braced himself with his back to it. */
export function holdAgainst(player, other) {
  const strength = effectiveCareerSkill(player, 'strength') / MATCH_SIM_DATA.attributes.maximum;
  return (player.weight ?? settings.defaultWeight) * (settings.strengthFloor + settings.strengthRange * strength) * stance(player, other);
}

function stance(player, other) {
  if (player.motionMode === 'shield') return settings.shielding;
  const x = other.position.x - player.position.x, y = other.position.y - player.position.y, distance = Math.hypot(x, y);
  return distance ? 1 + settings.facing * (x * Math.cos(player.heading) + y * Math.sin(player.heading)) / distance : 1;
}
