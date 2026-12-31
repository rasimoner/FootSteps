/* What happens in a few whole career matches, both teams together, as JSON: the part of the balance report that has a process of its
   own. */
const path = require('node:path');
const { playCurrentCareer } = require('../current-career-report/driver.cjs');
const { countedIn } = require('./counted.cjs');

const { first, count, view, tactics } = JSON.parse(process.argv[2]);
process.stdout.write(JSON.stringify(Array.from({ length: count }, (_, index) => {
  const { simulation } = playCurrentCareer({ fixture: first + index, seed: first + index, root: path.join(view, 'src'), userTactics: tactics });
  return countedIn(simulation);
})));
