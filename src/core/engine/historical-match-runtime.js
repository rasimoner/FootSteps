// The shipped game has no historical engine. Compatibility fixtures explicitly supply one.
export let historicalMatchRuntime = null;

export function installHistoricalMatchRuntime(runtime) {
  historicalMatchRuntime = runtime;
}

export function unavailableHistoricalMatch(career) {
  return !historicalMatchRuntime && !!career?.activeMatchV71 && !career.activeMatchV71.experimental;
}
