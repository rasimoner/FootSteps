// The colours of a face, in linear light: skin, hair, the beard and brows that go with it, and its grey strands.
import { Color } from 'three';
import FACE_COLORS from '../../../data/face-colors.json';

const linear = value => new Color(value);

function skinTone(tone) {
  const { skin } = FACE_COLORS, above = Math.max(1, skin.findIndex(([, share]) => tone <= share));
  const [[lighter, low], [darker, high]] = [skin[above - 1], skin[above]];
  return linear(lighter).lerp(linear(darker), (tone - low) / (high - low));
}

export function faceColors({ tone, hairColor }) {
  const { hair, dyed, greyStrand, beardWarmth, browShade } = FACE_COLORS, dark = tone > .5;
  // dyed hair leaves beard and brows as they grow
  const grown = linear(hair[dyed[hairColor]?.[Number(dark)] ?? hairColor]);
  return { skin: skinTone(tone).toArray(), hair: linear(hair[hairColor]).toArray(), root: grown.toArray(), grey: linear(greyStrand).toArray(),
    beard: grown.clone().lerp(linear(beardWarmth.color), dark ? 0 : beardWarmth.share).toArray(),
    brows: grown.clone().multiplyScalar(browShade.darker).lerp(linear(browShade.color), browShade.share).toArray() };
}
