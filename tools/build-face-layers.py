#!/usr/bin/env python3
"""Builds what the game makes faces from, out of one plain head (tools/face_layers/source.npz, MakeHuman, CC0).

src/assets/models/faces: grey sheets of tiles, read by src/core/presentation/footballer/face-paint-shader.js. From left
to right and from top to bottom they hold
  skin.webp      tone, flush, dark under the eyes, lids, freckles, lips, colour of the lips, open to the sky, beard area,
                 its stubble, nothing, how far the hairline can go back, relief across and up, relief of the folds across and up
  hair-*.webp    keep, paint, where hair covers the skin, relief across and up, open to the sky
  beard-*.webp   keep, paint, stubble, relief across and up
  brow.webp      the same five for each shape of the brows, one row each
  eyes.webp      the front of an eyeball in every colour
src/assets/models/footballer-heads.json: the head with its shape targets, and volume and loose strands of the hair.

Every hair is grown anew, always from the same seeds: running it twice gives the same files.

usage: build-face-layers.py [--out DIR]      needs numpy, scipy, opencv-python and Pillow
"""
import argparse
import json
import os
import zlib

import numpy as np
from PIL import Image

from face_layers.asset import KEPT, GameHead, packed
from face_layers.growth import BEARDS, BROWS, HAIR, Hairdresser, grow_beard, grow_brows, retreat_height
from face_layers.head import Head
from face_layers.painting import EYES, PICTURE, Painter, eye
from face_layers.volume import beard_volume, hair_volume, loose_strands

MODELS = os.path.join(os.path.dirname(__file__), '..', 'src', 'assets', 'models')
# `box` is the part of the picture a sheet covers: left, top, width and height (face-layers.js counts them from below)
SHEETS = {
    'skin': {'columns': 4, 'box': (0, 0, PICTURE, PICTURE), 'quality': 92},
    'hair': {'columns': 3, 'box': (0, 0, 512, 320), 'quality': 86},
    'beard': {'columns': 3, 'box': (72, 236, 368, 252), 'quality': 86},
    'brow': {'columns': 5, 'box': (160, 192, 192, 48), 'quality': 92},
}
EYE_SIDE, EYE_QUALITY = 64, 92
WITHOUT_LOOSE_STRANDS = ('shaved', 'buzz')


def seeded(name):
    return np.random.default_rng(zlib.crc32(name.encode()))


def write_sheet(path, tiles, sheet):
    (left, top, width, height), columns = sheet['box'], sheet['columns']
    parts = [tile[top:top + height, left:left + width] for tile in tiles]
    parts += [np.full((height, width), .5)] * (-len(parts) % columns)
    page = np.vstack([np.hstack(parts[start:start + columns]) for start in range(0, len(parts), columns)])
    Image.fromarray(np.clip(np.round(page * 255), 0, 255).astype(np.uint8)).convert('RGB').save(path, quality=sheet['quality'], method=6)


def write_eyes(path):
    fronts = [Image.fromarray(np.round(eye(color) * 255).clip(0, 255).astype(np.uint8)).resize((EYE_SIDE, EYE_SIDE), Image.BOX) for color in EYES]
    Image.fromarray(np.hstack([np.asarray(front) for front in fronts])).save(path, quality=EYE_QUALITY, method=6)


class Workshop:
    def __init__(self, out):
        self.sheets, self.asset_path = os.path.join(out, 'faces'), os.path.join(out, 'footballer-heads.json')
        os.makedirs(self.sheets, exist_ok=True)
        with open(os.path.join(MODELS, 'footballer-heads.json'), encoding='utf-8') as file:
            self.asset = json.load(file)
        self.head = Head()
        self.painter, self.hairdresser, self.game_head = Painter(self.head), Hairdresser(self.head), GameHead(self.head, self.asset)

    def _write(self, name, tiles):
        write_sheet(os.path.join(self.sheets, f'{name}.webp'), tiles, SHEETS[name.split('-')[0]])

    def hair(self, style):
        strands = self.hairdresser.grow(style, seeded(f'hair-{style}')) if 'top' in HAIR[style] else None
        volume = hair_volume(self.head, style, strands)
        self._write(f'hair-{style}', self.painter.hair(style, strands, volume))
        entry = {'volume': self.game_head.volume(volume)}
        if style not in WITHOUT_LOOSE_STRANDS:
            entry['strands'] = self.game_head.strands(loose_strands(self.head, strands, volume, seeded(f'loose-{style}')), volume)
        return entry

    def beard(self, kind):
        strands = grow_beard(self.head, kind, seeded(f'beard-{kind}'))
        volume = beard_volume(self.head, strands)
        self._write(f'beard-{kind}', self.painter.beard(kind, strands, volume))
        return {'volume': self.game_head.volume(volume)}

    def brows(self):
        return [tile for shape in BROWS for tile in self.painter.brows(shape, grow_brows(self.head, shape, seeded(f'brow-{shape}')))]

    def run(self):
        self._write('skin', self.painter.skin())
        self._write('brow', self.brows())
        write_eyes(os.path.join(self.sheets, 'eyes.webp'))
        hairline = np.clip(retreat_height(self.head.plain[self.head.game]), -.25, 1.25)
        asset = {**{name: self.asset[name] for name in KEPT}, **self.game_head.base(), 'recede': packed(np.round((hairline + .25) / 1.5 * 255), np.uint8),
                 'targets': self.game_head.targets(), 'hair': {style: self.hair(style) for style in HAIR}, 'beards': {kind: self.beard(kind) for kind in BEARDS}}
        with open(self.asset_path, 'w', encoding='utf-8') as file:
            json.dump(asset, file, separators=(',', ':'))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--out', default=MODELS, help='where the files go instead of src/assets/models')
    Workshop(parser.parse_args().out).run()
