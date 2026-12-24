"""Paints ../map.png, the plan of the field. Red is path, green is grass, blue is how deep the river is. 8 pixels to a metre, 128 metres across."""
import numpy as np
from PIL import Image
N, S = 1024, 128
y, x = np.mgrid[0:N, 0:N]; X = (x + .5) / N * S - S / 2; Z = (y + .5) / N * S - S / 2
rng = np.random.default_rng(3)
def noise(cell, seed):
    g = np.random.default_rng(seed).random((S // cell + 3, S // cell + 3)); u, v = (X + S / 2) / cell, (Z + S / 2) / cell; i, j = u.astype(int), v.astype(int); f, h = u - i, v - j; f, h = f * f * (3 - 2 * f), h * h * (3 - 2 * h)
    return (g[j, i] * (1 - f) + g[j, i + 1] * f) * (1 - h) + (g[j + 1, i] * (1 - f) + g[j + 1, i + 1] * f) * h
wob = (noise(4, 1) - .5) * 1.1 + (noise(2, 2) - .5) * .5
step = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
def curve(p, n=60):
    p = np.array([p[0]] + list(p) + [p[-1]], float); out = []
    for a, b, c, d in zip(p, p[1:], p[2:], p[3:]):
        for t in np.linspace(0, 1, n, endpoint=False): out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return np.array(out + [p[-1]])
def dist(line):
    d = np.full(X.shape, 1e9)
    for a, b in zip(line[::6], np.vstack([line[6::6], line[-1:]])):
        ab = b - a; t = np.clip(((X - a[0]) * ab[0] + (Z - a[1]) * ab[1]) / max(ab @ ab, 1e-9), 0, 1); d = np.minimum(d, np.hypot(X - a[0] - t * ab[0], Z - a[1] - t * ab[1]))
    return d
RIVER = [(-72, -9), (-46, -12), (-22, -20), (0, -17), (20, -20), (42, -13), (72, -18)]
PATHS = [[(0, 22), (0, 8), (0, -10)], [(0, -24), (0, -33)], [(0, 8), (-10, 10), (-22, 10)], [(0, 7), (10, 10), (23, 11)], [(0, -29), (-12, -30), (-25, -33)], [(0, -29), (12, -30), (24, -33), (33, -36)],
         [(0, 22), (13, 25), (25, 20), (23, 11)], [(0, 22), (-13, 25), (-26, 20), (-22, 10)], [(-22, 10), (-34, 5), (-40, -2)], [(23, 11), (34, 4), (38, -3)]]
ROUND = [(0, 8, 4.6), (-23, 7, 6.2), (23, 8, 5.4), (0, -38, 6), (-26, -36, 5.2), (27, -36, 5.5), (0, 22, 2.6), (0, -26.5, 3)]
river = dist(curve(RIVER)); water = 1 - step(2.6, 5.4, river + wob * .7)
path = np.zeros_like(X)
for p in PATHS: path = np.maximum(path, 1 - step(.95, 1.75, dist(curve(p)) + wob * .5))
for a, b, r in ROUND: path = np.maximum(path, 1 - step(r - .8, r, np.hypot(X - a, Z - b) + wob * .7))
shore = 1 - step(4.9, 6.6, river + wob)
grass = np.clip(1 - path * 1.5, 0, 1) * (1 - shore) * (.72 + .28 * step(.3, .6, noise(3, 5)))
Image.fromarray(np.round(np.stack([path * (1 - water), grass, water], -1) * 255).astype(np.uint8)).save("../map.png", optimize=True)
