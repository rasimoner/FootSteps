"""The folds of the hanging shirt, painted into the cloth picture: red and green tilt the surface, blue is how open it lies to the light."""
import numpy as np
from scipy.ndimage import gaussian_filter

from .shape import HEM, UNTOUCHED, is_trunk, round_the_trunk, sample, smoothstep

SEED = 11
GIRTH = .145            # metres from the axis that a bearing is measured at, for widths of folds
FOLD_SCALE = 2          # the game doubles the tilt of the picture (footballerLight.folds)
FADES_FROM, FADES_TO = 1.235, 1.33  # above this the modelled chest stays
BEARINGS, HEIGHTS = 720, 300
LAP = 2 * np.pi
MARGIN, BEYOND = 8, -.6   # how far past a triangle it still counts: texels looked at, and share of the triangle


def drape(picture, body, hanging):
    """The picture with new folds from the hem to the chest."""
    size = picture.shape[0]
    trunk = is_trunk(body)[body['triangles']].all(1)
    place, inside = map_of(body, body['triangles'][trunk], hanging['position'], size)
    _, elsewhere = map_of(body, body['triangles'][~trunk], hanging['position'], size)
    bearing, height, _ = round_the_trunk(place.reshape(-1, 3))
    bearing, height = bearing.reshape(size, size), height.reshape(size, size)
    drawn = np.concatenate([tilt(lift_of(folds(), bearing, height), place), openness(bearing, height)[..., None]], -1)
    fresh = (1 - smoothstep(FADES_FROM, FADES_TO, height))[..., None]
    painted = drawn * fresh + calm_sides(picture, bearing, height) * (1 - fresh)
    # A little beyond the edge as well, or coarser levels of the picture would show a line at the spine, where its ends meet.
    covered = (inside >= 0) | ((inside > BEYOND) & (elsewhere < 0))
    return np.clip(np.where(covered[..., None], painted, picture), 0, 1)


def map_of(body, triangles, position, size):
    """Which point of the shirt each texel shows, and how far inside its triangle that is. Outside all of them the nearest one
    goes on a little, so that a slope at the edge has something to lean on."""
    place, inside = np.zeros((size, size, 3)), np.full((size, size), -np.inf)
    spots = body['uv'] * (size, -size) + (0, size) - .5
    for triangle in triangles:
        corners = spots[triangle]
        low, high = np.floor(corners.min(0)).astype(int) - MARGIN, np.ceil(corners.max(0)).astype(int) + 1 + MARGIN
        low, high = np.clip(low, 0, size), np.clip(high, 0, size)
        x, y = np.meshgrid(np.arange(low[0], high[0]), np.arange(low[1], high[1]))
        share = shares_of(corners, x, y)
        if share is None:
            continue
        depth = share.min(-1)
        nearer = depth > inside[y, x]
        place[y[nearer], x[nearer]] = share[nearer] @ position[triangle]
        inside[y[nearer], x[nearer]] = depth[nearer]
    return place, inside


def shares_of(corners, x, y):
    (ax, ay), (bx, by), (cx, cy) = corners
    area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay)
    if abs(area) < 1e-9:
        return None
    b = ((x - ax) * (cy - ay) - (cx - ax) * (y - ay)) / area
    c = ((bx - ax) * (y - ay) - (x - ax) * (by - ay)) / area
    return np.stack([1 - b - c, b, c], -1)


def folds(count=17):
    """From the hem upwards, unevenly spaced and each to a height of its own: bearing in degrees and height at both ends, width and
    how far it stands out (metres). None runs across the back or the belly, where a pair of them looks like a swelling."""
    random = np.random.default_rng(SEED)
    for index in range(count):
        bearing = -180 + 360 * (index + random.uniform(.12, .88)) / count
        top = HEM + (random.uniform(.19, .36) if index % 2 else random.uniform(.10, .2))
        lean = random.uniform(-9, 9) - 5 * np.sin(np.radians(2 * bearing))
        yield {'start': (bearing, HEM - .03), 'end': (bearing + lean, top), 'width': random.uniform(.010, .019), 'stands': random.uniform(.008, .0155)}


def lift_of(all_folds, bearing, height):
    return sum(one_fold(fold, bearing, height) for fold in all_folds)


def one_fold(fold, bearing, height):
    """A rounded ridge that is steeper on one side, widest and softest where it ends."""
    (from_bearing, low), (to_bearing, high) = fold['start'], fold['end']
    along = (height - low) / (high - low)
    course = np.radians(from_bearing + (to_bearing - from_bearing) * along) + .05 * np.sin(along * 3 + from_bearing)
    aside = ((bearing - course + np.pi) % LAP - np.pi) * GIRTH * np.cos(np.arctan2(abs(np.radians(to_bearing - from_bearing)) * GIRTH, abs(high - low)))
    width = fold['width'] * (1 + .7 * np.clip(along, 0, 1)) * np.where(aside > 0, 1.25, .85)
    return fold['stands'] * (1 - smoothstep(.3, 1, along)) * np.exp(-(aside / width) ** 2)


def steps(values):
    """Change of `values` from texel to texel, across and up the picture."""
    return np.gradient(values, axis=1), -np.gradient(values, axis=0)


def tilt(lift, place):
    """The slope of the folds as the shader reads it: its two axes are the directions in which the picture runs, the longer one a unit."""
    across, up = steps(lift)
    step_across, step_up = (np.stack(axis, -1) for axis in zip(*(steps(place[..., axis]) for axis in range(3))))
    wide, tall, skew = ((a * b).sum(-1) for a, b in ((step_across, step_across), (step_up, step_up), (step_across, step_up)))
    area = np.maximum(wide * tall - skew ** 2, 1e-14)
    longest = np.sqrt(np.maximum(wide, tall) / area)
    steepness = (across ** 2 * tall - 2 * across * up * skew + up ** 2 * wide) / area
    return .5 - np.stack([across, up], -1) * (longest / np.sqrt(1 + steepness) / FOLD_SCALE / 2)[..., None]


def openness(bearing, height, reach=.016):
    """Valleys between folds get less of the sky. Worked out right round the trunk, for the picture ends at the spine."""
    bearings, heights = np.linspace(-np.pi, np.pi, BEARINGS, endpoint=False), np.linspace(HEM, UNTOUCHED, HEIGHTS)
    lift = lift_of(folds(), *np.meshgrid(bearings, heights, indexing='ij'))
    metres = LAP * GIRTH / BEARINGS, (UNTOUCHED - HEM) / HEIGHTS
    depth = gaussian_filter(lift, [reach / step for step in metres], mode=('wrap', 'nearest')) - lift
    return 1 - .4 * smoothstep(0, .007, sample(depth, bearing, height))


def calm_sides(picture, bearing, height):
    """The cramped dark folds below the arms, which the drawn-in waist had pushed up, come out softer."""
    below_arms = 1 - smoothstep(1.34, 1.42, height)
    keeps = 1 - .6 * below_arms * smoothstep(np.radians(70), np.radians(100), np.abs(bearing))
    flat = np.array([.5, .5, 1])
    return flat + (picture - flat) * keeps[..., None]
