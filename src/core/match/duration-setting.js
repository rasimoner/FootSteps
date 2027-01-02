import MATCH_DURATION_DATA from '../../data/match-duration.json';

export function validMatchDurationMinutes(value) {
  return MATCH_DURATION_DATA.minutes.includes(value);
}

export function normalizeMatchDurationMinutes(value) {
  return validMatchDurationMinutes(value) ? value : MATCH_DURATION_DATA.defaultMinutes;
}

// How fast the match really goes with that speed button pressed: the buttons say what they are called, not what they do.
export const playbackRateOf = button => MATCH_DURATION_DATA.playbackRates[button];

// How many real minutes a match of that length takes with that speed button pressed.
export const minutesAtSpeed = (minutes, button) => minutes * MATCH_DURATION_DATA.normalPlaybackRate / playbackRateOf(button);

export function matchDurationSeconds(minutes) {
  return normalizeMatchDurationMinutes(minutes) * MATCH_DURATION_DATA.secondsPerMinute;
}
