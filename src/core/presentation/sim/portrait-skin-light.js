// Only the fitted portrait receives soft, neutral reflected light. Direct sunlight,
// geometry, the shared stadium lighting and the original kit material stay unchanged.
const skinLightShader = `
  float warmPigment = diffuseColor.r / max(diffuseColor.g, .001);
  float skinWeight = smoothstep(.12, .30, diffuseColor.r) * smoothstep(1.25, 1.45, warmPigment);
  vec3 reflectedIrradiance = reflectedLight.indirectDiffuse / max(diffuseColor.rgb, vec3(.001));
  float luminance = dot(reflectedIrradiance, vec3(.2126, .7152, .0722));
  vec3 neutralFill = mix(reflectedIrradiance, vec3(luminance), .55) + vec3(.10);
  reflectedLight.indirectDiffuse = mix(reflectedLight.indirectDiffuse, diffuseColor.rgb * neutralFill, skinWeight);
`;

export function createPortraitSkinMaterial(bodyMaterial) {
  const material = bodyMaterial.clone();
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + skinLightShader);
  };
  material.customProgramCacheKey = () => 'footsteps-portrait-soft-skin';
  // The kit atlas is shared, but this material belongs only to the portrait.
  bodyMaterial.addEventListener('dispose', () => material.dispose());
  return material;
}
