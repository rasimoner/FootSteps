import { noSpin, rollingSpin } from './ball-spin.js';

// A ball that lies on the grass, and one that a foot or a body rolls along on it.
export const lyingStill = () => ({ velocity: { x: 0, y: 0 }, height: 0, verticalVelocity: 0, spin: noSpin() });
export const rollingAlong = ({ x, y }) => ({ velocity: { x, y }, height: 0, verticalVelocity: 0, spin: rollingSpin({ x, y }) });
