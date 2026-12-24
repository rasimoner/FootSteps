"""Speckles without a pattern, the same every time: numbers from a point in space."""
import numpy as np

SALTS = (0, 17, 41)


def number_at(cells, salt=0):
    """a number between 0 and 1 for every cell of a grid"""
    x, y, z = (cells[..., axis].astype(np.int64).astype(np.uint32) for axis in range(3))
    n = x * np.uint32(374761393) + y * np.uint32(668265263) + z * np.uint32(873357470) + np.uint32(salt * 2654435)
    n = (n ^ (n >> np.uint32(13))) * np.uint32(1274126177)
    return (n ^ (n >> np.uint32(16))) / 4294967296


def noise(points):
    """0 to 1, changing softly from one unit to the next"""
    cell = np.floor(points)
    part = points - cell
    part = part * part * (3 - 2 * part)
    total = 0
    for corner in np.ndindex(2, 2, 2):
        weight = np.prod(np.where(corner, part, 1 - part), axis=-1)
        total = total + weight * number_at(cell + corner)
    return total


def clouds(points):
    """noise with finer noise in it"""
    return noise(points) * .5 + noise(points * 2.03 + 7) * .27 + noise(points * 4.1 + 3) * .15 + noise(points * 8.2) * .08


def dots(points):
    """the distance to the nearest of many scattered points, about one to a unit"""
    cell, nearest = np.floor(points), np.full(points.shape[:-1], 9.)
    for step in np.ndindex(3, 3, 3):
        there = cell + np.array(step) - 1
        seed = np.stack([number_at(there, salt) for salt in SALTS], -1)
        nearest = np.minimum(nearest, np.linalg.norm(there + seed - points, axis=-1))
    return nearest
