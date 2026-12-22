const tacticalArms = [
  { label: 'baseline' },
  ...[['press', 'Yüksek', 'Düşük'], ['line', 'Önde', 'Geride'], ['tempo', 'Yüksek', 'Düşük'],
    ['passingStyle', 'Kısa', 'Direkt'], ['width', 'Geniş', 'Dar'], ['mentality', 'Cesur', 'Temkinli'],
    ['approach', 'Kanatlar', 'Merkez', 'Kontra']].flatMap(([key, ...values]) => values.map(value => ({ label: key + ': ' + value, userTactics: { [key]: value } }))),
  ...['quick', 'patience', 'compact'].map(order => ({ label: 'order: ' + order, orders: [order] })),
  { label: 'isolation A', userTactics: { press: 'Yüksek' }, opponentTactics: { press: 'Düşük' } },
  { label: 'isolation B', userTactics: { press: 'Düşük' }, opponentTactics: { press: 'Yüksek' } },
  { label: 'isolation C', userTactics: { press: 'Normal' }, opponentTactics: { press: 'Normal' } },
];

const attributeArms = [{ label: 'baseline' }, { label: 'skills +12', skillDelta: 12 }, { label: 'skills -12', skillDelta: -12 }];

function reportArms(mode) {
  if (mode === 'tactics') return tacticalArms;
  if (mode === 'attributes') return attributeArms;
  return [{ label: 'current career' }];
}

function auditCombination(index) {
  return tacticalArms[index % tacticalArms.length];
}

module.exports = { reportArms, auditCombination };
