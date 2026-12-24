"""What hair adds to the shape of a head: how far it stands off the skin, and the loose strands on top of it."""
import numpy as np
from scipy.spatial import cKDTree

from .growth import HAIR, USUAL

LOOSE_STRANDS, SMOOTH_POINTS, CURLY_POINTS = 620, 5, 7
SHORTEST_BEARD = .045        # shorter hairs are only painted
BEARD_SHARE = .8


def stand_off(head, paths):
    """how far the hair reaches over every point of the skin: four in five hairs stay below"""
    points = paths.reshape(-1, 3)
    beside = cKDTree(head.skin).query(points, workers=-1)[1]
    height = np.maximum(((points - head.skin[beside]) * head.normal[beside]).sum(1), 0)
    order = np.lexsort((height, beside))
    beside, height = beside[order], height[order]
    first, amount = np.searchsorted(beside, np.arange(head.count)), np.bincount(beside, minlength=head.count)
    return np.where(amount > 5, height[np.minimum(first + (amount * .8).astype(int), len(height) - 1)], 0)


def hair_volume(head, style, strands):
    if strands is None:
        return np.zeros(head.count)
    return head.evened(stand_off(head, strands['paths']) * {**USUAL, **HAIR[style]}['hull'], 5)


def beard_volume(head, strands):
    paths = strands['paths']
    if np.linalg.norm(paths[:, -1] - paths[:, 0], axis=1).mean() <= SHORTEST_BEARD:
        return np.zeros(head.count)
    return head.evened(stand_off(head, paths) * BEARD_SHARE, 2)


def _resampled(paths, count):
    before, after = np.linspace(0, 1, paths.shape[1]), np.linspace(0, 1, count)
    left = np.clip(np.searchsorted(before, after) - 1, 0, len(before) - 2)
    share = ((after - before[left]) / (before[left + 1] - before[left]))[None, :, None]
    return paths[:, left] * (1 - share) + paths[:, left + 1] * share


def loose_strands(head, strands, volume, random):
    """the longest strands whose tips stand clear; the game grows neighbours around each one"""
    paths, (points, normal) = strands['paths'], head.raised(volume)
    beside = cKDTree(points).query(paths[:, -1], workers=-1)[1]
    clear = ((paths[:, -1] - points[beside]) * normal[beside]).sum(1)
    length = np.linalg.norm(np.diff(paths, axis=1), axis=2).sum(1)
    long = np.nonzero((clear > -.012) & (length > .5 * np.percentile(length, 95)))[0]
    chosen = random.permutation(long)[:LOOSE_STRANDS]
    return {'paths': _resampled(paths[chosen], CURLY_POINTS if strands['curly'] else SMOOTH_POINTS), 'tone': strands['tone'][chosen],
            'normal': strands['normal'][chosen], 'curly': strands['curly']}
