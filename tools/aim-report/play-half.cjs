/* The aimed shots of one first half as JSON: the part of the aim report that has a process of its own. */
const { shootFromMatch } = require('./aimed-shots.cjs');

process.stdout.write(JSON.stringify(shootFromMatch(JSON.parse(process.argv[2]))));
