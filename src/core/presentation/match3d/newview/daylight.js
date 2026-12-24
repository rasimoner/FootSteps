// The sky and the sun over the pitch: everything drawn as in a match stands in this light.
import { DirectionalLight, HemisphereLight } from 'three';
import { paintColors } from '../../../paint-colors.generated.js';

export function daylight() {
  const sky = new HemisphereLight(paintColors.paletteSky_95_2, paintColors.paletteLime_26, 1.25);
  const sun = new DirectionalLight(paintColors.paletteCoral_94_2, 2.2);
  sun.position.set(-30, 60, 40);
  sun.castShadow = true;
  sun.shadow.bias = -0.0006;
  return { sky, sun };
}
