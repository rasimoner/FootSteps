"""The outline of the shirt: no waist, but cloth that falls from the chest and the shoulder blades to the hem."""
import numpy as np
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree

# The trunk stands round this upright line. Heights are metres above the grass, arms hang beside it.
AXIS_FORWARD = .01
HEM, CHEST, UNTOUCHED = .94, 1.29, 1.37
FALLS, FALLS_AT_SPINE = .88, .35  # how much of the way from the modelled waist to cloth that hangs straight; less in the small of the back, or he looks hunched
SMALL_OF_BACK = np.radians((105, 150))  # bearings between which the one gives way to the other
WAVES_END = (.99, 1.09)  # the waves of the modelled hem run out between these heights instead of stopping at one
BEARINGS, HEIGHTS = 96, 90
EVENED = 11  # heights over which a swelling of the modelled cloth, as below the arms, is evened out
SLEEVE = .3


def round_the_trunk(position):
    """Bearing (0 before the chest, pi at the spine), height and distance from the axis."""
    x, y, z = position[:, 0], position[:, 1], position[:, 2] - AXIS_FORWARD
    return np.arctan2(x, z), y, np.hypot(x, z)


def smoothstep(low, high, value):
    share = np.clip((value - low) / (high - low), 0, 1)
    return share * share * (3 - 2 * share)


def is_trunk(body):
    return body['shirt'] & (body['sleeve'] < SLEEVE) & (body['position'][:, 1] < UNTOUCHED + .03)


def measured_outline(bearing, height, distance):
    """Distance from the axis on a grid of bearings and heights, read off the nearest points of the cloth."""
    bearings, heights = np.linspace(-np.pi, np.pi, BEARINGS, endpoint=False), np.linspace(HEM, UNTOUCHED, HEIGHTS)
    turn = .15  # metres round the trunk for a radian, so that both directions count alike
    places = np.concatenate([np.stack([(bearing + lap) * turn, height], 1) for lap in (-2 * np.pi, 0, 2 * np.pi)])
    grid = np.stack(np.meshgrid(bearings * turn, heights, indexing='ij'), -1)
    away, nearest = cKDTree(places).query(grid, k=6)
    weight = 1 / (away + .004) ** 2
    outline = (np.tile(distance, 3)[nearest] * weight).sum(-1) / weight.sum(-1)
    return gaussian_filter(outline, (1.2, 1.5), mode=('wrap', 'nearest'))


def upper_hull(heights, distances):
    """The tightest line over the outline that never bends inwards: cloth held out at the chest and at the hem."""
    kept = []
    for point in zip(heights, distances):
        while len(kept) > 1 and turns_up(kept[-2], kept[-1], point):
            kept.pop()
        kept.append(point)
    return np.interp(heights, *zip(*kept))


def turns_up(first, middle, last):
    return (middle[0] - first[0]) * (last[1] - first[1]) - (middle[1] - first[1]) * (last[0] - first[0]) >= 0


def let_hang(body):
    trunk = np.flatnonzero(is_trunk(body))
    bearing, height, distance = round_the_trunk(body['position'][trunk])
    outline = measured_outline(bearing, height, distance)
    heights = np.linspace(HEM, UNTOUCHED, HEIGHTS)
    hanging = np.stack([upper_hull(heights, column) for column in gaussian_filter(outline, (1.5, EVENED), mode=('wrap', 'nearest'))])
    hanging = gaussian_filter(hanging, (1.5, 4), mode=('wrap', 'nearest'))
    falls = FALLS - (FALLS - FALLS_AT_SPINE) * smoothstep(*SMALL_OF_BACK, np.abs(np.linspace(-np.pi, np.pi, BEARINGS, endpoint=False)))[:, None]
    moved = (hanging - outline) * falls * (1 - smoothstep(CHEST, UNTOUCHED, heights)) * smoothstep(HEM, HEM + .06, heights)
    waves = distance - sample(outline, bearing, height)
    runs_out = smoothstep(*WAVES_END, height) * (1 - smoothstep(CHEST - .09, CHEST, height))
    added = sample(moved, bearing, height) - waves * runs_out
    position = body['position'].copy()
    position[trunk, 0] += added * np.sin(bearing)
    position[trunk, 2] += added * np.cos(bearing)
    return {'position': position, 'normal': turned_normals(body, position, trunk)}


def sample(grid, bearing, height):
    """What a grid of bearings and heights says between its points."""
    bearings, heights = grid.shape
    across = (bearing + np.pi) / (2 * np.pi) * bearings
    up = np.clip((height - HEM) / (UNTOUCHED - HEM) * (heights - 1), 0, heights - 1.001)
    left, low = np.floor(across).astype(int), np.floor(up).astype(int)
    a, b = across - left, up - low
    corner = lambda i, j: grid[(left + i) % bearings, low + j]
    return (corner(0, 0) * (1 - a) + corner(1, 0) * a) * (1 - b) + (corner(0, 1) * (1 - a) + corner(1, 1) * a) * b


def normals_of(position, body):
    """Each point's from the finest level of detail that it belongs to: some are there for the coarser ones only."""
    normal = triangle_normals(position, body, body['triangles'])
    for triangles in body['coarser']:
        bare = ~normal.any(1)
        normal[bare] = triangle_normals(position, body, triangles)[bare]
    return normal


def triangle_normals(position, body, triangles):
    """Normals of the bare triangles. Points that lie on each other across a seam of the picture share theirs."""
    triangles = triangles[body['shirt'][triangles].all(1)]
    first, second, third = (position[triangles[:, corner]] for corner in range(3))
    facing = np.cross(second - first, third - first)
    _, together = np.unique(np.round(body['position'] / 1e-4).astype(int), axis=0, return_inverse=True)
    together = together.ravel()
    total = np.zeros((together.max() + 1, 3))
    for corner in range(3):
        np.add.at(total, together[triangles[:, corner]], facing)
    return unit(total[together])


def unit(vectors):
    return vectors / np.maximum(np.linalg.norm(vectors, axis=1, keepdims=True), 1e-12)


def turned_normals(body, position, trunk):
    """Below the chest the normals of the new outline; above it those that it was modelled with."""
    normal = body['normal'].copy()
    fresh = 1 - smoothstep(CHEST - .03, UNTOUCHED, position[trunk, 1])[:, None]
    normal[trunk] = unit(normal[trunk] * (1 - fresh) + normals_of(position, body)[trunk] * fresh)
    return normal
