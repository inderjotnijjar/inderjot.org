"""Models for Walk the field, built with Blender's Python module and packed into ../world.bin.
Run:  pip install bpy numpy  &&  python models.py
Every model is a set of bevelled parts with a flat colour, plus shading baked per corner (how much sky each corner can see)."""
import bpy, bmesh, json, math, random, struct, sys
import numpy as np
from mathutils import Matrix, Vector, Euler
from mathutils.bvhtree import BVHTree

R = random.Random(4)
hexc = lambda h: tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))
C = {k: hexc(v) for k, v in dict(
    petal="FFB81F", petal2="FF9414", petaltip="FFD75A", seed="5A2E1B", seed2="7A4222", skin="A8643A", skin2="C08049", green="5E9A3C", green2="3F7A35", leaf="74AE45", root="A4683E", root2="C08A5A",
    wood="C27A48", wood2="A9623A", wood3="D8955E", stone="B9AFC2", stone2="9C90AC", stone3="D6CCD6", cream="FFE9C9", white="FFF6E8", red="D9483B", red2="B9352F", roof="C9503A",
    rack="3B3558", rack2="4D4673", rack3="2A2545", glass="8CC9D6", glass2="B9E6E4", steel="8E8BA8", steel2="6D6A8C", gold="F2A93B", hay="EBC15E", hay2="D9A544", pumpkin="F27A24", pumpkin2="D45A17",
    blue="4C7FB8", teal="3E9C98", rope="D9B88A", black="1E1830", lamp="FFD98A", led="8CFFC8", ledr="FF7A5A", cheek="F0653C", bark="8A5A48", dirt="8F5B3F").items()}

class Model:
    """parts are (vertices, faces, colour, glow, smooth)"""
    def __init__(s): s.parts = []
    def add(s, bm, m, color, glow=0, two=False):
        bm.transform(m); bm.normal_update(); bm.verts.index_update(); bm.verts.ensure_lookup_table()
        s.parts.append(([v.co.copy() for v in bm.verts], [[v.index for v in f.verts] for f in bm.faces], C[color] if isinstance(color, str) else color, glow, two)); bm.free(); return s

def place(loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1)):
    return Matrix.Translation(loc) @ Euler(rot).to_matrix().to_4x4() @ Matrix.Diagonal((*scale, 1))
# z is up here; it becomes y when packed

def box(m, size, loc=(0, 0, 0), color="wood", rot=(0, 0, 0), bevel=.04, seg=2, taper=1, glow=0):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts:
        k = taper if v.co.z > 0 else 1
        v.co = Vector((v.co.x * size[0] * k, v.co.y * size[1] * k, v.co.z * size[2]))
    b = min(bevel, min(size) * .45)
    if b > 0: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=b, segments=seg, profile=.6, affect="EDGES")
    return m.add(bm, place(loc, rot), color, glow)

def cyl(m, r, h, loc=(0, 0, 0), color="wood", rot=(0, 0, 0), r2=None, n=16, bevel=.03, seg=2, glow=0):
    """stands on loc"""
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=n, radius1=r, radius2=r if r2 is None else r2, depth=h)
    if bevel:
        rim = [e for e in bm.edges if abs(e.verts[0].co.z - e.verts[1].co.z) < 1e-5]
        bmesh.ops.bevel(bm, geom=rim, offset=min(bevel, h * .4), segments=seg, profile=.6, affect="EDGES")
    return m.add(bm, place(loc, rot) @ Matrix.Translation((0, 0, h / 2)), color, glow)

def ball(m, r, loc=(0, 0, 0), color="wood", rot=(0, 0, 0), n=16, k=10, glow=0, shape=None):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=n, v_segments=k, radius=1)
    if shape:
        for v in bm.verts: v.co = Vector(shape(v.co))
    return m.add(bm, place(loc, rot, r if isinstance(r, tuple) else (r, r, r)), color, glow)

def tube(m, pts, r, color="wood", n=8, glow=0, close=True):
    pts = [Vector(p) for p in pts]; bm = bmesh.new(); rings = []; up = Vector((0, 0, 1)) if abs((pts[-1] - pts[0]).normalized().z) < .8 else Vector((0, 1, 0))
    for i, p in enumerate(pts):
        t = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized(); s = t.cross(up).normalized(); w = s.cross(t); q = r(i / (len(pts) - 1)) if callable(r) else r
        rings.append([bm.verts.new(p + (s * math.cos(a) + w * math.sin(a)) * q) for a in (j / n * math.tau for j in range(n))])
    for a, b in zip(rings, rings[1:]):
        for j in range(n): bm.faces.new((a[j], a[(j + 1) % n], b[(j + 1) % n], b[j]))
    if close: bm.faces.new(rings[0]); bm.faces.new(rings[-1][::-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); return m.add(bm, Matrix(), color, glow)

def blade(m, L, W, color, mat, curl=.3, cup=.25, nx=4, ny=6, tip=.85, start=.06, thick=.012):
    """a petal or leaf: grows along +y, face up +z"""
    bm = bmesh.new(); g = []
    for j in range(ny + 1):
        t = j / ny; w = W * math.sin(math.pi * min(1, (t * (1 - start) + start)) ** tip) ** .72 if t < 1 else W * .05
        g.append([bm.verts.new(((i / nx * 2 - 1) * w, t * L, curl * L * (t - t * t * 1.6) + cup * abs(i / nx * 2 - 1) ** 2 * w)) for i in range(nx + 1)])
    for j in range(ny):
        for i in range(nx): bm.faces.new((g[j][i], g[j][i + 1], g[j + 1][i + 1], g[j + 1][i]))
    return m.add(bm, mat, color, 0, True)

def gable(m, w, d, h, loc, color, over=.2, t=.1):
    """two roof slabs, ridge along y"""
    a = math.atan2(h, w / 2); L = math.hypot(h, w / 2) + over
    for s in (-1, 1): box(m, (L, d + over * 2, t), (loc[0] + s * (w / 4 + over / 2 * math.cos(a) * .9), loc[1], loc[2] + h / 2 - over / 2 * math.sin(a) * .9 + t / 2), color, (0, s * a, 0), .03)

def shingles(m, w, d, h, loc, cols, over=.25, rows=6, across=9):
    a = math.atan2(h, w / 2); L = math.hypot(h, w / 2) + over
    for s in (-1, 1):
        for r in range(rows):
            t = (r + .5) / rows * L; x = s * (w / 2 + over * math.cos(a) - t * math.cos(a)); z = loc[2] - over * math.sin(a) + t * math.sin(a)
            for k in range(across):
                off = .5 if r % 2 else 0; y = -d / 2 - over + (k + .5 + off * .5) / (across + .5) * (d + 2 * over)
                box(m, (L / rows * 1.35, (d + 2 * over) / across * .94, .07), (loc[0] + x, loc[1] + y, z + .05 + R.random() * .02), cols[(k * 7 + r * 3 + R.randrange(2)) % len(cols)], (0, s * (a + .07), (R.random() - .5) * .05), .025, 1)
    box(m, (.2, d + over * 2 + .06, .16), (loc[0], loc[1], loc[2] + h + .08), cols[0], (0, 0, 0), .05)

# ---------------------------------------------------------------- flowers and you
def head(m, R0, petals, z=0, skin="seed", seeds=0, back=True, at=Matrix(), n=20):
    """faces +z"""
    def put(f, *a, **k):
        tmp = Model(); f(tmp, *a, **k)
        for p in tmp.parts: m.parts.append(([at @ v for v in p[0]], *p[1:]))
    for l, (num, L, W, tilt, col) in enumerate(petals):
        for i in range(num):
            a = (i + l * .5 + .15 * math.sin(i * 5.1 + l)) / num * math.tau; k = 1 + .07 * math.sin(i * 3.7 + l)
            put(blade, L * k, W, col, Matrix.Translation((0, 0, z - l * .025 * R0 * 3)) @ Matrix.Rotation(a, 4, "Z") @ Matrix.Translation((0, R0 * .82, 0)) @ Matrix.Rotation(tilt, 4, "X"), curl=.22, nx=2 if R0 < .3 else 4, ny=4 if R0 < .3 else 6)
    put(ball, (R0, R0, R0 * .36), (0, 0, z), skin, n=n, k=8)
    if seeds:
        for i in range(seeds):
            r = R0 * .93 * math.sqrt((i + .5) / seeds); a = i * 2.399963; h = R0 * .36 * math.sqrt(max(0, 1 - (r / R0) ** 2)); u = r / R0
            put(ball, (R0 * .052, R0 * .052, R0 * .07), (r * math.cos(a), r * math.sin(a), z + h), "green" if u < .3 else "seed2" if u < .72 else "gold", n=5, k=4)
    if back: put(ball, (R0 * .9, R0 * .9, R0 * .42), (0, 0, z - R0 * .18), "green2", n=n, k=8)

def crop():
    m = Model(); tube(m, [(0, 0, 0), (.02, 0, .35), (-.01, 0, .75), (0, -.05, 1.02)], lambda t: .042 - .014 * t, "green", 6)
    for i, (a, z, L) in enumerate([(.4, .28, .42), (2.6, .42, .40), (4.6, .58, .34), (1.4, .72, .28)]): blade(m, L, L * .34, "leaf" if i % 2 else "green", place((0, 0, z), (0, 0, a)) @ Matrix.Rotation(.45, 4, "X"), curl=.25, nx=2, ny=4)
    head(m, .17, [(13, .21, .062, .25, "petal"), (13, .20, .060, .02, "petal2")], at=Matrix.Translation((0, -.07, 1.06)) @ Matrix.Rotation(math.radians(66), 4, "X"), n=12); return m

def cropfar():
    m = Model(); tube(m, [(0, 0, 0), (0, -.05, 1.02)], .036, "green", 3, close=False)
    for a, z, L in ((.4, .30, .42), (2.9, .5, .38)): blade(m, L, L * .36, "leaf", place((0, 0, z), (0, 0, a)) @ Matrix.Rotation(.45, 4, "X"), nx=1, ny=2)
    at = Matrix.Translation((0, -.07, 1.06)) @ Matrix.Rotation(math.radians(66), 4, "X")
    for i in range(11): blade(m, .22, .078, "petal" if i % 2 else "petal2", at @ Matrix.Rotation(i / 11 * math.tau, 4, "Z") @ Matrix.Translation((0, .14, 0)) @ Matrix.Rotation(.14, 4, "X"), nx=1, ny=2)
    tmp = Model(); ball(tmp, (.17, .17, .06), n=8, k=4); p = tmp.parts[0]; m.parts.append(([at @ v for v in p[0]], p[1], C["seed"], 0, False)); return m
def drop():
    m = Model(); ball(m, .15, (0, 0, 0), "glass2", n=14, k=10, glow=.45, shape=lambda v: (v[0] * (1 - max(0, v[2]) * .75), v[1] * (1 - max(0, v[2]) * .75), v[2] * (1.65 if v[2] > 0 else 1))); ball(m, (.035, .02, .05), (-.05, -.12, .02), "white", n=8, k=6, glow=1); return m
def post():
    m = Model(); box(m, (.26, .26, 1.15), (0, 0, .57), "steel2", bevel=.05); return m
def tallstem():
    m = Model(); tube(m, [(0, 0, 0), (.06, 0, .9), (-.05, 0, 1.9), (0, 0, 2.9), (0, -.12, 3.25)], lambda t: .14 - .05 * t, "green", 10)
    for i, (a, z, L) in enumerate([(.3, .5, 1.25), (2.7, .85, 1.2), (4.8, 1.2, 1.05), (1.5, 1.6, .95), (3.6, 2.0, .8), (5.6, 2.35, .65)]): blade(m, L, L * .36, "leaf" if i % 2 else "green", place((0, 0, z), (0, 0, a)) @ Matrix.Rotation(.55, 4, "X"), curl=.28, nx=4, ny=8)
    return m
def tallface():
    m = Model(); head(m, .62, [], seeds=260, n=28); return m
def tallpetal():
    m = Model(); blade(m, .78, .20, "petal", Matrix(), curl=.2, nx=4, ny=8); return m

def you_body():
    m = Model(); tube(m, [(0, 0, .40), (0, .03, .62), (0, .04, .86), (0, 0, 1.12)], lambda t: .135 - .05 * t + .03 * math.sin(t * 3.1), "green", 14); ball(m, (.15, .14, .11), (0, 0, .42), "green2"); 
    tube(m, [(-.13, -.02, .93), (0, -.115, .90), (.13, -.02, .93), (0, .125, .95), (-.13, -.02, .93)], .036, "red", 8); box(m, (.085, .035, .24), (.06, -.13, .80), "red", (.12, .15, 0), .015); box(m, (.075, .03, .18), (-.01, -.135, .82), "red2", (.12, -.2, 0), .015); return m
def you_leg():
    m = Model(); tube(m, [(0, 0, .02), (0, 0, -.16), (0, -.01, -.33)], lambda t: .062 - .008 * t, "root", 9); ball(m, (.10, .16, .072), (0, -.055, -.35), "root")
    for x in (-.058, 0, .058): ball(m, (.036, .062, .04), (x, -.20, -.365), "root2", n=8, k=6)
    return m
def you_arm():
    m = Model(); tube(m, [(0, 0, 0), (.10, 0, .01), (.18, 0, .02)], .03, "green", 8); blade(m, .46, .15, "leaf", Matrix.Translation((.13, 0, .015)) @ Matrix.Rotation(-math.pi / 2, 4, "Z"), curl=.3, nx=4, ny=8); return m
def you_head():
    m = Model(); face = Matrix.Rotation(math.pi / 2, 4, "X")
    head(m, .37, [(15, .36, .105, .16, "petal"), (15, .33, .10, -.02, "petal2")], at=face, n=30, skin="skin")
    for i in range(150):
        r = .36 * math.sqrt((i + .5) / 150); a = i * 2.399963; x, z = r * math.cos(a), r * math.sin(a)
        if abs(abs(x) - .13) < .10 and -.07 < z < .19 or abs(x) < .15 and -.20 < z < -.05: continue
        ball(m, (.019, .014, .019), (x, -.133 * math.sqrt(max(0, 1 - (r / .37) ** 2)), z), "skin2", n=6, k=4)
    for s in (-1, 1): ball(m, (.082, .035, .102), (s * .135, -.112, .058), "white", n=16, k=10); ball(m, (.052, .02, .034), (s * .235, -.092, -.07), "cheek", n=12, k=6)
    tube(m, [((t / 10 - .5) * .22, -.128 + ((t / 10 - .5) * .22) ** 2 * .6, -.085 - .06 * math.sin(t / 10 * math.pi)) for t in range(11)], lambda t: .005 + .011 * math.sin(math.pi * t), "cream", 7); return m
def you_eye():
    m = Model(); ball(m, (.044, .018, .058), (0, 0, 0), "black", n=14, k=8); ball(m, (.013, .008, .015), (-.014, -.016, .022), "white", n=8, k=6, glow=.3); return m

# ---------------------------------------------------------------- five places
def rack(m, x, y, w, d, h, z=0, lights=True, face=(0, -1)):
    box(m, (w, d, h), (x, y, z + h / 2), "rack", bevel=.06)
    n = max(2, int(h / .34))
    for i in range(n):
        zz = z + .2 + i * (h - .3) / n
        for fx, fy in (face, ) if isinstance(face[0], int) else face:
            W = (w if fy else d) - .22; box(m, (W if fy else .06, .06 if fy else W, .22), (x + fx * w / 2, y + fy * d / 2, zz + .05), "rack2" if i % 2 else "rack3", bevel=.02, seg=1)
            if lights:
                for k in range(3): u = -W / 2 + .12 + k * .13; box(m, (.07, .04, .05) if fy else (.04, .07, .05), (x + (fx * (w / 2 + .035) if fx else u), y + (fy * (d / 2 + .035) if fy else u), zz + .06), "led" if (i * 5 + k * 3) % 7 else "ledr", bevel=0, glow=1)
def castle():
    m = Model(); F = ((0, -1), (1, 0))
    cyl(m, 3.9, .22, (0, 0, 0), "stone2", n=40, bevel=.08)
    for x, y in ((-2.1, -1.7), (2.1, -1.7), (-2.1, 1.7), (2.1, 1.7)):
        rack(m, x, y, 1.25, 1.25, 3.5, .2, face=F); box(m, (1.55, 1.55, .22), (x, y, 3.78), "stone", bevel=.06)
        for i in range(3):
            for j in range(3):
                if i != 1 or j != 1:
                    if (i + j) % 2 == 0: box(m, (.36, .36, .38), (x + (i - 1) * .58, y + (j - 1) * .58, 4.05), "stone3", bevel=.05)
    for y in (1.7, ): rack(m, 0, y, 3.0, .8, 2.3, .2, face=((0, -1), ))
    for x in (-2.1, 2.1): rack(m, x, 0, .8, 2.2, 2.3, .2, face=((1 if x > 0 else -1, 0), ))
    for s in (-1, 1): rack(m, s * 1.05, -1.7, .85, .7, 2.3, .2, face=((0, -1), ))
    box(m, (3.1, .8, .5), (0, -1.7, 2.6), "stone", bevel=.07)
    for i in range(5): box(m, (.36, .5, .32), (-1.2 + i * .6, -1.7, 2.98), "stone3", bevel=.05)
    box(m, (1.25, .12, 1.7), (0, -1.45, 1.1), "wood2", bevel=.04)
    for i in range(4): box(m, (.07, .16, 1.75), (-.45 + i * .3, -1.52, 1.1), "gold", bevel=.02)
    box(m, (1.7, .9, 3.4), (0, .5, 1.9), "rack2", bevel=.08); rack(m, 0, .45, 1.5, .95, 4.6, .2, face=F); box(m, (1.9, 1.4, .24), (0, .45, 4.9), "stone", bevel=.07)
    for x in (-.7, 0, .7):
        for y in (-.1, 1.0): box(m, (.36, .3, .36), (x, y, 5.18), "stone3", bevel=.05)
    tube(m, [(0, .45, 5), (0, .45, 6.9)], .05, "gold", 8); ball(m, .11, (0, .45, 6.95), "gold")
    return m
def flag():
    m = Model(); bm = bmesh.new(); g = [[bm.verts.new((i / 8 * 1.5, 0, -(j / 3) * .8 * (1 if i < 8 or j != 1 else 1))) for j in range(4)] for i in range(9)]
    for i in range(8):
        for j in range(3): bm.faces.new((g[i][j], g[i + 1][j], g[i + 1][j + 1], g[i][j + 1]))
    m.add(bm, Matrix(), "red", 0, True); return m
def tower():
    m = Model(); cyl(m, 1.75, .3, (0, 0, 0), "stone2", n=32, bevel=.08); cyl(m, 1.35, .3, (0, 0, .28), "stone", n=32, bevel=.08)
    z, r = .55, 1.05
    for i in range(6): cyl(m, r, .72, (0, 0, z), "cream" if i % 2 == 0 else "red", r2=r - .07, n=28, bevel=.02); z += .72; r -= .07
    cyl(m, 1.0, .16, (0, 0, z), "wood2", n=28, bevel=.05)
    for i in range(12): a = i / 12 * math.tau; tube(m, [(.9 * math.cos(a), .9 * math.sin(a), z + .1), (.9 * math.cos(a), .9 * math.sin(a), z + .5)], .025, "steel2", 5)
    tube(m, [(.9 * math.cos(i / 24 * math.tau), .9 * math.sin(i / 24 * math.tau), z + .5) for i in range(25)], .035, "steel2", 6)
    for i in range(6): a = i / 6 * math.tau; tube(m, [(.5 * math.cos(a), .5 * math.sin(a), z + .1), (.5 * math.cos(a), .5 * math.sin(a), z + 1.1)], .035, "steel2", 5)
    cyl(m, .78, .6, (0, 0, z + 1.08), "red2", r2=.08, n=28, bevel=.02); ball(m, .12, (0, 0, z + 1.72), "gold")
    box(m, (.62, .14, 1.0), (0, -1.0, 1.0), "wood2", bevel=.05); return m
def bulb():
    m = Model(); ball(m, .36, (0, 0, 0), "lamp", glow=1, n=18, k=12); return m
def lantern():
    m = Model(); cyl(m, .20, .14, (0, 0, 0), "stone2", n=8, bevel=.03); box(m, (.13, .13, 1.15), (0, 0, .7), "wood2", bevel=.03); box(m, (.40, .40, .08), (0, 0, 1.3), "steel2", bevel=.02)
    for x in (-1, 1):
        for y in (-1, 1): box(m, (.045, .045, .40), (x * .15, y * .15, 1.53), "steel2", bevel=.01, seg=1)
    cyl(m, .32, .22, (0, 0, 1.73), "steel2", (0, 0, math.pi / 4), r2=.06, n=4, bevel=.02); return m
def lamp():
    m = Model(); box(m, (.24, .24, .34), (0, 0, 1.53), "lamp", bevel=.04, glow=1); return m
def lever():
    m = Model(); box(m, (.5, .34, .2), (0, 0, .1), "stone2", bevel=.05); return m
def stick():
    m = Model(); tube(m, [(0, 0, 0), (0, 0, .72)], .04, "steel2", 8); ball(m, .13, (0, 0, .78), "red"); return m
def scalebase():
    m = Model(); cyl(m, 1.5, .24, (0, 0, 0), "stone2", n=32, bevel=.08); cyl(m, 1.05, .22, (0, 0, .22), "stone", n=32, bevel=.07)
    cyl(m, .26, 3.7, (0, 0, .4), "gold", r2=.17, n=16, bevel=.04); ball(m, .34, (0, 0, .75), "gold"); ball(m, .24, (0, 0, 4.15), "gold"); return m
def beam():
    m = Model(); tube(m, [(-3.1 + i / 12 * 6.2, 0, .20 - .20 * abs(i / 6 - 1) ** 2) for i in range(13)], lambda t: .13 - .05 * abs(t * 2 - 1), "gold", 10)
    for s in (-1, 1): ball(m, .13, (s * 3.1, 0, 0), "gold")
    return m
def pan():
    m = Model(); cyl(m, 1.45, .16, (0, 0, -.16), "gold", n=36, bevel=.05); cyl(m, 1.28, .04, (0, 0, 0), "wood3", n=36, bevel=.01)
    for i in range(3): a = i / 3 * math.tau + .5; tube(m, [(1.35 * math.cos(a), 1.35 * math.sin(a), 0), (0, 0, 2.6)], .025, "rope", 5)
    return m
def firm():
    m = Model(); box(m, (.85, .85, 1.7), (0, 0, .9), "blue", bevel=.04)
    for i in range(6):
        for s, t in ((0, -1), (1, 0), (-1, 0)):
            for k in range(3): u = (k - 1) * .24; box(m, (.17, .03, .17) if t else (.03, .17, .17), (s * .43 if s else u, t * .43 if t else u, .28 + i * .26), "glass2" if (i * 3 + k) % 4 else "lamp", bevel=0, glow=0 if (i * 3 + k) % 4 else .8)
    box(m, (.5, .5, .3), (0, 0, 1.88), "blue", bevel=.03); tube(m, [(0, 0, 2), (0, 0, 2.5)], .02, "steel", 5); return m
def state():
    m = Model()
    for i in range(3): box(m, (1.75 - i * .16, 1.15 - i * .16, .1), (0, 0, .06 + i * .1), "stone3", bevel=.02)
    box(m, (1.1, .6, .66), (0, .08, .66), "white", bevel=.02)
    for i in range(6): cyl(m, .062, .66, (-.6 + i * .24, -.34, .33), "white", n=10, bevel=.01)
    box(m, (1.5, .95, .12), (0, 0, 1.05), "stone3", bevel=.02); cyl(m, .36, .26, (0, 0, 1.1), "white", n=20, bevel=.02); ball(m, (.36, .36, .36), (0, 0, 1.36), "teal", n=20, k=12); tube(m, [(0, 0, 1.7), (0, 0, 2.0)], .025, "gold", 5); return m
def greenhouse():
    m = Model(); box(m, (4.6, 3.4, .24), (0, 0, .12), "stone2", bevel=.07)
    for x in (-2.1, 0, 2.1):
        for y in (-1.5, 1.5): box(m, (.13, .13, 2.0), (x, y, 1.2), "white", bevel=.03)
    for y in (-1.5, 1.5):
        if y > 0 : box(m, (4.3, .12, .12), (0, y, 1.2), "white", bevel=.03)
        box(m, (4.4, .15, .15), (0, y, 2.2), "white", bevel=.03)
    for x in (-2.1, 2.1): box(m, (.15, 3.1, .15), (x, 0, 2.2), "white", bevel=.03); box(m, (.12, 3.0, .12), (x, 0, 1.2), "white", bevel=.03); tube(m, [(x, -1.5, 2.2), (x, 0, 3.3), (x, 1.5, 2.2)], .06, "white", 6)
    tube(m, [(-2.2, 0, 3.3), (2.2, 0, 3.3)], .07, "white", 6)
    for y in (-1.5, 1.5): box(m, (4.1, .08, .55), (0, y, .52), "wood", bevel=.03)
    for x in (-1.2, 1.2):
        box(m, (1.5, 1.7, .5), (x, .3, .48), "wood2", bevel=.05); box(m, (1.34, 1.54, .06), (x, .3, .73), "dirt", bevel=.02)
    return m
def shade():
    m = Model(); L = math.hypot(1.5, 1.1) + .12
    for i in range(8): box(m, (.53, L, .06), (-1.93 + i * .551, L / 2, 0), "rack2" if i % 2 else "rack", bevel=.02, seg=1)
    return m
def house():
    m = Model(); box(m, (3.0, 2.5, .22), (0, 0, .11), "stone2", bevel=.05); box(m, (2.7, 2.2, 1.8), (0, 0, 1.1), "cream", bevel=.03)
    for i in range(6): box(m, (2.74, 2.24, .025), (0, 0, .42 + i * .27), "wood3", bevel=0)
    for s in (-1, 1):
        bm = bmesh.new(); vs = [bm.verts.new(v) for v in ((-1.35, s * 1.1, 1.98), (1.35, s * 1.1, 1.98), (0, s * 1.1, 3.1))]; bm.faces.new(vs if s < 0 else vs[::-1]); m.add(bm, Matrix(), "cream")
    shingles(m, 2.7, 2.2, 1.15, (0, 0, 1.98), ["roof", "red", "red2"], rows=6, across=8)
    box(m, (.62, .1, 1.15), (.55, -1.12, .82), "teal", bevel=.03); ball(m, .045, (.75, -1.2, .8), "gold", n=8, k=6)
    for x, y, a in ((-.62, -1.12, 0), (1.37, .1, math.pi / 2)): box(m, (.78, .08, .72), (x, y, 1.2), "white", (0, 0, a), .02)
    box(m, (.42, .42, 1.0), (-.75, .5, 3.0), "red2", bevel=.04); box(m, (.52, .52, .12), (-.75, .5, 3.5), "stone", bevel=.03); return m
def window():
    m = Model()
    for x, y, a in ((-.62, -1.17, 0), (1.42, .1, math.pi / 2)):
        for u in (-.17, .17):
            for w in (-.15, .15): c, s = math.cos(a), math.sin(a); box(m, (.29, .03, .25), (x + c * u, y + s * u, 1.2 + w), "lamp", (0, 0, a), .01, 1, glow=1)
    return m
def center():
    m = Model(); box(m, (6.2, 3.6, .25), (0, 0, .12), "stone2", bevel=.06); box(m, (5.8, 3.2, 2.4), (0, 0, 1.4), "steel", bevel=.08)
    for i in range(14): box(m, (.09, 3.26, 2.1), (-2.7 + i * .415, 0, 1.4), "steel2", bevel=.02, seg=1)
    for i in range(5): rack(m, -2.1 + i * 1.05, -1.62, .82, .16, 1.6, .5)
    for i in range(3): box(m, (1.35, 1.35, .5), (-1.9 + i * 1.9, .3, 2.85), "stone", bevel=.06); cyl(m, .55, .1, (-1.9 + i * 1.9, .3, 3.1), "rack3", n=24, bevel=.02)
    return m
def fan():
    m = Model(); cyl(m, .1, .08, (0, 0, 0), "steel", n=10, bevel=.01)
    for i in range(5): box(m, (.42, .15, .025), (.27 * math.cos(i / 5 * math.tau), .27 * math.sin(i / 5 * math.tau), .04), "stone3", (.35, 0, i / 5 * math.tau), .01, 1)
    return m
def pole():
    m = Model(); cyl(m, .12, 4.6, (0, 0, 0), "wood2", r2=.09, n=10); box(m, (1.7, .13, .14), (0, 0, 4.2), "wood2", bevel=.03)
    for x in (-.7, .7): cyl(m, .06, .18, (x, 0, 4.26), "glass2", n=8, bevel=.02)
    return m
def mailbox():
    m = Model(); box(m, (.12, .12, .95), (0, 0, .47), "wood2", bevel=.03); box(m, (.34, .56, .22), (0, 0, 1.02), "blue", bevel=.04); cyl(m, .17, .56, (0, .28, 1.12), "blue", (math.pi / 2, 0, 0), n=16, bevel=.02); return m

# ---------------------------------------------------------------- the rest of the farm
def bridge():
    m = Model(); n = 17; W = 2.6; L = 11; arc = lambda t: .25 + 1.05 * math.sin(math.pi * t)
    for i in range(n): t = (i + .5) / n; s = math.atan2(1.05 * math.pi * math.cos(math.pi * t), L); box(m, (W + (R.random() - .5) * .12, L / n * .9, .12), ((R.random() - .5) * .05, (t - .5) * L, arc(t)), ["wood", "wood2", "wood3"][R.randrange(3)], (s, 0, (R.random() - .5) * .03), .025)
    for s in (-1, 1):
        tube(m, [(s * W * .44, (t / 14 - .5) * L, arc(t / 14) - .16) for t in range(15)], .12, "wood2", 7); tube(m, [(s * W * .5, (t / 14 - .5) * L * 1.0, arc(t / 14) + .82) for t in range(15)], .07, "wood3", 7); tube(m, [(s * W * .5, (t / 14 - .5) * L, arc(t / 14) + .45) for t in range(15)], .045, "wood", 6)
        for i in range(7): t = i / 6; big = i in (0, 6); box(m, (.2 if big else .14, .2 if big else .14, 1.35 if big else 1.0), (s * W * .5, (t - .5) * L, arc(t) + (.5 if big else .4)), "wood2", bevel=.035); big and ball(m, .15, (s * W * .5, (t - .5) * L, arc(t) + 1.25), "gold", n=10, k=8)
        for y in (-2.2, 2.2): box(m, (.3, .3, 2.6), (s * W * .42, y, -.5), "wood2", bevel=.05)
    return m
def booth():
    m = Model(); box(m, (1.3, 1.3, .18), (0, 0, .09), "stone2", bevel=.05); box(m, (1.1, 1.1, 1.0), (0, 0, .66), "teal", bevel=.04)
    for x in (-.48, .48):
        for y in (-.48, .48): box(m, (.12, .12, 1.1), (x, y, 1.65), "white", bevel=.02)
    box(m, (1.3, .34, .09), (0, -.6, 1.2), "wood3", bevel=.03); shingles(m, 1.2, 1.2, .55, (0, 0, 2.2), ["gold", "petal2", "petal"], over=.2, rows=4, across=5); return m
def arm():
    m = Model()
    for i in range(7): box(m, (.42, .12, .15), (.25 + i * .42, 0, 0), "red" if i % 2 == 0 else "white", bevel=.025)
    box(m, (.34, .3, .34), (-.1, 0, 0), "steel2", bevel=.05); return m
def fence():
    m = Model()
    for x in (-1, 1): box(m, (.15, .15, 1.0), (x, 0, .48), "wood2", (0, 0, 0), .035)
    for z, a in ((.38, .02), (.76, -.02)): box(m, (2.25, .07, .15), (0, -.09, z), "wood", (0, a, 0), .025)
    return m
def crate():
    m = Model(); box(m, (.82, .82, .82), (0, 0, 0), "wood3", bevel=.02)
    for a in range(3):
        for s in (-1, 1):
            for t in (-1, 1): d = [.14, .14, .14]; d[a] = .92; p = [0, 0, 0]; p[(a + 1) % 3] = s * .39; p[(a + 2) % 3] = t * .39; box(m, d, p, "wood2", bevel=.025)
    return m
def hay():
    m = Model(); cyl(m, .62, 1.05, (0, .525, 0), "hay", (math.pi / 2, 0, 0), n=26, bevel=.09, seg=3)
    for s in (-1, 1): [tube(m, [(r * math.cos(t / 20 * math.tau), s * .53, r * math.sin(t / 20 * math.tau)) for t in range(21)], .022, "hay2", 5) for r in (.16, .32, .47)]
    for y in (-.27, .27): tube(m, [(.625 * math.cos(t / 26 * math.tau), y, .625 * math.sin(t / 26 * math.tau)) for t in range(27)], .02, "rope", 5)
    return m
def pumpkin():
    m = Model(); f = lambda v: (v[0] * (1 - .13 * abs(math.cos(5 * math.atan2(v[1], v[0]))) ** 5), v[1] * (1 - .13 * abs(math.cos(5 * math.atan2(v[1], v[0]))) ** 5), v[2] * .8 - .18 * abs(v[2]) ** 9 * (1 if v[2] > 0 else -1)); ball(m, .42, (0, 0, 0), "pumpkin", n=40, k=12, shape=f); tube(m, [(0, 0, .22), (.01, 0, .36), (.07, 0, .45)], lambda t: .06 - .02 * t, "green2", 7); return m
def windmill():
    m = Model(); H = 6.2
    for x in (-1, 1):
        for y in (-1, 1): tube(m, [(x * 1.0, y * 1.0, 0), (x * .22, y * .22, H)], .07, "wood2", 6)
    for k in range(5):
        t0, t1 = k / 5, (k + 1) / 5; w0, w1 = 1 - .78 * t0, 1 - .78 * t1
        for s in (-1, 1):
            tube(m, [(-w1, s * w1, t1 * H), (w1, s * w1, t1 * H)], .045, "wood", 5); tube(m, [(s * w1, -w1, t1 * H), (s * w1, w1, t1 * H)], .045, "wood", 5); tube(m, [(-w0, s * w0, t0 * H), (w1, s * w1, t1 * H)], .025, "steel2", 4); tube(m, [(s * w0, w0, t0 * H), (s * w1, -w1, t1 * H)], .025, "steel2", 4)
    cyl(m, .55, .1, (0, 0, H - .1), "wood2", n=16); box(m, (.34, .8, .34), (0, -.1, H + .25), "steel2", bevel=.06); tube(m, [(0, .3, H + .25), (0, 1.7, H + .25)], .04, "steel2", 6); box(m, (.05, .8, .75), (0, 1.9, H + .25), "red", bevel=.02); return m
def rotor():
    m = Model(); cyl(m, .2, .16, (0, .08, 0), "red2", (math.pi / 2, 0, 0), n=14)
    for i in range(14): a = i / 14 * math.tau; box(m, (.32, .04, 1.15), (.98 * math.sin(a), 0, .98 * math.cos(a)), "white" if i % 7 else "red", (0, a, .45), .02, 1)
    for r in (.62, 1.35): tube(m, [(r * math.cos(t / 28 * math.tau), .04, r * math.sin(t / 28 * math.tau)) for t in range(29)], .025, "steel2", 5)
    return m
def trunk():
    m = Model(); tube(m, [(0, 0, -.1), (.05, .02, .7), (-.04, 0, 1.5), (.03, 0, 2.5)], lambda t: .27 - .15 * t + .12 * max(0, .15 - t) * 4, "bark", 9); tube(m, [(0, 0, 1.3), (.45, .1, 1.95), (.75, .12, 2.5)], lambda t: .11 - .06 * t, "bark", 7); tube(m, [(0, 0, 1.6), (-.4, -.15, 2.1), (-.62, -.2, 2.7)], lambda t: .10 - .05 * t, "bark", 7); return m
def rock(seed):
    m = Model(); q = random.Random(seed); bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=1, radius=.5)
    for v in bm.verts: v.co *= .78 + q.random() * .45; v.co.z *= .62
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=.045, segments=2, profile=.6, affect="EDGES"); m.add(bm, Matrix.Translation((0, 0, .16)), "stone3" if seed % 2 else "stone"); return m
def signpost():
    m = Model(); box(m, (.17, .17, 2.3), (0, 0, 1.15), "wood2", bevel=.04)
    for z, a, L, c in ((2.0, .25, 1.35, "wood3"), (1.62, 2.9, 1.25, "wood"), (1.24, -.5, 1.15, "wood3")):
        q = Matrix.Rotation(a, 4, "Z"); box(m, (L, .08, .30), tuple(q @ Vector((L * .32, -.1, z))), c, (0, 0, a), .03); box(m, (.22, .08, .22), tuple(q @ Vector((L * .82, -.1, z))), c, (0, math.pi / 4, a), .03)
    return m
def well():
    m = Model()
    for l in range(3):
        for i in range(12): a = (i + l * .5) / 12 * math.tau; box(m, (.44, .3, .3), (.82 * math.cos(a), .82 * math.sin(a), .15 + l * .29), ["stone", "stone2", "stone3"][R.randrange(3)], (0, 0, a + math.pi / 2), .06)
    for s in (-1, 1): box(m, (.13, .13, 1.7), (0, s * .82, 1.55), "wood2", bevel=.03)
    tube(m, [(0, -.85, 1.85), (0, .85, 1.85)], .06, "wood", 7); shingles(m, 1.3, 1.7, .55, (0, 0, 2.3), ["wood2", "wood", "wood3"], over=.15, rows=4, across=5)
    return m
def bench():
    m = Model()
    for y in (-.15, .08): box(m, (1.7, .2, .07), (0, y, .46), "wood3", bevel=.02)
    for z in (.72, .95): box(m, (1.7, .06, .17), (0, .25, z), "wood3", (-.12, 0, 0), .02)
    for x in (-.68, .68): box(m, (.09, .5, .46), (x, 0, .23), "steel2", bevel=.02); box(m, (.09, .07, .65), (x, .25, .75), "steel2", (-.12, 0, 0), .02)
    return m
def reed():
    m = Model()
    for i in range(6): a = i * 2.4; x, y = .22 * math.cos(a) * (i / 6 + .2), .22 * math.sin(a) * (i / 6 + .2); h = .9 + R.random() * .5; tube(m, [(x, y, -.2), (x * 1.3, y * 1.3, h)], .014, "green", 4); i % 2 or cyl(m, .045, .24, (x * 1.3, y * 1.3, h - .06), "seed2", n=8, bevel=.02); blade(m, h * .8, .035, "leaf", place((x, y, -.1), (0, 0, a)) @ Matrix.Rotation(1.25, 4, "X"), curl=-.2, nx=1, ny=4)
    return m
def scarecrow():
    m = Model(); box(m, (.11, .11, 2.1), (0, .04, 1.05), "wood2", bevel=.025); box(m, (1.7, .1, .1), (0, .04, 1.5), "wood2", bevel=.025); box(m, (.6, .34, .72), (0, 0, 1.28), "blue", bevel=.09, taper=.85)
    for s in (-1, 1): tube(m, [(s * .26, 0, 1.52), (s * .74, 0, 1.46)], lambda t: .13 + .03 * t, "blue", 9); tube(m, [(s * .74, 0, 1.46), (s * .92, 0, 1.44)], lambda t: .07 + .05 * t, "hay", 7)
    ball(m, (.25, .23, .26), (0, 0, 1.86), "rope", n=16, k=10); cyl(m, .46, .05, (0, 0, 2.02), "hay2", (.1, 0, 0), n=20, bevel=.015); cyl(m, .25, .27, (0, .01, 2.05), "hay2", (.1, 0, 0), r2=.19, n=16, bevel=.04); cyl(m, .262, .07, (0, .01, 2.07), "red", (.1, 0, 0), n=16, bevel=.01)
    for s in (-1, 1): ball(m, (.03, .02, .035), (s * .09, -.215, 1.88), "black", n=8, k=6)
    return m

ALL = dict(crop=crop, cropfar=cropfar, drop=drop, post=post, tallstem=tallstem, tallface=tallface, tallpetal=tallpetal, you_body=you_body, you_leg=you_leg, you_arm=you_arm, you_head=you_head, you_eye=you_eye, castle=castle, flag=flag, tower=tower, bulb=bulb, lantern=lantern, lamp=lamp, lever=lever, stick=stick,
           scalebase=scalebase, beam=beam, pan=pan, firm=firm, state=state, greenhouse=greenhouse, shade=shade, house=house, window=window, center=center, fan=fan, pole=pole, mailbox=mailbox, bridge=bridge, booth=booth, arm=arm, fence=fence, crate=crate, hay=hay, pumpkin=pumpkin,
           windmill=windmill, rotor=rotor, trunk=trunk, rock1=lambda: rock(1), rock2=lambda: rock(2), signpost=signpost, well=well, bench=bench, reed=reed, scarecrow=scarecrow)
FLOAT = {"drop", "tallface", "tallpetal", "you_leg", "you_arm", "you_head", "you_eye", "flag", "bulb", "stick", "beam", "pan", "shade", "fan", "arm", "rotor", "crate", "hay", "pumpkin", "you_body", "tallstem", "bridge"}  # nothing under these to shade them

def bake(name):
    m = ALL[name](); verts, tris, nors, cols, fx = [], [], [], [], []
    everything = [v for p in m.parts for v in p[0]]; faces = []; base = 0
    for v, f, *_ in m.parts: faces += [[i + base for i in q] for q in f]; base += len(v)
    size = max(max(abs(c) for c in v) for v in everything); everything = list(everything)
    if name not in FLOAT: k = len(everything); s = size * 3; everything += [Vector((x, y, 0)) for x, y in ((-s, -s), (s, -s), (s, s), (-s, s))]; faces.append([k, k + 1, k + 2, k + 3])
    tree = BVHTree.FromPolygons(everything, faces); reach = min(2.2, max(.25, size * .5)); q = random.Random(1)
    dirs = []
    for i in range(40): z = math.sqrt(1 - (i + .5) / 40); a = i * 2.399963; r = math.sqrt(1 - z * z); dirs.append(Vector((r * math.cos(a), r * math.sin(a), z)))
    for v, f, c, glow, two in m.parts:
        acc = [Vector() for _ in v]; fn = []
        for face in f:
            n = Vector()
            for i in range(len(face)): n += v[face[i]].cross(v[face[(i + 1) % len(face)]])
            fn.append(n); [acc.__setitem__(i, acc[i] + n) for i in face]
        # corners sharper than 50 degrees keep their own normal
        seen = {}
        for face, n in zip(f, fn):
            if n.length < 1e-12: continue
            fnn = n.normalized(); idx = []
            for i in face:
                a = acc[i].normalized() if acc[i].length > 1e-12 else fnn; nn = a if a.dot(fnn) > .64 else fnn; key = (i, round(nn.x, 2), round(nn.y, 2), round(nn.z, 2))
                if key not in seen:
                    rot = Vector((0, 0, 1)).rotation_difference(nn); o = v[i] + nn * .012 * max(.3, min(1, size)); hit = 0
                    for d in dirs:
                        h = tree.ray_cast(o, rot @ d, reach); hit += 0 if h[0] is None else 1 - (h[3] / reach) ** .8
                    seen[key] = len(verts); verts.append(v[i]); nors.append(nn); cols.append(c); fx.append((max(0, 1 - hit / len(dirs) * 1.25), glow))
                idx.append(seen[key])
            for j in range(1, len(idx) - 1): tris.append((idx[0], idx[j], idx[j + 1]))
    swap = lambda a: np.array([(v[0], v[2], -v[1]) for v in a], np.float32)   # z up to y up; models face -y here, +z there
    return name, swap(verts), swap(nors), np.array(cols, np.float32), np.array(fx, np.float32), np.array(tris, np.uint32)

if __name__ == "__main__":
    from multiprocessing import Pool
    with Pool(4) as pool: done = pool.map(bake, list(ALL), 1)
    head_, blob = {}, b""
    for name, v, n, c, f, t in done:
        s = float(np.abs(v).max()); o = len(blob); wide = len(v) > 65535
        blob += np.round(v / s * 32767).astype("<i2").tobytes(); blob += b"\0" * (-len(blob) % 4); a = len(blob)
        blob += np.round(n * 127).astype("i1").tobytes(); blob += b"\0" * (-len(blob) % 4); b = len(blob)
        blob += np.round(np.concatenate([c, f[:, :1]], 1) * 255).astype("u1").tobytes(); d = len(blob)
        blob += np.round(f[:, 1:] * 255).astype("u1").tobytes(); blob += b"\0" * (-len(blob) % 4); e = len(blob)
        blob += t.astype("<u4" if wide else "<u2").tobytes(); blob += b"\0" * (-len(blob) % 4)
        head_[name] = dict(n=len(v), t=int(t.size), s=s, wide=wide, at=[o, a, b, d, e]); print(f"{name:12} {len(v):6} verts {len(t):6} tris")
    h = json.dumps(head_, separators=(",", ":")).encode(); h += b" " * (-len(h) % 4)
    open("../world.bin", "wb").write(struct.pack("<I", len(h)) + h + blob); print(len(blob) / 1e6, "MB")
