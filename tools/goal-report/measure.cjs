/* Records the goals of one match, or shows those of one part of a folder and writes what they come to as JSON: the part of the goal report
   that has a process of its own. */
const { loadStrikeGame } = require('../strike-report/game-bundle.cjs');
const { judgeGoal } = require('./judge-goal.cjs');
const { keepGoals, listGoals, readGoal, recordGoals } = require('./record-goals.cjs');
const { showGoal } = require('./shown-goal.cjs');

const JOBS = {
  async record({ folder, mode, seed }) {
    const goals = recordGoals(await loadStrikeGame(), { mode, seed });
    keepGoals(folder, goals);
    return goals.length;
  },
  async show({ folder, part, parts, size }) {
    const judged = [];
    for (const file of listGoals(folder).filter((name, index) => index % parts === part)) judged.push({ file: file.split('/').at(-1), ...await judgeGoal(await showGoal(readGoal(file), { size })) });
    return judged;
  },
};

const { job, ...wanted } = JSON.parse(process.argv[2]);
JOBS[job](wanted).then(result => process.stdout.write(JSON.stringify(result)), error => { console.error(error); process.exitCode = 1; });
