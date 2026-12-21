export function legacyCareerSimulationCommentary(event, names) {
  const minute = Math.floor((event.matchTime ?? event.time) / 60), name = names[event.fromId] ?? 'Oyuncu';
  const descriptions = {
    goal: `${name} vurdu… GOL!`, shot: `${name} şut çekti.`, save: `${name} kurtardı.`, post: 'Top direkten döndü.', wide: 'Top dışarıda.',
    yellow: `${name} sarı kart gördü.`, red: `${name} ${event.secondYellow ? 'ikinci sarıdan' : 'doğrudan'} kırmızı kart gördü.`,
    injury: `${name} sakatlandı. Oyuncu değişikliği gerekiyor.`, half: 'Devre sona erdi.', kickoff: 'Santra pası verildi.',
    substitution: `${name} çıktı, ${names[event.toId] ?? 'yedek oyuncu'} oyuna girdi.`, substitutionRequested: `${name} için değişiklik bir sonraki duruşta uygulanacak.`,
    foul: `${name} faul yaptı.${event.penaltyPending ? event.positionedRestart ? ' Penaltı.' : ' Geçici ceza alanı duruşu.' : ''}`,
    ballOut: event.temporaryRestart ? 'Top dışarı çıktı; geçici yeniden başlama.' : 'Top dışarı çıktı.',
    pass: `${name} pas verdi.`, interception: `${names[event.toId] ?? 'Rakip'} pası kesti.`, tackle: `${name} müdahale yaptı.`,
    keeperDistribution: `${name} topu oyuna soktu.`, instruction: `${name}: bireysel talimat kaydedildi.`, tactics: 'Takımın taktiği güncellendi.',
    throwIn: `${name} taç atışını kullandı.`, corner: `${name} korneri kullandı.`, goalKick: `${name} aut atışını kullandı.`,
    freeKick: `${name} serbest vuruşu kullandı.`, penalty: `${name} penaltıyı kullandı.`,
    offside: `${name} ofsaytta; endirekt serbest vuruş.`,
    skill: `${name} ${simulationSkillDescription(event)}.`, beat: `${name} rakibini geçti.`,
  };
  return `${minute}' ${descriptions[event.type] ?? name + ' oyuna katılıyor.'}`;
}

function simulationSkillDescription(event) {
  return { cut: 'yön değiştirdi', bodyFeint: 'vücut çalımı yaptı', turn: 'dönerek çıktı' }[event.kind] ?? 'yön değiştirdi';
}
