// What a keeper does with his body while he waits and when the ball is dead. The keys are those of ACTIONS (actions.js).
export const KEEPER_ACTIONS = {
  // He makes himself as big as he can: low and wide on his feet, both arms out and his palms to the ball.
  keeperSpread: { loop: true, mask: 'all', keys: [{ t: 0, p: { LeftUpLeg: [-46, 0, 26], RightUpLeg: [-46, 0, -26], LeftLeg: [72, 0, 0], RightLeg: [72, 0, 0],
    LeftFoot: [-24, 0, -10], RightFoot: [-24, 0, 10], Spine: [26, 0, 0], Head: [-18, 0, 0], LeftArm: [-30, 0, -34], RightArm: [-30, 0, 34], LeftForeArm: [0, -16, 0], RightForeArm: [0, 16, 0] } }] },
  // a save to be proud of: a fist from the shoulder, twice
  keeperFist: {
    dur: 1.1, mask: 'upper',
    keys: [
      { t: 0, p: {} },
      { t: 0.25, p: { RightArm: [-60, 0, 58], RightForeArm: [0, 118, 0], LeftArm: [-12, 0, -62], LeftForeArm: [0, -40, 0], Spine: [10, 6, 0], Head: [-8, 0, 0] } },
      { t: 0.45, p: { RightArm: [-24, 0, 66], RightForeArm: [0, 104, 0], LeftArm: [-8, 0, -64], LeftForeArm: [0, -44, 0], Spine: [18, -4, 0], Head: [-12, 0, 0] } },
      { t: 0.62, p: { RightArm: [-58, 0, 58], RightForeArm: [0, 116, 0], LeftArm: [-12, 0, -62], LeftForeArm: [0, -40, 0], Spine: [10, 6, 0], Head: [-8, 0, 0] } },
      { t: 0.8, p: { RightArm: [-26, 0, 66], RightForeArm: [0, 100, 0], LeftArm: [-8, 0, -64], LeftForeArm: [0, -44, 0], Spine: [16, -2, 0], Head: [-10, 0, 0] } },
      { t: 1, p: {} },
    ],
  },
  // he sends his men to where he wants them: an arm out to one side, then to the other
  keeperOrders: {
    dur: 2.4, mask: 'upper',
    keys: [
      { t: 0, p: {} },
      { t: 0.14, p: { LeftArm: [-34, 0, -4], LeftForeArm: [0, -8, 0], RightArm: [-14, 0, 62], RightForeArm: [0, 34, 0], Spine: [2, 16, 0], Head: [-4, 34, 0] } },
      { t: 0.42, p: { LeftArm: [-40, 0, -8], LeftForeArm: [0, -26, 0], RightArm: [-14, 0, 62], RightForeArm: [0, 34, 0], Spine: [2, 16, 0], Head: [-4, 34, 0] } },
      { t: 0.62, p: { RightArm: [-34, 0, 4], RightForeArm: [0, 8, 0], LeftArm: [-14, 0, -62], LeftForeArm: [0, -34, 0], Spine: [2, -16, 0], Head: [-4, -34, 0] } },
      { t: 0.86, p: { RightArm: [-40, 0, 8], RightForeArm: [0, 26, 0], LeftArm: [-14, 0, -62], LeftForeArm: [0, -34, 0], Spine: [2, -16, 0], Head: [-4, -34, 0] } },
      { t: 1, p: {} },
    ],
  },
};
