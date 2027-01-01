"""Lets the shirt of the match footballer hang as cloth does.

    python3 tools/build-shirt-drape.py

The body was modelled with a shirt that clung to the waist: a crease right round him under the chest, a smooth band below
it and the folds of the hem all beginning at one height. From `tools/shirt_drape` (the body and the cloth picture as they
were modelled) this makes `footballer-body.json` and `footballer-surface.webp` anew: the cloth falls straight from the
chest to the hem, and its folds run up from the hem, each as far as it likes. Seeds are fixed, so the same files come out
every time. Needs numpy, scipy and Pillow.
"""
import base64
import json
from pathlib import Path

import numpy as np
from PIL import Image

from shirt_drape import cloth, shape

ROOT = Path(__file__).resolve().parent.parent
MODELS, SOURCE = ROOT / 'src/assets/models', ROOT / 'tools/shirt_drape'
METRES, FIELD_UNITS, SHIRT, QUALITY = 1 / 10000, 1 / 100, 1, 92


def unpack(asset, name, kind, width):
    return np.frombuffer(base64.b64decode(asset[name]), dtype=kind).reshape(-1, width)


def pack(values, kind):
    return base64.b64encode(np.round(values).astype(kind).tobytes()).decode('ascii')


def read_body(asset):
    source = np.load(SOURCE / 'source.npz')
    return {
        'position': source['positions'] * METRES,
        'normal': source['normals'] / 127,
        'uv': unpack(asset, 'uvs', '<u2', 2) / 65535,
        'sleeve': unpack(asset, 'fields', 'i1', 2)[:, 1] * FIELD_UNITS,
        'shirt': unpack(asset, 'parts', 'u1', 1)[:, 0] == SHIRT,
        'triangles': unpack(asset, 'near', '<u2', 3),
        'coarser': [unpack(asset, level, '<u2', 3) for level in ('middle', 'far')],
    }


def main():
    path = MODELS / 'footballer-body.json'
    asset = json.loads(path.read_text())
    body = read_body(asset)
    picture = np.asarray(Image.open(SOURCE / 'surface.webp').convert('RGB')) / 255
    hanging = shape.let_hang(body)
    Image.fromarray(np.round(cloth.drape(picture, body, hanging) * 255).astype('u1')).save(MODELS / 'footballer-surface.webp', quality=QUALITY, method=6)
    asset['positions'] = pack(hanging['position'] / METRES, '<i2')
    asset['normals'] = pack(hanging['normal'] * 127, 'i1')
    path.write_text(json.dumps(asset, separators=(',', ':')))


if __name__ == '__main__':
    main()
