"""Draws the picture of the plain head in grey layers: what the skin varies by, every hair of a style, and their relief.

A layer of hair holds `keep`, the share of what lies under it that still shows, and `paint`, how brightly the colour of
the hair is laid over it, both as they are mixed on a display. A relief is a slope across and one up the picture.
"""
import json
import os

import cv2
import numpy as np
from scipy.ndimage import gaussian_filter1d
from scipy.spatial import cKDTree

from . import growth
from .mesh import SIDE, corner_triangles, smooth, subdivide_corners, triangles, unit
from .noise import clouds, dots, noise

with open(os.path.join(os.path.dirname(__file__), '..', '..', 'src', 'data', 'match-sim-view.json'), encoding='utf-8') as settings:
    HAIRLINE_REACH = json.load(settings)['footballer']['face']['hairlineReach']
PICTURE = 512                       # the side of the picture the game paints
GAMMA = 1 / 2.2
HAIR_RELIEF, STEEPEST = .016, 1.3   # how far the highest hair stands over the lowest, and the steepest slope of a bump
FURTHEST_STEP = .17                 # a hair that jumps further in the picture runs across one of its seams
SHAVED, CROPPED, COVERED = .28, .75, .95   # how much of the scalp's colour roots take away: shaved, buzz cut, longer hair
PULLED_ALONG = 90                   # over how many texels behind a hairline that has gone back the hair gives way


def small(picture):
    return cv2.resize(np.ascontiguousarray(picture, np.float32), (PICTURE, PICTURE), interpolation=cv2.INTER_AREA)


def slopes(relief):
    """a relief as two tiles in which middle grey is flat"""
    return [way * .5 + .5 for way in np.moveaxis(relief, -1, 0)]


def soft(picture, reach):
    return cv2.GaussianBlur(np.asarray(picture, np.float32), (0, 0), reach)


def gradients(points, places):
    """per triangle: how the two directions of the picture run through space"""
    first, second = points[:, 1] - points[:, 0], points[:, 2] - points[:, 0]
    frame = np.stack([first, second, np.cross(first, second)], 1)
    good, inverse = np.abs(np.linalg.det(frame)) > 1e-14, np.zeros_like(frame)
    inverse[good] = np.linalg.inv(frame[good])
    steps = np.stack([places[:, 1] - places[:, 0], places[:, 2] - places[:, 0], np.zeros((len(places), 2))], 1)
    return tuple(np.moveaxis(np.einsum('tij,tjk->tik', inverse, steps), -1, 0))


class Relief:
    """Slopes as the game reads them: against the smooth normals of its own light mesh, along the picture's directions."""

    def __init__(self, head):
        self.head, self.atlas = head, head.atlas
        tris, owner = triangles(head.fine_quads), head.atlas.owner[head.atlas.known]
        self.across, self.along = (way[owner] for way in gradients(head.fine[tris], head.fine_places))
        self.goal = head.on_picture(head.fine_normal)
        self.texels = np.sqrt(np.maximum((self.across ** 2).sum(1), (self.along ** 2).sum(1)))
        self.inner = cv2.erode(head.atlas.known.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
        self.plain = self._tilt(head.raised(0)[1])

    def _tilt(self, normals):
        """how the fine head leans against these normals of the light one"""
        corners = subdivide_corners(subdivide_corners(normals[self.head.quads]))[self.head.visible.repeat(16)]
        normal = unit(self.atlas.spread(corner_triangles(corners)))
        flat = [way - normal * (way * normal).sum(1, keepdims=True) for way in (self.across, self.along)]
        scale = 1 / np.sqrt(np.maximum(np.maximum(*((way ** 2).sum(1) for way in flat)), 1e-20))[:, None]
        across, along = (way * scale for way in flat)
        a, b, c = (across * across).sum(1), (across * along).sum(1), (along * along).sum(1)
        x, y = (self.goal * across).sum(1), (self.goal * along).sum(1)
        spread = np.maximum(a * c - b * b, 1e-9)
        return unit(np.stack([(c * x - b * y) / spread, (a * y - b * x) / spread, np.maximum((self.goal * normal).sum(1), .05)], 1))

    def _slopes(self, height):
        """`height`: a picture of how far every texel stands out"""
        ways = cv2.Sobel(height, cv2.CV_32F, 1, 0, ksize=3), -cv2.Sobel(height, cv2.CV_32F, 0, 1, ksize=3)
        steps = [np.where(self.inner, way, 0)[self.atlas.known] * (SIDE / 8) * self.texels for way in ways]
        return -np.clip(np.stack(steps, 1), -STEEPEST, STEEPEST)

    def _shrunk(self, normals):
        picture = small(self.atlas.picture(unit(normals)))
        return unit(picture)[..., :2]

    def of_skin(self, height):
        normals = self.plain.copy()
        normals[:, :2] += self._slopes(height)
        return self._shrunk(normals)

    def of_bumps(self, height):
        return self._shrunk(np.column_stack([self._slopes(height), np.ones(len(self.texels))]))

    def of_volume(self, volume):
        """what the skin's own relief lacks once hair is part of the head's shape"""
        if not volume.any():
            return np.zeros((PICTURE, PICTURE, 2), np.float32)
        return self._shrunk(self._tilt(self.head.raised(volume)[1])) - self._shrunk(self.plain)


class Unfolding:
    """Carries points beside the head into its picture, each along with the surface next to it."""

    def __init__(self, head):
        tris = triangles(head.fine_quads)
        across, along = gradients(head.fine[tris], head.fine_places)
        used = np.unique(tris)
        self.place, self.across, self.along = np.zeros((len(head.fine), 2)), np.zeros_like(head.fine), np.zeros_like(head.fine)
        for corner in range(3):
            self.place[tris[:, corner]] = head.fine_places[:, corner]
            self.across[tris[:, corner]], self.along[tris[:, corner]] = across, along
        self.head, self.used, self.tree = head, used, cKDTree(head.fine[used])

    def __call__(self, paths):
        """places in the picture, and heights over the skin"""
        points = paths.reshape(-1, 3)
        beside = self.used[self.tree.query(points, workers=-1)[1]]
        step = points - self.head.fine[beside]
        places = self.place[beside] + np.stack([(step * self.across[beside]).sum(1), (step * self.along[beside]).sum(1)], 1)
        return places.reshape(paths.shape[:2] + (2,)), (step * self.head.fine_normal[beside]).sum(1).reshape(paths.shape[:2])


def draw_lines(places, *shades, thickness=1):
    """one picture per kind of shade; `shades`: a grey from 0 to 255 for every piece of every strand"""
    canvas, finer = np.zeros((SIDE, SIDE, len(shades)), np.uint8), 5
    pixels = np.stack([places[..., 0] * SIDE - .5, (1 - places[..., 1]) * SIDE - .5], -1)
    whole = np.linalg.norm(np.diff(places, axis=1), axis=2).max(1) < FURTHEST_STEP
    lines = np.round(pixels[whole] * 2 ** finer).astype(int).tolist()
    colors = np.stack(shades, -1)[whole].clip(0, 255).astype(int).tolist()
    for line, color in zip(lines, colors):
        for start, end, shade in zip(line, line[1:], color):
            cv2.line(canvas, start, end, shade, thickness, cv2.LINE_AA, finer)
    return np.moveaxis(canvas.astype(np.float32) / 255, -1, 0)


def on_display(share, skin=.35, hair=.012):
    """how much a mixture made in linear light shows of the hair's colour once a display has got it"""
    mixed = (skin * (1 - share) + hair * share) ** GAMMA
    return (skin ** GAMMA - mixed) / (skin ** GAMMA - hair ** GAMMA)


class Painter:
    def __init__(self, head):
        self.head, self.relief, self.unfold = head, Relief(head), Unfolding(head)
        self.at = head.on_picture(head.fine)
        self.ears = head.on_picture(head.finer(head.ears[:, None]))[:, 0]
        self.roots = smooth(.42, .12, dots(self.at * 74))

    def _picture(self, values):
        return self.head.atlas.picture(np.asarray(values, np.float32))

    def _grown(self, density):
        """a density of hair for every texel, none of it on the ears"""
        return density(self.at) * (1 - np.clip(self.ears * 2, 0, 1))

    def skin(self):
        """the tiles of the skin in the order of the sheet"""
        x, y, z = self.at.T
        across, sky = np.abs(x), np.clip(self.head.on_picture(self.head.finer(self.head.access[:, None]))[:, 0] * 1.25, 0, 1)
        medium, lip, grain = clouds(self.at * 11 + 34), growth.lips(self.at), clouds(self.at * [70, 14, 14])
        lid = smooth(.27, .13, np.hypot((across - .31) * .85, y + .01)) * (z >= -.2)
        nose = np.exp(-(x ** 2 + (y + .36) ** 2 + ((z - .36) * .7) ** 2) * 26)
        cheek = np.exp(-((across - .42) ** 2 + (y + .36) ** 2) / .04) * (z >= -.4)
        beard = self._grown(growth.whole_beard)
        layers = {
            'tone': self._tone(medium) / 1.5,
            'flush': np.clip(nose * .7 + cheek * .65 + self.ears * .75 + lid * .25 + (medium - .5) * .5 * (y >= -.9), 0, 1.6) / 1.6,
            'under eyes': np.exp(-(((across - .29) * .7) ** 2 + (y + .17) ** 2) / .085 ** 2) * (z >= -.1),
            'lids': lid,
            'freckles': self._freckles(medium),
            'lips': lip,
            'lip tone': lip * (.86 + .28 * grain) / 1.2,
            'sky': sky,
            'beard': beard,
            'stubble': beard * (.2 + .75 * self.roots),
            'empty': np.zeros(len(x)),
        }
        hairline = small(self._hairline())
        pores = (dots(self.at * 66) * .0013 + clouds(self.at * 34) * .0022) * (1 - lip) + lip * grain * .006
        relief, folds = self.relief.of_skin(self._picture(pores)), self.relief.of_bumps(self._picture(self._folds()))
        return [*(small(self._picture(layer)) for layer in layers.values()), hairline, *slopes(relief), *slopes(folds)]

    def _hairline(self):
        """How far down the picture a hair above has come from once the hairline has gone all the way back: in every
        column as far as the line can go there, less and less over the scalp behind it."""
        (above, reach), scale, row = growth.retreat(self.at), SIDE / PICTURE, np.arange(SIDE)[:, None]
        above, reach, height = self._picture(above), self._picture(reach), self._picture(self.at[:, 1])
        front = self.head.atlas.known & (height > -.3) & (reach > .004)
        lowest = lambda where: np.where(where, row, -1).max(0)
        line, end, top = lowest(front & (above >= 0)), lowest(front & (above >= reach)), self.head.atlas.known.argmax(0)
        goes_back = end >= 0
        end = np.interp(np.arange(SIDE), np.nonzero(goes_back)[0], end[goes_back])
        far = gaussian_filter1d(np.where(goes_back, line - end, 0), 4 * scale)
        gives_way = np.clip(end - top, 1, PULLED_ALONG * scale)
        return far / scale / HAIRLINE_REACH * smooth(end - gives_way, end, row)

    def _tone(self, medium):
        patches = np.clip(.5 + (clouds(self.at * 3 + 17) - .5) * 1.1 + (medium - .5) * .7, 0, 1)
        return (.84 + .23 * patches) * (1 + (clouds(self.at * 42) - .5) * .13 + (noise(self.at * 150) - .5) * .05)

    def _freckles(self, medium):
        x, y, z = self.at.T
        place = np.exp(-((x * .8) ** 2 + (y + .28) ** 2) / .42 ** 2) * (z >= -.3)
        return smooth(.34, .2, dots(self.at * 21)) * smooth(.42, .6, medium) * place

    def _folds(self):
        """lines across the forehead and beside the eyes"""
        x, y, z = self.at.T
        across = np.abs(x)
        forehead = smooth(.2, .75, y) * (z >= -.5) * .012 * np.sin(y * 46 + clouds(self.at * [3, 1, 3]) * 5) * smooth(.6, .2, across)
        beside_eyes = .02 * np.exp(-((across - .56) / .09) ** 2) * np.exp(-(y / .1) ** 2)
        return forehead + beside_eyes * noise(np.stack([x * 3, y * 34 - across * 18, np.ones(len(x))], 1))

    def _strands(self, strands, root_light):
        """light and cover of the hairs, how high the topmost lies, and their places from the lowest strand to the highest"""
        places, height = self.unfold(strands['paths'])
        middle = (height[:, 1:] + height[:, :-1]) / 2
        order, tone = np.argsort(middle.mean(1)), strands['tone'][:, None]
        pieces = middle.shape[1]
        along = ((np.arange(pieces) + .5) / pieces)[None]
        level = 70 + 130 * np.clip(middle / max(np.percentile(middle, 98), 1e-3), 0, 1) + 55 * tone
        light = (1.35 * (.75 + .7 * tone) * (.85 + .3 * along) * (root_light + (1.05 - root_light) * smooth(0, .6, along))) ** GAMMA
        drawn = draw_lines(places[order], light[order] * 170, np.full(light.shape, 255), level[order])
        return drawn[0] * 1.5, drawn[1], drawn[2], places[order]

    def hair(self, style, strands, volume):
        """the tiles of one hair style"""
        density = self._picture(self._grown(lambda points: growth.scalp_density(points, style)))
        strength = {'shaved': SHAVED, 'buzz': CROPPED}.get(style, COVERED)
        single = .93 if strength == COVERED else .35 + .55 * self._picture(self.roots)
        shade = on_display(1 - (1 - .48 * .55 * density * strength) * (1 - density * strength * single))
        if strands is None:
            flat = np.zeros((PICTURE, PICTURE, 2))
            return [small(1 - shade), small(.85 * shade) / 1.5, flat[..., 0], *slopes(flat), flat[..., 0] + 1]
        light, cover, level, places = self._strands(strands, .5)
        thick = np.full(places[::3, 1:, 0].shape, 255)
        under = smooth(.35, .95, density) * (.5 if style == 'buzz' else .82)
        hairy = soft(np.maximum(smooth(.55, .95, density), draw_lines(places[::3], thick, thickness=2)[0]), 1.2)
        relief = self.relief.of_bumps(soft(level, .9) * HAIR_RELIEF) + self.relief.of_volume(volume) * (1 - small(hairy)[..., None])
        paint = (.85 * shade * (1 - under) + .8 ** GAMMA * under) * (1 - cover) + light
        keep = (1 - shade) * (1 - under) * (1 - cover)
        return [small(keep), small(paint) / 1.5, small(hairy), *slopes(relief), small(.35 + .65 * soft(level, 1.2))]

    def beard(self, kind, strands, volume):
        """the tiles of one beard"""
        shaved = self._picture(self._grown(lambda points: growth.beard_density(kind, points, stubble=True)) * (.2 + .75 * self.roots))
        return self._short(strands, shaved, volume)

    def brows(self, shape, strands):
        return self._short(strands, self._picture(growth.brows(self.at, **growth.BROWS[shape])), np.zeros(self.head.count))

    def _short(self, strands, shade, volume):
        light, cover, level, _places = self._strands(strands, .8)
        relief = self.relief.of_bumps(soft(level, .9) * HAIR_RELIEF) + self.relief.of_volume(volume)
        return [small(1 - cover), small(light) / 1.5, small(shade), *slopes(relief)]


EYES = {'black': '1f110a', 'brown': '3d2110', 'hazel': '54401f', 'green': '465237', 'blue': '3f5f78', 'grey': '5b666d'}


def eye(color, side=256):
    """the front of an eyeball of one colour: the pupil, the iris with its threads, the white with its veins"""
    x, y = np.meshgrid((np.arange(side) + .5) / side * 2 - 1, 1 - (np.arange(side) + .5) / side * 2)
    z = np.sqrt(np.clip(1 - x * x - y * y, 0, 1))
    ball = unit(np.stack([x, y, z], -1))
    reach, turn = np.arccos(ball[..., 2]) / .47, np.arctan2(y, x)
    around = lambda often, rise: noise(np.stack([np.cos(turn) * often, np.sin(turn) * often, reach * rise], -1))
    threads = around(13, 1.6) * .6 + around(34, 2) * .4
    white = np.array([.74, .7, .66]) * (1 - .12 * clouds(ball * 7))[..., None]
    veins = smooth(.03, 0, np.abs(clouds(ball * [9, 9, 5]) - .5)) * smooth(1.3, 2.2, reach) * .3
    white += (np.array([.62, .3, .25]) - white) * veins[..., None]
    white += (np.array([.66, .4, .35]) - white) * (smooth(1.6, 2.7, reach) * .6)[..., None]
    iris = np.array([int(EYES[color][k:k + 2], 16) / 255 for k in (0, 2, 4)])
    iris = np.where(iris > .04045, ((iris + .055) / 1.055) ** 2.4, iris / 12.92) * (.45 + .75 * threads)[..., None]
    iris = iris * (1 + (np.array([1.35, 1.1, .8]) - 1) * (1 - smooth(.4, .62, reach))[..., None])
    iris *= ((1 - .72 * smooth(.76, 1, reach)) * (1 + .7 * smooth(.25, -.5, ball[..., 1] / .45) * (1 - smooth(.75, .95, reach))))[..., None]
    iris = .004 + (iris - .004) * smooth(.35, .4, reach)[..., None]
    shown = iris + (white - iris) * smooth(.93, 1.06, reach)[..., None]
    shown *= ((.3 + .7 * smooth(.33, .08, ball[..., 1])) * (.55 + .45 * smooth(.98, .6, np.abs(ball[..., 0]))))[..., None]
    return shown ** GAMMA
