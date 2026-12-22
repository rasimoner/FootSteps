/* The career scene loads independently; the historical renderer is not shipped. */
import { fallbackSimulationView } from '../../core/presentation/sim/view-status.js';

import('../../core/presentation/sim/career-scene.js').catch(fallbackSimulationView);
