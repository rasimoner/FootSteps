/* A man who throws himself at a ball: a header with a dive, and a volley that he strikes lying sideways in the air. Both have the same moments: he makes
   ready, he is lowest, he leaves the ground, he strikes, he touches the grass again (with a hand), he lies on it, he pushes himself up, he kneels, he is
   on his feet. scene-acrobatics.js says when each of them is. Angles as in actions.js. */
export const ACROBATIC_MOMENTS = [0, 0.12, 0.24, 0.42, 0.54, 0.64, 0.78, 0.9, 1];

const [READY, LOWEST, OFF, STRIKES, TOUCHES, LIES, PUSHES, KNEELS, UP] = ACROBATIC_MOMENTS, DRAWS_UP = (PUSHES + KNEELS) / 2; // his foot comes forward under him
const ON_HIS_FEET = { t: UP, p: { Spine: [7, 0, 0], LeftLeg: [18, 0, 0], RightLeg: [20, 0, 0] } };

// After an overhead kick: his hands are down, he lies on his back, he sits, he draws a foot under him, he kneels, he rises, he is on his feet.
export const OVERHEAD_FALL_MOMENTS = [0, 0.22, 0.31, 0.42, 0.57, 0.72, 0.82, 0.91, 1];
const [FALLS, HANDS_DOWN, ON_HIS_BACK, STILL_LIES, SITS, TUCKS, ON_A_KNEE, RISES] = OVERHEAD_FALL_MOMENTS;

/* How far his whole body is over at each of those moments, in degrees: first forwards, then to his left. */
export const ACROBATIC_TILTS = {
  divingHeader: [[14, 0], [44, 0], [50, 0], [70, 0], [92, 0], [90, 0], [34, 0], [6, 0], [0, 0]],
  overheadFall: [[-100, 0], [-94, 0], [-88, 0], [-86, 0], [-18, 0], [-8, 0], [0, 0], [0, 0], [0, 0]],
  scissorVolley: [[0, 3], [0, 10], [-6, 28], [-12, 66], [-6, 78], [0, 80], [10, 38], [6, 8], [0, 0]],
};

export const ACROBATIC_ACTIONS = {
  // off his left foot, stretched out behind his forehead; his hands are down first, then his chest
  divingHeader: { dur: 1, contact: STRIKES, mask: 'all', keys: [
    { t: READY, p: { Spine: [12, 0, 0], Head: [-10, 0, 0], LeftUpLeg: [-34, 0, 3], LeftLeg: [36, 0, 0], LeftFoot: [-4, 0, 0], RightUpLeg: [14, 0, -3], RightLeg: [50, 0, 0], RightFoot: [16, 0, 0], LeftArm: [10, 0, -60], RightArm: [-14, 0, 60], LeftForeArm: [0, -50, 0], RightForeArm: [0, 50, 0] } },
    { t: LOWEST, p: { Spine: [18, 0, 0], Neck: [-10, 0, 0], Head: [-20, 0, 0], LeftUpLeg: [-74, 0, 3], LeftLeg: [84, 0, 0], LeftFoot: [-24, 0, 0], RightUpLeg: [-10, 0, -4], RightLeg: [78, 0, 0], RightFoot: [14, 0, 0], LeftArm: [30, 0, -56], RightArm: [30, 0, 56], LeftForeArm: [0, -44, 0], RightForeArm: [0, 44, 0] } },
    { t: OFF, p: { Spine: [6, 0, 0], Neck: [-16, 0, 0], Head: [-22, 0, 0], LeftUpLeg: [6, 0, 3], LeftLeg: [10, 0, 0], LeftFoot: [44, 0, 0], RightUpLeg: [-26, 0, -4], RightLeg: [72, 0, 0], RightFoot: [26, 0, 0], LeftArm: [-62, 0, -44], RightArm: [-62, 0, 44], LeftForeArm: [0, -44, 0], RightForeArm: [0, 44, 0] } },
    { t: STRIKES, p: { Spine: [-6, 0, 0], Spine1: [-5, 0, 0], Spine2: [-4, 0, 0], Neck: [-18, 0, 0], Head: [-22, 0, 0], LeftUpLeg: [14, 0, 6], LeftLeg: [22, 0, 0], LeftFoot: [48, 0, 0], RightUpLeg: [6, 0, -7], RightLeg: [44, 0, 0], RightFoot: [46, 0, 0], LeftArm: [-34, 0, -22], RightArm: [-34, 0, 22], LeftForeArm: [0, -72, 0], RightForeArm: [0, 72, 0] } },
    { t: TOUCHES, p: { Spine: [-10, 0, 0], Spine1: [-7, 0, 0], Spine2: [-5, 0, 0], Neck: [-20, 0, 0], Head: [-24, 0, 0], LeftUpLeg: [16, 0, 8], LeftLeg: [34, 0, 0], LeftFoot: [48, 0, 0], RightUpLeg: [12, 0, -9], RightLeg: [50, 0, 0], RightFoot: [46, 0, 0], LeftArm: [-88, 0, -54], RightArm: [-88, 0, 54], LeftForeArm: [0, -26, 0], RightForeArm: [0, 26, 0] } },
    { t: LIES, p: { Spine: [-6, 0, 0], Spine1: [-5, 0, 0], Spine2: [-3, 0, 0], Neck: [-16, 0, 0], Head: [-22, 0, 0], LeftUpLeg: [4, 0, 9], LeftLeg: [12, 0, 0], LeftFoot: [50, 0, 0], RightUpLeg: [2, 0, -10], RightLeg: [22, 0, 0], RightFoot: [50, 0, 0], LeftArm: [-44, 0, -36], RightArm: [-44, 0, 36], LeftForeArm: [0, -104, 0], RightForeArm: [0, 104, 0] } },
    { t: PUSHES, p: { Spine: [40, 0, 0], Spine1: [10, 0, 0], Head: [-22, 0, 0], LeftUpLeg: [-18, 0, 9], LeftLeg: [88, 0, 0], LeftFoot: [30, 0, 0], RightUpLeg: [-58, 0, -9], RightLeg: [118, 0, 0], RightFoot: [10, 0, 0], LeftArm: [-66, 0, -66], RightArm: [-66, 0, 68], LeftForeArm: [0, -12, 0], RightForeArm: [0, 12, 0] } },
    { t: DRAWS_UP, p: { Spine: [36, 0, 0], Spine1: [4, 0, 0], Head: [-16, 0, 0], RightUpLeg: [-88, 0, -9], RightLeg: [124, 0, 0], RightFoot: [-22, 0, 0], LeftUpLeg: [-12, 0, 7], LeftLeg: [94, 0, 0], LeftFoot: [24, 0, 0], LeftArm: [-46, 0, -66], RightArm: [-54, 0, 66], LeftForeArm: [0, -8, 0], RightForeArm: [0, 28, 0] } },
    { t: KNEELS, p: { Spine: [32, 0, 0], Head: [-12, 0, 0], RightUpLeg: [-96, 0, -9], RightLeg: [98, 0, 0], RightFoot: [-3, 0, 0], LeftUpLeg: [-6, 0, 6], LeftLeg: [98, 0, 0], LeftFoot: [18, 0, 0], LeftArm: [-30, 0, -66], RightArm: [-44, 0, 64], RightForeArm: [0, 44, 0] } },
    ON_HIS_FEET,
  ] },
  // down on his hands, his shoulders and his back with his chin on his chest, then up over one knee
  overheadFall: { dur: 1, contact: 0, mask: 'all', keys: [
    { t: FALLS, p: { Spine: [6, 0, 0], Neck: [12, 0, 0], Head: [18, 0, 0], RightUpLeg: [-70, 0, -4], RightLeg: [20, 0, 0], RightFoot: [30, 0, 0], LeftUpLeg: [-20, 0, 6], LeftLeg: [66, 0, 0], LeftFoot: [24, 0, 0], LeftArm: [30, 0, -10], RightArm: [30, 0, 10], LeftForeArm: [0, -24, 0], RightForeArm: [0, 24, 0] } },
    { t: HANDS_DOWN, p: { Spine: [10, 0, 0], Spine1: [4, 0, 0], Neck: [16, 0, 0], Head: [22, 0, 0], RightUpLeg: [-72, 0, -6], RightLeg: [52, 0, 0], RightFoot: [20, 0, 0], LeftUpLeg: [-44, 0, 8], LeftLeg: [74, 0, 0], LeftFoot: [14, 0, 0], LeftArm: [66, 0, -30], RightArm: [66, 0, 30], LeftForeArm: [0, -20, 0], RightForeArm: [0, 20, 0] } },
    { t: ON_HIS_BACK, p: { Spine: [8, 0, 0], Spine1: [4, 0, 0], Neck: [16, 0, 0], Head: [22, 0, 0], RightUpLeg: [-56, 0, -8], RightLeg: [102, 0, 0], RightFoot: [4, 0, 0], LeftUpLeg: [-48, 0, 9], LeftLeg: [98, 0, 0], LeftFoot: [4, 0, 0], LeftArm: [26, 0, -34], RightArm: [26, 0, 34], LeftForeArm: [0, -22, 0], RightForeArm: [0, 22, 0] } },
    { t: STILL_LIES, p: { Spine: [6, 0, 0], Spine1: [2, 0, 0], Neck: [12, 0, 0], Head: [16, 0, 0], RightUpLeg: [-50, 0, -8], RightLeg: [98, 0, 0], RightFoot: [2, 0, 0], LeftUpLeg: [-44, 0, 9], LeftLeg: [94, 0, 0], LeftFoot: [2, 0, 0], LeftArm: [22, 0, -40], RightArm: [22, 0, 40], LeftForeArm: [0, -26, 0], RightForeArm: [0, 26, 0] } },
    { t: SITS, p: { Spine: [14, 0, 0], Spine1: [4, 0, 0], Head: [12, 0, 0], RightUpLeg: [-100, 0, -12], RightLeg: [82, 0, 0], RightFoot: [6, 0, 0], LeftUpLeg: [-104, 0, 13], LeftLeg: [90, 0, 0], LeftFoot: [6, 0, 0], LeftArm: [46, 0, -58], RightArm: [46, 0, 58], LeftForeArm: [0, -12, 0], RightForeArm: [0, 12, 0] } },
    { t: TUCKS, p: { Spine: [34, 0, 0], LeftUpLeg: [-108, 0, 13], LeftLeg: [114, 0, 0], LeftFoot: [-6, 0, 0], RightUpLeg: [-72, 0, -18], RightLeg: [118, 0, 0], RightFoot: [0, 0, 0], LeftArm: [16, 0, -58], RightArm: [28, 0, 56] } },
    { t: ON_A_KNEE, p: { Spine: [38, 0, 0], Head: [-10, 0, 0], LeftUpLeg: [-100, 0, 9], LeftLeg: [100, 0, 0], LeftFoot: [-3, 0, 0], RightUpLeg: [-8, 0, -8], RightLeg: [104, 0, 0], RightFoot: [16, 0, 0], LeftArm: [-42, 0, -62], RightArm: [-20, 0, 64] } },
    { t: RISES, p: { Spine: [24, 0, 0], LeftUpLeg: [-56, 0, 6], LeftLeg: [68, 0, 0], LeftFoot: [-10, 0, 0], RightUpLeg: [-12, 0, -4], RightLeg: [60, 0, 0], RightFoot: [4, 0, 0], LeftArm: [-20, 0, -64], RightArm: [-16, 0, 64] } },
    ON_HIS_FEET,
  ] },
  // off his left foot, over on to his left side with his right leg going through the ball; his left hand is down first, then his hip
  scissorVolley: { dur: 1, contact: STRIKES, mask: 'all', keys: [
    { t: READY, p: { Spine: [8, 0, 0], LeftUpLeg: [-24, 0, 6], LeftLeg: [36, 0, 0], LeftFoot: [-10, 0, 0], RightUpLeg: [6, 0, -8], RightLeg: [30, 0, 0], RightFoot: [8, 0, 0], LeftArm: [-10, 0, -44], RightArm: [6, 0, 40], LeftForeArm: [0, -34, 0], RightForeArm: [0, 34, 0] } },
    { t: LOWEST, p: { Spine: [14, 8, 4], LeftUpLeg: [-48, 0, 6], LeftLeg: [70, 0, 0], LeftFoot: [-22, 0, 0], RightUpLeg: [2, 0, -12], RightLeg: [58, 0, 0], RightFoot: [16, 0, 0], LeftArm: [-22, 0, -26], RightArm: [20, 0, 26], LeftForeArm: [0, -38, 0], RightForeArm: [0, 38, 0] } },
    { t: OFF, p: { Spine: [2, 10, 8], Spine1: [0, 6, 4], Head: [-4, -10, 6], LeftUpLeg: [-6, 0, 4], LeftLeg: [12, 0, 0], LeftFoot: [42, 0, 0], RightUpLeg: [14, 0, -16], RightLeg: [92, 0, 0], RightFoot: [30, 0, 0], LeftArm: [-16, 0, 4], RightArm: [28, 0, 2], LeftForeArm: [0, -30, 0], RightForeArm: [0, 30, 0] } },
    { t: STRIKES, p: { Spine: [8, -8, 12], Spine1: [6, -6, 8], Spine2: [2, -4, 4], Neck: [2, 0, 8], Head: [4, 0, 8], LeftUpLeg: [10, 0, 8], LeftLeg: [58, 0, 0], LeftFoot: [36, 0, 0], RightUpLeg: [-84, 0, -6], RightLeg: [12, 0, 0], RightFoot: [34, 0, 0], LeftArm: [16, 0, -4], RightArm: [46, 0, 18], LeftForeArm: [0, -24, 0], RightForeArm: [0, 40, 0] } },
    { t: TOUCHES, p: { Spine: [10, -10, 14], Spine1: [6, -6, 8], Neck: [0, 0, 8], Head: [0, 0, 10], LeftUpLeg: [-16, 0, 4], LeftLeg: [62, 0, 0], LeftFoot: [30, 0, 0], RightUpLeg: [-88, 0, 12], RightLeg: [34, 0, 0], RightFoot: [30, 0, 0], LeftArm: [4, 0, -2], RightArm: [-14, 0, 30], LeftForeArm: [0, -18, 0], RightForeArm: [0, 46, 0] } },
    { t: LIES, p: { Spine: [14, 0, 14], Spine1: [6, 0, 8], Neck: [0, 0, 8], Head: [0, 0, 10], LeftUpLeg: [-36, 0, 2], LeftLeg: [70, 0, 0], LeftFoot: [20, 0, 0], RightUpLeg: [-58, 0, 4], RightLeg: [66, 0, 0], RightFoot: [20, 0, 0], LeftArm: [-34, 0, -14], RightArm: [-46, 0, 46], LeftForeArm: [0, -64, 0], RightForeArm: [0, 40, 0] } },
    { t: PUSHES, p: { Spine: [40, 0, 4], Spine1: [8, 0, 2], Head: [-13, 0, 7], LeftUpLeg: [-14, 0, 22], LeftLeg: [120, 0, 0], LeftFoot: [10, 0, 0], RightUpLeg: [-34, 0, -19], RightLeg: [118, 0, 0], RightFoot: [6, 0, 0], LeftArm: [6, 0, -50], RightArm: [-40, 0, 50], LeftForeArm: [0, -24, 0], RightForeArm: [0, 29, 0] } },
    { t: KNEELS, p: { Spine: [32, 0, 0], Head: [-10, 0, 0], RightUpLeg: [-94, 0, -9], RightLeg: [98, 0, 0], RightFoot: [-4, 0, 0], LeftUpLeg: [-8, 0, 8], LeftLeg: [100, 0, 0], LeftFoot: [16, 0, 0], LeftArm: [-20, 0, -58], RightArm: [-40, 0, 62] } },
    ON_HIS_FEET,
  ] },
};
