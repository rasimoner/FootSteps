"""The plain head every layer is made on, from MakeHuman's CC0 base mesh and shape targets (source.npz).

Lengths are decimetres, the point between the eyes is the origin, x is the head's left, y up and z ahead.
"""
import os

import numpy as np

from .mesh import Atlas, Subdivision, corner_triangles, normals, relax, smooth, subdivide_corners, triangles

SOURCE = os.path.join(os.path.dirname(__file__), 'source.npz')
UNIT, FINE_UNIT = 4e-4, 1e-4
# how the head sits on the rig of the match: heights in both measures, and how far back it stands at each height
RIG_HEIGHTS = ([-17.07, -7.07, -2.54, 7.46], [-.032, .968, 1.437, 2.437])
RIG_DEPTHS = ([-9, -7.07, -5.6, -4.2, -3.2, -1.95, -1.2, -.6], [1.2, 1.2, 1.09, 1.02, 1., 1., .9, .84])


def on_the_rig(points):
    """decimetres round the eyes -> metres of the match"""
    height = np.interp(points[:, 1], *RIG_HEIGHTS)
    return np.stack([points[:, 0] * .1, height, (points[:, 2] + np.interp(points[:, 1], *RIG_DEPTHS)) * .1], 1)


class Head:
    def __init__(self):
        data = np.load(SOURCE)
        self.count, self.eye_count = (int(value) for value in data['eyeball'])
        self.quads, self.visible, self.game = data['quads'].astype(int), data['visible'], data['game'].astype(int)
        self.places = data['corners'] / 65535 / .9
        self.neck, self.tuck, self.lashes = data['neck'].astype(float), data['tuck'].astype(float), data['lashes']
        self.targets = {str(name): self._target(data, place) for place, name in enumerate(data['names'])}
        european = self.targets.pop('european')
        for other in ('african', 'asian'):
            self.targets[other] -= european
        self.start = data['positions'] * UNIT + european
        self.middle = self.between_eyes(self.start)
        self.plain = self.start - self.middle
        self.skin = self.with_neck(self.plain[:self.count])
        self.tris = triangles(self.quads)
        self.normal = normals(self.skin, self.tris)
        self._refine()
        self.ears = self._ears()
        self.access = data['access'] / 255

    @staticmethod
    def _target(data, place):
        delta, part = np.zeros((len(data['positions']), 3)), slice(data['starts'][place], data['starts'][place + 1])
        delta[data['at'][part]] = data['by'][part] * FINE_UNIT
        return delta

    def between_eyes(self, points):
        return points[self.count:self.count + 2 * self.eye_count].mean(0)

    def neck_share(self):
        """1 on the head, 0 where every neck ends in the shoulders the shirt was cut for"""
        return smooth(-1.95, -1.35, self.neck[:, 1])

    def with_neck(self, skin):
        return self.neck + (skin - self.neck) * self.neck_share()[:, None]

    def _refine(self):
        """two finer levels: hair grows on the first, pictures are drawn on the second"""
        self.first = Subdivision(self.quads, self.count)
        self.second = Subdivision(self.first.quads, self.first.count)
        self.grown_on = self.first(self.plain[:self.count])
        self.fine = self.second(self.grown_on)
        self.fine_normal = normals(self.fine, triangles(self.second.quads))
        shown = self.visible.repeat(16)
        self.fine_quads = self.second.quads[shown]
        places = subdivide_corners(subdivide_corners(self.places))[shown]
        self.fine_places = corner_triangles(places)
        self.atlas = Atlas(self.fine_places)

    def finer(self, values):
        return self.second(self.first(values))

    def _ears(self):
        """1 on the ears, where neither hair nor beard grows"""
        moved = np.maximum(*(np.linalg.norm(self.targets[name][:self.count], axis=1) for name in ('earsOut+', 'earlobes+')))
        return np.clip(moved / moved.max() * 4, 0, 1) * (np.abs(self.plain[:self.count, 0]) > .56)

    def on_picture(self, fine_values):
        """values of the finest level's vertices for every known texel"""
        return self.atlas.spread(fine_values[triangles(self.fine_quads)])

    def raised(self, volume):
        """the head with hair or beard as part of its shape, tucked in under the collar"""
        points = self.skin + self.normal * (volume + self.tuck)[:, None]
        return points, normals(points, self.tris)

    def evened(self, volume, steps):
        return relax(volume, self.quads, steps)
