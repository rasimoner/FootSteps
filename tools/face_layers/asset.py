"""The head asset of the game: the plain head, everything that shapes it, and what hair adds to it.

How the game's light mesh is cut into triangles, hangs on the bones and lies in its picture is kept from the asset that
exists. Points are metres of the match, stored as whole numbers in base64.
"""
import base64

import numpy as np
from scipy.spatial import cKDTree

from .head import on_the_rig
from .mesh import normals, smooth, unit

EYE_RINGS, EYE_SEGMENTS, LASH_COLUMNS = 7, 14, 13
EYE_TURNS = ((.01, .03), (.01, -.03))        # nodding and turning of the right and the left eye
SMALLEST_SHIFT = 1.2e-5
LINEAGE = ('african', 'asian', 'aged', 'heavy', 'lean', 'muscular', 'slight', 'oval', 'square', 'round', 'triangular', 'long', 'diamond')
KEPT = ('origin', 'unit', 'step', 'uvs', 'wedges', 'skinIndices', 'skinWeights', 'near', 'middle', 'far')


def packed(values, kind):
    return base64.b64encode(np.ascontiguousarray(values).astype(kind).tobytes()).decode()


def unpacked(text, kind):
    return np.frombuffer(base64.b64decode(text), kind)


def short(value):
    return float(f'{value:.6g}')


def eye_directions():
    """the front of an eyeball in rings, closer together where the lid meets it"""
    rows = [np.array([[0, 0, 1]])]
    turn = np.arange(EYE_SEGMENTS) * 2 * np.pi / EYE_SEGMENTS
    for ring in range(1, EYE_RINGS):
        tilt = 1.32 * (ring / (EYE_RINGS - 1)) ** .85
        rows.append(np.stack([np.sin(tilt) * np.cos(turn), np.sin(tilt) * np.sin(turn), np.full(EYE_SEGMENTS, np.cos(tilt))], 1))
    return np.concatenate(rows)


def turned(nod, turn):
    a, b, c, d = np.cos(nod), np.sin(nod), np.cos(turn), np.sin(turn)
    return np.array([[c, 0, d], [0, 1, 0], [-d, 0, c]]) @ np.array([[1, 0, 0], [0, a, -b], [0, b, a]])


class GameHead:
    """the plain head on the points the game keeps of it: skin, two eyeballs, two rows of upper lashes"""

    def __init__(self, head, asset):
        self.head, self.asset, self.vertices = head, asset, head.game
        self.origin, self.unit, self.step = np.array(asset['origin']), asset['unit'], asset['step']
        self.directions = eye_directions()
        self.skin, extra = len(self.vertices), 2 * len(self.directions) + 4 * LASH_COLUMNS
        # how much every point follows the head when the eyes are brought back to their place: the shoulders stay
        self.hold = np.concatenate([head.neck_share()[self.vertices], np.ones(extra)])
        wedges = unpacked(asset['wedges'], np.uint16).astype(int)
        tris = wedges[unpacked(asset['near'], np.uint16)].reshape(-1, 3)
        self.tris = tris[(tris < self.skin).all(1)]
        self.points = self.place(head.start, head.middle)

    def place(self, points, middle):
        """the head's own points -> those of the game, in metres"""
        points = points - middle
        skin = self.head.with_neck(points[:self.head.count])[self.vertices]
        return np.concatenate([on_the_rig(part) for part in (skin, self._eyeballs(points), self._lashes(points))])

    def _eyeballs(self, points):
        bulge, rows = 1 + .055 * smooth(.86, .97, self.directions[:, 2]), []
        for side, turn in enumerate(EYE_TURNS):
            ball = points[self.head.count + side * self.head.eye_count:][:self.head.eye_count]
            low, high = ball.min(0), ball.max(0)
            radius = (high[1] - low[1]) / 2
            centre = [(low[0] + high[0]) / 2, (low[1] + high[1]) / 2, low[2] + radius]
            rows.append(centre + (self.directions * bulge[:, None] * radius) @ turned(*turn).T)
        return np.concatenate(rows)

    def _lashes(self, points):
        """a strip per eye: the roots, and a row a good half along the lashes"""
        start, rows = self.head.count + 2 * self.head.eye_count, []
        for index, (count, columns) in enumerate(self.head.lashes.astype(int)):
            grid = points[start:start + count * columns].reshape(count, columns, 3)
            start += count * columns
            if index % 2:
                continue
            across = np.linspace(0, columns - 1, LASH_COLUMNS)
            left = np.clip(np.floor(across).astype(int), 0, columns - 2)
            share = (across - left)[:, None]
            root, out = (grid[row, left] * (1 - share) + grid[row, left + 1] * share for row in (0, 2))
            rows += [root, root + (out - root) * .8]
        return np.concatenate(rows)

    def target(self, delta):
        """What a shape does to the points of the game. `eyes` is what it does to the point between the eyes, kept apart
        where that leaves less to store: the game takes it off the whole head again."""
        shift = self.head.between_eyes(delta)
        moved = self.place(self.head.start + delta, self.head.middle + shift) - self.points
        eyes = shift * .1
        follows = eyes * self.hold[:, None]
        if np.abs(moved).max() < np.abs(moved + follows).max():
            eyes = eyes * 0
        else:
            moved = moved + follows
        reach, at = np.abs(moved).max() or 1, np.nonzero(np.abs(moved).max(1) > SMALLEST_SHIFT)[0]
        everywhere = len(at) > .8 * len(moved)
        steps = moved if everywhere else moved[at]
        entry = {'by': packed(np.round(steps / reach * (32767 if everywhere else 127)), np.int16 if everywhere else np.int8),
                 'reach': short(reach), 'eyes': [round(float(value), 7) for value in eyes[1:]]}
        return entry if everywhere else {'at': packed(at, np.uint16), **entry}

    def crooked(self):
        """nobody's face is even: nose and mouth lean to one side"""
        height, lean = (self.head.start - self.head.middle)[:, 1], np.zeros_like(self.head.start)
        lean[:, 0] = np.where(height > -1.4, .02 * smooth(.3, -1.1, height) * smooth(-1.4, -1.1, height), 0)
        return lean

    def targets(self):
        shapes = self.head.targets
        features = [name for name in shapes if name not in LINEAGE]
        return {name: self.target(shapes[name]) for name in [*LINEAGE, *features]} | {'crooked': self.target(self.crooked())}

    def base(self):
        """the plain head as it is stored: its neck already tucked in under the collar, and what its normals lack"""
        points, true = self.head.raised(0)
        placed = np.concatenate([on_the_rig(points[self.vertices]), self.points[self.skin:]])
        lacks = true[self.vertices] - normals(placed[:self.skin], self.tris)
        still = np.concatenate([self.directions, self.directions, np.tile([0, .5, .866], (4 * LASH_COLUMNS, 1))])
        return {'skin': self.skin, 'positions': packed(np.round((placed - self.origin) / self.unit), np.int16),
                'normalFix': packed(np.round(lacks * 127).clip(-127, 127), np.int8), 'stillNormals': packed(np.round(still * 127), np.int8),
                'hold': packed(np.round(self.hold * 255), np.uint8)}

    def volume(self, volume):
        """how far hair raises every point of the skin"""
        raised = volume[self.vertices] * .1
        return {'reach': short(raised.max()), 'by': packed(np.round(raised / raised.max() * 255), np.uint8)} if raised.max() > 0 else None

    def strands(self, loose, volume):
        """loose strands as roots and steps, each with the point of the head that it grows beside"""
        lines = on_the_rig(loose['paths'].reshape(-1, 3)).reshape(loose['paths'].shape)
        beside = cKDTree(on_the_rig(self.head.raised(volume)[0][self.vertices])).query(lines[:, 0])[1]
        roots = np.round((lines[:, 0] - self.origin) / self.unit).astype(int)
        steps, end = [], roots * self.unit + self.origin
        for point in np.moveaxis(lines[:, 1:], 1, 0):
            steps.append(np.clip(np.round((point - end) / self.step), -127, 127).astype(int))
            end = end + steps[-1] * self.step
        return {'points': lines.shape[1], 'roots': packed(roots, np.int16), 'steps': packed(np.stack(steps, 1), np.int8), 'tones': packed(loose['tone'] * 255, np.uint8),
                'normals': packed(unit(loose['normal']) * 127, np.int8), 'beside': packed(beside, np.uint16), 'curly': loose['curly']}
