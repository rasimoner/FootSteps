// The strikes the preview scenes are there for, and which way the thumb pushes the stick for them.
export const AT_REST = { x: 0, y: 0 }, LEFT = { x: -1, y: 0 }, RIGHT = { x: 1, y: 0 }, DOWN = { x: 0, y: 1 }, AT_HIM = { x: -0.74, y: -0.67 }, TO_THE_GOAL = { x: 0.77, y: -0.64 }, TO_THE_FAR_POST = { x: -0.2, y: -0.98 }, TO_THE_LEFT_POST = { x: 0.8, y: -0.6 };

/* `once`: tried upright alone, the scene itself is opened in both positions by the strike before it. `held`: the finger
   stays down that long, far beyond the full bar, and the ball goes all the same. `corner`: -1 is the corner to the
   shooter's left, 1 the one to his right, as the thumb sees them on the screen. `slide`: where the finger goes on the
   button before it is lifted, down is the placed shot. `to`: the team-mate the pass goes to, whom the bow at his feet, or the arrow at the edge of
   the picture, marks while the finger is down. */
export const STRIKES = [
  { scene: 'break-the-line', button: 'through', stick: AT_REST, technique: 'laces|inside|outside', type: 'pass', to: 12 },
  { scene: 'passing-triangle', button: 'pass', stick: RIGHT, technique: 'inside|outside', type: 'pass', to: 11 },
  { scene: 'passing-triangle', button: 'pass', stick: AT_REST, technique: 'inside|outside', type: 'pass', to: 11, once: true },
  { scene: 'through-ball', button: 'through', stick: AT_REST, technique: 'laces|inside|outside', type: 'pass', to: 12 },
  { scene: 'curled-shot', button: 'shoot', stick: TO_THE_LEFT_POST, technique: 'inside|outside', type: 'shot', style: 'placed', runs: true, corner: -1, slide: DOWN },
  { scene: 'choose-your-corner', button: 'shoot', stick: TO_THE_FAR_POST, technique: 'laces|inside|outside', type: 'shot', runs: true, corner: -1 },
  { scene: 'choose-your-corner', button: 'shoot', stick: TO_THE_GOAL, technique: 'laces|inside|outside', type: 'shot', runs: true, corner: 1 },
  { scene: 'shot', button: 'shoot', stick: RIGHT, technique: 'laces', type: 'shot', runs: true },
  { scene: 'shot', button: 'shoot', stick: RIGHT, technique: 'laces', type: 'shot', runs: true, held: 2400 },
  { scene: 'running-pass', button: 'pass', stick: RIGHT, technique: 'inside|outside', type: 'pass', runs: true },
  { scene: 'heel-pass', button: 'pass', stick: LEFT, technique: 'heel', type: 'pass' },
  { scene: 'heel-pass', button: 'pass', stick: DOWN, technique: 'inside', type: 'pass', once: true },
  { scene: 'heel-pass', button: 'pass', stick: RIGHT, technique: 'outside', type: 'pass', once: true },
  { scene: 'one-on-one', button: 'shoot', stick: TO_THE_GOAL, technique: 'laces|inside|outside', type: 'shot', runs: true },
  { scene: 'long-shot', button: 'shoot', stick: TO_THE_GOAL, technique: 'laces|inside|outside', type: 'shot', runs: true },
];
