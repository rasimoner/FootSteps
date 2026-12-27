const { execFile } = require('node:child_process');
const os = require('node:os');
const { promisify } = require('node:util');

const run = promisify(execFile), LARGEST_OUTPUT = 1e9;

/* Hands every job to a process of its own, as many at a time as the machine has cores, and gathers what each writes out as JSON. The
   script reads its job from the first argument. */
async function measureInProcesses(script, jobs) {
  const waiting = jobs.map((job, index) => ({ job, index })), results = [];
  const worker = async () => {
    while (waiting.length > 0) {
      const { job, index } = waiting.shift();
      const { stdout } = await run(process.execPath, [...process.execArgv, script, JSON.stringify(job)], { maxBuffer: LARGEST_OUTPUT });
      results[index] = JSON.parse(stdout);
    }
  };
  await Promise.all(Array.from({ length: os.availableParallelism() }, worker));
  return results;
}

module.exports = { measureInProcesses };
