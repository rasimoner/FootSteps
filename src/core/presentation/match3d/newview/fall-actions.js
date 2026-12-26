/* How a man goes down who has been pushed or hit on the legs, and how he gets up again. Angles as in actions.js; the drawn
   body is laid on the grass by whatever part of it is the lowest (scene-falls.js). */
export const FALL_ACTIONS = {
  // his right knee gives; he catches himself on it with a hand down, and is up again
  kneel: {
    dur: 0.95, mask: 'all',
    keys: [
      { t: 0, p: { Spine: [10, 0, 0], LeftLeg: [20, 0, 0], RightLeg: [22, 0, 0] } },
      { t: 0.16, p: { Spine: [27, 0, -4], LeftUpLeg: [-54, 0, 6], LeftLeg: [70, 0, 0], LeftFoot: [-12, 0, 0], RightUpLeg: [4, 0, -5], RightLeg: [66, 0, 0], RightFoot: [6, 0, 0],
        LeftArm: [-20, 0, -34], RightArm: [-34, 0, 40] } },
      { t: 0.36, p: { Spine: [38, 0, -7], Head: [-18, 0, 0], LeftUpLeg: [-100, 0, 9], LeftLeg: [100, 0, 0], LeftFoot: [-3, 0, 0], RightUpLeg: [-4, 0, -7], RightLeg: [101, 0, 0], RightFoot: [16, 0, 0],
        LeftArm: [-34, 0, -58], LeftForeArm: [0, -58, 0], RightArm: [-48, 0, 68], RightForeArm: [0, 12, 0] } },
      { t: 0.56, p: { Spine: [31, 0, -4], Head: [-14, 0, 0], LeftUpLeg: [-98, 0, 8], LeftLeg: [98, 0, 0], LeftFoot: [-3, 0, 0], RightUpLeg: [-4, 0, -6], RightLeg: [101, 0, 0], RightFoot: [16, 0, 0],
        LeftArm: [-38, 0, -62], LeftForeArm: [0, -54, 0], RightArm: [-30, 0, 66], RightForeArm: [0, 24, 0] } },
      { t: 0.8, p: { Spine: [22, 0, 0], LeftUpLeg: [-56, 0, 6], LeftLeg: [66, 0, 0], LeftFoot: [-10, 0, 0], RightUpLeg: [-10, 0, -4], RightLeg: [58, 0, 0], RightFoot: [4, 0, 0],
        LeftArm: [-18, 0, -62], RightArm: [-14, 0, 62] } },
      { t: 1, p: { Spine: [7, 0, 0], LeftLeg: [18, 0, 0], RightLeg: [20, 0, 0] } },
    ],
  },
  // thrown forwards: down onto his knees and his hands, his chest goes on to the grass, and he pushes himself up
  fallForward: {
    dur: 1.6, mask: 'all',
    keys: [
      { t: 0, p: { Spine: [10, 0, 0], LeftLeg: [18, 0, 0], RightLeg: [18, 0, 0] } },
      { t: 0.1, p: { Spine: [32, 0, 0], RightUpLeg: [-36, 0, -4], RightLeg: [52, 0, 0], LeftUpLeg: [18, 0, 5], LeftLeg: [42, 0, 0], LeftArm: [-52, 0, -52], RightArm: [-58, 0, 54] } },
      { t: 0.24, p: { Spine: [56, 0, 0], Spine1: [12, 0, 0], Head: [-24, 0, 0], LeftUpLeg: [-6, 0, 9], RightUpLeg: [-12, 0, -9], LeftLeg: [78, 0, 0], RightLeg: [82, 0, 0], LeftFoot: [30, 0, 0], RightFoot: [30, 0, 0],
        LeftArm: [-66, 0, -62], RightArm: [-68, 0, 64], LeftForeArm: [0, -14, 0], RightForeArm: [0, 14, 0] } },
      { t: 0.4, p: { Spine: [58, 0, 0], Spine1: [14, 0, 0], Head: [-40, 0, 0], LeftUpLeg: [26, 0, 12], RightUpLeg: [18, 0, -10], LeftLeg: [44, 0, 0], RightLeg: [52, 0, 0], LeftFoot: [44, 0, 0], RightFoot: [44, 0, 0],
        LeftArm: [-30, 0, -46], RightArm: [-34, 0, 48], LeftForeArm: [0, -92, 0], RightForeArm: [0, 88, 0] } },
      { t: 0.58, p: { Spine: [46, 0, 0], Spine1: [10, 0, 0], Head: [-20, 0, 0], LeftUpLeg: [-8, 0, 9], RightUpLeg: [-14, 0, -9], LeftLeg: [84, 0, 0], RightLeg: [88, 0, 0], LeftFoot: [24, 0, 0], RightFoot: [24, 0, 0],
        LeftArm: [-62, 0, -66], RightArm: [-62, 0, 68], LeftForeArm: [0, -12, 0], RightForeArm: [0, 12, 0] } },
      { t: 0.75, p: { Spine: [38, 0, 0], Head: [-10, 0, 0], RightUpLeg: [-100, 0, -9], RightLeg: [100, 0, 0], RightFoot: [-3, 0, 0], LeftUpLeg: [-4, 0, 6], LeftLeg: [101, 0, 0], LeftFoot: [16, 0, 0],
        LeftArm: [-40, 0, -66], RightArm: [-46, 0, 64], RightForeArm: [0, 44, 0] } },
      { t: 0.89, p: { Spine: [24, 0, 0], RightUpLeg: [-54, 0, -6], RightLeg: [66, 0, 0], RightFoot: [-10, 0, 0], LeftUpLeg: [-12, 0, 4], LeftLeg: [60, 0, 0], LeftFoot: [4, 0, 0], LeftArm: [-16, 0, -64], RightArm: [-20, 0, 64] } },
      { t: 1, p: { Spine: [7, 0, 0], LeftLeg: [18, 0, 0], RightLeg: [20, 0, 0] } },
    ],
  },
  // thrown backwards: he sits down on the grass, both hands behind him, and gets up over one knee
  fallBack: {
    dur: 1.6, mask: 'all',
    keys: [
      { t: 0, p: { Spine: [4, 0, 0], LeftLeg: [18, 0, 0], RightLeg: [18, 0, 0] } },
      { t: 0.1, p: { Spine: [-6, 0, 0], Head: [12, 0, 0], LeftUpLeg: [-34, 0, 8], RightUpLeg: [-20, 0, -8], LeftLeg: [50, 0, 0], RightLeg: [42, 0, 0], LeftArm: [-34, 0, -30], RightArm: [-40, 0, 32] } },
      { t: 0.26, p: { Spine: [10, 0, 0], Head: [16, 0, 0], LeftUpLeg: [-108, 0, 13], RightUpLeg: [-100, 0, -13], LeftLeg: [72, 0, 0], RightLeg: [60, 0, 0], LeftFoot: [-8, 0, 0], RightFoot: [-8, 0, 0],
        LeftArm: [44, 0, -56], RightArm: [44, 0, 56], LeftForeArm: [0, -10, 0], RightForeArm: [0, 10, 0] } },
      { t: 0.44, p: { Spine: [10, 0, 0], Head: [18, 0, 0], LeftUpLeg: [-112, 0, 15], RightUpLeg: [-104, 0, -14], LeftLeg: [70, 0, 0], RightLeg: [56, 0, 0], LeftFoot: [-10, 0, 0], RightFoot: [-10, 0, 0],
        LeftArm: [50, 0, -58], RightArm: [50, 0, 58], LeftForeArm: [0, -14, 0], RightForeArm: [0, 14, 0] } },
      { t: 0.6, p: { Spine: [34, 0, 0], LeftUpLeg: [-108, 0, 13], RightUpLeg: [-72, 0, -18], LeftLeg: [116, 0, 0], RightLeg: [118, 0, 0], LeftArm: [16, 0, -58], RightArm: [26, 0, 56] } },
      { t: 0.75, p: { Spine: [38, 0, 0], Head: [-10, 0, 0], LeftUpLeg: [-100, 0, 9], LeftLeg: [100, 0, 0], LeftFoot: [-3, 0, 0], RightUpLeg: [-6, 0, -8], RightLeg: [102, 0, 0], RightFoot: [16, 0, 0], LeftArm: [-42, 0, -62], RightArm: [-24, 0, 64] } },
      { t: 0.89, p: { Spine: [24, 0, 0], LeftUpLeg: [-56, 0, 6], LeftLeg: [68, 0, 0], LeftFoot: [-10, 0, 0], RightUpLeg: [-12, 0, -4], RightLeg: [60, 0, 0], RightFoot: [4, 0, 0], LeftArm: [-20, 0, -64], RightArm: [-16, 0, 64] } },
      { t: 1, p: { Spine: [7, 0, 0], LeftLeg: [18, 0, 0], RightLeg: [20, 0, 0] } },
    ],
  },
};
