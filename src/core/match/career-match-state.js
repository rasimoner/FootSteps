import { R, newMatchSalt } from '../random.js';
import { M, S, setMatch } from '../state.js';
import { unavailableHistoricalMatch } from '../engine/historical-match-runtime.js';
import { ensureLiveState } from '../engine/live-match.js';
import { opponentLineup } from '../league/opponents-v731.js';
import { eventPoint } from './career-pitch-positions.js';
import { userSquad } from '../engine/user-team.js';
import { restoreSimulation } from '../sim/simulation-checkpoint.js';
import { createSimulationPlayback } from './continuous-playback.js';
import { unpackMatchSnapshot } from './match-storage.js';
import { refreshPlaybackFrame } from './playback-frames.js';
import { projectCareerEventStatistics } from './career-statistics.js';
import { syncCareerTeamOrders } from './career-input.js';

// V7.8: every match gets its own dice. A career made in the app carries a salt that is drawn anew at
// each kickoff, so a new career's first match (or a fixture replayed from an older save) is a new
// match, not a rerun. Without a salt (automated checks) the seed is the fixture's, as before.
// (the salt itself is drawn by newMatchSalt in random.js, outside the engine)
export function matchSeed() { return 8800 + S.fixture * 97 + (S.matchSalt || 0); }
export function kickoffSeed() { if (S.matchSalt != null) S.matchSalt = newMatchSalt(); return matchSeed(); }
export function restoreActiveMatch() {
  if (M || !S?.activeMatchV71 || unavailableHistoricalMatch(S)) return;
  setMatch(unpackMatchSnapshot(S.activeMatchV71));
  M.rand = R(M.rngState ?? matchSeed());
  if (M.experimental) restoreExperimentalCheckpoint();
  delete M.uiOverlay;
  ensureMatchState();
  ensureLiveState();
  if (M.experimental) {
    syncCareerTeamOrders(M.simulation, M);
    projectCareerEventStatistics(M, M.simulationPlayback.displaySeconds ?? M.simulation.time);
  }
}
function restoreExperimentalCheckpoint() {
  M.simulation = restoreSimulation(M.simulationCheckpoint);
  delete M.simulationCheckpoint;
  M.simulationPlayback ??= createSimulationPlayback(M.simulation);
  // Drawing frames are derived caches, including those saved before the 3D contract existed.
  refreshPlaybackFrame(M.simulationPlayback, M.simulation);
  M.simulationDisplayFrame = M.simulationPlayback.frame;
}
export function ensureMatchState() {
  if (!M) return;
  ensureMatchScoreState();
  ensureMatchPositionState();
  ensureCareerRosterState();
  ensureCareerPlanState();
  ensureCareerPlayerRows();
}

function ensureMatchScoreState() {
  M.activeTab ??= "pitch";
  M.events ??= [];
  M.stats ??= {};
  for (const key of ["xg", "corners", "fouls", "passes", "completedPasses", "bigChances", "yellow", "red", "possessionsWon", "tackles"]) M.stats[key] ??= [0, 0];
  // Old saves may include a delayed presentation score; the score is now M.hg/M.ag only.
  delete M.visualScore;
}

function ensureMatchPositionState() {
  M.secondHalf ??= M.min>45;
  M.dynamicPositions ??= {};
  M.oppLineup ??= opponentLineup(M.userHome?M.away:M.home);
  M.restart ??= {restartType:null,restartTeam:null,restartPosition:null,restartPhase:'LIVE'};
  M.ballState ??= {position:eventPoint(M.ballOwner,M.ballSide),ownerId:M.ballOwner??null,
    state:M.ballOwner==null?'LOOSE_BALL':'LIVE',target:null,travelType:'ground',travelDuration:0,height:0};
}

function ensureCareerRosterState() {
  M.playerStats ??= {};
  M.orderKeys ??= {};
  M.yellowByPlayer ??= {};
  M.sentOff ??= [];
  M.substitutions ??= [];
  M.tacticChanges ??= [];
  M.lifecycle ??= careerMatchLifecycle();
  M.requiredSubstitution ??= null;
  M.positionSuitability ??= {};
}

function careerMatchLifecycle() {
  if (M.finished) return 'FINISHED';
  if (M.reason === 'half') return 'HALF_TIME';
  if (M.pause) return 'PAUSED';
  return M.secondHalf ? 'RUNNING_SECOND_HALF' : 'RUNNING';
}

function ensureCareerPlanState() {
  M.teamInstructions ??= [...(S.plan.teamInstructions || [])];
  M.tempo ??= S.plan.tempo;
  M.line ??= S.plan.line;
  M.approach ??= S.plan.approach;
  M.passingStyle ??= S.plan.passingStyle;
  M.width ??= S.plan.width;
  M.matchRoles ??= {};
}

function ensureCareerPlayerRows() {
  for (const id of M.active) {
    const p = userSquad().find(x => x.id === id);
    if (!p) continue;
    M.playerStats[id] ??= { rating: 6.5, goals: 0, shots: 0, minutes: 0, saves: 0 };
    M.playerStats[id].touches ??= 0;
    for (const field of ["passesAttempted","passesCompleted","keyPasses","dribblesAttempted","dribbles","tacklesAttempted","tackles","runs","distanceKm"])
      M.playerStats[id][field] ??= 0;
    M.matchRoles[id] ??= roleAtSlot(p, M.matchPositions?.[id] || S.positions[id]);
  }
}
export function roleAtSlot(p, slot) {
  if (!slot) return p.pos.split("/")[0];
  const [x, y] = slot;
  if (y > 82) return "GK";
  if (y >= 63) return x < 26 ? "LB" : x > 74 ? "RB" : "CB";
  if (y >= 44) return "CM";
  if (x < 28) return "LW";
  if (x > 72) return "RW";
  return y < 25 ? "ST" : "CAM";
}
