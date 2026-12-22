// Only the historical test harness imports this module; no production entry does.
import * as clock from './legacy-live-clock.js';
import * as career from './legacy-career-match.js';
import * as events from '../presentation/legacy-match-events.js';
import { paintLegacyPitch } from './pitch-v73.js';
import { installHistoricalMatchRuntime } from './historical-match-runtime.js';

installHistoricalMatchRuntime({clock, career, events, paintLegacyPitch});
