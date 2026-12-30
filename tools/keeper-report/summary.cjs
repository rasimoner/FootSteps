const PERCENT = 100, BLOCKED_VIEW = 1, BENT_METRES = 2.5;
const DISTANCES = { all: () => true, '0-12 m': ({ metres }) => metres < 12, '12-18 m': ({ metres }) => metres >= 12 && metres < 18, '18 m +': ({ metres }) => metres >= 18 };
const READING = { 'sees it': ({ hidden, bent }) => hidden < BLOCKED_VIEW && bent < BENT_METRES, 'men in the way': ({ hidden }) => hidden >= BLOCKED_VIEW, 'it bends': ({ bent }) => bent >= BENT_METRES, 'goes early, right': ({ early }) => early === 'right', 'goes early, wrong': ({ early }) => early === 'wrong' };

const rounded = (value, digits = 1) => Number(value.toFixed(digits));
const share = (items, holds) => items.length ? rounded(PERCENT * items.filter(holds).length / items.length) : null;
const mean = values => values.length ? rounded(values.reduce((sum, value) => sum + value, 0) / values.length) : null;

const counted = (items, key) => Object.fromEntries(Object.entries(Object.groupBy(items, item => item[key])).map(([name, group]) => [name, { times: group.length, '%': share(items, item => item[key] === name) }]));

// Goals of the shots that would have gone in or been touched; who misses the goal says nothing about the keeper.
function shotRow(shots) {
  const xG = shots.reduce((sum, shot) => sum + shot.xG, 0), goals = shots.filter(({ outcome }) => outcome === 'goal').length, reached = shots.filter(({ outcome }) => ['goal', 'save'].includes(outcome));
  return { shots: shots.length, xG: rounded(xG), goals, 'goals / xG %': xG ? rounded(PERCENT * goals / xG) : null, 'goal of those at the goal %': share(reached, ({ outcome }) => outcome === 'goal') };
}

function duelRow(duels) {
  const shots = duels.filter(({ shot }) => shot);
  return { duels: duels.length, 'goal %': share(duels, ({ end }) => end === 'goal'), 'saved %': share(duels, ({ end }) => end === 'saved'), 'taken by the keeper %': share(duels, ({ end }) => end === 'taken by the keeper'),
    'throws himself at the ball %': share(duels, ({ threw }) => threw), 'turns back on the way %': share(duels, ({ turns }) => turns > 0), 'metres out at the shot': mean(shots.map(({ shot }) => shot.out)), 'goal of the shots %': share(shots, ({ end }) => end === 'goal') };
}

function deliveryRow(deliveries) {
  return { times: deliveries.length, 'seconds held': mean(deliveries.flatMap(({ heldSeconds }) => heldSeconds ?? [])), 'arrives %': share(deliveries, ({ arrives }) => arrives), 'a shot follows %': share(deliveries, ({ shot }) => shot) };
}

const rowsOf = (items, groups, row) => Object.fromEntries(Object.entries(groups).map(([name, holds]) => [name, row(items.filter(holds))]));

function summarizeKeepers({ crosses, deliveries, shots, duels }) {
  return { 'one against one': { all: duelRow(duels) }, 'crosses end with': counted(crosses, 'end'), shots: rowsOf(shots, DISTANCES, shotRow), 'how he sees them': rowsOf(shots, READING, shotRow),
    'what he sends out': rowsOf(deliveries, { all: () => true, quick: ({ heldSeconds }) => heldSeconds != null && heldSeconds < 3, 'not quick': ({ heldSeconds }) => !(heldSeconds < 3), throws: ({ kind }) => kind === 'throw', kicks: ({ kind }) => kind === 'punt' }, deliveryRow) };
}

module.exports = { summarizeKeepers };
