// A partially played historical match cannot be converted without double-counting career effects.
export function unavailableHistoricalMatch(career) {
  return !!career?.activeMatchV71 && !career.activeMatchV71.experimental;
}
