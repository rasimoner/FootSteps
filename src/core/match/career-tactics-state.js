// The managed team's career plan is shared by both the current and historical match paths.
export function managedMatchTactics(match) {
  return {
    mentality: match.mentality || 'Dengeli', press: match.press || 'Normal', tempo: match.tempo || 'Normal', line: match.line || 'Normal',
    approach: match.approach || 'Dengeli', passingStyle: match.passingStyle || 'Dengeli', width: match.width || 'Normal', instr: match.teamInstructions || [],
  };
}
