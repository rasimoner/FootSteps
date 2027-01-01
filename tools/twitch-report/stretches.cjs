// The stretches the drawing was tuned on, and others that only say whether it holds for them too.
const SECONDS = 30;
const STRETCHES = {
  tuned: [{ mode: 'manager', seed: 3, skipSeconds: 10 }, { mode: 'player', seed: 3, skipSeconds: 20 }, { mode: 'player', seed: 12, skipSeconds: 20 }],
  held: [{ mode: 'manager', seed: 1, skipSeconds: 20 }, { mode: 'manager', seed: 7, skipSeconds: 30 }, { mode: 'manager', seed: 14, skipSeconds: 60 },
    { mode: 'player', seed: 5, skipSeconds: 20 }, { mode: 'player', seed: 8, skipSeconds: 40 }, { mode: 'player', seed: 21, skipSeconds: 25 }],
};

module.exports = { STRETCHES, SECONDS };
