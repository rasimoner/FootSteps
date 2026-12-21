import { careerPenaltyAwards } from '../match/career-statistics.js';
import { M } from '../state.js';
import { matchPossession } from '../engine/match-support.js';
import { usesCareerGameplayRules } from '../sim/gameplay-rules.js';

// Both paused and full statistics views read the same authoritative match values.
export function matchStatisticsRows() {
  const st = M.stats, poss = matchPossession();
  const enhanced = M.experimental && usesCareerGameplayRules(M.simulation);
  const corners = M.experimental && !enhanced ? ['Geçici çizgi duruşu', ...(st.temporaryStoppages ?? [0, 0])] : ['Korner', ...st.corners];
  const percent = side => st.passes[side] ? Math.round(st.completedPasses[side] * 100 / st.passes[side]) + "%" : "—";
  return [
    ["Şut", ...M.shots], ["İsabetli şut", ...M.ont], ["Topa sahip olma", ...poss.map(x => x + "%")],
    ["xG", ...st.xg.map(x => x.toFixed(2))], corners, ["Faul", ...st.fouls],
    ...(enhanced ? [["Penaltı", ...careerPenaltyAwards(M)]] : []),
    ["Pas yüzdesi", percent(0), percent(1)], ["İsabetli / toplam pas", `${st.completedPasses[0]} / ${st.passes[0]}`, `${st.completedPasses[1]} / ${st.passes[1]}`],
    ["Büyük fırsatlar", ...st.bigChances], ["Top kazanma", ...st.possessionsWon], ["Başarılı müdahale", ...st.tackles], ["Sarı kart", ...st.yellow], ["Kırmızı kart", ...st.red],
    ...(enhanced ? careerExtraStatistics(st) : [])
  ];
}

function careerExtraStatistics(stats) {
  return [['Orta', 'crosses'], ['Ofsayt', 'offsides'], ['Topsuz koşu', 'offBallRuns'], ['Kilit pas', 'keyPasses'], ['İlerletici pas', 'progressivePasses']]
    .map(([label, field]) => [label, ...(stats[field] ?? [0, 0])]);
}
