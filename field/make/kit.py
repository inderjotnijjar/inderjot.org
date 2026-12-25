"""Shapes for extras.py: the same small set models.py uses, in plain numpy. z is up here; it becomes y when packed. Models face -y."""
import math, random
import numpy as np

hexc = lambda h: tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))
C = {k: hexc(v) for k, v in dict(
    petal="FFB81F", petal2="FF9414", petaltip="FFD75A", seed="5A2E1B", seed2="7A4222", skin="A8643A", skin2="C08049", green="5E9A3C", green2="3F7A35", leaf="74AE45", lime="8FC94A", root="A4683E", root2="C08A5A",
    wood="C27A48", wood2="A9623A", wood3="D8955E", pale="EADFD2", stone="B9AFC2", stone2="9C90AC", stone3="D6CCD6", cream="FFE9C9", white="FFF6E8", red="D9483B", red2="B9352F", roof="C9503A",
    rack="3B3558", rack2="4D4673", rack3="2A2545", glass="8CC9D6", glass2="B9E6E4", steel="8E8BA8", steel2="6D6A8C", chrome="D5DCEA", gold="F2A93B", hay="EBC15E", hay2="D9A544", pumpkin="F27A24", pumpkin2="D45A17",
    blue="4C7FB8", teal="3E9C98", rope="D9B88A", black="1E1830", lamp="FFD98A", led="8CFFC8", ledr="FF7A5A", cheek="F0653C", bark="8A5A48", dirt="8F5B3F", violet="8A5BD0", violet2="6A41B4", pink="F59AB0", sky="6FB7E8",
    fur="8E5A36", fur2="74472B", fur3="4A2C1E", muzzle="D9AE7E", felt="3F7F5A", brick="A8503F", ink="05030A", yellow="FFD21F", bronze="5F9A8C", bronze2="477A70", tan="C9A36B", tan2="A98350", beige="D8CDB4", beige2="B8AB90", brown="5B3524", rust="B0623A", rust2="8A4A2E", sand="E3BE8C", orange="F08A3C").items()}

# ---------- matrices ----------
def T(x=0, y=0, z=0): m = np.eye(4); m[:3, 3] = (x, y, z); return m
def S(x=1, y=None, z=None): y = x if y is None else y; z = x if z is None else z; return np.diag([x, y, z, 1.0])
def R(a, axis):
    c, s = math.cos(a), math.sin(a); m = np.eye(4); i, j = {"X": (1, 2), "Y": (2, 0), "Z": (0, 1)}[axis]; m[i, i] = m[j, j] = c; m[i, j] = -s; m[j, i] = s; return m
def E(rx=0, ry=0, rz=0): return R(rz, "Z") @ R(ry, "Y") @ R(rx, "X")
UP = R(math.pi / 2, "X")  # stands a flat shape up, facing -y

class Model:
    """parts are (vertices, faces, colour, glow)"""
    def __init__(s): s.parts = []; s.at = np.eye(4)
    def add(s, v, f, m, color, glow=0):
        v = np.asarray(v, float); m = s.at @ m; v = v @ m[:3, :3].T + m[:3, 3]
        if np.linalg.det(m[:3, :3]) < 0: f = [q[::-1] for q in f]
        s.parts.append((v, f, C[color] if isinstance(color, str) else color, glow)); return s
    def under(s, m):
        """draw what follows inside another frame:  with m.under(T(..)): ..."""
        class W:
            def __enter__(w): w.k = s.at; s.at = s.at @ m
            def __exit__(w, *a): s.at = w.k
        return W()

def box(m, size, loc=(0, 0, 0), color="wood", rot=(0, 0, 0), bevel=.04, taper=1, glow=0):
    h = np.array(size) / 2; b = min(bevel, min(size) * .45); g = [np.array([-a, -a + b, a - b, a]) for a in h] if b > 0 else [np.array([-a, a]) for a in h]; n = len(g[0]); ids = {}; vs = []; fs = []
    def vid(i, j, k):
        if (i, j, k) not in ids:
            p = np.array([g[0][i], g[1][j], g[2][k]])
            if b > 0:
                q = np.clip(p, -h + b, h - b); d = p - q; l = np.linalg.norm(d); p = q + d / l * b if l > 1e-9 else p
            if p[2] > 0: p[:2] *= taper
            ids[i, j, k] = len(vs); vs.append(p)
        return ids[i, j, k]
    for ax in range(3):
        for side in (0, n - 1):
            for u in range(n - 1):
                for w in range(n - 1):
                    q = []
                    for du, dw in ((0, 0), (1, 0), (1, 1), (0, 1)): c = [0, 0, 0]; c[ax] = side; c[(ax + 1) % 3] = u + du; c[(ax + 2) % 3] = w + dw; q.append(vid(*c))
                    fs.append(q if side else q[::-1])
    return m.add(vs, fs, T(*loc) @ E(*rot), color, glow)

def spin(m, prof, mat, color, n=16, glow=0, cap=True):
    """turns (radius, height) pairs round z"""
    vs = [(r * math.cos(a), r * math.sin(a), z) for r, z in prof for a in (j / n * math.tau for j in range(n))]; k = len(prof)
    fs = [[i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j] for i in range(k - 1) for j in range(n)]
    if cap: fs += [list(range(n))[::-1], [(k - 1) * n + j for j in range(n)]]
    return m.add(vs, fs, mat, color, glow)

def cyl(m, r, h, loc=(0, 0, 0), color="wood", rot=(0, 0, 0), r2=None, n=16, bevel=.03, glow=0):
    """stands on loc"""
    r2 = r if r2 is None else r2; b = min(bevel, h * .4, r * .5, max(r2, .001) * .9)
    prof = [(r - b, 0), (r - b * .3, b * .3), (r, b), (r2, h - b), (r2 - b * .3, h - b * .3), (r2 - b, h)] if b > 0 else [(r, 0), (r2, h)]
    return spin(m, prof, T(*loc) @ E(*rot), color, n, glow)

def ball(m, r, loc=(0, 0, 0), color="wood", rot=(0, 0, 0), n=16, k=10, glow=0, shape=None):
    vs = [(0, 0, -1)] + [(math.sin(p) * math.cos(a), math.sin(p) * math.sin(a), -math.cos(p)) for p in (i / k * math.pi for i in range(1, k)) for a in (j / n * math.tau for j in range(n))] + [(0, 0, 1)]
    if shape: vs = [shape(v) for v in vs]
    e = len(vs) - 1; at = lambda i, j: 1 + i * n + j % n
    fs = [[0, at(0, j + 1), at(0, j)] for j in range(n)] + [[at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)] for i in range(k - 2) for j in range(n)] + [[at(k - 2, j), at(k - 2, j + 1), e] for j in range(n)]
    r = r if isinstance(r, tuple) else (r, r, r); return m.add(vs, fs, T(*loc) @ E(*rot) @ S(*r), color, glow)

def tube(m, pts, r, color="wood", n=8, glow=0, close=True, mat=None):
    p = np.asarray(pts, float); t = np.gradient(p, axis=0); t /= np.linalg.norm(t, axis=1)[:, None] + 1e-12; d = p[-1] - p[0]; d = d / (np.linalg.norm(d) + 1e-9); up = np.array([0, 0, 1.0]) if abs(d[2]) < .8 else np.array([0, 1.0, 0]); vs = []
    for i in range(len(p)):
        s = np.cross(t[i], up); s = s / (np.linalg.norm(s) + 1e-9) if np.linalg.norm(s) > 1e-6 else np.array([1.0, 0, 0]); w = np.cross(s, t[i]); q = r(i / (len(p) - 1)) if callable(r) else r
        vs += [p[i] + (s * math.cos(a) + w * math.sin(a)) * q for a in (j / n * math.tau for j in range(n))]
    fs = [[i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j][::-1] for i in range(len(p) - 1) for j in range(n)]
    if close: fs += [list(range(n)), [(len(p) - 1) * n + j for j in range(n)][::-1]]
    return m.add(vs, fs, np.eye(4) if mat is None else mat, color, glow)

def ring(m, r, t, z, color, mat=None, n=40, w=6, glow=0):
    vs = [((r + t * math.cos(b)) * math.cos(a), (r + t * math.cos(b)) * math.sin(a), z + t * math.sin(b)) for a in (i / n * math.tau for i in range(n)) for b in (j / w * math.tau for j in range(w))]
    fs = [[i * w + j, (i + 1) % n * w + j, (i + 1) % n * w + (j + 1) % w, i * w + (j + 1) % w] for i in range(n) for j in range(w)]; return m.add(vs, fs, np.eye(4) if mat is None else mat, color, glow)

def lathe(m, prof, color, n=18, mat=None, glow=0):
    """a body along y: (y, z, half width, half height) sections, from -y to +y"""
    vs = [(w * math.cos(a), y, z + h * math.sin(a)) for y, z, w, h in prof for a in (j / n * math.tau for j in range(n))]; k = len(prof)
    fs = [[i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j][::-1] for i in range(k - 1) for j in range(n)] + [list(range(n)), [(k - 1) * n + j for j in range(n)][::-1]]; return m.add(vs, fs, np.eye(4) if mat is None else mat, color, glow)

def blade(m, L, W, color, mat, curl=.3, cup=.25, nx=4, ny=6, tip=.85, start=.06, glow=0):
    """a petal or leaf: grows along +y, face up +z"""
    vs = []
    for j in range(ny + 1):
        t = j / ny; w = W * max(0, math.sin(math.pi * min(1, (t * (1 - start) + start)) ** tip)) ** .72 if t < 1 else W * .05
        vs += [((i / nx * 2 - 1) * w, t * L, curl * L * (t - t * t * 1.6) + cup * abs(i / nx * 2 - 1) ** 2 * w) for i in range(nx + 1)]
    k = nx + 1; return m.add(vs, [[j * k + i, j * k + i + 1, (j + 1) * k + i + 1, (j + 1) * k + i] for j in range(ny) for i in range(nx)], mat, color, glow)

def flat(m, pts, mat, color, depth=.04, glow=0):
    """a flat shape with thickness, which may be concave"""
    pts = [tuple(p) for p in pts]; area = sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(pts, pts[1:] + pts[:1])); pts = pts if area > 0 else pts[::-1]; n = len(pts); left = list(range(n)); tris = []
    side = lambda a, b, c: (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
    while len(left) > 3:
        for i in range(len(left)):
            a, b, c = left[i - 1], left[i], left[(i + 1) % len(left)]; A, B, D = pts[a], pts[b], pts[c]
            if side(A, B, D) <= 1e-12: continue
            if any(side(A, B, pts[q]) >= -1e-12 and side(B, D, pts[q]) >= -1e-12 and side(D, A, pts[q]) >= -1e-12 for q in left if q not in (a, b, c)): continue
            tris.append([a, b, c]); left.pop(i); break
        else: break
    tris.append(left[:3]); vs = [(x, y, depth / 2) for x, y in pts] + [(x, y, -depth / 2) for x, y in pts]
    return m.add(vs, tris + [[i + n for i in t[::-1]] for t in tris] + [[i + n, (i + 1) % n + n, (i + 1) % n, i] for i in range(n)], mat, color, glow)
disc = lambda r, n=24, a0=0, a1=math.tau: [(r * math.cos(a0 + (a1 - a0) * i / n), r * math.sin(a0 + (a1 - a0) * i / n)) for i in range(n + (a1 - a0 < 6.28))]
HEART = [(.0165 * 16 * math.sin(t) ** 3, .0165 * (13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t))) for t in (i / 36 * math.tau for i in range(36))]

def head(m, r0, petals, color="seed", seeds=0, n=20, back=True):
    """a flower head facing +z"""
    for l, (num, L, W, tilt, col) in enumerate(petals):
        for i in range(num):
            a = (i + l * .5 + .15 * math.sin(i * 5.1 + l)) / num * math.tau; k = 1 + .07 * math.sin(i * 3.7 + l)
            blade(m, L * k, W, col, T(0, 0, -l * .075 * r0) @ R(a, "Z") @ T(0, r0 * .82, 0) @ R(tilt, "X"), curl=.22, nx=2 if r0 < .3 else 4, ny=4 if r0 < .3 else 6)
    ball(m, (r0, r0, r0 * .36), (0, 0, 0), color, n=n, k=8)
    for i in range(seeds): r = r0 * .93 * math.sqrt((i + .5) / seeds); a = i * 2.399963; u = r / r0; ball(m, (r0 * .055, r0 * .055, r0 * .07), (r * math.cos(a), r * math.sin(a), r0 * .36 * math.sqrt(max(0, 1 - u * u))), "green" if u < .3 else "seed2" if u < .72 else "gold", n=5, k=4)
    if back: ball(m, (r0 * .9, r0 * .9, r0 * .42), (0, 0, -r0 * .18), "green2", n=n, k=8)

# ---------- shading: how much sky each corner can see ----------
DIRS = np.array([(math.sqrt(1 - z * z) * math.cos(i * 2.399963), math.sqrt(1 - z * z) * math.sin(i * 2.399963), z) for i in range(36) for z in (math.sqrt(1 - (i + .5) / 36),)])
def bake(m, floats, keep=slice(None)):
    """keep picks which parts come back; the others still shade them"""
    allv = np.concatenate([p[0] for p in m.parts]); size = np.abs(allv).max(); tri = []; base = 0
    for v, f, *_ in m.parts: tri += [[q[0] + base, q[j] + base, q[j + 1] + base] for q in f for j in range(1, len(q) - 1)]; base += len(v)
    V = allv
    if not floats: k = len(V); s = size * 3; V = np.concatenate([V, [(-s, -s, 0), (s, -s, 0), (s, s, 0), (-s, s, 0)]]); tri += [[k, k + 1, k + 2], [k, k + 2, k + 3]]
    tri = np.array(tri); A = V[tri[:, 0]]; e1 = V[tri[:, 1]] - A; e2 = V[tri[:, 2]] - A; lo = V[tri].min(1); hi = V[tri].max(1); reach = min(2.2, max(.25, size * .5))
    def sky(o, n):
        near = np.flatnonzero(np.all((lo < o + reach) & (hi > o - reach), 1)); a, u, w = A[near], e1[near], e2[near]
        h = (a - o) @ n; up = np.maximum(h, np.maximum(h + u @ n, h + w @ n)) > 0; a, u, w = a[up], u[up], w[up]   # nothing behind the surface can be in the way
        t = np.cross(n, (0, 1.0, 0) if abs(n[1]) < .9 else (1.0, 0, 0)); t /= np.linalg.norm(t); D = DIRS @ np.array([t, np.cross(n, t), n])
        P = np.cross(D[:, None], w[None]); det = (P * u).sum(-1); ok = np.abs(det) > 1e-10; inv = np.where(ok, 1 / np.where(ok, det, 1), 0); s = o - a; U = (P * s).sum(-1) * inv; Q = np.cross(s, u); W = (D @ Q.T) * inv; d = (Q * w).sum(-1) * inv
        d = np.where(ok & (U >= 0) & (W >= 0) & (U + W <= 1) & (d > 1e-5) & (d < reach), d, np.inf).min(1) if len(a) else np.full(len(D), np.inf); return np.where(np.isfinite(d), 1 - (np.minimum(d, reach) / reach) ** .8, 0).sum()
    vs, ns, cs, fx, ts = [], [], [], [], []
    for v, f, c, glow in m.parts[keep]:
        acc = np.zeros_like(v); fn = []
        for q in f: n = sum(np.cross(v[q[i]], v[q[(i + 1) % len(q)]]) for i in range(len(q))); fn.append(n); acc[q] += n
        seen = {}
        for q, n in zip(f, fn):
            l = np.linalg.norm(n)
            if l < 1e-12: continue
            n = n / l; idx = []
            for i in q:
                a = acc[i]; la = np.linalg.norm(a); a = a / la if la > 1e-12 else n; nn = a if a @ n > .64 else n; key = (i, *np.round(nn, 2))
                if key not in seen: seen[key] = len(vs); vs.append(v[i]); ns.append(nn); cs.append(c); fx.append((max(0, 1 - sky(v[i] + nn * .012 * max(.3, min(1, size)), nn) / 36 * 1.25), glow))
                idx.append(seen[key])
            ts += [(idx[0], idx[j], idx[j + 1]) for j in range(1, len(idx) - 1)]
    swap = lambda a: np.array([(p[0], p[2], -p[1]) for p in a], np.float32); return swap(vs), swap(ns), np.array(cs, np.float32), np.array(fx, np.float32), np.array(ts, np.uint32)
