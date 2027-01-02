import SANTRA_DATA from '../../../data/santra.json';

// Up, right, down or left as 0 to 3, or nothing while the thumb has not gone far enough to mean it.
export function gestureDirection({ x, y }) {
  if (Math.max(Math.abs(x), Math.abs(y)) < SANTRA_DATA.derby.swipe) return undefined;
  return Math.abs(x) > Math.abs(y) ? (x > 0 ? 1 : 3) : (y > 0 ? 2 : 0);
}
