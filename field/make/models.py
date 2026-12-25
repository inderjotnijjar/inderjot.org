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
    blue="4C7FB8", teal="3E9C98", rope="D9B88A", black="1E1830", lamp="FFD98A", led="8CFFC8", ledr="FF7A5A", cheek="F0653C", bark="8A5A48", dirt="8F5B3F",
    fur="8E5A36", fur2="74472B", fur3="4A2C1E", muzzle="D9AE7E", felt="3F7F5A", brick="A8503F", brick2="8F4236", ink="05030A", yellow="FFD21F").items()}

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
    tube(m, [(-.105, 0, 1.0), (-.07, -.10, .955), (0, -.135, .93), (.07, -.10, .955), (.105, 0, 1.0), (0, .11, 1.02), (-.105, 0, 1.0)], .014, "gold", 6); return m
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

# ---------------------------------------------------------------- the bear, on all fours
def lathe(prof):
    """a body along y: (y, z, half width, half height) sections"""
    def f(m, color, n=18):
        bm = bmesh.new(); rings = [[bm.verts.new((w * math.cos(a), y, z + h * math.sin(a))) for a in (j / n * math.tau for j in range(n))] for y, z, w, h in prof]
        for a, b in zip(rings, rings[1:]):
            for j in range(n): bm.faces.new((a[j], a[(j + 1) % n], b[(j + 1) % n], b[j]))
        bm.faces.new(rings[0]); bm.faces.new(rings[-1][::-1]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); return m.add(bm, Matrix(), color)
    return f
def bear_body():
    # origin sits between the four hips; the shoulders are at -y
    m = Model(); lathe([(-.60, .02, .08, .08), (-.57, .02, .19, .20), (-.46, .04, .27, .29), (-.30, .07, .315, .335), (-.10, .05, .32, .325), (.12, .03, .335, .335), (.32, .02, .335, .34), (.48, .0, .28, .29), (.58, -.01, .17, .18), (.61, -.01, .06, .06)])(m, "fur", 22)
    ball(m, (.20, .22, .14), (0, -.30, .32), "fur"); ball(m, (.085, .085, .085), (0, .62, .14), "fur2", n=10, k=8)
    tube(m, [(.285 * math.cos(t / 20 * math.tau), -.50 - .07 * math.sin(-t / 20 * math.tau), .05 + .31 * math.sin(t / 20 * math.tau)) for t in range(21)], .020, "gold", 6); return m
def bear_leg():
    m = Model(); lathe_pts = [(0, 0, .04), (0, .015, -.14), (0, 0, -.30), (0, -.01, -.40)]; tube(m, lathe_pts, lambda t: .125 - .035 * math.sin(t * math.pi * .8), "fur", 12); ball(m, (.115, .155, .07), (0, -.05, -.405), "fur2", n=14, k=8)
    for x in (-.06, 0, .06): ball(m, (.032, .05, .034), (x, -.185, -.415), "fur3", n=8, k=6)
    return m
def bear_head():
    m = Model(); ball(m, (.30, .27, .265), (0, -.04, .02), "fur", n=24, k=16); ball(m, (.155, .17, .12), (0, -.27, -.065), "muzzle", n=18, k=12); ball(m, (.062, .045, .045), (0, -.435, -.01), "black", n=12, k=8)
    for s in (-1, 1):
        ball(m, (.105, .06, .105), (s * .225, .0, .235), "fur", n=14, k=10); ball(m, (.066, .035, .066), (s * .225, -.04, .235), "muzzle", n=12, k=8)
        ball(m, (.066, .03, .078), (s * .118, -.268, .085), "white", n=14, k=10); ball(m, (.05, .03, .034), (s * .20, -.225, -.03), "cheek", n=10, k=6); tube(m, [(s * .06, -.292, .185), (s * .12, -.285, .20), (s * .175, -.255, .185)], .014, "fur2", 6)
    tube(m, [(0, -.437, -.05), (0, -.432, -.095)], .008, "black", 5); tube(m, [((t / 8 - .5) * .13, -.425 + abs(t / 8 - .5) * .05, -.095 - .022 * math.sin(t / 8 * math.pi)) for t in range(9)], .009, "black", 6); return m

# ---------------------------------------------------------------- things to find
def words(m, text, size, mat, color, depth=.02, glow=0):
    """raised letters, centred, reading along +x and facing +z"""
    cu = bpy.data.curves.new("t", "FONT"); cu.body = text; cu.size = size; cu.extrude = depth; cu.align_x = "CENTER"; cu.align_y = "CENTER"; cu.resolution_u = 3
    ob = bpy.data.objects.new("t", cu); bpy.context.scene.collection.objects.link(ob); me = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); m.add(bm, mat, color, glow); bpy.data.objects.remove(ob); return m
UP = Matrix.Rotation(math.pi / 2, 4, "X")  # stands letters up, facing -y
def outline(m, pts, mat, color, depth=.02, glow=0):
    bm = bmesh.new(); a = [bm.verts.new((x, y, depth)) for x, y in pts]; b = [bm.verts.new((x, y, 0)) for x, y in pts]; n = len(pts)
    ca = bm.verts.new((sum(p[0] for p in pts) / n, sum(p[1] for p in pts) / n, depth))
    for i in range(n): bm.faces.new((a[i], a[(i + 1) % n], ca)); bm.faces.new((b[i], b[(i + 1) % n], a[(i + 1) % n], a[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); return m.add(bm, mat, color, glow)
HEART = [(.0165 * 16 * math.sin(t) ** 3, .0165 * (13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t))) for t in (i / 36 * math.tau for i in range(36))]
def playing(rank):
    m = Model(); box(m, (.86, .05, 1.22), (0, 0, 0), "white", bevel=.02); box(m, (.80, .02, 1.16), (0, .022, 0), "red2", bevel=.005); box(m, (.62, .02, .98), (0, .030, 0), "gold", bevel=.005); box(m, (.56, .02, .92), (0, .036, 0), "red2", bevel=.005)
    T = Matrix.Translation; words(m, rank, .36, T((-.23 if rank != "10" else -.20, -.026, .40)) @ UP, "red", .012); outline(m, HEART, T((.03, -.026, -.10)) @ UP @ Matrix.Diagonal((1.15, 1.15, 1, 1)), "red", .014); words(m, rank, .24, T((.28, -.026, -.45)) @ UP @ Matrix.Rotation(math.pi, 4, "Z"), "red", .012); return m
def table():
    m = Model(); cyl(m, .55, .1, (0, 0, 0), "wood2", n=20, bevel=.04); cyl(m, .16, .75, (0, 0, .08), "wood2", n=12); cyl(m, 1.28, .16, (0, 0, .78), "wood", n=40, bevel=.06); cyl(m, 1.12, .03, (0, 0, .935), "felt", n=40, bevel=.01)
    for i in range(5):
        x = (i - 2) * .3; box(m, (.25, .36, .018), (x, 0, .975), "white" if i < 4 else "red2", (0, 0, (R.random() - .5) * .12), .006)
        if i < 4: outline(m, HEART if i % 2 else [(.0, .26), (.2, 0), (0, -.26), (-.2, 0)], Matrix.Translation((x, 0, .985)) @ Matrix.Diagonal((.3, .3, 1, 1)), "red" if i != 1 else "black", .004)
    for s in (-1, 1):
        for k in (-.09, .13): box(m, (.24, .35, .018), (k, s * .66, .975 + k * .02), "white" if s < 0 else "red2", (0, 0, k * 1.4), .006)
    for x, y, h, c in ((.72, -.42, 6, "red"), (.86, -.18, 3, "blue"), (-.74, .44, 9, "gold"), (-.55, .62, 8, "red"), (-.88, .22, 9, "blue"), (-.68, .20, 10, "black")):
        for i in range(h): cyl(m, .085, .032, (x + (R.random() - .5) * .02, y, .95 + i * .034), c if i % 3 else "white", n=14, bevel=.008, seg=1)
    for a in (.3, 2.0, 3.7, 5.2): x, y = 1.85 * math.cos(a), 1.85 * math.sin(a); cyl(m, .30, .09, (x, y, .48), "red2", n=18, bevel=.04); cyl(m, .06, .48, (x, y, 0), "steel2", n=8); cyl(m, .22, .04, (x, y, 0), "steel2", n=14, bevel=.015)
    return m
def capsule():
    """something small that fell a long way"""
    m = Model(); q = Matrix.Rotation(.75, 4, "X"); tmp = Model(); lathe([(-.95, 0, .03, .03), (-.80, 0, .24, .22), (-.45, 0, .46, .42), (0, 0, .56, .50), (.45, 0, .50, .44), (.8, 0, .34, .30), (.95, 0, .16, .14)])(tmp, "steel", 20)
    for i in range(3): a = i / 3 * math.tau + .5; box(tmp, (.10, .75, .42), (.52 * math.cos(a), .62, .48 * math.sin(a)), "steel2", (0, -a + math.pi / 2, 0), .04)
    ball(tmp, (.30, .42, .20), (0, -.18, .40), "lamp", glow=1); tube(tmp, [(.57 * math.cos(t / 20 * math.tau), .08, .51 * math.sin(t / 20 * math.tau)) for t in range(21)], .03, "gold", 6); tube(tmp, [(.49 * math.cos(t / 20 * math.tau), .5, .43 * math.sin(t / 20 * math.tau)) for t in range(21)], .03, "gold", 6)
    at = Matrix.Translation((0, 0, .42)) @ q
    for p in tmp.parts: m.parts.append(([at @ v for v in p[0]], *p[1:]))
    for i in range(22): a = i / 22 * math.tau + R.random() * .2; r = 2.0 + R.random() * .4; s = .28 + R.random() * .34; box(m, (s, s * .8, s * .7), (r * math.cos(a), r * math.sin(a), .06), ["dirt", "bark", "dirt"][i % 3], (R.random(), R.random(), R.random() * 6), .07)
    return m
def line():
    m = Model()
    for s in (-1, 1): box(m, (.12, .12, 2.3), (s * 1.5, 0, 1.15), "wood2", bevel=.03); box(m, (.10, .8, .10), (s * 1.5, 0, 2.15), "wood2", bevel=.03)
    tube(m, [(-1.5 + t / 10 * 3, 0, 2.2 - .12 * math.sin(t / 10 * math.pi)) for t in range(11)], .015, "white", 5)
    for x, w, h, c in ((-.95, .5, .62, "blue"), (.98, .42, .75, "cream")): box(m, (w, .03, h), (x, 0, 2.12 - h / 2), c, bevel=.012)
    return m
def cape():
    m = Model(); bm = bmesh.new(); g = [[bm.verts.new(((i / 6 - .5) * (.30 + .42 * j / 8), .02 + .05 * math.cos(i / 6 * math.tau), -j / 8 * .95)) for i in range(7)] for j in range(9)]
    for j in range(8):
        for i in range(6): bm.faces.new((g[j][i], g[j][i + 1], g[j + 1][i + 1], g[j + 1][i]))
    return m.add(bm, Matrix(), "red", 0, True)
def fedora():
    m = Model(); ball(m, (.36, .42, .035), (0, 0, 0), "bark", n=26, k=8, shape=lambda v: (v[0], v[1], v[2] + abs(v[0]) ** 3 * 2.2)); ball(m, (.215, .25, .23), (0, .01, .06), "bark", n=22, k=12, shape=lambda v: (v[0] * (1 - .25 * max(0, v[2]) * max(0, -v[1])), v[1], min(v[2], .86 - .16 * math.exp(-(v[0] * 4) ** 2)))); cyl(m, .222, .06, (0, .01, .035), "black", n=22, bevel=.01); return m
def gate():
    """two brick piers, two smaller ones, and iron between them"""
    m = Model(); T = Matrix.Translation
    for x, w, h in ((-1.75, .8, 3.3), (1.75, .8, 3.3), (-4.0, .62, 2.3), (4.0, .62, 2.3)):
        box(m, (w + .22, w + .22, .34), (x, 0, .17), "stone3", bevel=.04); rows = int(h / .2)
        for r in range(rows):
            off = .5 if r % 2 else 0
            for k in range(3):
                for s, turn in ((-1, 0), (1, 0), (-1, 1), (1, 1)): u = (k - 1 + (off - .25) * .5) * w / 3; p = (x + u, s * (w / 2 - .04), .44 + r * .2) if not turn else (x + s * (w / 2 - .04), u, .44 + r * .2); box(m, (w / 3 * .93, .12, .165) if not turn else (.12, w / 3 * .93, .165), p, ["brick", "brick2", "brick"][R.randrange(3)], bevel=.015, seg=1)
        box(m, (w - .1, w - .1, h), (x, 0, h / 2 + .3), "stone", bevel=0); z = h + .42; box(m, (w + .26, w + .26, .2), (x, 0, z), "stone3", bevel=.05); ball(m, w * .30, (x, 0, z + .1 + w * .27), "stone3", n=18, k=12)
    for s in (-1, 1):
        for z in (.42, 1.75): tube(m, [(s * 2.15, 0, z), (s * 3.7, 0, z)], .035, "black", 6)
        for i in range(7): x = s * (2.3 + i * .21); tube(m, [(x, 0, .2), (x, 0, 2.0)], .022, "black", 5); ball(m, (.04, .04, .08), (x, 0, 2.05), "gold", n=6, k=6)
    arch = [(1.42 * math.cos(math.pi * (1 - t / 18)), 0, 3.35 + .85 * math.sin(math.pi * t / 18)) for t in range(19)]; tube(m, arch, .05, "black", 7); tube(m, [(-1.4, 0, 3.32), (1.4, 0, 3.32)], .05, "black", 7)
    for i in range(1, 12): x = -1.4 + i * 2.8 / 12; tube(m, [(x, 0, 3.32), (x, 0, 3.35 + .85 * math.sqrt(max(0, 1 - (x / 1.42) ** 2)))], .018, "black", 5)
    ball(m, .13, (0, 0, 4.3), "gold", n=12, k=8); return m
def gatewing():
    m = Model()
    for z in (.3, 1.4, 2.6): tube(m, [(0, 0, z), (1.28, 0, z)], .035, "black", 6)
    for i in range(8): x = .03 + i * .176; tube(m, [(x, 0, .15), (x, 0, 2.72 + .22 * math.sin(i / 7 * math.pi / 2))], .022, "black", 5); ball(m, (.038, .038, .075), (x, 0, 2.78 + .22 * math.sin(i / 7 * math.pi / 2)), "gold", n=6, k=6)
    tube(m, [(.64 + .3 * math.cos(t / 20 * math.tau), 0, 2.0 + .3 * math.sin(t / 20 * math.tau)) for t in range(21)], .025, "gold", 6); return m
def plinth():
    m = Model(); box(m, (1.7, 2.3, .22), (0, 0, .11), "stone2", bevel=.05); box(m, (1.35, 1.95, .85), (0, 0, .62), "stone3", bevel=.05); box(m, (1.5, 2.1, .14), (0, 0, 1.08), "stone2", bevel=.04); return m
def bagframe():
    m = Model(); box(m, (.9, 2.0, .12), (-1.0, 0, .06), "steel2", bevel=.04); box(m, (.16, .16, 3.0), (-1.2, 0, 1.5), "steel2", bevel=.03); box(m, (1.5, .14, .14), (-.52, 0, 2.95), "steel2", bevel=.03); tube(m, [(-1.2, 0, 2.2), (-.5, 0, 2.92)], .05, "steel2", 6)
    for y in (-.6, .6): box(m, (.5, .3, .22), (-1.0, y, .2), "hay2", bevel=.07)
    return m
def bag():
    m = Model(); tube(m, [(0, 0, 0), (0, 0, -.45)], .02, "steel", 5); cyl(m, .30, 1.35, (0, 0, -1.82), "red2", n=24, bevel=.09, seg=3)
    for z in (-1.65, -.68): cyl(m, .308, .08, (0, 0, z), "black", n=24, bevel=.01)
    cyl(m, .306, .22, (0, 0, -1.28), "cream", n=24, bevel=.01); return m
def key():
    m = Model(); box(m, (.74, 2.1, .16), (0, 0, .08), "white", bevel=.04); return m
def keybox():
    m = Model(); box(m, (6.5, .34, .5), (0, 1.25, .25), "black", bevel=.05); box(m, (6.5, .12, .1), (0, -1.13, .05), "black", bevel=.02)
    for s in (-1, 1): box(m, (.16, 2.7, .34), (s * 3.2, .05, .17), "black", bevel=.04)
    for i in (0, 1, 3, 4, 5): box(m, (.36, 1.15, .13), (-2.33 + i * .78, .52, .22), "black", bevel=.03)
    return m
def arcade():
    m = Model(); box(m, (1.0, .95, .95), (0, 0, .475), "rack", bevel=.05); box(m, (1.0, .5, 1.25), (0, .22, 1.5), "rack", bevel=.05); box(m, (1.0, .82, .42), (0, .04, 2.22), "rack3", bevel=.05)
    box(m, (.98, .5, .1), (0, -.28, 1.0), "rack2", (.22, 0, 0), .03); box(m, (.8, .06, .66), (0, -.06, 1.52), "black", (-.16, 0, 0), .02); tube(m, [(-.24, -.36, 1.03), (-.24, -.38, 1.2)], .02, "steel", 6); ball(m, .055, (-.24, -.38, 1.23), "red", n=10, k=8)
    for x, y in ((.08, -.36), (.22, -.32), (.34, -.38)): cyl(m, .04, .04, (x, y, 1.02), "gold", n=10, bevel=.01)
    for s in (-1, 1): box(m, (.05, .98, 2.3), (s * .51, .0, 1.16), "red2", bevel=.02)
    box(m, (.86, .04, .30), (0, -.385, 2.22), "lamp", bevel=.02, glow=1); words(m, "ARCADE", .2, Matrix.Translation((0, -.41, 2.22)) @ UP, "red2", .01); box(m, (.3, .04, .36), (0, -.485, .45), "steel2", bevel=.02); return m
def screen():
    m = Model(); box(m, (.68, .02, .52), (0, 0, 0), "led", bevel=0, glow=1); return m
def belltower():
    m = Model()
    for i in range(9):
        for k in range(4): a = (k + (i % 2) * .5) / 4 * math.tau; box(m, (1.0 - i * .02, .34, .34), (.62 * math.cos(a) * (1 - i * .02), .62 * math.sin(a) * (1 - i * .02), .17 + i * .35), ["brick", "brick2", "stone2"][(i + k) % 3], (0, 0, a + math.pi / 2), .05)
    box(m, (1.9, 1.9, .2), (0, 0, 3.3), "stone2", bevel=.05)
    for x in (-.72, .72): box(m, (.22, .6, 1.7), (x, 0, 4.2), "wood2", bevel=.04)
    box(m, (1.9, .7, .24), (0, 0, 5.1), "wood2", bevel=.05); shingles(m, 1.2, 2.0, .5, (0, 0, 5.2), ["rack2", "rack", "steel2"], over=.15, rows=3, across=6); return m
def gong():
    m = Model(); tube(m, [(0, 0, 0), (0, 0, -.35)], .025, "rope", 5); box(m, (.42, .30, .78), (0, 0, -.72), "steel", bevel=.06); box(m, (.62, .36, .16), (0, 0, -.42), "steel2", bevel=.04); return m
def blade_():
    m = Model(); box(m, (.10, .03, 1.25), (0, 0, .70), "steel", bevel=.012); box(m, (.44, .09, .08), (0, 0, 1.36), "gold", bevel=.025); cyl(m, .04, .30, (0, 0, 1.38), "bark", n=8, bevel=.01); ball(m, .07, (0, 0, 1.73), "gold", n=10, k=8); return m
def wheat():
    m = Model()
    for i in range(5):
        a = i * 2.4; x, y = .09 * math.cos(a) * i ** .5, .09 * math.sin(a) * i ** .5; h = .62 + R.random() * .22; tube(m, [(x, y, 0), (x * 1.4, y * 1.4, h)], .010, "hay2", 3, close=False)
        for k in range(5): ball(m, (.028, .028, .055), (x * 1.4 + .022 * (-1) ** k, y * 1.4, h - .06 + k * .05), "hay", n=5, k=4)
    return m
def longship():
    m = Model(); n = 14; L = 3.4; sec = lambda t: (.95 * math.sin(math.pi * min(1, max(0, t))) ** .55 + .03, .25 + 1.25 * abs(t * 2 - 1) ** 3.2)
    for r in range(4):
        for s in (-1, 1): tube(m, [((s * sec(t / n)[0] * (.45 + .185 * r)), (t / n - .5) * 2 * L, sec(t / n)[1] * (.55 + .15 * r) - .42 + r * .17) for t in range(n + 1)], .11, ["wood2", "wood", "wood2", "wood3"][r], 6)
    box(m, (1.3, 4.6, .08), (0, 0, -.05), "wood2", bevel=.03)
    for s in (-1, 1): tube(m, [(0, s * (L - .1), .9), (0, s * (L + .32), 1.55), (0, s * (L + .28), 2.15), (0, s * (L - .05), 2.35), (0, s * (L - .25), 2.1)], lambda t: .13 - .05 * t, "wood3", 8)
    for i in range(4):
        for s in (-1, 1): cyl(m, .30, .06, (s * (.98 if i in (1, 2) else .86), -1.8 + i * 1.2, .50), ["red", "gold", "blue", "cream"][(i + (s > 0)) % 4], (0, s * math.pi / 2, 0), n=18, bevel=.02); ball(m, .08, (s * (1.05 if i in (1, 2) else .93), -1.8 + i * 1.2, .50), "steel", n=8, k=6)
    tube(m, [(0, .1, 0), (0, .1, 3.6)], .07, "wood2", 8); tube(m, [(-1.35, .1, 3.25), (1.35, .1, 3.25)], .05, "wood2", 6); tube(m, [(-1.25, .1, 3.1), (1.25, .1, 3.1)], .13, "cream", 8); return m
def boulder():
    m = Model(); q = random.Random(9); bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=2, radius=1.25)
    for v in bm.verts: v.co *= .93 + q.random() * .11
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=.05, segments=1, profile=.6, affect="EDGES"); return m.add(bm, Matrix(), "stone2")
def altar():
    m = Model(); box(m, (1.2, 1.2, .25), (0, 0, .12), "stone2", bevel=.05); box(m, (.8, .8, .8), (0, 0, .6), "stone", bevel=.04, taper=.88); box(m, (.95, .95, .16), (0, 0, 1.05), "stone3", bevel=.04)
    for s in (-1, 1): box(m, (.34, 1.5, 2.6), (s * 1.6, .4, 1.3), "stone2", bevel=.1); box(m, (.5, 1.6, .24), (s * 1.6, .4, 2.6), "stone3", bevel=.06)
    return m
def idol():
    m = Model(); ball(m, (.17, .13, .27), (0, 0, .28), "gold", n=16, k=12, glow=.25, shape=lambda v: (v[0] * (1 - .45 * max(0, v[2])), v[1] * (1 - .45 * max(0, v[2])), v[2])); cyl(m, .13, .06, (0, 0, 0), "gold", n=14, bevel=.02)
    for i in range(5): tube(m, [((i - 2) * .05, -.125, .08), ((i - 2) * .058, -.142, .28), ((i - 2) * .02, -.07, .5)], .008, "petal2", 4)
    return m
def glass():
    m = Model(); cyl(m, .34, .07, (0, 0, 0), "glass2", n=20, bevel=.03); cyl(m, .08, .28, (0, 0, .06), "glass2", n=10); cyl(m, .22, .42, (0, 0, .32), "glass", r2=.46, n=24, bevel=.03); cyl(m, .42, .06, (0, 0, .72), "bark", n=24, bevel=.02)
    return m
def stand():
    m = Model(); box(m, (2.6, 1.0, .12), (0, 0, .06), "stone2", bevel=.04); box(m, (2.4, .8, .8), (0, 0, .5), "cream", bevel=.04); box(m, (2.6, 1.0, .1), (0, 0, .94), "wood3", bevel=.03)
    for i in range(6): box(m, (.2, .04, .74), (-1.0 + i * .4, -.41, .5), "red", bevel=.01)
    for x in (-1.15, 1.15): box(m, (.09, .09, 2.0), (x, .38, 1.9), "white", bevel=.02)
    for i in range(7): box(m, (.38, 1.15, .07), (-1.14 + i * .38, .05, 2.95), "red" if i % 2 else "white", (.28, 0, 0), .02)
    return m
def scoop(color, top=None):
    def f():
        m = Model(); ball(m, .30, (0, 0, 0), color, n=20, k=14, shape=lambda v: tuple(c * (1 + .035 * math.sin(9 * v[0] + 7 * v[2]) * math.cos(8 * v[1])) for c in v))
        for i in range(10): a = i / 10 * math.tau; ball(m, (.09, .09, .06), (.25 * math.cos(a), .25 * math.sin(a), -.15), color, n=8, k=6)
        if top: ball(m, (.28, .28, .16), (0, 0, .16), top, n=18, k=10)
        return m
    return f
def cookie():
    m = Model(); cyl(m, .30, .09, (0, 0, -.12), "black", n=24, bevel=.025); cyl(m, .27, .07, (0, 0, -.045), "white", n=24, bevel=.02); cyl(m, .30, .09, (0, 0, .02), "black", n=24, bevel=.025); return m
def cherry():
    m = Model(); ball(m, .15, (0, 0, 0), "red", n=16, k=10); tube(m, [(0, 0, .13), (.03, 0, .26), (.10, 0, .36)], .012, "green2", 5); return m
def toy(color):
    def f():
        m = Model(); box(m, (.56, .28, .2), (0, 0, 0), color, bevel=.018, seg=1)
        for i in range(4):
            for j in (-1, 1): cyl(m, .048, .05, ((i - 1.5) * .14, j * .07, .1), color, n=12, bevel=.012, seg=1)
        return m
    return f
def buggy():
    """a small red truck, for the person whose site started this"""
    m = Model(); box(m, (1.0, 1.75, .30), (0, 0, .46), "red", bevel=.09, seg=3); box(m, (.92, .80, .40), (0, .18, .80), "red", bevel=.10, seg=3, taper=.84); box(m, (.80, .82, .24), (0, .18, .84), "black", bevel=.03, taper=.9); box(m, (.72, .70, .10), (0, .18, 1.02), "cream", bevel=.04)
    box(m, (1.06, .16, .14), (0, -.90, .40), "steel2", bevel=.04); box(m, (1.06, .16, .14), (0, .90, .40), "steel2", bevel=.04)
    for s in (-1, 1):
        cyl(m, .10, .05, (s * .33, -.86, .54), "lamp", (math.pi / 2, 0, 0), n=14, bevel=.01, glow=.8); box(m, (.16, .04, .08), (s * .36, .885, .55), "ledr", bevel=.01, glow=.5); box(m, (.05, .8, .05), (s * .3, .18, 1.10), "steel2", bevel=.01)
        for y in (-.55, .55): cyl(m, .27, .22, (s * .42, y, .27), "black", (0, s * math.pi / 2, 0), n=20, bevel=.05); cyl(m, .13, .24, (s * .42, y, .27), "cream", (0, s * math.pi / 2, 0), n=12, bevel=.02)
    tube(m, [(-.36, .62, .98), (-.36, .66, 1.75)], .012, "steel2", 5); ball(m, .04, (-.36, .66, 1.76), "gold", n=8, k=6)
    for p in m.parts: p[0][:] = [v - Vector((0, 0, .49)) for v in p[0]]
    return m
def signpost():
    m = Model(); box(m, (.17, .17, 2.7), (0, 0, 1.35), "wood2", bevel=.04)
    for z, a, L, c, t in ((2.42, .35, 1.75, "wood3", "Providence"), (1.96, -.35, 1.30, "wood", "The river"), (1.50, .15, 1.25, "wood3", "Olathe")):
        s = 1 if t != "Olathe" else -1; q = Matrix.Rotation(a, 4, "Z"); box(m, (L, .08, .38), tuple(q @ Vector((s * L * .34, -.1, z))), c, (0, 0, a), .03); box(m, (.27, .078, .27), tuple(q @ Vector((s * L * .84, -.1, z))), c, (0, math.pi / 4, a), .03)
        words(m, t, .25, Matrix.Translation(tuple(q @ Vector((s * L * .36, -.142, z + .01)))) @ Matrix.Rotation(a, 4, "Z") @ UP, "cream", .008)
    return m

ALL_MORE = dict(buggy=buggy, bear_body=bear_body, bear_leg=bear_leg, bear_head=bear_head, table=table, capsule=capsule, line=line, cape=cape, fedora=fedora, gate=gate, gatewing=gatewing, plinth=plinth, bagframe=bagframe, bag=bag, key=key, keybox=keybox, arcade=arcade, screen=screen, belltower=belltower, gong=gong,
                sword=blade_, wheat=wheat, longship=longship, boulder=boulder, altar=altar, idol=idol, glass=glass, stand=stand, scoop1=scoop("bark"), scoop2=scoop("cream", "bark"), scoop3=scoop("cheek"), cookie=cookie, cherry=cherry, toy1=toy("red"), toy2=toy("gold"), toy3=toy("blue"), toy4=toy("green"),
                **{"card" + r: (lambda r=r: playing(r)) for r in ("10", "J", "Q", "K", "A")})

# ---------------------------------------------------------------- more to find
BOLT = [(.02, .30), (-.15, -.03), (-.02, -.03), (-.08, -.32), (.16, .06), (.03, .06), (.12, .30)]
def flat(m, pts, mat, color, depth=.04, glow=0):
    """a flat shape with thickness that may be concave"""
    from mathutils.geometry import tessellate_polygon
    bm = bmesh.new(); a = [bm.verts.new((x, y, depth / 2)) for x, y in pts]; b = [bm.verts.new((x, y, -depth / 2)) for x, y in pts]; n = len(pts)
    for t in tessellate_polygon([[Vector((x, y, 0)) for x, y in pts]]): bm.faces.new([a[i] for i in t]); bm.faces.new([b[i] for i in t[::-1]])
    for i in range(n): bm.faces.new((b[i], b[(i + 1) % n], a[(i + 1) % n], a[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); return m.add(bm, mat, color, glow)
def ring(m, r, t, z, color, mat=None, n=48, w=6, glow=0):
    k = Model(); tube(k, [(r * math.cos(i / n * math.tau), r * math.sin(i / n * math.tau), z) for i in range(n + 1)], t, color, w, glow); mat = mat or Matrix(); m.parts += [([mat @ v for v in p[0]], *p[1:]) for p in k.parts]; return m
def pendant():
    m = Model(); flat(m, BOLT, Matrix.Translation((0, 0, 0)) @ UP @ Matrix.Diagonal((.42, .42, 1, 1)), "petaltip", .035, .35); return m
def strike():
    m = Model(); q = random.Random(5); p = Vector((0, 0, 0)); pts = [p.copy()]
    for i in range(9): p = p + Vector(((q.random() - .5) * 1.1, (q.random() - .5) * .6, 1.25)); pts.append(p.copy())
    tube(m, pts, lambda t: .05 + .09 * t, "white", 5, 1); tube(m, [pts[4], pts[4] + Vector((.7, 0, -.6)), pts[4] + Vector((.9, .1, -1.6))], .035, "white", 4, 1); tube(m, [pts[6], pts[6] + Vector((-.8, .1, -.5)), pts[6] + Vector((-1.2, 0, -1.5))], .035, "white", 4, 1); return m
def hilt():
    m = Model(); cyl(m, .045, .34, (0, 0, 0), "steel", n=14, bevel=.01); cyl(m, .052, .05, (0, 0, .29), "steel2", n=14, bevel=.01); cyl(m, .052, .04, (0, 0, .02), "gold", n=14, bevel=.01); box(m, (.03, .04, .09), (0, -.05, .2), "red", bevel=.008)
    for i in range(3): cyl(m, .049, .018, (0, 0, .08 + i * .035), "black", n=14, bevel=0)
    return m
def beamblade():
    m = Model(); cyl(m, .035, 1.15, (0, 0, .34), "white", r2=.03, n=10, bevel=.02, glow=1); return m
def anvilrock():
    m = rock(3); [p[0].__setitem__(slice(None), [v * 1.9 for v in p[0]]) for p in m.parts]; return m
def coil():
    m = Model(); cyl(m, 1.3, .24, (0, 0, 0), "stone2", n=28, bevel=.06); cyl(m, .5, .5, (0, 0, .22), "wood2", n=20, bevel=.05); cyl(m, .26, 2.5, (0, 0, .7), "pumpkin2", r2=.22, n=20, bevel=.02)
    for i in range(22): ring(m, .27 - .0016 * i, .022, .82 + i * .105, "petal2", n=18, w=4)
    ring(m, .62, .06, .62, "gold", n=30); ring(m, .60, .22, 3.35, "steel", n=30, w=10); cyl(m, .42, .12, (0, 0, 3.29), "steel2", n=20, bevel=.03); ball(m, .16, (0, 0, 3.6), "steel", n=14, k=10); return m
def tophat():
    m = Model(); cyl(m, .36, .035, (0, 0, 0), "black", n=26, bevel=.015); cyl(m, .22, .42, (0, 0, .02), "black", r2=.245, n=24, bevel=.03); cyl(m, .226, .075, (0, 0, .04), "red2", n=24, bevel=.01); return m
def hole():
    m = Model(); ball(m, .95, (0, 0, 0), "ink", n=30, k=20, glow=0); tilt = Matrix.Rotation(-.28, 4, "X")
    for r, t, c in ((1.45, .10, "white"), (1.75, .10, "lamp"), (2.05, .09, "petal2"), (2.32, .06, "pumpkin2")): ring(m, r, t, 0, c, tilt @ Matrix.Diagonal((1, 1, .3, 1)), 56, 6, 1)
    ring(m, 1.08, .05, 0, "lamp", Matrix.Rotation(math.pi / 2 - .45, 4, "X"), 48, 6, 1); return m
BOOKS = ["red", "blue", "gold", "teal", "cream", "pumpkin", "green2", "red2", "steel", "wood3", "cheek", "white"]
def bookcase():
    m = Model(); q = random.Random(8)
    for x in (-1.9, 1.9): box(m, (.16, .62, 3.3), (x, 0, 1.65), "wood2", bevel=.03)
    box(m, (4.2, .72, .18), (0, 0, 3.34), "wood2", bevel=.04); box(m, (3.8, .06, 3.2), (0, .27, 1.65), "bark", bevel=0)
    for s in range(4):
        z = .12 + s * .78; box(m, (3.7, .58, .1), (0, 0, z), "wood2", bevel=.02); x = -1.72
        while x < 1.68:
            if s == 2 and .1 < x < .75: x = .78; continue
            w = .09 + q.random() * .11; h = .42 + q.random() * .2; lean = .16 if q.random() < .06 else 0; box(m, (w, .38, h), (x + w / 2, -.06, z + .06 + h / 2), BOOKS[q.randrange(12)], (0, lean, 0), .012, 1); q.random() < .5 and box(m, (w * 1.02, .385, .03), (x + w / 2, -.06, z + .1 + h * .7), "gold", (0, lean, 0), 0); x += w + .012
    cyl(m, .13, .05, (.44, -.12, 1.98), "steel", (math.pi / 2, 0, 0), n=18, bevel=.01); cyl(m, .105, .055, (.44, -.12, 1.98), "white", (math.pi / 2, 0, 0), n=18, bevel=0); box(m, (.07, .03, .42), (.44, -.11, 1.98), "bark", bevel=.01); box(m, (.012, .02, .09), (.44, -.185, 2.01), "black", bevel=0); box(m, (.06, .02, .012), (.465, -.185, 1.98), "black", bevel=0); return m
def mural():
    m = Model(); q = random.Random(2)
    for r in range(13):
        for k in range(12):
            x = -2.75 + k * .5 + (.25 if r % 2 else 0); box(m, (.47, .4, .215), (x, 0, .13 + r * .235), ["brick", "brick2", "brick"][q.randrange(3)], bevel=.02, seg=1)
    box(m, (6.4, .56, .16), (.1, 0, 3.24), "stone3", bevel=.04); A = (.1, -.215, .55)
    for i in range(13):
        a = math.pi * (i + .5) / 13; box(m, (.13, .02, .75), (A[0] + 1.75 * math.cos(a), A[1], A[2] + 1.75 * math.sin(a)), "petal" if i % 2 else "petal2", (0, math.pi / 2 - a, 0), 0)
    pts = [(1.15 * math.cos(math.pi * i / 24), 1.15 * math.sin(math.pi * i / 24)) for i in range(25)]; flat(m, pts, Matrix.Translation(A) @ UP, "petaltip", .03)
    for i in range(8): x = -2.4 + i * .72; h = .75 + .22 * (i * 5 % 3); ball(m, (.17, .035, .19), (x, -.24, h + .33), ["fur", "skin", "fur3", "skin2"][i % 4], n=14, k=10); box(m, (.40, .035, h), (x, -.235, h / 2 - .08 + .1), ["teal", "red", "blue", "gold", "cream", "green2", "cheek", "white"][i], bevel=.012, taper=.72)
    return m
def moviescreen():
    m = Model()
    for x in (-2.7, 2.7): box(m, (.2, .2, 4.4), (x, .15, 2.2), "wood2", bevel=.04); box(m, (.14, 1.6, .14), (x, .85, 1.1), "wood2", (.75, 0, 0), .03)
    box(m, (6.0, .18, 3.1), (0, 0, 2.95), "rack3", bevel=.05); box(m, (5.7, .06, 2.8), (0, -.09, 2.95), "white", bevel=.02)
    for i in range(3):
        for k in range(2): x = -2.2 + i * 2.2; y = -3.0 - k * 1.3; box(m, (1.5, .5, .1), (x, y, .42), ["red", "gold", "teal"][(i + k) % 3], bevel=.04); box(m, (1.5, .1, .5), (x, y - .26, .7), ["red", "gold", "teal"][(i + k) % 3], (.15, 0, 0), .04); [box(m, (.08, .4, .4), (x + s * .62, y, .2), "steel2", bevel=.02) for s in (-1, 1)]
    return m
def reel(i):
    """what the screen shows, as flat glowing shapes"""
    def f():
        m = Model(); B = lambda w, h, x, z, c: box(m, (w, .02, h), (x, 0, z), c, bevel=0, glow=.3); O = lambda r, x, z, c, d=0: flat(m, [(r * math.cos(t / 28 * math.tau), r * math.sin(t / 28 * math.tau)) for t in range(28)], Matrix.Translation((x, -.02 - d, z)) @ UP, c, .02, .4)
        if i == 0:  # a field, a small ship, a very large dark star
            B(5.6, 2.7, 0, 0, "rack3"); O(.62, .7, .3, "ink", .02); ring(m, .78, .05, 0, "lamp", Matrix.Translation((.7, -.05, .3)) @ UP, 40, 5, 1); B(3.0, .07, .7, .3, "petaltip"); [O(.02, -2.5 + (k * 1.7) % 5, -.6 + (k * .77) % 1.8, "white", .01) for k in range(16)]; B(5.6, .5, 0, -1.1, "hay2")
        if i == 1:  # mustard fields, arms open
            B(5.6, 2.7, 0, 0, "glass"); B(5.6, 1.1, 0, -.8, "petal"); O(.4, 1.8, .7, "petaltip"); O(.15, -.4, .55, "skin", .03); box(m, (.34, .03, .75), (-.4, -.04, .02), "black", bevel=.02); box(m, (1.5, .03, .13), (-.4, -.045, .28), "black", bevel=.02); box(m, (.3, .03, .5), (-.4, -.04, -.55), "blue", bevel=.02)
        if i == 2:  # a bridge, two people, carp
            B(5.6, 2.7, 0, 0, "cheek"); O(.5, -1.6, .6, "cream"); B(5.6, .22, 0, -.25, "red2"); [B(.09, .5, -2.5 + k * .62, .05, "red2") for k in range(9)]; B(5.6, 1.0, 0, -.87, "teal"); [(O(.12, x, .55, "fur3", .03), box(m, (.26, .03, .6), (x, -.04, .15), c, bevel=.02)) for x, c in ((.5, "blue"), (.95, "white"))]; [O(.10, -1.4 + k * .9, -.85 - .15 * (k % 2), "pumpkin", .03) for k in range(4)]
        return m
    return f
def dhol():
    m = Model(); cyl(m, .36, .95, (-.475, 0, .52), "red2", (0, math.pi / 2, 0), n=24, bevel=.02); cyl(m, .44, .3, (-.15, 0, .52), "red", (0, math.pi / 2, 0), n=24, bevel=.05)
    for s in (-1, 1): cyl(m, .37, .05, (s * .475 - .025, 0, .52), "cream", (0, math.pi / 2, 0), n=24, bevel=.015); ring(m, .37, .03, 0, "gold", Matrix.Translation((s * .46, 0, .52)) @ Matrix.Rotation(math.pi / 2, 4, "Y"), 24, 6)
    for i in range(10): a = i / 10 * math.tau; tube(m, [(-.46, .37 * math.cos(a), .52 + .37 * math.sin(a)), (0, .45 * math.cos(a + .3), .52 + .45 * math.sin(a + .3)), (.46, .37 * math.cos(a), .52 + .37 * math.sin(a))], .014, "gold", 4)
    for x in (-.3, .3): box(m, (.1, .7, .1), (x, 0, .08), "wood2", bevel=.02)
    return m
def mustard():
    m = Model()
    for i in range(4):
        a = i * 2.4; x, y = .11 * math.cos(a) * i ** .5, .11 * math.sin(a) * i ** .5; h = .72 + R.random() * .28; tube(m, [(x, y, 0), (x * 1.5, y * 1.5, h)], .012, "leaf", 3, close=False)
        for k in range(6): b = k * 2.1; ball(m, (.045, .045, .035), (x * 1.5 + .06 * math.cos(b), y * 1.5 + .06 * math.sin(b), h - .02 + (k % 3) * .06), "yellow", n=5, k=4)
        blade(m, .26, .06, "leaf", place((x, y, .15), (0, 0, a)) @ Matrix.Rotation(.7, 4, "X"), nx=1, ny=2)
    return m
def tractor():
    m = Model(); box(m, (.8, 1.5, .55), (0, -.55, .95), "blue", bevel=.08, seg=3); box(m, (.95, .9, .4), (0, .55, .8), "blue", bevel=.08); box(m, (.6, .08, .4), (0, -1.31, .95), "white", bevel=.02); cyl(m, .05, .7, (.25, -.8, 1.2), "steel2", n=8); box(m, (.5, .45, .12), (0, .6, 1.08), "black", bevel=.04); box(m, (.5, .1, .4), (0, .85, 1.3), "black", (-.15, 0, 0), .04); tube(m, [(0, .1, 1.1), (0, .2, 1.45)], .025, "steel2", 6); ring(m, .19, .025, 0, "black", Matrix.Translation((0, .21, 1.46)) @ Matrix.Rotation(-.5, 4, "X"), 18, 5)
    for s in (-1, 1): cyl(m, .62, .3, (s * .5 - (0 if s > 0 else .3) , .65, .62), "black", (0, math.pi / 2, 0), n=24, bevel=.07); cyl(m, .3, .34, (s * .5 - (0 if s > 0 else .32), .65, .62), "red", (0, math.pi / 2, 0), n=16, bevel=.02); cyl(m, .34, .22, (s * .42 - (0 if s > 0 else .22), -1.0, .34), "black", (0, math.pi / 2, 0), n=20, bevel=.05); cyl(m, .17, .25, (s * .42 - (0 if s > 0 else .24), -1.0, .34), "red", (0, math.pi / 2, 0), n=14, bevel=.02)
    return m
def stage_():
    m = Model(); box(m, (5.4, 2.4, .5), (0, 0, .25), "wood2", bevel=.05)
    for i in range(9): box(m, (.56, 2.44, .06), (-2.4 + i * .6, 0, .52), ["wood", "wood3"][i % 2], bevel=.02)
    for x in (-2.5, 2.5): box(m, (.13, .13, 3.6), (x, .9, 2.0), "steel2", bevel=.03)
    box(m, (5.0, .06, 1.7), (0, .86, 2.85), "yellow", bevel=.01)
    pts = [(.52 * math.cos(math.pi * i / 20), .52 * math.sin(math.pi * i / 20)) for i in range(21)]; flat(m, pts, Matrix.Translation((-1.5, .81, 2.5)) @ UP, "black", .02)
    for i in range(7): a = math.pi * (i + .5) / 7; box(m, (.075, .02, .3), (-1.5 + .80 * math.cos(a), .81, 2.5 + .80 * math.sin(a)), "black", (0, math.pi / 2 - a, 0), 0)
    words(m, "ANOTHER", .42, Matrix.Translation((.85, .81, 3.1)) @ UP, "black", .012); words(m, "SUNRISE", .42, Matrix.Translation((.85, .81, 2.6)) @ UP, "black", .012); box(m, (.5, .4, .06), (.0, -.8, .58), "rack2", bevel=.02); tube(m, [(0, -.8, .6), (0, -.8, 1.35)], .025, "steel2", 6); cyl(m, .06, .34, (0, -.74, 1.42), "white", (math.pi / 2, 0, 0), r2=.2, n=16, bevel=.01); cyl(m, .07, .12, (0, -.62, 1.42), "red", (math.pi / 2, 0, 0), n=12, bevel=.01); return m
def rose():
    m = Model(); tube(m, [(0, 0, 0), (.04, 0, .5), (0, 0, 1.05)], .035, "green2", 7); [blade(m, .34, .11, "green", place((0, 0, z), (0, 0, a)) @ Matrix.Rotation(.5, 4, "X"), nx=2, ny=4) for z, a in ((.4, .5), (.62, 3.4))]
    for l, (n, r, L, t) in enumerate(((5, .02, .30, 1.15), (5, .06, .30, .85), (6, .10, .28, .5))):
        for i in range(n): blade(m, L, .16, "red" if l % 2 else "red2", Matrix.Translation((0, 0, 1.04)) @ Matrix.Rotation((i + l * .5) / n * math.tau, 4, "Z") @ Matrix.Translation((0, r, 0)) @ Matrix.Rotation(t, 4, "X"), curl=.5, cup=.4, nx=3, ny=4)
    return m
def chair():
    """a folding chair, a parka's worth of cold, and the mittens"""
    m = Model()
    for s in (-1, 1): tube(m, [(s * .28, .28, 0), (s * .28, -.22, .5)], .025, "steel", 6); tube(m, [(s * .28, -.26, 0), (s * .28, .22, .5), (s * .28, .30, 1.05)], .025, "steel", 6)
    box(m, (.6, .5, .05), (0, 0, .5), "black", bevel=.02); box(m, (.58, .05, .28), (0, .29, .92), "black", (-.1, 0, 0), .02)
    for s in (-1, 1): ball(m, (.10, .16, .06), (s * .13, -.05, .58), "wood3", n=14, k=8); ball(m, (.04, .07, .04), (s * .04, -.02, .59), "wood3", n=8, k=6); cyl(m, .085, .10, (s * .13, .20, .58), "fur3", (math.pi / 2, 0, 0), n=12, bevel=.02); [box(m, (.045, .045, .012), (s * .13 + dx, -.06 + dy, .635), "white" if (dx > 0) == (dy > 0) else "fur3", (0, 0, math.pi / 4), 0) for dx in (-.035, .035) for dy in (-.045, .045)]
    return m
def bus():
    m = Model(); box(m, (1.7, 4.4, 1.75), (0, 0, 1.3), "white", bevel=.16, seg=3); box(m, (1.73, 4.43, .42), (0, 0, .72), "blue", bevel=.10); box(m, (1.735, 4.44, .09), (0, 0, 1.0), "gold", bevel=.02); box(m, (1.3, .06, .8), (0, -2.19, 1.5), "black", bevel=.05); box(m, (1.1, .07, .24), (0, -2.2, 2.0), "black", bevel=.02); words(m, "FREE", .22, Matrix.Translation((0, -2.245, 2.0)) @ UP, "lamp", .01, 1)
    for s in (-1, 1):
        for i in range(5): box(m, (.05, .62, .62), (s * .845, -1.55 + i * .76, 1.62), "glass", bevel=.03)
        for y in (-1.35, 1.35): cyl(m, .34, .24, (s * .80 - (0 if s > 0 else .24) + (-.12 if s > 0 else .12), y, .34), "black", (0, math.pi / 2, 0), n=20, bevel=.05)
        cyl(m, .10, .04, (s * .6, -2.19, .75), "lamp", (math.pi / 2, 0, 0), n=12, bevel=0, glow=.9)
    return m
def stopsign():
    m = Model(); cyl(m, .05, 2.4, (0, 0, 0), "steel2", n=8); box(m, (.62, .05, .8), (0, 0, 2.2), "blue", bevel=.04); words(m, "BUS", .24, Matrix.Translation((0, -.03, 2.36)) @ UP, "white", .01); words(m, "$0", .28, Matrix.Translation((0, -.03, 2.02)) @ UP, "lamp", .01); return m
def bike():
    m = Model(); T = lambda *p, r=.032, c="green": tube(m, list(p), r, c, 7)
    for y in (-.62, .62):
        ring(m, .38, .035, 0, "black", Matrix.Translation((0, y, .40)) @ Matrix.Rotation(math.pi / 2, 4, "Y"), 30, 6); ring(m, .34, .012, 0, "steel", Matrix.Translation((0, y, .40)) @ Matrix.Rotation(math.pi / 2, 4, "Y"), 30, 5)
        for i in range(8): a = i / 8 * math.pi; tube(m, [(0, y - .35 * math.cos(a), .40 - .35 * math.sin(a)), (0, y + .35 * math.cos(a), .40 + .35 * math.sin(a))], .006, "steel", 3)
    T((0, .62, .40), (0, .10, .42)); T((0, .10, .42), (0, .26, .98)); T((0, .62, .40), (0, .24, .88)); T((0, .10, .42), (0, -.42, .90)); T((0, .24, .88), (0, -.42, .96)); T((0, -.62, .40), (0, -.42, .96), (0, -.38, 1.12)); T((-.27, -.30, 1.16), (0, -.38, 1.14), (.27, -.30, 1.16), r=.022, c="steel"); box(m, (.15, .30, .07), (0, .26, 1.02), "black", bevel=.03); box(m, (.42, .30, .26), (0, -.70, 1.0), "hay2", bevel=.03)
    ball(m, (.20, .24, .17), (.0, -.70, 1.20), "green2", n=18, k=10, shape=lambda v: (v[0], v[1], max(v[2], -.25))); box(m, (.26, .06, .09), (0, -.92, 1.20), "glass2", bevel=.03); return m
def alchemy():
    m = Model(); [ring(m, r, .035, .03, "white", n=64, w=5, glow=.6) for r in (2.0, 1.8, .7)]
    for k in (0, 1):
        p = [(1.8 * math.cos(math.pi * (i * 2 / 3 + k / 3) + .52), 1.8 * math.sin(math.pi * (i * 2 / 3 + k / 3) + .52), .03) for i in range(4)]
        for a, b in zip(p, p[1:]): tube(m, [a, b], .03, "white", 5, .6)
    return m
def teatable():
    m = Model(); cyl(m, .95, .10, (0, 0, .34), "wood2", n=32, bevel=.03); cyl(m, .86, .02, (0, 0, .435), "wood3", n=32, bevel=0); [cyl(m, .06, .34, (.6 * math.cos(a), .6 * math.sin(a), 0), "wood2", n=8) for a in (.8, 2.4, 3.9, 5.5)]
    for i in range(3): tube(m, [(-.8 + .02 * i, (i - 1) * .32, .458), (.8, (i - 1) * .32, .458)], .008, "red2", 4)
    for i in range(6): a = i * 2.4; cyl(m, .075, .03, (.18 * i ** .5 * math.cos(a) * 1.3, .18 * i ** .5 * math.sin(a) * 1.3, .455), "cream" if i % 2 else "red2", n=14, bevel=.01)
    cyl(m, .13, .035, (0, 0, .47), "white", n=20, bevel=.01); [blade(m, .10, .035, "white", Matrix.Translation((0, 0, .51)) @ Matrix.Rotation(i / 8 * math.tau, 4, "Z") @ Matrix.Rotation(.3, 4, "X"), nx=1, ny=3) for i in range(8)]; ball(m, .025, (0, 0, .525), "gold", n=8, k=6)
    ball(m, (.19, .19, .16), (.52, -.1, .60), "teal", n=20, k=12); cyl(m, .10, .03, (.52, -.1, .74), "teal", n=14, bevel=.01); ball(m, .03, (.52, -.1, .79), "gold", n=8, k=6); tube(m, [(.36, -.14, .60), (.25, -.17, .66), (.21, -.18, .74)], .025, "teal", 7); tube(m, [(.68, -.06, .68), (.80, -.03, .64), (.76, -.04, .53), (.69, -.06, .52)], .017, "teal", 6)
    for x, y in ((-.45, -.45), (.1, -.62), (-.5, .35)): cyl(m, .055, .08, (x, y, .455), "cream", r2=.07, n=14, bevel=.01)
    for a in (.2, 2.2, 4.3): cyl(m, .34, .11, (1.45 * math.cos(a), 1.45 * math.sin(a), 0), ["green2", "red2", "gold"][int(a)//2], n=22, bevel=.05)
    return m
def pineapple():
    m = Model(); ball(m, (1.05, 1.05, 1.4), (0, 0, 1.15), "petal2", n=26, k=18)
    for r in range(8):
        for i in range(14): ph = (r + .8) / 9.2 * math.pi; a = (i + r % 2 * .5) / 14 * math.tau; n = Vector((math.sin(ph) * math.cos(a), math.sin(ph) * math.sin(a), math.cos(ph))); ball(m, (.13, .13, .13), (1.02 * n.x, 1.02 * n.y, 1.15 + 1.37 * n.z), "petaltip" if (i + r) % 3 else "petal", n=6, k=4)
    for l in range(3):
        for i in range(8 - l): blade(m, 1.15 - l * .1, .2, "green" if (i + l) % 2 else "green2", Matrix.Translation((0, 0, 2.45)) @ Matrix.Rotation((i + l * .4) / (8 - l) * math.tau, 4, "Z") @ Matrix.Rotation(.7 + l * .33, 4, "X"), curl=-.25, nx=2, ny=5)
    box(m, (.62, .16, .95), (0, -1.0, .62), "steel2", bevel=.14); cyl(m, .10, .04, (0, -1.10, .82), "steel", (math.pi / 2, 0, 0), n=12); [(cyl(m, .24, .1, (x, y, z), "blue", (math.pi / 2, 0, r), n=18, bevel=.03), cyl(m, .17, .12, (x, y, z), "glass2", (math.pi / 2, 0, r), n=18, bevel=.01)) for x, y, z, r in ((-.62, -.86, 1.62, -.62), (.68, -.80, 1.25, .70))]; return m
def sundial():
    m = Model(); cyl(m, 1.05, .14, (0, 0, 0), "stone2", n=30, bevel=.04); cyl(m, .3, .7, (0, 0, .12), "stone3", r2=.24, n=18, bevel=.04); cyl(m, .74, .11, (0, 0, .82), "stone3", n=32, bevel=.03); flat(m, [(-.45, 0), (.45, 0), (.45, .5)], Matrix.Translation((0, 0, .93)) @ UP, "gold", .04)
    for i in range(9): a = math.pi * (1 + i / 8); box(m, (.045, .15, .02), (.6 * math.cos(a), .6 * math.sin(a), .935), "gold", (0, 0, a - math.pi / 2), 0)
    return m
def carp():
    m = Model(); ball(m, (.10, .30, .12), (0, 0, 0), "pumpkin", n=14, k=10); ball(m, (.085, .13, .075), (0, -.03, .055), "white", n=12, k=8); blade(m, .22, .12, "pumpkin", Matrix.Translation((0, .24, 0)) @ Matrix.Rotation(math.pi / 2, 4, "Y"), nx=2, ny=3); [ball(m, .016, (s * .07, -.22, .03), "black", n=6, k=4) for s in (-1, 1)]; return m
def web():
    m = Model(); n = 10
    for i in range(n): a = i / n * math.tau; tube(m, [(0, 0, -.10), (2.0 * math.cos(a), 2.0 * math.sin(a), .1)], .016, "white", 4, .2)
    for r in range(1, 7): k = r / 6.5 * 2.0; tube(m, [q for i in range(n + 1) for q in ((k * math.cos(i / n * math.tau), k * math.sin(i / n * math.tau), -.10 + .2 * (r / 6.5) ** 2), (k * .92 * math.cos((i + .5) / n * math.tau), k * .92 * math.sin((i + .5) / n * math.tau), -.10 + .19 * (r / 6.5) ** 2))], .013, "white", 4, .2)
    return m
def webposts():
    m = Model(); [box(m, (.16, .16, .95), (2.0 * math.cos(a), 2.0 * math.sin(a), .47), "wood2", bevel=.03) for a in (i / 5 * math.tau for i in range(5))]; return m
def spotlight():
    m = Model(); [box(m, (.56, .28, .2), (x, y, .1 + z), c, bevel=.018, seg=1) for x, y, z, c in ((-.28, -.14, 0, "black"), (.28, -.14, 0, "rack"), (-.28, .14, 0, "rack"), (.28, .14, 0, "black"), (0, -.14, .2, "black"), (0, .14, .2, "rack"))]
    [cyl(m, .048, .05, (x, y, z), c, n=10, bevel=.01, seg=1) for x, z, c in ((-.42, .2, "black"), (.42, .2, "rack"), (-.14, .4, "black"), (.14, .4, "rack")) for y in (-.2, .2)]; q = Matrix.Translation((0, 0, .85)); cyl(m, .52, .6, (0, .1, .7), "rack2", (-.7, 0, 0), n=26, bevel=.05); cyl(m, .45, .03, (0, .1 + .6 * math.sin(.7), .7 + .6 * math.cos(.7)), "lamp", (-.7, 0, 0), n=26, bevel=.01, glow=1); return m
def bat():
    m = Model(); ball(m, (.05, .09, .05), (0, 0, 0), "black", n=8, k=6)
    for s in (-1, 1): flat(m, [(0, .06), (s * .22, .12), (s * .42, .02), (s * .33, -.02), (s * .26, -.09), (s * .16, -.03), (s * .08, -.09), (0, -.05)], Matrix(), "black", .012)
    return m
def pedestal():
    m = Model(); cyl(m, 1.15, .2, (0, 0, 0), "stone2", n=32, bevel=.05); cyl(m, .95, .2, (0, 0, .18), "stone3", n=32, bevel=.05); ring(m, .8, .025, .39, "gold", n=40); return m

ALL_MORE.update(pendant=pendant, strike=strike, hilt=hilt, beamblade=beamblade, anvilrock=anvilrock, coil=coil, tophat=tophat, hole=hole, bookcase=bookcase, mural=mural, moviescreen=moviescreen, reel0=reel(0), reel1=reel(1), reel2=reel(2), dhol=dhol, mustard=mustard, tractor=tractor, stage=stage_, rose=rose, chair=chair,
                bus=bus, stopsign=stopsign, bike=bike, alchemy=alchemy, teatable=teatable, pineapple=pineapple, sundial=sundial, carp=carp, web=web, webposts=webposts, spotlight=spotlight, bat=bat, pedestal=pedestal)

ALL = dict(crop=crop, cropfar=cropfar, drop=drop, post=post, tallstem=tallstem, tallface=tallface, tallpetal=tallpetal, you_body=you_body, you_leg=you_leg, you_arm=you_arm, you_head=you_head, you_eye=you_eye, castle=castle, flag=flag, tower=tower, bulb=bulb, lantern=lantern, lamp=lamp, lever=lever, stick=stick,
           scalebase=scalebase, beam=beam, pan=pan, firm=firm, state=state, greenhouse=greenhouse, shade=shade, house=house, window=window, center=center, fan=fan, pole=pole, mailbox=mailbox, bridge=bridge, booth=booth, arm=arm, fence=fence, crate=crate, hay=hay, pumpkin=pumpkin,
           windmill=windmill, rotor=rotor, trunk=trunk, rock1=lambda: rock(1), rock2=lambda: rock(2), signpost=signpost, well=well, bench=bench, reed=reed, scarecrow=scarecrow, **ALL_MORE)
FLOAT = {"pendant", "strike", "hilt", "beamblade", "tophat", "hole", "reel0", "reel1", "reel2", "pineapple", "carp", "web", "bat", "buggy", "bear_body", "bear_leg", "bear_head", "cape", "fedora", "gatewing", "bag", "screen", "gong", "boulder", "idol", "longship", "scoop1", "scoop2", "scoop3", "cookie", "cherry", "toy1", "toy2", "toy3", "toy4", "card10", "cardJ", "cardQ", "cardK", "cardA", "drop", "tallface", "tallpetal", "you_leg", "you_arm", "you_head", "you_eye", "flag", "bulb", "stick", "beam", "pan", "shade", "fan", "arm", "rotor", "crate", "hay", "pumpkin", "you_body", "tallstem", "bridge"}  # nothing under these to shade them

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
