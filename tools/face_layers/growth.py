"""Where hair, beard and brows grow on the plain head, and how: every style as strands of a few points each."""
import numpy as np
from scipy.spatial import cKDTree

from .mesh import mix, smooth, unit
from .noise import noise

SCALP_CENTRE = np.array([0, .1, -.62])
AZIMUTHS = [0, .34, .54, .72, .92, 1.1, 1.36, 1.46, 1.7, 2.05, 2.5, 3.15]
HAIRLINE = [.64, .63, .53, .3, .1, -.2, -.24, .02, .02, -.25, -.55, -.66]
# how far each part of a hairline can go back over the years
RETREAT = [.12, .24, .32, .12, 0, 0, 0, 0, 0, 0, 0, 0]


def soft_curve(at, values, x):
    at, values = np.array(at, float), np.array(values, float)
    left = np.clip(np.searchsorted(at, x) - 1, 0, len(at) - 2)
    return mix(values[left], values[left + 1], smooth(0, 1, (x - at[left]) / (at[left + 1] - at[left])))


def waver(points, scale, shift):
    return noise(points * scale + np.array([shift, 0, 0])) - .5


def azimuth(points):
    return np.arctan2(np.abs(points[:, 0]), points[:, 2] + .85)


def above_hairline(points):
    return points[:, 1] - soft_curve(AZIMUTHS, HAIRLINE, azimuth(points)) + waver(points, 9, 5) * .05


def retreat(points):
    """how far over a boy's hairline a point lies, and how far that line can go back there"""
    return points[:, 1] - soft_curve(AZIMUTHS, HAIRLINE, azimuth(points)), soft_curve(AZIMUTHS, RETREAT, azimuth(points))


def retreat_height(points):
    """how far the hairline has to go back before a point is bare: 0 on it, 1 where hair always stays"""
    above, reach = retreat(points)
    return np.where((reach > .01) & (points[:, 1] >= -.9), above / np.maximum(reach, .01), 2)


def lips(points, margin=0.):
    across = np.abs(points[:, 0]) / .225
    upper = -.638 + .012 * np.exp(-((across - .24) / .15) ** 2) - .012 * np.exp(-across ** 2 * 60) - .075 * across ** 2.2
    lower = -.815 + .085 * across ** 2.4
    shown = smooth(-.004 - margin, .02 - margin, upper - points[:, 1]) * smooth(-.004 - margin, .024 - margin, points[:, 1] - lower)
    near = (points[:, 2] >= 0) & (points[:, 1] >= -.95) & (points[:, 1] <= -.5) & (across <= 1.2)
    return shown * smooth(1.04 + margin * 3, .9 + margin * 3, across) * near


# start: where a brow begins beside the nose, arch: how high it swings, lift: how much higher it lies, thick: its breadth
BROWS = {'natural': {}, 'thin': {'thick': .6}, 'thick': {'thick': 1.38, 'start': .085}, 'straight': {'arch': .045, 'lift': .028, 'thick': 1.05},
         'arched': {'arch': .125, 'lift': -.012, 'thick': .85, 'start': .115}}


def brows(points, start=.1, arch=.085, lift=0., thick=1.):
    x, y = np.abs(points[:, 0]), points[:, 1]
    along = (x - start) / (.56 - start)
    middle = .155 + lift + arch * np.sin(np.clip(along * 1.12 + .02, 0, 1) * 2.5) - .03 * smooth(.6, 1, along)
    breadth = mix(.04, .013, smooth(.45, 1, along)) * thick * smooth(-.12, .1, along)
    shown = smooth(1, .45, np.abs(y - middle) / np.maximum(breadth, .004)) * smooth(-.06, .12, along) * smooth(1.02, .85, along)
    return shown * ((x >= .06) & (x <= .62) & (y >= .05) & (y <= .45) & (points[:, 2] >= -.4))


def whole_beard(points):
    x, y, turn = np.abs(points[:, 0]), points[:, 1], azimuth(points)
    ragged = (noise(points * 10 + np.array([0, 0, 9])) - .5) * .06
    top = soft_curve([0, .12, .24, .32, .42, .55, .68, .76], [-.44, -.44, -.5, -.62, -.56, -.42, -.2, .02], x)
    bottom = soft_curve([0, .4, .7, .85], [-1.3, -1.24, -.95, -.8], x)
    share = smooth(0, .1, top - y + ragged) * smooth(0, .1, y - bottom + ragged) * (1 - lips(points, .035))
    below_lip = smooth(.31, .25, x) * smooth(-.87, -.82, y) * smooth(-.76, -.8, y) * smooth(.07, .14, x)
    share = share * (1 - .65 * below_lip) * mix(1, .55, smooth(.3, .5, x) * smooth(-.75, -.55, y))
    return np.clip(share, 0, 1) * ((y <= .1) & (y >= -1.45) & (turn <= 1.5) & (points[:, 2] >= -.75))


def moustache(points):
    x, y = np.abs(points[:, 0]), points[:, 1]
    return smooth(.26, .2, x) * smooth(-.44, -.5, y + .16 * x) * smooth(-.74, -.68, y + .3 * x)


def chin_beard(points):
    x, y = np.abs(points[:, 0]), points[:, 1]
    return smooth(.3, .22, x) * smooth(-.6, -.72, y) * smooth(-1.25, -1.1, y)


def goatee(points):
    return np.maximum(moustache(points), chin_beard(points))


# length of the hairs, how many of them, and which part of the beard they fill
BEARDS = {'stubble': (.016, 27000, None), 'short': (.048, 36000, None), 'full': (.13, 47000, None), 'goatee': (.07, 16000, goatee), 'moustache': (.075, 12600, moustache)}


def beard_density(kind, points, stubble=False):
    """`stubble`: with what is shaved around a goatee or a moustache"""
    part = BEARDS[kind][2]
    if part is None:
        return whole_beard(points)
    return whole_beard(points) * np.maximum(part(points), .22 if stubble else 0)


def ahead(points):
    return np.tile([0., -.2, 1.], (len(points), 1))


def rows(*columns):
    return np.stack(np.broadcast_arrays(*columns), -1).astype(float)


def parted(side):
    return lambda p: rows(side * np.where(p[:, 0] * side > -.32, 1, -.8), .15, .32)


def cropped(side):
    return lambda p: rows(waver(p, 3, 1) * .8 + side * .25, .15, .9)


def crew(side):
    return lambda p: rows(waver(p, 2.5, 4) * .7 + side * .2, .5, .55 - p[:, 2] * .3)


def tousled(shift):
    return lambda p: rows(waver(p, 2.6, 7 + shift) * 2.6, .4 + waver(p, 3, 3 + shift), .6 + waver(p, 2.2, 9 + shift) * 2)


def curls(shift):
    return lambda p: rows(waver(p, 4, 1 + shift) * 2, .6, waver(p, 4, 5 + shift) * 2 + .3)


# top, sides: length of the hair; way: where it points; lift: how much it stands up; bend: how it falls into its way;
# clumps, clumping: how many tufts it gathers in and how tightly; strands; fade: how softly it begins at the sides;
# hull: which part of its height belongs to the shape of the head; reach: how far it may stand off (above, on top)
HAIR = {
    'shaved': {'fade': .1},
    'buzz': {'top': .06, 'sides': .035, 'way': ahead, 'lift': .55, 'strands': 64000, 'fade': .12, 'points': 3},
    'short': {'top': .26, 'sides': .1, 'way': cropped(1), 'lift': .55, 'bend': .35, 'clumps': 1300, 'clumping': .55, 'fade': .16, 'reach': (.06, .14)},
    'shortLeft': {'top': .26, 'sides': .1, 'way': cropped(-1), 'lift': .55, 'bend': .35, 'clumps': 1300, 'clumping': .55, 'fade': .16, 'reach': (.06, .14)},
    'crew': {'top': .42, 'sides': .05, 'way': crew(1), 'lift': .95, 'bend': .25, 'clumps': 900, 'clumping': .6, 'strands': 57000, 'fade': .5, 'hull': .92},
    'crewLeft': {'top': .42, 'sides': .05, 'way': crew(-1), 'lift': .95, 'bend': .25, 'clumps': 900, 'clumping': .6, 'strands': 57000, 'fade': .5, 'hull': .92},
    'fringe': {'top': .4, 'sides': .07, 'way': lambda p: rows(waver(p, 3, 2) * .8, -.05, 1), 'lift': .4, 'bend': .5, 'clumps': 900, 'clumping': .62, 'fade': .42, 'reach': (.07, .12)},
    'messy': {'top': .55, 'sides': .2, 'way': tousled(0), 'lift': .8, 'bend': .45, 'clumps': 620, 'clumping': .72, 'fade': .22, 'hull': .9, 'reach': (.08, .24)},
    'tousled': {'top': .55, 'sides': .2, 'way': tousled(31), 'lift': .8, 'bend': .45, 'clumps': 620, 'clumping': .72, 'fade': .22, 'hull': .9, 'reach': (.08, .24)},
    'sidePart': {'top': .62, 'sides': .13, 'way': parted(1), 'lift': .5, 'bend': .4, 'clumps': 900, 'clumping': .5, 'fade': .25, 'reach': (.1, .13), 'part': 1},
    'sidePartLeft': {'top': .62, 'sides': .13, 'way': parted(-1), 'lift': .5, 'bend': .4, 'clumps': 900, 'clumping': .5, 'fade': .25, 'reach': (.1, .13), 'part': -1},
    'sweptBack': {'top': .8, 'sides': .16, 'way': lambda p: rows(p[:, 0] * .25, .25, -1), 'lift': .55, 'bend': .5, 'clumps': 900, 'clumping': .5, 'fade': .25, 'reach': (.1, .16)},
    'curly': {'top': .42, 'sides': .07, 'way': curls(0), 'lift': 1, 'bend': .1, 'clumps': 1000, 'clumping': .8, 'strands': 57000, 'fade': .4, 'curl': (11, .042), 'hull': .97},
    'curlyLoose': {'top': .5, 'sides': .09, 'way': curls(31), 'lift': 1, 'bend': .1, 'clumps': 700, 'clumping': .85, 'strands': 57000, 'fade': .4, 'curl': (8, .055), 'hull': .97},
    'afro': {'top': .4, 'sides': .36, 'way': lambda p: rows(waver(p, 5, 1), .1, waver(p, 5, 5)), 'lift': 2.4, 'clumps': 1500, 'clumping': .55, 'strands': 76000, 'fade': .1, 'curl': (15, .034), 'hull': .97,
             'falls': False},
    'mohawk': {'top': .5, 'sides': .022, 'way': lambda p: rows(-p[:, 0] * 1.6, .8, -.25), 'lift': 1.1, 'bend': .1, 'clumps': 500, 'clumping': .55, 'strands': 49000, 'fade': .55, 'hull': .95, 'crest': True},
}
USUAL = {'strands': 65000, 'points': 6, 'bend': 0, 'clumps': 0, 'clumping': 0, 'hull': .84, 'reach': (9, 0), 'curl': None, 'falls': True, 'part': 0, 'crest': False}


def on_crest(points):
    """1 on the strip over the middle of the head, 0 on the shaved sides of a mohawk"""
    return smooth(.42, .3, np.abs(points[:, 0]))


def scalp_density(points, style):
    height, side = above_hairline(points), smooth(.6, .9, azimuth(points))
    fade = HAIR[style]['fade']
    share = smooth(0, 1, height / mix(.1, .06 + fade * .8, side)) * (.25 + .75 * smooth(0, 1, (height + .05) / (mix(.05, fade, side) + .05)))
    if HAIR[style].get('crest'):
        share = share * mix(.66, 1, on_crest(points))
    return share * (points[:, 1] >= -.9)


class Roots:
    """Points on the head picked at random, as many as a density lets grow."""

    def __init__(self, head, density, amount, random):
        points, quads, normal = head.grown_on, head.first.quads, head.first(head.normal)
        bare = (head.first(head.ears[:, None])[:, 0] > .5) | (head.first(head.access[:, None])[:, 0] < .12) | (points[:, 1] < -1.5)
        corner = density(points) * ~bare
        across, along = points[quads[:, 2]] - points[quads[:, 0]], points[quads[:, 3]] - points[quads[:, 1]]
        area = np.linalg.norm(np.cross(across, along), axis=1) * (corner[quads].max(1) > 0) * ~bare[quads[:, [0, 2]]].any(1)
        quad = quads[random.choice(len(quads), amount, p=area / area.sum())]
        u, v = random.random((2, amount, 1))
        inside = lambda values: mix(mix(values[quad[:, 0]], values[quad[:, 1]], u), mix(values[quad[:, 3]], values[quad[:, 2]], u), v)
        points, normal = inside(points), inside(normal)
        lives = random.random(amount) < density(points)
        self.points, self.normal = points[lives], unit(normal[lives])


class Skull:
    """How far the head reaches in every direction from the middle of the scalp, so that no strand runs through it."""
    COLUMNS, ROWS = 64, 40

    def __init__(self, head):
        points = head.grown_on[(head.grown_on[:, 1] > -1.3) & (head.first(head.ears[:, None])[:, 0] < .3)] - SCALP_CENTRE
        column, row, reach = self._place(points)
        self.reach = np.zeros((self.ROWS, self.COLUMNS))
        np.maximum.at(self.reach, (np.minimum(row.astype(int), self.ROWS - 1), column.astype(int) % self.COLUMNS), reach)
        for _ in range(6):
            self._fill_gaps()

    def _place(self, points):
        reach = np.linalg.norm(points, axis=1)
        return (np.arctan2(points[:, 0], points[:, 2]) / (2 * np.pi) + .5) * self.COLUMNS, np.arccos(np.clip(points[:, 1] / reach, -1, 1)) / np.pi * self.ROWS, reach

    def _fill_gaps(self):
        padded = np.pad(np.pad(self.reach, ((0, 0), (1, 1)), 'wrap'), ((1, 1), (0, 0)))
        beside = np.stack([padded[1:-1, 2:], padded[1:-1, :-2], padded[2:, 1:-1], padded[:-2, 1:-1]])
        known = (beside > 0).sum(0)
        self.reach = np.where((self.reach == 0) & (known > 0), beside.sum(0) / np.maximum(known, 1), self.reach)

    def keep_outside(self, points, clearance, furthest):
        """moves points out to `clearance` above the skin, and back to where hair of this style may reach"""
        around = points - SCALP_CENTRE
        column, row, reach = self._place(around)
        left, top = np.floor(column - .5).astype(int), np.clip(np.floor(row - .5).astype(int), 0, self.ROWS - 2)
        across, down = column - .5 - left, np.clip(row - .5 - top, 0, 1)
        at = lambda column, row: self.reach[row, column % self.COLUMNS]
        skin = mix(mix(at(left, top), at(left + 1, top), across), mix(at(left, top + 1), at(left + 1, top + 1), across), down)
        wanted = np.clip(reach, skin + clearance, np.maximum(skin + furthest, skin + clearance))
        return np.where((points[:, 1] > -1.1)[:, None], SCALP_CENTRE + around * (wanted / reach)[:, None], points)


def along_skin(way, normal, lift):
    """a direction laid onto the skin and raised off it again"""
    return unit(way - normal * (way * normal).sum(1, keepdims=True) + normal * lift[:, None])


class Hairdresser:
    def __init__(self, head):
        self.head, self.skull = head, Skull(head)

    def grow(self, style, random):
        """strands as (count, points, 3), with the tone of each and the skin's normal at its root"""
        cut = {**USUAL, **HAIR[style]}
        density = lambda points: scalp_density(points, style)
        roots, paths = self._strands(cut, Roots(self.head, density, cut['strands'], random), random)
        tufts, tuft_tone = None, .3
        if cut['clumps']:
            guides = Roots(self.head, density, cut['clumps'] * 2, random)
            guides.turn = random.random(len(guides.points))
            tufts = self._strands(cut, guides, random)[1]
            nearest = cKDTree(guides.points).query(roots.points)[1]
            roots.turn = guides.turn[nearest] + (random.random(len(nearest)) - .5) * .16
            paths = self._strands(cut, roots, random)[1]
            gathered = cut['clumping'] * (.6 + .4 * random.random(len(paths))) * (on_crest(roots.points) if cut['crest'] else 1)
            hold = (np.linspace(0, 1, paths.shape[1]) ** .8)[None, :, None] * gathered[:, None, None]
            paths = mix(paths, tufts[nearest] + ((roots.points - guides.points[nearest]) * .25)[:, None], hold)
            tuft_tone = guides.turn[nearest] * .55
        return {'paths': paths, 'tone': np.clip(tuft_tone + random.random(len(paths)) * .45, 0, 1), 'normal': roots.normal, 'curly': bool(cut['curl'])}

    def _lengths(self, cut, points, vigour):
        top = smooth(.42, .8, points[:, 1] + .1 * noise(rows(points[:, 0] * 6, 3, points[:, 2] * 6)))
        height = above_hairline(points)
        length = mix(cut['sides'] * mix(.25, 1, smooth(0, cut['fade'] + .1, height)), cut['top'], top)
        if not cut['falls']:
            length = cut['top'] * mix(.3, 1, smooth(0, .35, height))
        length = length * (.72 + .4 * vigour + .3 * waver(points, 7, 11))
        if cut['crest']:
            length = mix(cut['sides'], cut['top'] * (.7 + .3 * vigour), smooth(.36, .24, np.abs(points[:, 0])))
        if cut['falls'] and cut['points'] > 3:
            length = length * mix(1, .72, smooth(.18, 0, height) * top)
        return length, top

    def _strands(self, cut, roots, random):
        points, normal, vigour = roots.points, roots.normal, random.random(len(roots.points))
        roots.turn = getattr(roots, 'turn', random.random(len(points)))
        length, top = self._lengths(cut, points, vigour)
        steps, way, lift = (9 if cut['curl'] else cut['points']) - 1, cut['way'](points), np.full(len(points), float(cut['lift']))
        if cut['falls'] and cut['points'] > 3:
            way, lift = mix(way, np.array([0, -1, -.25]), (1 - top)[:, None]), mix(lift, .35, 1 - top)
        elif cut['falls']:
            way = np.where((top > .5)[:, None], way, [0, -1, .1])
        heading, tip = unit(way), points.copy()
        direction, path = along_skin(heading, normal, lift), [points - normal * .008]
        above, on_top = cut['reach']
        part = smooth(-.5, .3, points[:, 0] * -cut['part']) if cut['part'] else 1
        furthest = (above + on_top * top * part) * (.75 + .25 * vigour)
        for step in range(1, steps + 1):
            along = step / steps
            if cut['falls']:
                direction = unit(mix(direction, heading, cut['bend'] * .3) - np.array([0, .07 * along, 0]))
            tip = tip + direction * (length / steps)[:, None]
            clearance = .012 + .05 * min(1, along * 2) * (.4 if cut['points'] == 3 else top) + .02 * vigour
            tip = self.skull.keep_outside(tip, clearance, furthest)
            path.append(tip)
        paths = np.stack(path, 1)
        return roots, self._curled(paths, direction, roots.turn, length, cut['curl']) if cut['curl'] else paths

    @staticmethod
    def _curled(paths, direction, turn, length, curl):
        turns, width = curl
        side = unit(np.stack([direction[:, 1], -direction[:, 0], np.full(len(direction), .01)], 1))
        other = np.cross(direction, side)
        along = np.linspace(0, 1, paths.shape[1])[None]
        angle = turn[:, None] * 2 * np.pi + along * (turns + 5 * turn)[:, None]
        reach = width * np.minimum(1, length / .2)[:, None] * np.minimum(1, along * 3)
        return paths + (reach * np.cos(angle))[..., None] * side[:, None] + (reach * np.sin(angle))[..., None] * other[:, None]


def short_hairs(roots, cut, random):
    """beard and brow hairs of four points, by their length, the way they point and how far they are raised"""
    count = len(roots.points)
    length, heading = cut['length'] * (.6 + .7 * random.random(count)), unit(cut['way'])
    direction = along_skin(heading + (random.random((count, 3)) - .5) * [.5, .5, .3], roots.normal, cut['lift'] * (.7 + .6 * random.random(count)))
    path, turn = [roots.points - roots.normal * .004], random.random(count) * 2 * np.pi
    for step in range(1, 4):
        direction = unit(direction + heading * .16)
        path.append(path[-1] + direction * (length / 3)[:, None])
    wave = np.stack([np.cos(turn), np.sin(turn), np.cos(turn * 2)], 1) * (.1 * length)[:, None]
    paths = np.stack(path, 1) + wave[:, None] * np.linspace(0, 1, 4)[None, :, None]
    return {'paths': paths, 'tone': random.random(count), 'normal': roots.normal}


def grow_beard(head, kind, random):
    length, amount, _part = BEARDS[kind]
    roots = Roots(head, lambda points: beard_density(kind, points), amount, random)
    x, y = roots.points[:, 0], roots.points[:, 1]
    on_lip = (y > -.74) & (np.abs(x) < .3)
    lengths = length * (mix(.45, 1.1, smooth(-.5, -1, y)) if kind == 'full' else 1) * np.where((y > -.72) & (np.abs(x) < .3), .75, 1)
    way = rows(np.where(on_lip, x * 5, x * .3), -1, np.where(on_lip, .1, .15))
    return short_hairs(roots, {'length': lengths, 'way': way, 'lift': .55 if kind == 'full' else .7}, random)


def grow_brows(head, shape, random):
    roots = Roots(head, lambda points: brows(points, **BROWS[shape]), 6500, random)
    side, x = np.sign(roots.points[:, 0]), np.abs(roots.points[:, 0])
    way = rows(side * mix(.35, 1, smooth(.1, .24, x)), mix(1, -.35, smooth(.1, .5, x)), -.2)
    return short_hairs(roots, {'length': .058 * mix(1, .7, smooth(.4, .6, x)), 'way': way, 'lift': .16}, random)
