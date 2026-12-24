"""The head as geometry: finer meshes, normals, smoothing, and the way from its surface into its picture."""
import numpy as np
from scipy.ndimage import distance_transform_edt

SIDE = 1536          # the layers are worked out at this size and shrunk to the game's 512


def smooth(low, high, value):
    share = np.clip((np.asarray(value, float) - low) / (high - low), 0, 1)
    return share * share * (3 - 2 * share)


def mix(one, other, share):
    return one + (other - one) * share


def unit(vectors):
    return vectors / np.maximum(np.linalg.norm(vectors, axis=-1, keepdims=True), 1e-12)


class Subdivision:
    """One Catmull-Clark level. The four children of quad f are rows 4f to 4f + 3, its own corner first."""

    def __init__(self, quads, count):
        edges = np.sort(np.stack([quads, np.roll(quads, -1, 1)], 2).reshape(-1, 2), 1)
        unique, inverse = np.unique(edges, axis=0, return_inverse=True)
        inverse, owner = inverse.reshape(-1), np.repeat(np.arange(len(quads)), 4)
        first, second = np.full(len(unique), -1), np.full(len(unique), -1)
        first[inverse[::-1]], second[inverse] = owner[::-1], owner
        self.quads_before, self.edges, self.sides, self.border = quads, unique, (first, second), first == second
        self.on_border = np.zeros(count, bool)
        self.on_border[unique[self.border].ravel()] = True
        self.valence = np.bincount(unique.ravel(), minlength=count)
        edge, centre = inverse.reshape(-1, 4) + count, np.arange(len(quads)) + count + len(unique)
        self.count = count + len(unique) + len(quads)
        self.quads = np.stack([np.stack([quads[:, k], edge[:, k], centre, edge[:, (k + 3) % 4]], 1) for k in range(4)], 1).reshape(-1, 4)

    def __call__(self, values):
        values = np.asarray(values, float)
        centres, middles = values[self.quads_before].mean(1), values[self.edges].mean(1)
        on_edges, inner = middles.copy(), ~self.border
        on_edges[inner] = (middles[inner] * 2 + centres[self.sides[0][inner]] + centres[self.sides[1][inner]]) / 4
        round_centres, round_middles = np.zeros_like(values), np.zeros_like(values)
        for corner in range(4):
            np.add.at(round_centres, self.quads_before[:, corner], centres)
        for side in (0, 1):
            use = self.border | ~self.on_border[self.edges[:, side]]
            np.add.at(round_middles, self.edges[use, side], middles[use])
        n = np.maximum(self.valence, 1)[:, None]
        points = (round_centres / n + 2 * round_middles / n + (n - 3) * values) / n
        points[self.on_border] = values[self.on_border] / 2 + round_middles[self.on_border] / 4
        return np.concatenate([points, on_edges, centres])


def subdivide_corners(corners):
    """The same for what belongs to the corners of single quads, such as places in the picture."""
    middle, centre = (corners + np.roll(corners, -1, 1)) / 2, corners.mean(1)
    children = [np.stack([corners[:, k], middle[:, k], centre, middle[:, (k + 3) % 4]], 1) for k in range(4)]
    return np.stack(children, 1).reshape(-1, 4, corners.shape[2])


def triangles(quads):
    return np.concatenate([quads[:, [0, 1, 2]], quads[:, [0, 2, 3]]], 1).reshape(-1, 3)


def corner_triangles(values):
    return np.stack([values[:, [0, 1, 2]], values[:, [0, 2, 3]]], 1).reshape(-1, 3, values.shape[2])


def normals(points, tris):
    """every triangle weighs by its area"""
    faces, total = np.cross(points[tris[:, 1]] - points[tris[:, 0]], points[tris[:, 2]] - points[tris[:, 0]]), np.zeros_like(points)
    for corner in range(3):
        np.add.at(total, tris[:, corner], faces)
    return unit(total)


def relax(values, quads, steps):
    """evens values out along the edges of the mesh"""
    edges = np.unique(np.sort(np.stack([quads, np.roll(quads, -1, 1)], 2).reshape(-1, 2), 1), axis=0)
    degree, values = np.maximum(np.bincount(edges.ravel(), minlength=len(values)), 1), np.array(values, float)
    for _ in range(steps):
        total = np.bincount(edges[:, 0], values[edges[:, 1]], len(values)) + np.bincount(edges[:, 1], values[edges[:, 0]], len(values))
        values += .5 * (total / degree - values)
    return values


class Atlas:
    """Which triangle covers every texel of the picture, and where in it the texel lies."""

    def __init__(self, places):
        pixels = np.stack([places[..., 0] * SIDE - .5, (1 - places[..., 1]) * SIDE - .5], -1)
        low = np.floor(pixels.min(1)).astype(int)
        extent = (np.ceil(pixels.max(1)).astype(int) - low).max(1) + 1
        self.owner, self.weights = np.full((SIDE, SIDE), -1), np.zeros((SIDE, SIDE, 3), np.float32)
        before = 0
        for reach in (4, 8, 16, 32, 64, 256):
            chosen = np.nonzero((extent > before) & (extent <= reach))[0]
            for part in np.array_split(chosen, max(1, len(chosen) * reach * reach // 4_000_000)):
                self._cover(pixels, low, part, reach)
            before = reach
        self.known = self.owner >= 0
        self.nearest = distance_transform_edt(~self.known, return_distances=False, return_indices=True)

    def _cover(self, pixels, low, part, reach):
        y, x = (axis.ravel() for axis in np.mgrid[0:reach, 0:reach])
        at = np.stack([low[part, 0:1] + x, low[part, 1:2] + y], -1)
        a, b, c = (pixels[part, None, corner] for corner in range(3))
        cross = lambda u, v: u[..., 0] * v[..., 1] - u[..., 1] * v[..., 0]
        area = cross(b - a, c - a)
        with np.errstate(divide='ignore', invalid='ignore'):
            second, third = cross(at - a, c - a) / area, cross(b - a, at - a) / area
            weights = np.stack([1 - second - third, second, third], -1)
        inside = (weights >= -1e-6).all(-1) & (at >= 0).all(-1) & (at < SIDE).all(-1)
        row, column = at[inside, 1], at[inside, 0]
        self.owner[row, column] = np.broadcast_to(part[:, None], inside.shape)[inside]
        self.weights[row, column] = weights[inside]

    def spread(self, corners):
        """values given at the corners of the triangles, for every known texel"""
        owner, weights = self.owner[self.known], self.weights[self.known]
        return sum(corners[owner, corner] * weights[:, corner:corner + 1] for corner in range(3))

    def picture(self, values):
        """values of the known texels as a picture; what no triangle covers takes the value beside it"""
        full = np.zeros((SIDE, SIDE) + values.shape[1:], np.float32)
        full[self.known] = values
        return full[tuple(self.nearest)]
