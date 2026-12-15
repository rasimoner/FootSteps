const homeFields = { mood: 'uExcite', surge: 'uHomeSurge' };
const awayFields = { mood: 'uExciteAway', surge: 'uAwaySurge' };

export function showcaseStandPose(mood = 1) {
  return { mood, surge: 0 };
}

export function writeStandPose(uniforms, side, pose) {
  const fields = side === 'home' ? homeFields : awayFields;
  uniforms[fields.mood].value = pose.mood;
  const surge = uniforms[fields.surge];
  if (surge) surge.value = pose.surge;
}
