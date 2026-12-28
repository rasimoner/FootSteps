/* The passes of one first half as JSON: the part of the pass report that has a process of its own. */
const { passFromMatch } = require('./pointed-passes.cjs');

passFromMatch(JSON.parse(process.argv[2])).then(passes => process.stdout.write(JSON.stringify(passes)));
