/* How a man goes up for a ball with his head. Every leap has the same nine moments, however long it takes him to get up there: he makes ready, he is
   lowest, he leaves the ground, he is bent back like a bow, his forehead is at the ball, he has gone through it, his toes are down again, his knees have
   taken it up, and he goes on. scene-leap.js says when each of them is. Angles as in actions.js. */
export const LEAP_MOMENTS = [0, 0.15, 0.3, 0.48, 0.6, 0.7, 0.85, 0.93, 1];

const [READY, LOWEST, OFF, BENT, STRIKES, THROUGH, DOWN, TAKEN_UP, ON] = LEAP_MOMENTS;
const both = (leg, { thigh, knee, ankle = 0, out = 3 }) => ({ ...leg, LeftUpLeg: [thigh, 0, out], RightUpLeg: [thigh, 0, -out], LeftLeg: [knee, 0, 0], RightLeg: [knee, 0, 0], LeftFoot: [ankle, 0, 0], RightFoot: [ankle, 0, 0] });
// The same for both arms: `swing` is forwards when it is negative, `raised` how far they are up from where they hang.
const arms = ({ swing, raised, elbow }) => ({ LeftArm: [swing, 0, raised - 76], RightArm: [swing, 0, 76 - raised], LeftForeArm: [0, -elbow, 0], RightForeArm: [0, elbow, 0] });
const trunk = ([low, middle, high], { neck = 0, head = 0 } = {}) => ({ Spine: [low, 0, 0], Spine1: [middle, 0, 0], Spine2: [high, 0, 0], Neck: [neck, 0, 0], Head: [head, 0, 0] });

const LANDS = [
  { t: DOWN, p: { ...both({}, { thigh: -20, knee: 22, ankle: 26, out: 6 }), ...arms({ swing: -6, raised: 44, elbow: 38 }), ...trunk([9, 3, 0], { head: 4 }) } },
  { t: TAKEN_UP, p: { ...both({}, { thigh: -50, knee: 74, ankle: -22, out: 7 }), ...arms({ swing: -14, raised: 34, elbow: 34 }), ...trunk([20, 5, 0], { head: -6 }) } },
  { t: ON, p: { ...both({}, { thigh: -18, knee: 30, ankle: -10 }), ...arms({ swing: -6, raised: 14, elbow: 26 }), ...trunk([8, 0, 0]) } },
];

export const LEAP_ACTIONS = {
  // off both feet, from where he stands
  headerStanding: { dur: 1, contact: STRIKES, mask: 'all', keys: [
    { t: READY, p: { ...both({}, { thigh: -22, knee: 38, ankle: -14 }), ...arms({ swing: 8, raised: 14, elbow: 30 }), ...trunk([10, 0, 0], { head: -10 }) } },
    { t: LOWEST, p: { ...both({}, { thigh: -52, knee: 80, ankle: -26, out: 5 }), ...arms({ swing: 40, raised: 18, elbow: 34 }), ...trunk([20, 6, 0], { neck: -10, head: -18 }) } },
    { t: OFF, p: { ...both({}, { thigh: 5, knee: 6, ankle: 46 }), ...arms({ swing: -52, raised: 52, elbow: 62 }), ...trunk([-3, -3, -2], { neck: -8, head: -14 }) } },
    { t: BENT, p: { ...both({}, { thigh: 12, knee: 50, ankle: 34, out: 5 }), ...arms({ swing: -30, raised: 72, elbow: 74 }), ...trunk([-12, -10, -8], { neck: -10, head: -14 }) } },
    { t: STRIKES, p: { ...both({}, { thigh: -16, knee: 40, ankle: 30, out: 6 }), ...arms({ swing: 14, raised: 50, elbow: 78 }), ...trunk([8, 7, 5], { neck: 8, head: 4 }) } },
    { t: THROUGH, p: { ...both({}, { thigh: -26, knee: 34, ankle: 26, out: 7 }), ...arms({ swing: 18, raised: 46, elbow: 60 }), ...trunk([16, 9, 5], { neck: 12, head: 8 }) } },
    ...LANDS,
  ] },
  // off his left foot at the end of a run: the right knee drives him up
  headerRunning: { dur: 1, contact: STRIKES, mask: 'all', keys: [
    { t: READY, p: { LeftUpLeg: [-34, 0, 2], LeftLeg: [24, 0, 0], LeftFoot: [4, 0, 0], RightUpLeg: [18, 0, -2], RightLeg: [52, 0, 0], RightFoot: [18, 0, 0], ...arms({ swing: 6, raised: 18, elbow: 58 }), ...trunk([4, 0, 0], { head: -10 }) } },
    { t: LOWEST, p: { LeftUpLeg: [-28, 0, 2], LeftLeg: [50, 0, 0], LeftFoot: [-22, 0, 0], RightUpLeg: [-8, 0, -3], RightLeg: [88, 0, 0], RightFoot: [14, 0, 0], ...arms({ swing: 34, raised: 22, elbow: 56 }), ...trunk([6, 2, 0], { neck: -8, head: -16 }) } },
    { t: OFF, p: { LeftUpLeg: [14, 0, 2], LeftLeg: [6, 0, 0], LeftFoot: [46, 0, 0], RightUpLeg: [-80, 0, -4], RightLeg: [94, 0, 0], RightFoot: [10, 0, 0], ...arms({ swing: -62, raised: 58, elbow: 72 }), ...trunk([-4, -3, -2], { neck: -8, head: -14 }) } },
    { t: BENT, p: { LeftUpLeg: [22, 0, 4], LeftLeg: [44, 0, 0], LeftFoot: [36, 0, 0], RightUpLeg: [-52, 0, -8], RightLeg: [88, 0, 0], RightFoot: [18, 0, 0], ...arms({ swing: -28, raised: 78, elbow: 72 }), ...trunk([-11, -10, -8], { neck: -10, head: -14 }) } },
    { t: STRIKES, p: { LeftUpLeg: [10, 0, 5], LeftLeg: [52, 0, 0], LeftFoot: [32, 0, 0], RightUpLeg: [-34, 0, -8], RightLeg: [58, 0, 0], RightFoot: [22, 0, 0], ...arms({ swing: 16, raised: 54, elbow: 76 }), ...trunk([8, 7, 5], { neck: 8, head: 4 }) } },
    { t: THROUGH, p: { LeftUpLeg: [-8, 0, 6], LeftLeg: [44, 0, 0], LeftFoot: [28, 0, 0], RightUpLeg: [-30, 0, -8], RightLeg: [42, 0, 0], RightFoot: [24, 0, 0], ...arms({ swing: 16, raised: 48, elbow: 56 }), ...trunk([15, 9, 5], { neck: 12, head: 8 }) } },
    { t: DOWN, p: { LeftUpLeg: [-12, 0, 5], LeftLeg: [36, 0, 0], LeftFoot: [26, 0, 0], RightUpLeg: [-26, 0, -5], RightLeg: [20, 0, 0], RightFoot: [18, 0, 0], ...arms({ swing: -8, raised: 42, elbow: 40 }), ...trunk([9, 3, 0], { head: 4 }) } },
    { t: TAKEN_UP, p: { LeftUpLeg: [-18, 0, 5], LeftLeg: [70, 0, 0], LeftFoot: [4, 0, 0], RightUpLeg: [-52, 0, -5], RightLeg: [68, 0, 0], RightFoot: [-16, 0, 0], ...arms({ swing: -14, raised: 30, elbow: 40 }), ...trunk([18, 4, 0], { head: -4 }) } },
    { t: ON, p: { LeftUpLeg: [-20, 0, 3], LeftLeg: [40, 0, 0], RightUpLeg: [-8, 0, -3], RightLeg: [26, 0, 0], ...arms({ swing: 0, raised: 14, elbow: 40 }), ...trunk([8, 0, 0]) } },
  ] },
  // a ball that comes to his head where he stands
  headerGrounded: { dur: 1, contact: STRIKES, mask: 'all', keys: [
    { t: READY, p: { ...both({}, { thigh: -14, knee: 26, ankle: -10 }), ...arms({ swing: 4, raised: 12, elbow: 28 }), ...trunk([6, 0, 0]) } },
    { t: LOWEST, p: { LeftUpLeg: [-34, 0, 5], LeftLeg: [38, 0, 0], LeftFoot: [-4, 0, 0], RightUpLeg: [2, 0, -6], RightLeg: [34, 0, 0], RightFoot: [-20, 0, 0], ...arms({ swing: 14, raised: 30, elbow: 46 }), ...trunk([2, 0, 0], { neck: -6, head: -8 }) } },
    { t: BENT, p: { LeftUpLeg: [-32, 0, 5], LeftLeg: [34, 0, 0], LeftFoot: [-2, 0, 0], RightUpLeg: [4, 0, -6], RightLeg: [32, 0, 0], RightFoot: [-22, 0, 0], ...arms({ swing: -22, raised: 52, elbow: 62 }), ...trunk([-9, -8, -6], { neck: -8, head: -10 }) } },
    { t: STRIKES, p: { LeftUpLeg: [-36, 0, 5], LeftLeg: [40, 0, 0], LeftFoot: [-4, 0, 0], RightUpLeg: [10, 0, -6], RightLeg: [18, 0, 0], RightFoot: [8, 0, 0], ...arms({ swing: 16, raised: 38, elbow: 68 }), ...trunk([10, 7, 4], { neck: 8, head: 4 }) } },
    { t: THROUGH, p: { LeftUpLeg: [-42, 0, 5], LeftLeg: [46, 0, 0], LeftFoot: [-4, 0, 0], RightUpLeg: [12, 0, -6], RightLeg: [22, 0, 0], RightFoot: [16, 0, 0], ...arms({ swing: 16, raised: 32, elbow: 50 }), ...trunk([16, 8, 4], { neck: 10, head: 6 }) } },
    { t: ON, p: { ...both({}, { thigh: -14, knee: 26, ankle: -10 }), ...arms({ swing: 0, raised: 10, elbow: 26 }), ...trunk([7, 0, 0]) } },
  ] },
  // a defender gets it away: bent far back with his heels up behind him and his arms wide, then through the ball with all of his body
  headerClear: { dur: 1, contact: STRIKES, mask: 'all', keys: [
    { t: READY, p: { ...both({}, { thigh: -22, knee: 38, ankle: -14 }), ...arms({ swing: 8, raised: 14, elbow: 30 }), ...trunk([10, 0, 0], { head: -10 }) } },
    { t: LOWEST, p: { ...both({}, { thigh: -56, knee: 86, ankle: -26, out: 6 }), ...arms({ swing: 46, raised: 26, elbow: 30 }), ...trunk([22, 6, 0], { neck: -10, head: -20 }) } },
    { t: OFF, p: { ...both({}, { thigh: 6, knee: 6, ankle: 46 }), ...arms({ swing: -56, raised: 66, elbow: 50 }), ...trunk([-6, -4, -3], { neck: -8, head: -14 }) } },
    { t: BENT, p: { ...both({}, { thigh: 18, knee: 72, ankle: 36, out: 9 }), ...arms({ swing: -14, raised: 92, elbow: 56 }), ...trunk([-17, -14, -10], { neck: -12, head: -14 }) } },
    { t: STRIKES, p: { ...both({}, { thigh: -28, knee: 34, ankle: 32, out: 11 }), ...arms({ swing: 24, raised: 70, elbow: 58 }), ...trunk([12, 8, 6], { neck: 0, head: -6 }) } },
    { t: THROUGH, p: { ...both({}, { thigh: -40, knee: 34, ankle: 28, out: 11 }), ...arms({ swing: 30, raised: 62, elbow: 44 }), ...trunk([20, 10, 6], { neck: 0, head: -8 }) } },
    ...LANDS,
  ] },
  // he has not got it: stretched all the way up, his eyes after the ball, and he comes down a little off his balance
  headerBeaten: { dur: 1, contact: STRIKES, mask: 'all', keys: [
    { t: READY, p: { ...both({}, { thigh: -22, knee: 38, ankle: -14 }), ...arms({ swing: 8, raised: 14, elbow: 30 }), ...trunk([10, 0, 0], { head: -10 }) } },
    { t: LOWEST, p: { ...both({}, { thigh: -52, knee: 80, ankle: -26, out: 5 }), ...arms({ swing: 40, raised: 18, elbow: 34 }), ...trunk([20, 6, 0], { neck: -10, head: -18 }) } },
    { t: OFF, p: { ...both({}, { thigh: 5, knee: 6, ankle: 46 }), ...arms({ swing: -52, raised: 52, elbow: 62 }), ...trunk([-3, -3, -2], { neck: -8, head: -14 }) } },
    { t: BENT, p: { ...both({}, { thigh: 8, knee: 40, ankle: 40, out: 4 }), ...arms({ swing: -34, raised: 74, elbow: 70 }), ...trunk([-8, -7, -5], { neck: -14, head: -18 }) } },
    { t: STRIKES, p: { LeftUpLeg: [2, 0, 6], LeftLeg: [24, 0, 0], LeftFoot: [42, 0, 0], RightUpLeg: [-14, 0, -7], RightLeg: [44, 0, 0], RightFoot: [34, 0, 0], LeftArm: [-30, 0, 16], LeftForeArm: [0, -40, 0], RightArm: [-8, 0, 26], RightForeArm: [0, 62, 0], Spine: [-6, 0, 7], Spine1: [-5, 0, 6], Spine2: [-3, 0, 4], Neck: [-16, 0, 0], Head: [-20, 0, 0] } },
    { t: THROUGH, p: { LeftUpLeg: [-8, 0, 9], LeftLeg: [22, 0, 0], LeftFoot: [36, 0, 0], RightUpLeg: [-20, 0, -8], RightLeg: [46, 0, 0], RightFoot: [30, 0, 0], LeftArm: [-14, 0, 2], LeftForeArm: [0, -34, 0], RightArm: [6, 0, 34], RightForeArm: [0, 52, 0], Spine: [0, 0, 10], Spine1: [-2, 0, 7], Spine2: [0, 0, 4], Neck: [-14, 0, 0], Head: [-16, 0, 0] } },
    { t: DOWN, p: { LeftUpLeg: [-16, 0, 10], LeftLeg: [20, 0, 0], LeftFoot: [26, 0, 0], RightUpLeg: [-26, 0, -6], RightLeg: [40, 0, 0], RightFoot: [22, 0, 0], LeftArm: [-10, 0, -14], LeftForeArm: [0, -30, 0], RightArm: [4, 0, 44], RightForeArm: [0, 40, 0], Spine: [8, 0, 10], Spine1: [2, 0, 5] } },
    { t: TAKEN_UP, p: { LeftUpLeg: [-54, 0, 12], LeftLeg: [78, 0, 0], LeftFoot: [-22, 0, 0], RightUpLeg: [-48, 0, -4], RightLeg: [74, 0, 0], RightFoot: [-20, 0, 0], LeftArm: [-16, 0, -28], LeftForeArm: [0, -30, 0], RightArm: [-20, 0, 40], RightForeArm: [0, 30, 0], Spine: [24, 0, 9], Spine1: [5, 0, 4], Head: [-8, 0, 0] } },
    { t: ON, p: { ...both({}, { thigh: -18, knee: 30, ankle: -10 }), ...arms({ swing: -6, raised: 14, elbow: 26 }), ...trunk([8, 0, 0]) } },
  ] },
  // what his neck and shoulders do on top of that: off the side of his forehead to his left, or down on to the grass
  headerGlance: { dur: 1, contact: STRIKES, mask: 'upper', keys: [
    { t: READY, p: { ...trunk([0, 0, 0]) } },
    { t: BENT, p: { Spine: [-6, -16, 8], Spine1: [-6, -12, 6], Spine2: [-4, -6, 4], Neck: [-6, -14, 6], Head: [-8, -18, 6], ...arms({ swing: -20, raised: 74, elbow: 64 }) } },
    { t: STRIKES, p: { Spine: [2, 12, -6], Spine1: [2, 10, -6], Spine2: [2, 6, -4], Neck: [2, 18, -8], Head: [0, 24, -8], LeftArm: [18, 0, -14], LeftForeArm: [0, -66, 0], RightArm: [-24, 0, 14], RightForeArm: [0, 62, 0] } },
    { t: THROUGH, p: { Spine: [6, 18, -8], Spine1: [4, 14, -6], Spine2: [2, 8, -4], Neck: [4, 22, -8], Head: [2, 28, -8], LeftArm: [20, 0, -20], LeftForeArm: [0, -52, 0], RightArm: [-26, 0, 22], RightForeArm: [0, 50, 0] } },
    { t: ON, p: { ...trunk([6, 0, 0]) } },
  ] },
  headerDown: { dur: 1, contact: STRIKES, mask: 'upper', keys: [
    { t: READY, p: { ...trunk([0, 0, 0]) } },
    { t: BENT, p: { ...trunk([-14, -12, -9], { neck: -10, head: -12 }), ...arms({ swing: -34, raised: 78, elbow: 74 }) } },
    { t: STRIKES, p: { ...trunk([6, 6, 5], { neck: 10, head: 10 }), ...arms({ swing: 30, raised: 48, elbow: 70 }) } },
    { t: THROUGH, p: { ...trunk([27, 14, 8], { neck: 16, head: 14 }), ...arms({ swing: 34, raised: 40, elbow: 54 }) } },
    { t: ON, p: { ...trunk([8, 0, 0]) } },
  ] },
};
