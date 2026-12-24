/* Where each formation slot stands on the lineup pitch, in percent of its width and height (refactor E1).
   No imports: ready whichever module of the manager's import cycle (app ↔ season-end) runs first. */
export const SLOT_POS={GK:[50,90],LB:[15,72],LCB:[38,73],RCB:[62,73],RB:[85,72],LCM:[40,54],RCM:[60,54],LW:[16,31],RW:[84,31],CAM:[50,36],ST:[50,13]};
const sameSpot = 3; // percent that two places may lie apart and still be the same one

// the slots nobody stands in, in the order they are filled
export function openSlots(places) {
  const isTaken = ([x, y]) => places.some(([left, top]) => Math.abs(left - x) < sameSpot && Math.abs(top - y) < sameSpot);
  return Object.keys(SLOT_POS).filter(slot => !isTaken(SLOT_POS[slot]));
}
