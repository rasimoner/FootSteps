// Historical minute-model tactical multipliers; not a second set of V2 decisions.
import { M } from '../state.js';
import { clamp, finite, orderKey } from './match-support.js';
import { userOpponent, userSquad } from './user-team.js';

export function tacticalEffects() {
  const players = userSquad().filter(p => M.active.includes(p.id));
  const effect={control:1,attack:1,defence:1,fatigue:1,frequency:1,passing:0,passDistance:0};
  legacyMentalityPress(effect);
  legacyTempoEffect(effect);
  legacyLineApproach(effect);
  legacyPassingWidth(effect);
  legacyTeamOrderEffects(effect);
  for(const p of players) legacyIndividualEffect(effect,orderKey(p));
  legacyReadiness(effect,players);
  return effect;
}
function legacyMentalityPress(effect) {
  if (M.mentality === "Cesur") { effect.attack+= .09; effect.defence-= .07; effect.frequency+= .09; effect.passing-= .015; }
  if (M.mentality === "Temkinli") { effect.attack-= .08; effect.defence+= .07; effect.frequency-= .09; effect.passing+= .018; }
  if (M.press === "Yüksek") { effect.control+= .065; effect.fatigue+= .27; effect.defence-= .018; }
  if (M.press === "Düşük") { effect.control-= .025; effect.fatigue-= .12; effect.defence+= .02; }
}
function legacyTempoEffect(effect){
  if (M.tempo === "Yüksek") { effect.frequency+= .2; effect.fatigue+= .15; effect.passing-= .04; }
  if (M.tempo === "Düşük") { effect.frequency-= .15; effect.fatigue-= .08; effect.passing+= .04; }
}
function legacyLineApproach(effect) {
  if (M.line === "Önde") { effect.control+= .035; effect.defence-= userOpponent()[8] >= 78 ? .10 : .05; }
  if (M.line === "Geride") { effect.defence+= .05; effect.control-= .045; }
  if (M.approach === "Kanatlar") { effect.attack+= .025; effect.passing-= .015; }
  if (M.approach === "Merkez") { effect.control+= .025; effect.passing+= .02; }
  if (M.approach === "Kontra") { effect.attack+= userOpponent()[2] === "high" ? .08 : .02; effect.control-= .035; }
}
function legacyPassingWidth(effect) {
  if (M.passingStyle === "Kısa") { effect.control+= .025; effect.passing+= .025; effect.passDistance-= .28; effect.frequency-= .035; }
  if (M.passingStyle === "Direkt") { effect.attack+= .025; effect.passing-= .035; effect.passDistance+= .34; effect.frequency+= .04; }
  if (M.width === "Dar") { effect.control+= .018; effect.defence+= .012; effect.attack-= .008; }
  if (M.width === "Geniş") { effect.attack+= .018; effect.defence-= .012; effect.passing-= .008; }
}
function legacyTeamOrderEffects(effect){
  if (M.teamInstructions.includes("compact")) { effect.defence+= .035; effect.attack-= .02; }
  if (M.teamInstructions.includes("patience")) { effect.control+= .03; effect.passing+= .03; effect.frequency-= .1; }
  if (M.teamInstructions.includes("quick")) { effect.frequency+= .12; effect.passing-= .025; effect.fatigue+= .08; }
}
function legacyIndividualEffect(effect,order) {
    switch (order) {
      case "creator": effect.control+= .013; effect.passing+= .012; break;
      case "riskPass": effect.attack+= .02; effect.passing-= .012; break;
      case "free": effect.attack+= .018; effect.defence-= .008; break;
      case "press": effect.control+= .008; break;
      case "stay": effect.defence+= .016; effect.attack-= .006; break;
      case "step": effect.control+= .012; effect.defence-= .008; break;
      default: legacyDefensiveEffect(effect,order);
    }
}
function legacyDefensiveEffect(effect,order) {
    switch (order) {
      case "overlap": effect.attack+= .017; effect.defence-= .011; break;
      case "shortGK": effect.passing+= .025; effect.control+= .015; break;
      case "longGK": effect.frequency+= .07; effect.passing-= .025; break;
      case "sweeper": effect.defence+= M.line === "Önde" ? .025 : .005; break;
    }
}
function legacyReadiness(effect,players) {
  if(players.length){
    const readiness=players.reduce((sum,p)=>sum+
      (finite(p.morale,70)-70)*.00035+(finite(p.confidence,50)-50)*.00045+
      (finite(p.motivation,50)-50)*.0004-(finite(p.pressure,50)-50)*.00035,0)/players.length;
    const modifier=clamp(readiness,-.035,.035);
    effect.control+=modifier;effect.attack+=modifier;effect.defence+=modifier;effect.passing+=modifier*.45;
  }
}
