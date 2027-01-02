import { MathUtils } from 'three';
import FOOTING from '../../../../data/match-sim-footing.json' with { type: 'json' };

const ARMS = ['Left', 'Right'].flatMap(side => ['Arm', 'ForeArm', 'Hand'].map(part => side + part));

/* The recorded run and its mirror have a picture of the legs in common, but not of the arms: whoever goes over from one to the other
   would have both of them on the other side at once. `holdArms` keeps how the last picture had them, and for a moment they swing over from there. */
export function holdArms(p) { p.heldArms = { age: 0, turns: ARMS.map(name => p.bones[name].quaternion.clone()) }; }

export function swingArmsOver(p, seconds) {
  const { heldArms } = p;
  if (!heldArms) return;
  heldArms.age += seconds;
  const left = 1 - MathUtils.smoothstep(heldArms.age, 0, FOOTING.gait.armsSwingOverSeconds);
  if (left > 0) ARMS.forEach((name, index) => p.bones[name].quaternion.slerp(heldArms.turns[index], left));
  else p.heldArms = null;
}
