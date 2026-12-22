import * as THREE from 'three';

// The pilot reuses the match palette; lighting and fabric are independent of team colours.
export function replacePilotKitMaterial(actor, { homeYoke = false } = {}) {
  const original = actor.body.material;
  const material = new THREE.MeshStandardMaterial({ roughness: .88, metalness: 0 });
  material.onBeforeCompile = shader => {
    original.onBeforeCompile(shader);
    shader.fragmentShader = shader.fragmentShader.replace('vec4 diffuseColor = vec4(kc, opacity);', (homeYoke ? stadiumHomeYoke : '') + fabricDiffuse);
  };
  material.customProgramCacheKey = () => homeYoke ? 'fictional-kit-pilot-yoke' : 'fictional-kit-pilot';
  actor.body.material = material;
  original.dispose();
}

// Match the existing home kit's contrasting shoulder panel without changing the weave.
const stadiumHomeYoke = `
  if (pid == 1 && kStripes < .5) {
    float edge = 1.385 + .012 * smoothstep(.10, .30, abs(vBind.x));
    kc = mix(kc, kPal[2], smoothstep(edge, edge + .006, vBind.y));
  }
`;

const fabricDiffuse = `
  if (pid >= 1 && pid <= 5) {
    vec2 pattern = vec2(vBind.x + .42 * vBind.z, vBind.y) * 570.0;
    vec2 blend = 1.0 - smoothstep(vec2(.8), vec2(2.8), fwidth(pattern));
    float weave = sin(pattern.x) * sin(pattern.y) * blend.x * blend.y;
    float drape = sin(vBind.y * 84.0 + 3.0 * sin(vBind.x * 11.0 + vBind.z * 8.0));
    float torso = step(abs(vBind.x), .215) * step(1.01, vBind.y) * step(vBind.y, 1.46);
    float sideStitch = 1.0 - smoothstep(.001, .004, abs(abs(vBind.x) - .146 - .51 * (vBind.y - 1.16)));
    float fold = torso * (1.0 - smoothstep(1.09, 1.32, vBind.y));
    kc *= 1.0 + .066 * weave + .075 * fold * drape - .13 * torso * sideStitch;
  }
  vec4 diffuseColor = vec4(kc, opacity);
`;

// The same weave and drape on the original career body and its real kit texture.
export function addSantraPilotFabric(material) {
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vBind; varying vec2 vFabricUv;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBind = position; vFabricUv = uv;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vBind; varying vec2 vFabricUv;')
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + santraFabric);
  };
  material.customProgramCacheKey = () => 'santra-pilot-fabric';
}
const santraFabric = fabricDiffuse
  .replace('pid >= 1 && pid <= 5', 'vFabricUv.y > .04 || (vFabricUv.y < .025 && vFabricUv.x > .10)')
  .replace('kc *=', 'diffuseColor.rgb *=')
  .replace('vec4 diffuseColor = vec4(kc, opacity);', '');
