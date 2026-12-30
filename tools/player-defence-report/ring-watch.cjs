const { mayTackle } = require('./opening.cjs');

// Up to 0.48.1 the ring lit up with the second step of an opening; since then the match says when.
const LIT_FROM_STEP = 2, TRUE_WITHIN_STEPS = 3;

/* The ring round the ball as the player sees it, step for step, for the man in his hand: how long each opening lasts and how long before it the ring lit up (`openings`), and
   for each time it lit up whether an opening came of it (`rings`). One that nothing can be said of, because he put his foot in or another man took over, is left out. */
function watchRing(api) {
  const openings = [], rings = [];
  let manId = null, openSteps = 0, litSteps = 0, waited = null;
  const settle = isTrue => { if (waited != null && isTrue != null) rings.push(isTrue); waited = null; };
  function awaitOpening({ isOpen, isFree }) {
    if (waited == null) return;
    if (isOpen) settle(true);
    else if (!isFree) settle(null);
    else if (++waited > TRUE_WITHIN_STEPS) settle(false);
  }
  return { openings, rings, look(simulation, man) {
    if (man.id !== manId) { settle(null); openSteps = litSteps = 0; }
    manId = man.id;
    const isFree = mayTackle(simulation, man), isOpen = isFree && api.tackleMoment(simulation, man) === 'open';
    openSteps = isOpen ? openSteps + 1 : 0;
    const isLit = api.showsOpening ? api.showsOpening(simulation, man.id) : openSteps >= LIT_FROM_STEP, lightsUp = isLit && !litSteps;
    if (openSteps === 1) openings.push({ steps: 0, toldSteps: litSteps });
    if (isOpen) openings.at(-1).steps++;
    if (lightsUp) waited = 0;
    awaitOpening({ isOpen, isFree });
    litSteps = isLit ? litSteps + 1 : 0;
    return { isOpen, lightsUp };
  } };
}

module.exports = { watchRing };
