"""The rest of the field: the fence, things to wear, and everything placed by ../most.js.
Run after models.py (or on its own):  python extras.py
It opens ../world.bin, adds or replaces the models below, and leaves every other model as it was. Needs only numpy."""
import json, math, random, struct, sys
import numpy as np
from kit import *

TAU = math.tau
FLOAT = set()   # nothing under these to shade them
MODELS = {}
def model(f=None, floats=False):
    def keep(f): name = f.__name__.rstrip("_"); MODELS[name] = f; floats and FLOAT.add(name); return f
    return keep(f) if f else keep
hang = model(floats=True)

# ---------------------------------------------------------------- the edge of the field
@model
def rail():
    m = Model()
    for x in (-1.1, 1.1): box(m, (.17, .17, 1.25), (x, 0, .6), "wood2", bevel=.04); ball(m, (.11, .11, .07), (x, 0, 1.24), "wood3", n=8, k=4)
    for z, a in ((.42, .015), (.92, -.012)): box(m, (2.35, .08, .17), (0, -.1, z), "wood", (0, a, 0), .025)
    return m
@hang
def float_():
    m = Model(); tube(m, [(-1.15 + i * .23, 0, .06 - .10 * math.sin(i / 10 * math.pi)) for i in range(11)], .035, "rope", 5)
    for x, c in ((-1.15, "red"), (-.38, "white"), (.38, "red")): ball(m, (.17, .15, .15), (x, 0, .03), c, n=10, k=7)
    return m

# ---------------------------------------------------------------- you: a new face, and what you can put on
def eyeshell(m, eye, hole, outer, face, color, trim, flare):
    """cloth that follows a face, with a hole left for one eye"""
    n = 28; vs = []; k = 5
    for j in range(k):
        t = j / (k - 1)
        for i in range(n):
            a = i / n * TAU; w = 1 + flare * max(0, math.cos(a - .72)) ** 7; r = [hole[q] + (outer[q] * w - hole[q]) * t for q in (0, 1)]
            x, z = eye[0] + eye[2] * r[0] * math.cos(a), eye[1] + r[1] * math.sin(a); vs.append((x, face(x, z) - .016 - .012 * math.sin(t * math.pi), z))
    q = lambda j, i: j * n + i % n
    for lo, hi, c in ((0, 1, trim), (1, k - 1, color)):
        fs = [[q(j, i), q(j, i + 1), q(j + 1, i + 1), q(j + 1, i)] for j in range(lo, hi) for i in range(n)]; m.add(vs, fs if eye[2] < 0 else [f[::-1] for f in fs], np.eye(4), c)
flowerface = lambda x, z: -.133 * math.sqrt(max(.05, 1 - (x * x + z * z) / .37 ** 2)) - .012
bearface = lambda x, z: -.04 - .27 * math.sqrt(max(.05, 1 - (x / .30) ** 2 - ((z - .02) / .265) ** 2)) - .008

# ---------------------------------------------------------------- shared surface-projection & anatomy helpers

def _ey(cx, cy, cz, rx, ry, rz, x, z, pad=0.0):
    """Exact front (-Y) surface of an ellipsoid at (x, z), proud toward -Y by `pad`."""
    u = ((x - cx) / rx) ** 2 + ((z - cz) / rz) ** 2
    return cy - ry * math.sqrt(max(0.0, 1.0 - min(0.985, u))) - pad


def _cheek_shape(lower=0.11, upper=0.06, chin=0.0):
    """Organic head sculpt: fuller lower cheeks, gently narrower crown, optional subtle chin taper."""
    def f(v):
        z = v[2]
        sx = 1.0 + lower * max(0.0, -z) - upper * max(0.0, z) - chin * max(0.0, -z - 0.55)
        return (v[0] * sx, v[1], z)
    return f


def _cy(cx, cy, cz, rx, ry, rz, x, z, pad=0.0, lower=0.11, upper=0.06, chin=0.0):
    """Exact front (-Y) surface of a `_cheek_shape` head at (x, z), proud by `pad`."""
    vz = max(-0.98, min(0.98, (z - cz) / rz))
    sx = 1.0 + lower * max(0.0, -vz) - upper * max(0.0, vz) - chin * max(0.0, -vz - 0.55)
    vx = (x - cx) / (rx * sx)
    u = vx * vx + vz * vz
    return cy - ry * math.sqrt(max(0.0, 1.0 - min(0.985, u))) - pad


def _arc(pts_xz, surf_fn, pad=0.012):
    """Project [(x, z), ...] onto `surf_fn(x, z, pad)` so curves hug the face cleanly."""
    return [(x, surf_fn(x, z, pad), z) for x, z in pts_xz]


def _paw_pads(m, x, y, z, col, s=1.0, rot=(0, 0, 0)):
    """Plump main foot/palm pad + 3 rounded toe beans facing -Y in local space."""
    with m.under(T(x, y, z) @ R(rot[2], "Z") @ R(rot[1], "Y") @ R(rot[0], "X")):
        ball(m, (.048 * s, .016 * s, .042 * s), (0, 0, -.012 * s), col, n=12, k=8)
        for dx, dz in ((-.036, .036), (0.0, .048), (.036, .036)):
            ball(m, (.017 * s, .013 * s, .019 * s), (dx * s, -.003 * s, dz * s), col, n=8, k=6)


def _bead_eye(m, ex, ez, surf_fn, rx, ry, rz, col, s=1, yaw=0.22, pitch=0.0, pad=0.018):
    """Glossy multi-layer bead eye (dome + 2 glowing white catchlights) strictly proud of face."""
    ey = surf_fn(ex, ez, pad=pad)
    rot = (pitch, 0.0, s * yaw)
    ball(m, (rx, ry, rz), (ex, ey, ez), col, rot, n=16, k=12)
    # Dual specular catchlights (upper-left main + lower-right accent, consistent light direction)
    hx1, hz1 = ex - rx * 0.28, ez + rz * 0.34
    hy1 = _ey(ex, ey, ez, rx, ry, rz, hx1, hz1, pad=0.005)
    ball(m, (rx * 0.32, ry * 0.42, rz * 0.34), (hx1, hy1, hz1), "white", rot, n=8, k=6, glow=.85)
    hx2, hz2 = ex + rx * 0.30, ez - rz * 0.34
    hy2 = _ey(ex, ey, ez, rx, ry, rz, hx2, hz2, pad=0.004)
    ball(m, (rx * 0.16, ry * 0.34, rz * 0.16), (hx2, hy2, hz2), "white", rot, n=6, k=5, glow=.85)


def _glossy_nose(m, x, z, surf_fn, rx, ry, rz, col, pad=0.018):
    """Sculpted triangular-oval bear nose (broader top, softly tapered bottom) + specular glint."""
    ny = surf_fn(x, z, pad=pad)
    ball(m, (rx, ry, rz), (x, ny, z), col, n=16, k=12,
         shape=lambda v: (v[0] * (1.0 + 0.24 * v[2]), v[1], v[2] * (1.0 - 0.12 * max(0.0, v[2]))))
    hx, hz = x - rx * 0.26, z + rz * 0.30
    hy = _ey(x, ny, z, rx, ry, rz, hx, hz, pad=0.003)
    ball(m, (rx * 0.26, ry * 0.24, rz * 0.24), (hx, hy, hz), "white", n=8, k=6, glow=.45)
# ---------------------------------------------------------------- PvZ GW2 Sunflower (you_head + animated eyes)

EYE_AT = (.118, -.136, .052)   # makeYou in you.js mounts flower_eye_l/r here for blinking & tracking


@hang
def you_head():
    """PvZ Garden Warfare 2 Sunflower head: 32 sculpted 3D petals, back calyx, caramel cushion face, wide smile."""
    m = Model()
    RIM    = hexc("864315")
    FACE   = hexc("C47328")
    CHEEK  = hexc("D68838")
    SOCK   = hexc("9B511B")
    MOUTH  = hexc("341106")
    CREASE = hexc("4B1C09")
    TONGUE = hexc("E0625C")
    PET_F  = hexc("FFD019")
    PET_B  = hexc("F0A110")
    PET_A  = hexc("DF800B")
    CALYX  = hexc("499C2A")
    CALYX2 = hexc("35781D")

    def _petal_shape(v):
        z = v[2]
        # Narrow root tucked into sienna rim -> lush plump belly -> softly pointed rounded leaf tip
        w = 0.58 + 0.48 * math.sin((z + 1.0) * 0.5 * math.pi * 0.88)
        if z > 0.20:
            w *= max(0.18, 1.0 - 0.72 * ((z - 0.20) / 0.80) ** 1.60)
        cup = 0.22 * (z + 0.25) ** 2
        ridge = -0.16 * (1.0 - min(1.0, abs(v[0]))) * max(0.0, 1.0 - z * z)
        thick = 0.92 - 0.34 * max(0.0, z)
        return (v[0] * w, v[1] * thick + cup + ridge, z)

    # 360° Back: leafy green calyx dome + stem collar + 12 radiating curved sepal leaves
    ball(m, (.318, .155, .308), (0, .062, -.004), CALYX, n=28, k=16,
         shape=lambda v: (v[0], max(-0.16, v[1]), v[2]))
    cyl(m, .092, .065, (0, .078, -.325), CALYX2, n=16, bevel=.015)
    for i in range(12):
        a = i / 12 * TAU + 0.14
        with m.under(R(a, "Y") @ T(0, .128, .255) @ R(-0.54, "X")):
            blade(m, .235, .076, CALYX2 if i % 2 else CALYX, UP, curl=.20, cup=.22, nx=3, ny=5)

    # Lush double ring of 32 sculpted plump 3D golden petals + 16 marigold base accents
    for layer_idx, (count, phase, py, r0, pw, pt, pL, tilt, col) in enumerate((
        (16, 0.0,           .020, .290, .106, .035, .198, -0.05, PET_F),
        (16, math.pi / 16,  .068, .285, .108, .035, .208, -0.17, PET_B),
    )):
        for i in range(count):
            a = i / count * TAU + phase
            t_var = tilt + (0.024 if i % 2 else -0.016)
            L_var = pL * (1.0 + 0.035 * math.sin(i * 3.1 + layer_idx))
            with m.under(R(a, "Y") @ T(0, py, r0) @ R(t_var, "X")):
                ball(m, (pw, pt, L_var), (0, 0, L_var * 0.78), col, n=12, k=10, shape=_petal_shape)
                if layer_idx == 0:
                    ball(m, (pw * 0.62, pt * 0.90, .062), (0, -.004, .026), PET_A, n=8, k=6)

    # Outer toasted-sienna face rim framing the face against the petals
    ball(m, (.344, .126, .326), (0, .006, -.004), RIM, n=34, k=18,
         shape=_cheek_shape(lower=0.06, upper=0.03))

    # Main plump caramel face cushion — mathematically aligned so fy(±0.118, 0.052) = -0.1252
    # keeping EYE_AT (y = -0.136) and legacy you_eye (y = -0.142) strictly proud of the face!
    fc = (0.0, -.022, -.004)
    fr = (.312, .114, .296)
    ball(m, fr, fc, FACE, n=36, k=20, shape=_cheek_shape(lower=0.065, upper=0.035))
    fy = lambda x, z, pad=0.0: _cy(fc[0], fc[1], fc[2], fr[0], fr[1], fr[2], x, z, pad, lower=0.065, upper=0.035)

    # Layer 1: Warm sunlit cheek puffs + soft lower chin cushion + subtle eye-socket rims (NO static black eyes!)
    for s in (-1, 1):
        cx, cz = s * .176, -.052
        ball(m, (.070, .020, .050), (cx, fy(cx, cz, -.004), cz), CHEEK, (0, 0, s * .30), n=16, k=10)
        # Subtle recessed warm-sienna socket contour behind the animated blinking flower_eye_l/r
        ex, ez = s * EYE_AT[0], EYE_AT[2]
        ball(m, (.074, .016, .110), (ex, fy(ex, ez, .004), ez), SOCK, (0, s * -.08, s * .18), n=22, k=14)
        # Soft curved upper brow contour
        brow_xz = [(s * .072, .168), (s * .118, .178), (s * .162, .162)]
        tube(m, _arc(brow_xz, fy, pad=0.005), lambda t: .006 + .004 * math.sin(t * math.pi), SOCK, 6)
    ball(m, (.102, .018, .038), (0, fy(0, -.188, -.004), -.188), CHEEK, n=14, k=8)

    # Layer 2–3: Wide joyful open GW2 smile (dark cavity + coral-pink tongue + crisp lip arcs + cheek dimples)
    # Dark open mouth cavity curved across the lower face
    mz = -.118
    my_c = fy(0.0, mz, pad=0.004)
    ball(m, (.128, .022, .054), (0.0, my_c, mz), MOUTH, n=24, k=14,
         shape=lambda v: (
             v[0],
             v[1] + 0.95 * (v[0] ** 2),  # wrap backward along the curved caramel face
             min(v[2], 0.18 + 0.62 * (v[0] ** 2))
         ))
    # Warm coral-pink tongue nestled inside the lower mouth cavity
    ball(m, (.076, .018, .028), (0.0, fy(0.0, mz - .022, pad=0.012), mz - .022), TONGUE, n=16, k=10,
         shape=lambda v: (v[0], v[1] + 0.55 * (v[0] ** 2), v[2]))

    # Crisp upper smile rim hugging the face curve
    upper_smile_xz = [
        (-.162, -.058), (-.136, -.080), (-.102, -.097), (-.064, -.108),
        (-.030, -.113), (0.0,   -.115), (.030,  -.113), (.064,  -.108),
        (.102,  -.097), (.136,  -.080), (.162,  -.058),
    ]
    tube(m, _arc(upper_smile_xz, fy, pad=0.015),
         lambda t: .0055 + .0050 * math.sin(t * math.pi), CREASE, 8)

    # Soft lower lip boundary curve
    lower_smile_xz = [
        (-.134, -.088), (-.098, -.132), (-.052, -.158), (0.0, -.166),
        (.052,  -.158), (.098,  -.132), (.134,  -.088),
    ]
    tube(m, _arc(lower_smile_xz, fy, pad=0.012),
         lambda t: .0045 + .0035 * math.sin(t * math.pi), CREASE, 7)

    # Twin crisp curved corner cheek dimples cupping both ends of the smile
    for s in (-1, 1):
        dimple_xz = [
            (s * .148, -.038),
            (s * .168, -.054),
            (s * .177, -.074),
            (s * .171, -.092),
        ]
        tube(m, _arc(dimple_xz, fy, pad=0.014),
             lambda t: .0042 + .0032 * math.sin(t * math.pi), CREASE, 6)

    return m


def flower_eye(s):
    """Animated GW2 Sunflower eye (left s=-1, right s=+1): huge glossy almond dome + twin glowing catchlights."""
    m = Model()
    EYE = hexc("100A08")
    ex, ey, ez = s * EYE_AT[0], EYE_AT[1], EYE_AT[2]
    er = (.070, .025, .106)
    rot = (0.0, s * -.08, s * .18)

    # Layer 3: Huge glossy jet-black almond-oval dome (front vertex reaches y ≈ -0.161)
    ball(m, er, (ex, ey, ez), EYE, rot, n=28, k=18)

    # Layer 4: Crisp twin specular white catchlights (consistent upper-left key light on both eyes)
    hx1, hz1 = ex - .021, ez + .040
    hy1 = _ey(ex, ey, ez, er[0], er[1], er[2], hx1, hz1, pad=0.005)
    ball(m, (.022, .010, .029), (hx1, hy1, hz1), "white", (0, 0, .24 + s * .14), n=14, k=10, glow=.85)

    hx2, hz2 = ex + .022, ez - .042
    hy2 = _ey(ex, ey, ez, er[0], er[1], er[2], hx2, hz2, pad=0.004)
    ball(m, (.011, .007, .011), (hx2, hy2, hz2), "white", rot, n=10, k=8, glow=.85)
    return m


@hang
def flower_eye_l(): return flower_eye(-1)
@hang
def flower_eye_r(): return flower_eye(1)

@hang
def mane():
    m = Model()
    with m.under(T(0, .03, .02) @ R(math.pi / 2, "X")):
        for l, (n, r, L, tilt, c) in enumerate(((16, .22, .34, .22, "petal"), (16, .24, .32, -.02, "petal2"))):
            for i in range(n): a = (i + l * .5) / n * TAU; blade(m, L * (1 + .07 * math.sin(i * 3.7)), .10, c, T(0, 0, -l * .04) @ R(a, "Z") @ T(0, r, 0) @ R(tilt, "X"), curl=.22, nx=2, ny=5)
    return m
@hang
def ruff():
    m = Model()
    for i in range(11): a = i / 11 * TAU; blade(m, .30, .085, "leaf" if i % 2 else "green", T(.27 * math.cos(a), -.47, .05 + .29 * math.sin(a)) @ R(-a + math.pi / 2, "Y") @ R(-.2 + math.pi / 2, "Y") @ R(0, "Z") @ R(.5, "Z"), curl=.2, nx=2, ny=4)
    for s in (-.5, .5): blade(m, .34, .08, "leaf", T(0, .60, .16) @ R(s, "Z") @ R(.7, "X"), curl=.3, nx=2, ny=5)
    return m
def knit(rows, n=22):
    """rows are (height, radius, colour), a tube of cloth round a stem"""
    m = Model()
    for (z0, r0, c), (z1, r1, _) in zip(rows, rows[1:]): spin(m, [(r0, z0), (r0 + .008, z0 + (z1 - z0) * .3), (r1 + .008, z0 + (z1 - z0) * .7), (r1, z1)], np.eye(4), c, n, cap=False)
    return m
@hang
def sweater_f():
    m = knit([(.45, .172, "cream"), (.50, .176, "brown"), (.62, .176, "cream"), (.67, .175, "red"), (.71, .174, "cream"), (.76, .172, "brown"), (.95, .155, "cream"), (.99, .150, "brown"), (1.02, .118, "brown")]); ring(m, .125, .022, 1.015, "cream", n=20); return m
@hang
def jacket_f():
    m = knit([(.44, .180, "yellow"), (.60, .184, "yellow"), (.80, .182, "yellow"), (.98, .168, "yellow"), (1.03, .130, "yellow")]); ring(m, .155, .035, 1.04, "white", n=20); ring(m, .182, .022, .46, "gold", n=20); box(m, (.022, .02, .50), (0, -.186, .72), "steel2", bevel=.005)
    for z in (.62, .66): ring(m, .184, .009, z, "led", n=22, w=5, glow=.6)
    return m
def wrap(cols, y0, y1, puff):
    m = Model(); prof = [(-.57, .02, .19, .20), (-.46, .04, .27, .29), (-.30, .07, .315, .335), (-.10, .05, .32, .325), (.12, .03, .335, .335), (.32, .02, .335, .34), (.48, .0, .28, .29)]; f = lambda y: [np.interp(y, [p[0] for p in prof], [p[k] for p in prof]) for k in (1, 2, 3)]
    ys = np.linspace(y0, y1, len(cols) + 1); 
    for a, b, c in zip(ys, ys[1:], cols):
        q = [(y, f(y)[0], f(y)[1] + puff, f(y)[2] + puff) for y in np.linspace(a, b, 4)]; vs = [(w * math.cos(t), y, z + h * math.sin(t)) for y, z, w, h in q for t in (j / 22 * TAU for j in range(22))]; m.add(vs, [[i * 22 + j, i * 22 + (j + 1) % 22, (i + 1) * 22 + (j + 1) % 22, (i + 1) * 22 + j][::-1] for i in range(3) for j in range(22)], np.eye(4), c)
    return m
@hang
def sweater_b(): m = wrap(["brown", "cream", "brown", "brown", "cream", "red", "cream", "brown", "cream"], -.47, .22, .022); return m
@hang
def jacket_b():
    m = wrap(["white", "yellow", "yellow", "yellow", "led", "yellow", "yellow", "gold"], -.48, .24, .028); return m
@hang
def sleeve_s(): m = Model(); tube(m, [(-.01, 0, 0), (.08, 0, .008), (.15, 0, .016)], .062, "brown", 12); tube(m, [(.15, 0, .016), (.175, 0, .018)], .066, "cream", 12); return m
@hang
def sleeve_j(): m = Model(); tube(m, [(-.01, 0, 0), (.08, 0, .008), (.15, 0, .016)], .070, "yellow", 12); tube(m, [(.15, 0, .016), (.175, 0, .018)], .072, "gold", 12); return m
@hang
def mask_f():
    m = Model()
    for s in (-1, 1): eyeshell(m, (s * .135, .058, s), (.086, .106), (.150, .170), flowerface, "blue", "gold", .75)
    ball(m, (.03, .014, .055), (0, -.158, .10), "gold", n=8, k=6); return m
@hang
def mask_b():
    m = Model()
    for s in (-1, 1): eyeshell(m, (s * .118, .085, s), (.070, .082), (.125, .135), bearface, "blue", "gold", .6)
    ball(m, (.025, .014, .045), (0, -.318, .13), "gold", n=8, k=6); return m
@hang
def strawhat():
    m = Model(); ball(m, (.40, .44, .035), (0, 0, 0), "hay", n=28, k=6, shape=lambda v: (v[0], v[1], v[2] + .9 * math.sin(3 * math.atan2(v[1], v[0])) * (v[0] ** 2 + v[1] ** 2) ** 2)); spin(m, [(.235, 0), (.225, .10), (.20, .17), (.12, .205), (.02, .21)], np.eye(4), "hay2", 22); cyl(m, .240, .055, (0, 0, .02), "blue", n=22, bevel=.01)
    for r in (.29, .35, .40): ring(m, r, .008, .02 + (r - .29) * .06, "hay2", n=28, w=4)
    return m
@hang
def headphones():
    m = Model(); tube(m, [(.43 * math.cos(a), -.05, .43 * math.sin(a)) for a in (i / 18 * math.pi for i in range(19))], .028, "black", 8); tube(m, [(.405 * math.cos(a), -.05, .405 * math.sin(a)) for a in (math.pi * (.25 + i / 20) for i in range(11))], .032, "red", 8)
    for s in (-1, 1): cyl(m, .125, .075, (s * .40, -.05, -.02), "black", (0, s * math.pi / 2, 0), n=20, bevel=.025); cyl(m, .085, .03, (s * .47, -.05, -.02), "red", (0, s * math.pi / 2, 0), n=16, bevel=.01); ball(m, (.05, .11, .11), (s * .39, -.05, -.02), "rack2", n=12, k=8)
    return m
@hang
def claws():
    m = Model(); box(m, (.20, .06, .05), (0, 0, .02), "steel2", bevel=.015)
    for x in (-.07, 0, .07): flat(m, [(-.016, 0), (.016, 0), (.018, .30), (.004, .52), (-.014, .30)], T(x, 0, .03) @ UP, "chrome", .014)
    return m
@hang
def board():
    m = Model(); n = 16; vs = []
    for j in range(n + 1): t = j / n; w = .30 * math.sin(math.pi * min(1, t * .93 + .035)) ** .55; z = .055 * (2 * t - 1) ** 4 + .10 * max(0, .25 - t) ** 2 * 8; vs += [(w * c, (t - .5) * 2.3, z + .035 * s) for c, s in ((-1, 0), (-.8, 1), (0, 1.3), (.8, 1), (1, 0), (.8, -1), (0, -1.2), (-.8, -1))]
    m.add(vs, [[j * 8 + i, (j + 1) * 8 + i, (j + 1) * 8 + (i + 1) % 8, j * 8 + (i + 1) % 8] for j in range(n) for i in range(8)] + [list(range(8)), [n * 8 + i for i in range(8)][::-1]], np.eye(4), "chrome"); box(m, (.03, 1.7, .01), (0, 0, .046), "steel", bevel=0); return m
@hang
def aura():
    m = Model(); q = random.Random(3)
    for l, (n, r, h, c) in enumerate(((11, .50, 1.9, "petaltip"), (9, .40, 1.5, "white"))):
        for i in range(n): a = (i + .5 * l) / n * TAU; k = h * (.65 + .5 * q.random()); blade(m, k, .15, c, T(r * math.cos(a), r * math.sin(a), 0) @ R(a + math.pi / 2, "Z") @ R(math.pi / 2 + .12, "X"), curl=.10, cup=.1, nx=1, ny=5, tip=.6, glow=1)
    return m

# ---------------------------------------------------------------- providence
@model
def bronze():
    """a bear standing up, seven feet of it"""
    m = Model(); box(m, (2.5, 2.1, .22), (0, 0, .11), "stone2", bevel=.05); box(m, (2.1, 1.7, .95), (0, 0, .68), "stone3", bevel=.04); box(m, (2.2, 1.8, .16), (0, 0, 1.2), "stone", bevel=.04)
    for z in (.42, .72, 1.0): box(m, (2.12, 1.72, .018), (0, 0, z), "stone2", bevel=0)
    box(m, (1.7, 1.35, .12), (0, 0, 1.33), "bronze2", bevel=.05); B = "bronze"
    with m.under(T(0, .05, 1.38)):
        spin(m, [(.30, .55), (.50, .72), (.58, 1.0), (.56, 1.35), (.50, 1.65), (.42, 1.95), (.30, 2.15), (.12, 2.25)], S(1, .82, 1), B, 20)
        for s in (-1, 1):
            tube(m, [(s * .34, .04, .85), (s * .44, .0, .48), (s * .45, .03, .12)], lambda t: .29 - .10 * t, B, 12); ball(m, (.19, .30, .10), (s * .46, -.10, .08), B, n=14, k=8)
            for x in (-.1, 0, .1): ball(m, (.035, .08, .04), (s * .46 + x, -.38, .06), "bronze2", n=6, k=5)
            ball(m, (.21, .20, .24), (s * .42, -.02, 1.78), B, n=12, k=8)
        tube(m, [(-.46, -.02, 1.80), (-.66, -.14, 1.45), (-.68, -.36, 1.18)], lambda t: .17 - .05 * t, B, 10); ball(m, (.12, .15, .13), (-.68, -.44, 1.12), B, n=10, k=8)
        tube(m, [(.46, -.02, 1.80), (.64, -.18, 1.55), (.42, -.44, 1.62)], lambda t: .17 - .05 * t, B, 10); ball(m, (.15, .11, .12), (.32, -.48, 1.64), B, n=10, k=8)
        ball(m, (.29, .30, .28), (0, -.06, 2.42), B, n=20, k=12); ball(m, (.14, .22, .13), (0, -.33, 2.36), B, n=14, k=10); ball(m, (.05, .04, .04), (0, -.55, 2.40), "bronze2", n=8, k=6)
        for s in (-1, 1): ball(m, (.10, .06, .10), (s * .23, .04, 2.64), B, n=10, k=8); ball(m, (.03, .02, .03), (s * .12, -.31, 2.50), "bronze2", n=6, k=5)
    return m
SC = dict(cols=8, rows=10, w=.335, h=.80, x=1.34, z=1.62, y=-1.33)
@model
def scili():
    """a concrete tower with a lot of windows"""
    m = Model(); K, K2, K3 = "beige", "beige2", "stone2"; c, r, w, h = SC["cols"], SC["rows"], SC["w"], SC["h"]; H = SC["z"] + r * h
    box(m, (6.4, 4.4, .22), (0, 0, .11), K3, bevel=.05); box(m, (4.6, 3.4, 1.0), (0, .1, .7), K2, bevel=.05); box(m, (5.4, 4.0, .30), (0, 0, 1.36), K, bevel=.06); box(m, (3.4, .05, .62), (0, -1.62, .64), "rack3", bevel=0)
    for i in range(6): box(m, (.09, .10, .66), (-1.6 + i * .64, -1.64, .64), K, bevel=.02)
    box(m, (2.78, 2.45, H - 1.4), (0, .05, (H + 1.4) / 2), K2, bevel=.02)
    for s in (-1, 1): box(m, (.62, 1.1, H - .9), (s * 1.72, -.72, (H + 1.4) / 2 + .25), K, bevel=.05); box(m, (.62, 1.1, H - .9), (s * 1.72, .92, (H + 1.4) / 2 + .25), K, bevel=.05); box(m, (.10, .5, H - 1.4), (s * 1.42, .1, (H + 1.4) / 2), "rack3", bevel=0)
    for j in range(r + 1): box(m, (2.75, .22, .17), (0, -1.28, SC["z"] + j * h - .06), K, bevel=.02)
    for i in range(c + 1): box(m, (.05, .16, H - SC["z"]), (-SC["x"] + i * w, -1.27, (H + SC["z"]) / 2), K, bevel=0)
    box(m, (4.3, 3.2, .85), (0, .06, H + .38), K, bevel=.06); box(m, (3.4, 2.4, .5), (0, .1, H + 1.0), K2, bevel=.05)
    for i in range(7): box(m, (.34, .06, .34), (-1.5 + i * .5, -1.55, H + .42), "rack3", bevel=.01)
    return m
@hang
def pane(): m = Model(); box(m, (SC["w"] - .07, .04, SC["h"] - .24), (0, 0, 0), "white", bevel=0, glow=1); return m

# ---------------------------------------------------------------- the lab
def screen_(m, w, h, loc, color="led", rot=(0, 0, 0)): return box(m, (w, .02, h), loc, color, rot, 0, glow=1)
@model
def helper():
    """a beige desktop on wheels that wants to be useful"""
    m = Model(); box(m, (.95, .75, .20), (0, 0, .34), "beige", bevel=.04); box(m, (.5, .04, .05), (.12, -.385, .36), "beige2", bevel=.01); box(m, (.09, .04, .05), (-.34, -.385, .36), "led", bevel=0, glow=1)
    for x in (-.36, .36):
        for y in (-.24, .24): cyl(m, .12, .08, (x - .04, y, .12), "steel2", (0, math.pi / 2, 0), n=14, bevel=.02)
    box(m, (.80, .62, .66), (0, .04, .80), "beige", bevel=.07); box(m, (.64, .05, .48), (0, -.28, .83), "rack3", bevel=.02); box(m, (.40, .3, .5), (0, .38, .80), "beige2", bevel=.06)
    for s in (-1, 1): tube(m, [(s * .38, .0, .55), (s * .58, -.10, .60), (s * .60, -.34, .74)], .025, "steel2", 6)
    box(m, (.05, .05, .5), (.60, -.36, .95), "wood3", bevel=.01); flat(m, [(0, 0), (.30, .09), (0, .18)], T(.62, -.36, 1.0) @ UP, "gold", .02); ball(m, .05, (-.60, -.36, .76), "steel2", n=8, k=6); return m
@hang
def helperface():
    m = Model(); screen_(m, .58, .42, (0, 0, 0), "rack2")
    for s in (-1, 1): box(m, (.07, .02, .11), (s * .12, -.015, .05), "led", bevel=0, glow=1)
    for i in range(5): box(m, (.045, .02, .04), ((i - 2) * .05, -.015, -.10 + .012 * (i - 2) ** 2), "led", bevel=0, glow=1)
    return m
@model
def digger():
    """built to dig; sitting down now, holding a flower pot"""
    m = Model(); A, B, D = "rust", "rust2", "steel2"
    for s in (-1, 1): tube(m, [(s * .45, .1, .45), (s * .62, -.55, .62), (s * .55, -1.15, .22)], .16, B, 10); box(m, (.42, .62, .26), (s * .55, -1.30, .14), A, bevel=.06); cyl(m, .20, .34, (s * .62 - .17, -.55, .62), D, (0, math.pi / 2, 0), n=14)
    box(m, (1.35, .95, 1.1), (0, .15, 1.0), A, bevel=.12, taper=1.08); box(m, (.8, .06, .5), (0, -.36, 1.05), B, bevel=.03); 
    for i in range(4): box(m, (.62, .05, .05), (0, -.40, .90 + i * .11), D, bevel=.01)
    for s in (-1, 1): cyl(m, .26, .30, (s * .72 - .15, .1, 1.45), D, (0, math.pi / 2, 0), n=16); tube(m, [(s * .82, .1, 1.45), (s * .98, -.25, 1.0), (s * .30, -.86, .92)], .12, A, 10); box(m, (.24, .30, .20), (s * .24, -.90, .92), D, bevel=.05)
    cyl(m, .18, .16, (0, .12, 1.6), D, n=14); box(m, (.70, .62, .46), (0, .05, 1.96), B, bevel=.10); box(m, (.56, .06, .16), (0, -.27, 1.99), "ink", bevel=.02); box(m, (.86, .10, .08), (0, -.26, 2.12), A, bevel=.02); cyl(m, .05, .26, (.22, .1, 2.16), D, n=8, bevel=.01); ball(m, .06, (.22, .1, 2.44), "gold", n=8, k=6)
    cyl(m, .15, .24, (0, -.92, .92), "roof", r2=.20, n=16, bevel=.02); cyl(m, .18, .03, (0, -.92, 1.13), "dirt", n=14, bevel=0); tube(m, [(0, -.92, 1.14), (.02, -.93, 1.36), (0, -.96, 1.52)], .018, "green", 6); blade(m, .16, .05, "leaf", T(0, -.92, 1.24) @ R(1.2, "Z") @ R(.5, "X"), nx=2, ny=3)
    with m.under(T(0, -.99, 1.56) @ R(math.radians(70), "X")): head(m, .075, [(12, .10, .030, .2, "petal")], n=12)
    return m
@hang
def diggereyes():
    m = Model()
    for s in (-1, 1): box(m, (.13, .03, .08), (s * .13, 0, 0), "lamp", bevel=.01, glow=1)
    return m
@model
def decider():
    """a cabinet with a slot, a number, and its mind made up"""
    m = Model(); box(m, (1.25, .85, .16), (0, 0, .08), "rack3", bevel=.03); box(m, (1.15, .75, 2.35), (0, 0, 1.3), "steel", bevel=.05); box(m, (1.25, .85, .14), (0, 0, 2.52), "steel2", bevel=.04)
    for i in range(3): box(m, (.95, .03, .02), (0, -.385, .42 + i * .13), "steel2", bevel=0)
    box(m, (.95, .04, .55), (0, -.38, 1.98), "rack3", bevel=.02); box(m, (.72, .05, .07), (0, -.39, 1.18), "ink", bevel=.01); box(m, (.40, .20, .015), (.02, -.44, 1.16), "white", (.25, 0, 0), 0); box(m, (.95, .16, .05), (0, -.44, .98), "steel2", bevel=.02)
    for i in range(6): cyl(m, .035, .03, (-.30 + i * .12, -.375, 1.42), "stone3", (math.pi / 2, 0, 0), n=10, bevel=.005)
    return m
@hang
def verdict():
    m = Model(); screen_(m, .80, .42, (0, 0, 0), "rack2"); flat(m, [(-.20, .02), (-.13, .09), (-.04, 0), (.18, .20), (.25, .13), (-.04, -.14)], T(0, -.02, -.02) @ UP, "led", .02, 1); return m
@model
def labfloor():
    m = Model()
    for i in range(6):
        for j in range(4): box(m, (.96, .96, .08), (-2.5 + i, -1.5 + j, .04), "rack2" if (i + j) % 2 else "steel2", bevel=.02)
    tube(m, [(-1.9, .9, .12), (-1.0, 1.5, .10), (.4, 1.2, .10), (1.6, 1.5, .10), (2.2, .9, .12)], .035, "black", 6); return m

# ---------------------------------------------------------------- the picnic, and other bears
@model
def picnic():
    m = Model(); q = random.Random(5)
    for i in range(8):
        for j in range(6): box(m, (.41, .41, .025), (-1.435 + i * .41, -1.025 + j * .41, .02 + .006 * q.random()), "red" if (i + j) % 2 else "white", bevel=0)
    # honey
    spin(m, [(.16, 0), (.24, .10), (.25, .26), (.17, .36), (.19, .40)], T(-1.0, -.45, .03), "gold", 16); spin(m, [(.15, 0), (.15, .02)], T(-1.0, -.45, .42), "petaltip", 14); tube(m, [(-1.0, -.45, .40), (-.80, -.52, .66)], .02, "wood2", 6); ball(m, (.05, .05, .07), (-.97, -.46, .44), "wood2", n=8, k=6); ball(m, (.06, .05, .12), (-1.18, -.58, .24), "petaltip", n=8, k=6)
    # noodles
    spin(m, [(.12, 0), (.24, .12), (.29, .22)], T(-.25, -.62, .03), "blue", 18); spin(m, [(.27, 0), (.27, .01)], T(-.25, -.62, .22), "cream", 16); [ring(m, .06 + .045 * i, .018, .25, "hay", T(-.25 + .02 * i, -.62, 0), 16, 5) for i in range(5)]; [tube(m, [(-.35 + .06 * k, -.70, .24), (.05 + .06 * k, -.50, .42)], .010, "wood2", 5) for k in (0, 1)]
    # a strawberry the size of a fist
    ball(m, (.17, .17, .22), (.45, -.70, .22), "red", n=16, k=12, shape=lambda v: (v[0] * (1 - .4 * max(0, -v[2])), v[1] * (1 - .4 * max(0, -v[2])), v[2])); [ball(m, .012, (.45 + .165 * math.cos(a), -.70 + .165 * math.sin(a), .16 + .05 * (i % 4)), "petaltip", n=4, k=3) for i in range(14) for a in (i * 2.4,)]; [blade(m, .13, .04, "green", T(.45, -.70, .41) @ R(i / 6 * TAU, "Z") @ R(.1, "X"), nx=1, ny=3) for i in range(6)]
    # a stick, and a pair of small round glasses
    tube(m, [(.6, .95, .10), (1.0, .10, .13), (1.35, -.80, .10)], lambda t: .055 + .03 * t, "bark", 8); [ring(m, .07, .010, 0, "gold", T(.72 + s * .085, -.05, .10) @ R(.5, "X"), 18, 5) for s in (-1, 1)]; tube(m, [(.79, -.05, .10), (.65, -.05, .10)], .008, "gold", 4)
    return m
# ---- the bears who take turns on the blanket. Each press at the picnic can bring out another one; which goes with what is PICNIC_BEARS in ../spots/comics.js
#   honey        def picnicbear_honey():
#   noodles      def picnicbear_noodles():
#   strawberry   def picnicbear_strawberry():    here already
#   stick        def picnicbear_teddy():         here already
#   lunchboxes   def picnicbear_lunch1():  picnicbear_lunch2():  picnicbear_lunch3():    they all show at once, so draw each one where it should sit
# To add one: write it below with @model on the line above, like the two here, then run  python3 extras.py picnicbear_honey  in this folder and commit ../world.bin with it.
# Until a bear is in world.bin its turn is skipped and whoever is there stays.
# Where to draw: (0, 0, 0) is the middle of the seat and z = 0 is the top of the blanket. Facing -y, feet out in front.
# Room to use: x -.55 to .60, y -.50 to .30, z 0 to 1.25. Past that are the noodles in front, the honey on the -x side and the stick on the other. A stack of three can go up to z 1.9.
SEAT = T(-.15, .45, .04) @ R(-.12, "Z")   # the same spot is SEAT in ../spots/comics.js
@model
def picnicbear_strawberry():
    m = Model()
    # Lotso (strawberry-magenta plush bear with cream belly, thick brows, and big berry nose)
    F, G, N = hexc("C73E72"), hexc("9C2756"), hexc("7A153E")
    ball(m, (.31, .26, .32), (0, 0, .31), F, n=18, k=12)
    ball(m, (.21, .11, .22), (0, -.17, .30), "cream", n=14, k=10)
    ball(m, (.25, .22, .22), (0, -.03, .76), F, n=18, k=12)
    ball(m, (.135, .11, .095), (0, -.22, .70), "cream", n=14, k=8)
    ball(m, (.058, .042, .044), (0, -.325, .735), N, n=10, k=8)
    for s in (-1, 1):
        ball(m, (.095, .05, .095), (s * .19, .0, .94), F, n=10, k=8)
        ball(m, (.052, .025, .052), (s * .19, -.038, .94), "cream", n=8, k=6)
        ball(m, (.022, .015, .022), (s * .085, -.225, .805), "ink", n=8, k=6)
        # Signature bushy cream eyebrows
        box(m, (.095, .028, .034), (s * .090, -.228, .860), "cream", (0, s * -.18, 0), .012)
        ball(m, (.10, .11, .20), (s * .30, -.08, .41), F, (.45, s * -.5, 0), n=10, k=8)
        ball(m, (.12, .22, .12), (s * .19, -.27, .14), F, n=10, k=8)
        ball(m, (.085, .03, .085), (s * .20, -.465, .145), "cream", n=10, k=6)
        ball(m, (.045, .016, .045), (s * .20, -.488, .135), G, n=8, k=5)
    # Lotso's wooden mallet/cane leaning by his side
    tube(m, [(.38, -.28, .04), (.46, -.12, .56)], .022, "wood2", 7)
    cyl(m, .055, .16, (.46, -.12, .56), "wood", (0, math.pi / 2, .35), n=10, bevel=.015)
    return m
def smooth(pts, k=5):
    """more points along the same path, so a bent arm is round"""
    p = [np.array(q, float) for q in (pts[0], *pts, pts[-1])]; return [.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3) for a, b, c, d in zip(p, p[1:], p[2:], p[3:]) for t in (i / k for i in range(k))] + [p[-1]]
def onbelly(a, z, out=0):
    """a point on a sitting bear's front: a is how far round from the middle, z how high"""
    w = math.sqrt(max(.04, 1 - ((z - .31) / .32) ** 2)); return ((.31 * w + out) * math.sin(a), -(.26 * w + out) * math.cos(a), z)
def cloth(m, color, z0, z1, edge, out, n=26, k=8):
    """cloth over the body, from one front edge round the back to the other. edge(t) is where the front opens, t from hem to neck"""
    vs = []
    for j in range(k + 1):
        t = j / k; e = edge(t); vs += [onbelly(e + (TAU - 2 * e) * i / n, z0 + (z1 - z0) * t, out) for i in range(n + 1)]
    return m.add(vs, [[j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i] for j in range(k) for i in range(n)], np.eye(4), color)
@model
def picnicbear_teddy():
    """Theodore Roosevelt, as a teddy bear: his hat from the Rough Riders with one side pinned up, spectacles on a cord, a watch chain, and plenty to say"""
    m = Model(); F, FUR, PAD, HAIR, HAT, HAT2, VEST, VEST2, NAVY = [hexc(c) for c in ("A9743F", "8A5A30", "E2BD8A", "4B2A18", "B79A6B", "94794F", "6E6A3C", "555229", "2F4F86")]
    ball(m, (.31, .26, .32), (0, 0, .31), F, n=20, k=14); ball(m, (.25, .22, .22), (0, -.03, .76), F, n=22, k=14)
    # shirt, waistcoat, buttons, and a watch on a chain
    vs = [onbelly(a / 6 * .62, .20 + j / 6 * .36, .012) for j in range(7) for a in range(-6, 7)]; m.add(vs, [[j * 13 + i, j * 13 + i + 1, (j + 1) * 13 + i + 1, (j + 1) * 13 + i] for j in range(6) for i in range(12)], np.eye(4), "white")
    gap = lambda t: .035 + .62 * max(0, t - .42) ** 1.15 + .10 * max(0, .16 - t) / .16; cloth(m, VEST, .13, .56, gap, .026)
    for s in (-1, 1): tube(m, [onbelly(s * gap(t), .13 + .43 * t, .030) for t in (.40, .5, .6, .7, .8, .9, 1)], .013, VEST2, 6)
    for z in (.18, .235, .29): ball(m, (.017, .012, .017), onbelly(.07, z, .034), "gold", n=8, k=5)
    tube(m, [onbelly(.07 + .62 * t, .25 - .20 * t * (1 - t) + .015 * t, .040) for t in (i / 10 for i in range(11))], .0085, "petaltip", 5); ball(m, (.030, .014, .030), onbelly(.70, .262, .036), "gold", n=10, k=6)
    # a blue bandana with white spots
    tube(m, [(.175 * math.sin(a), -.01 - .165 * math.cos(a), .565 - .02 * math.cos(a)) for a in (i / 20 * TAU for i in range(21))], .038, NAVY, 8)
    ball(m, (.040, .032, .036), (0, -.205, .535), NAVY, n=10, k=7)
    for s in (-1, 1): flat(m, [(0, 0), (s * .085, -.10), (s * .012, -.125)], T(0, -.228, .535) @ R(-.12, "X") @ UP, NAVY, .018)
    for x, z in ((-.040, -.075), (.040, -.075), (-.028, -.105), (.028, -.105)): ball(m, (.011, .006, .011), (x, -.246, .535 + z + .006), "white", n=6, k=4)
    for a in (-1.15, -.75, -.4, .4, .75, 1.15): ball(m, .0125, (.210 * math.sin(a), -.01 - .200 * math.cos(a), .566 - .02 * math.cos(a)), "white", n=6, k=4)
    # legs out in front, sewn on at the hip, with stitches on the feet
    for s in (-1, 1):
        ball(m, (.115, .215, .115), (s * .19, -.27, .125), F, (0, 0, s * .10), n=14, k=10); ball(m, (.088, .030, .092), (s * .212, -.462, .135), PAD, n=14, k=7)
        for x in (-.034, 0, .034): tube(m, [(s * .212 + x, -.489, .192), (s * .212 + x * 1.1, -.478, .225)], .0065, HAIR, 4)
    # one paw on his hip, the other in the air, making a point
    tube(m, smooth([(.215, -.02, .50), (.365, -.05, .43), (.395, -.13, .31), (.275, -.215, .235)]), lambda t: .078 - .012 * t, F, 12); ball(m, (.070, .066, .066), (.262, -.222, .232), F, n=12, k=8)
    tube(m, smooth([(-.215, -.02, .50), (-.36, -.06, .52), (-.435, -.12, .66), (-.425, -.16, .83)]), lambda t: .078 - .010 * t, F, 12); ball(m, (.076, .070, .080), (-.422, -.165, .865), F, n=12, k=8); ball(m, (.042, .018, .044), (-.418, -.226, .868), PAD, n=10, k=6)
    # face: muzzle, nose, the grin, and the moustache over it
    ball(m, (.150, .105, .100), (0, -.205, .690), PAD, n=18, k=10); ball(m, (.050, .036, .036), (0, -.312, .752), "ink", n=12, k=8)
    ball(m, (.082, .030, .048), (0, -.288, .652), "ink", n=14, k=8); box(m, (.128, .020, .036), (0, -.314, .664), "white", bevel=.008); [box(m, (.0045, .006, .034), (x, -.3245, .664), "stone2", bevel=0) for x in (-.032, 0, .032)]
    for s in (-1, 1): tube(m, [(s * .004, -.318, .712), (s * .050, -.324, .712), (s * .100, -.306, .694), (s * .148, -.268, .668), (s * .172, -.236, .672)], lambda t: .034 * (1 - t ** 2.2) + .005, HAIR, 9)
    # spectacles, with a cord down to the waistcoat
    for s in (-1, 1):
        ball(m, (.026, .016, .030), (s * .092, -.232, .815), "ink", n=10, k=8); ball(m, .0085, (s * .092 + .010, -.249, .828), "white", n=6, k=4)
        ring(m, .064, .0095, 0, "gold", T(s * .092, -.262, .812) @ UP, 24, 6); tube(m, [(s * .155, -.258, .820), (s * .215, -.140, .835)], .007, "gold", 5)
        tube(m, [(s * .045, -.262, .905), (s * .098, -.256, .918), (s * .150, -.232, .898)], .017, HAIR, 6)
    tube(m, [(-.028, -.262, .822), (0, -.272, .832), (.028, -.262, .822)], .0085, "gold", 5)
    tube(m, smooth([(.155, -.258, .795), (.200, -.235, .700), (.205, -.215, .600), (.150, -.262, .470), onbelly(.33, .40, .040)], 3), .0055, "ink", 4)
    for s in (-1, 1): ball(m, (.088, .050, .088), (s * .235, -.010, .880), F, (0, s * .35, 0), n=14, k=9); ball(m, (.052, .026, .052), (s * .238, -.048, .880), PAD, (0, s * .35, 0), n=12, k=7)
    # the hat, pushed back so you can see him
    with m.under(T(0, .035, .935) @ R(-.34, "X")):
        n = 36; r = lambda a: .315 + .02 * math.cos(2 * a); up = lambda a: .20 * max(0, math.cos(a)) ** 3; rows = [(.150, 0), (.215, 0), (.275, .45), (1, 1)]; vs = []
        for side in (.010, -.010):
            for w, k in ((.150, 0), (.205, .10), (.260, .42), (.315, 1)):
                for i in range(n): a = i / n * TAU; h = up(a) * k; q = (w + .02 * k * math.cos(2 * a)) - .55 * h; vs.append((q * math.cos(a), q * math.sin(a) * 1.02, h + side + .012 * k * math.sin(a) ** 2 * (k - 1)))
        at = lambda b, j, i: (b * 4 + j) * n + i % n
        fs = [[at(0, j, i), at(0, j + 1, i), at(0, j + 1, i + 1), at(0, j, i + 1)] for j in range(3) for i in range(n)] + [[at(1, j, i), at(1, j, i + 1), at(1, j + 1, i + 1), at(1, j + 1, i)] for j in range(3) for i in range(n)] + [[at(0, 3, i), at(1, 3, i), at(1, 3, i + 1), at(0, 3, i + 1)] for i in range(n)]
        m.add(vs, fs, np.eye(4), HAT)
        crown = [(.168, 0), (.170, .06), (.160, .13), (.138, .175), (.085, .192), (.01, .188)]; cv = [(q * math.cos(a) * .94, q * math.sin(a) * 1.06, z - .036 * math.exp(-(q * math.cos(a) / .06) ** 2) * (z > .15)) for q, z in crown for a in (i / 28 * TAU for i in range(28))]
        m.add(cv, [[j * 28 + i, j * 28 + (i + 1) % 28, (j + 1) * 28 + (i + 1) % 28, (j + 1) * 28 + i] for j in range(5) for i in range(28)] + [[140 + i for i in range(28)]], np.eye(4), HAT)
        spin(m, [(.176, .006), (.179, .020), (.177, .048), (.170, .056)], S(.95, 1.06, 1), NAVY, 28, cap=False); ball(m, (.012, .032, .032), (.234, 0, .128), "gold", (0, .25, 0), n=10, k=7)
    return m
def lunch(c, lid, face):
    def f():
        m = Model(); box(m, (.52, .36, .26), (0, 0, .13), c, bevel=.05); box(m, (.54, .38, .06), (0, 0, .27), lid, bevel=.025); box(m, (.10, .03, .07), (0, -.19, .22), "steel", bevel=.01); tube(m, [(-.12, 0, .29), (-.10, 0, .36), (.10, 0, .36), (.12, 0, .29)], .018, face, 6); return m
    return f
MODELS.update(lunch1=lunch("fur", "fur2", "muzzle"), lunch2=lunch("black", "white", "white"), lunch3=lunch("white", "pale", "sky"))
@model
def flute():
    m = Model(); cyl(m, .42, .48, (0, 0, 0), "bark", r2=.38, n=14, bevel=.04); cyl(m, .34, .02, (0, 0, .47), "tan", n=14, bevel=0); tube(m, [(-.33, -.06, .53), (.33, .08, .53)], .032, "wood3", 8); [ball(m, .012, (-.12 + .08 * i, -.018 + .017 * i, .56), "black", n=5, k=4) for i in range(5)]; return m

# ---------------------------------------------------------------- painter, lawn, cats
@model
def easel():
    m = Model()
    for s in (-1, 1): tube(m, [(s * .55, -.12, 0), (s * .10, .12, 2.25)], .035, "wood2", 7)
    tube(m, [(0, .85, 0), (0, .10, 2.1)], .035, "wood2", 7); box(m, (1.15, .14, .06), (0, -.05, .72), "wood", bevel=.02)
    with m.under(T(0, -.02, 1.42) @ R(-.10, "X")):
        box(m, (1.12, .05, 1.36), (0, 0, 0), "wood3", bevel=.01); box(m, (1.04, .03, 1.28), (0, -.025, 0), "hay", bevel=0); box(m, (1.04, .01, .36), (0, -.042, -.46), "gold", bevel=0); box(m, (1.04, .012, .012), (0, -.046, -.28), "blue", bevel=0)
        flat(m, [(-.15, -.50), (.15, -.50), (.21, -.34), (.19, -.22), (.12, -.14), (-.12, -.14), (-.19, -.22), (-.21, -.34)], T(0, -.055, 0) @ UP, "hay2", .03); flat(m, [(-.206, -.30), (.206, -.30), (.19, -.22), (.12, -.14), (-.12, -.14), (-.19, -.22)], T(0, -.062, 0) @ UP, "petaltip", .03)
    cyl(m, .17, .30, (.95, -.25, 0), "steel2", n=14); [tube(m, [(.95 + .05 * math.cos(i), -.25 + .05 * math.sin(i), .2), (.95 + .14 * math.cos(i), -.25 + .14 * math.sin(i), .52)], .012, ["wood3", "red", "blue"][i % 3], 5) for i in range(5)]
    box(m, (.52, .52, .06), (-1.05, .1, .52), "hay", bevel=.02)
    for x in (-.22, .22):
        for y in (-.22, .22): box(m, (.06, .06, .52 if y < 0 else 1.05), (-1.05 + x, .1 + y, .26 if y < 0 else .52), "petal", bevel=.015)
    for z in (.72, .95): box(m, (.44, .04, .07), (-1.05, .32, z), "petal", bevel=.015)
    return m
@hang
def bloomlet():
    """one painted flower, thick with paint"""
    m = Model(); q = random.Random(7)
    for i in range(11): a = i / 11 * TAU + q.random() * .2; L = .115 * (.75 + .5 * q.random()); flat(m, [(0, -.014), (L * .7, -.02), (L, .004), (L * .6, .022), (0, .014)], UP @ R(a, "Z") @ T(.035, 0, .004 * (i % 3)), ["petal", "petal2", "petaltip"][i % 3], .014)
    flat(m, disc(.052, 12), T(0, -.014, 0) @ UP, "seed2", .016); [ball(m, .009, (.032 * math.cos(i * 2.4), -.026, .032 * math.sin(i * 2.4)), "gold", n=4, k=3) for i in range(6)]; return m
@model
def lane():
    m = Model(); q = random.Random(2)
    for j in range(5):
        for i in range(7): box(m, (.92, .80, .05), (-2.76 + i * .92, -1.6 + j * .8, .022), "lime" if (i + j) % 2 else "leaf", bevel=.01)
    for s in (-1, 1): box(m, (6.7, .10, .16), (0, s * 2.08, .08), "stone3", bevel=.03)
    return m
@model
def mower():
    m = Model(); box(m, (.62, .72, .20), (0, 0, .24), "red", bevel=.05); cyl(m, .18, .18, (0, .02, .33), "steel2", n=14); cyl(m, .10, .06, (0, .02, .50), "black", n=12, bevel=.01); [cyl(m, .13, .07, (x - .035, y, .13), "black", (0, math.pi / 2, 0), n=14, bevel=.02) for x in (-.36, .36) for y in (-.27, .27)]
    for x in (-.24, .24): tube(m, [(x, .30, .30), (x, .95, 1.02)], .02, "steel", 6)
    tube(m, [(-.24, .95, 1.02), (.24, .95, 1.02)], .028, "black", 6); return m
@hang
def cat():
    """tinted when placed. Sits up, faces you."""
    m = Model(); W = "white"; spin(m, [(.10, 0), (.20, .03), (.215, .16), (.17, .34), (.115, .48), (.05, .54)], S(1, 1.12, 1), W, 18); ball(m, (.165, .145, .135), (0, -.06, .60), W, n=18, k=12); ball(m, (.065, .045, .045), (0, -.185, .565), W, n=10, k=8)
    for s in (-1, 1): flat(m, [(-.055, 0), (.055, 0), (s * .02, .13)], T(s * .095, -.04, .69) @ UP, W, .035); tube(m, [(s * .07, -.14, .34), (s * .07, -.20, .03)], .045, W, 8); ball(m, (.05, .07, .035), (s * .07, -.23, .035), W, n=8, k=6)
    tube(m, [(.10, .18, .05), (.26, .20, .05), (.32, .02, .05), (.24, -.14, .06)], lambda t: .042 - .012 * t, W, 8); return m
@hang
def catface():
    m = Model()
    for s in (-1, 1): ball(m, (.026, .012, .036), (s * .062, -.196, .622), "petaltip", n=10, k=8); ball(m, (.009, .010, .028), (s * .062, -.205, .622), "ink", n=6, k=6); [tube(m, [(s * .06, -.215, .565 + d), (s * .19, -.20, .57 + d * 2.2)], .0035, "stone3", 3) for d in (-.012, .008)]
    ball(m, (.016, .010, .011), (0, -.232, .580), "pink", n=8, k=5); return m
@hang
def roundears():
    m = Model(); tube(m, [(.165 * math.cos(a), -.05, .60 + .150 * math.sin(a)) for a in (math.pi * i / 12 for i in range(13))], .014, "fur3", 6); [(ball(m, (.062, .03, .062), (s * .105, -.05, .745), "fur3", n=12, k=8), ball(m, (.036, .02, .036), (s * .105, -.072, .745), "muzzle", n=10, k=6)) for s in (-1, 1)]; return m
@model
def greatrock():
    m = Model(); q = random.Random(11)
    for x, y, r, h in ((0, .35, 1.25, 1.05), (-1.15, -.25, .75, .55), (1.1, -.35, .82, .42), (.1, -.95, .62, .26)): vs = [(r * (.86 + .22 * q.random()) * math.cos(a), r * (.86 + .22 * q.random()) * math.sin(a)) for a in (i / 9 * TAU for i in range(9))]; n = 9; m.add([(a * 1.08, b * 1.08, 0) for a, b in vs] + [(a, b, h * .72) for a, b in vs] + [(a * .80, b * .80, h) for a, b in vs], [[i + n * k, (i + 1) % n + n * k, (i + 1) % n + n * (k + 1), i + n * (k + 1)] for k in (0, 1) for i in range(n)] + [[i + 18 for i in range(n)]], T(x, y, 0), "stone2" if h > .5 else "stone")
    return m

# ---------------------------------------------------------------- games
@model
def cactus():
    m = Model(); rib = lambda r, h: [(r * .8, 0), (r, h * .2), (r, h * .75), (r * .7, h * .93), (r * .1, h)]
    def stem(r, h, mat):
        n = 20; prof = rib(r, h); vs = [(q * (1 - .13 * (j % 2)) * math.cos(j / n * TAU), q * (1 - .13 * (j % 2)) * math.sin(j / n * TAU), z) for q, z in prof for j in range(n)]; m.add(vs, [[i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j] for i in range(4) for j in range(n)] + [[4 * n + j for j in range(n)]], mat, "green2")
        for i in range(24): a = i * 2.4; z = h * (.12 + .74 * i / 24); k = r * .98; tube(m, [(k * math.cos(a), k * math.sin(a), z), ((k + .10) * math.cos(a), (k + .10) * math.sin(a), z + .03)], lambda t: .010 - .008 * t, "cream", 4, mat=mat)
    stem(.42, 1.75, np.eye(4))
    for s, z, L in ((-1, .75, .75), (1, 1.0, .6)): tube(m, [(s * .3, 0, z), (s * .68, 0, z + .02), (s * .74, 0, z + .2)], .15, "green2", 10); stem(.17, L, T(s * .74, 0, z + .12))
    with m.under(T(.12, -.08, 1.74)): [blade(m, .22, .07, "pink" if i % 2 else "cheek", R(i / 9 * TAU, "Z") @ R(.55, "X"), nx=2, ny=4) for i in range(9)]; ball(m, .06, (0, 0, .03), "petaltip", n=8, k=6)
    return m
@model
def mine():
    m = Model(); q = random.Random(4)
    for i in range(12): a = i / 12 * TAU; box(m, (.44, .30, .26 + .12 * q.random()), (.98 * math.cos(a), .98 * math.sin(a), .14), ["stone", "stone2", "stone3"][i % 3], (0, 0, a + math.pi / 2), .06)
    cyl(m, .86, .06, (0, 0, .02), "ink", n=20, bevel=0); [flat(m, [(-.09, 0), (0, -.02), (.09, 0), (.05, .30), (0, .42), (-.05, .28)], T(.62 * math.cos(a), .62 * math.sin(a), .04) @ R(a, "Z") @ UP, "violet", .10, .35) for a in (.5, 2.1, 3.6, 5.2)]; return m
@hang
def gem():
    m = Model(); n = 6; r = [(.02, -.17), (.13, .02), (.10, .09), (.05, .11)]; spin(m, r, np.eye(4), "violet", n, .35); return m
@model
def squaretree():
    m = Model(); [box(m, (.8, .8, .8), (0, 0, .4 + i * .8), "bark", bevel=0) for i in range(4)]; q = random.Random(6)
    for x in range(-2, 3):
        for y in range(-2, 3):
            for z in range(3):
                if (abs(x) == 2 and abs(y) == 2 and (z != 1 or q.random() < .5)) or (z == 2 and max(abs(x), abs(y)) > 1): continue
                if max(abs(x), abs(y)) == 2 or z == 2 or max(abs(x), abs(y)) == 1: box(m, (.8, .8, .8), (x * .8, y * .8, 2.9 + z * .8), ["green", "leaf", "green2"][q.randrange(3)], bevel=0)
    return m
@hang
def cube():
    m = Model(); box(m, (.34, .34, .34), (0, 0, 0), "bark", bevel=0); [box(m, (.24, .24, .345), (0, 0, 0), "tan", bevel=0)]; return m
@model
def lookout():
    m = Model(); H = 7.6
    for x in (-1, 1):
        for y in (-1, 1): tube(m, [(x * 1.0, y * 1.0, 0), (x * .62, y * .62, H)], .10, "wood2", 7)
    for k in range(4): z0, z1 = k * H / 4 + .1, (k + 1) * H / 4; w0, w1 = 1 - .38 * z0 / H, 1 - .38 * z1 / H; [(tube(m, [(-w0, s * w0, z0), (w1, s * w1, z1)], .045, "wood", 5), tube(m, [(s * w0, w0, z0), (s * w1, -w1, z1)], .045, "wood", 5), tube(m, [(-w1, s * w1, z1), (w1, s * w1, z1)], .05, "wood", 5)) for s in (-1, 1)]
    box(m, (1.9, 1.9, .14), (0, 0, H), "wood3", bevel=.03); box(m, (.42, 3.0, .12), (0, -1.9, H + .10), "wood", bevel=.03); [tube(m, [(-.24, -1.06 - .012 * i, .3 + i * .36), (.24, -1.06 - .012 * i, .3 + i * .36)], .025, "rope", 5, mat=T(0, .016 * i, 0)) for i in range(20)]
    for x in (-.85, .85): tube(m, [(x, .85, H), (x, .85, H + .8)], .04, "wood2", 6)
    tube(m, [(-.85, .85, H + .8), (.85, .85, H + .8)], .04, "wood2", 6); return m
@model
def haycart():
    m = Model(); box(m, (1.9, 2.3, .12), (0, 0, .62), "wood2", bevel=.03); [box(m, (.08, 2.3, .42), (s * .93, 0, .85), "wood", bevel=.02) for s in (-1, 1)]; [box(m, (1.9, .08, .42), (0, s * 1.12, .85), "wood", bevel=.02) for s in (-1, 1)]; ball(m, (.98, 1.18, .55), (0, 0, .92), "hay", n=20, k=10, shape=lambda v: tuple(c * (1 + .05 * math.sin(11 * v[0] + 5 * v[1]) * math.cos(9 * v[1])) for c in v)); q = random.Random(1)
    for i in range(46): a, r = q.random() * TAU, q.random() ** .5; x, y = .9 * r * math.cos(a), 1.08 * r * math.sin(a); z = .92 + .55 * math.sqrt(max(0, 1 - r * r)); b = q.random() * TAU; tube(m, [(x, y, z), (x + .22 * math.cos(b), y + .22 * math.sin(b), z + .10)], .009, "hay2", 3)
    for s in (-1, 1): ring(m, .48, .05, 0, "wood2", T(s * 1.06, .2, .5) @ R(math.pi / 2, "Y"), 24, 6); [tube(m, [(s * 1.06, .2, .5), (s * 1.06, .2 + .46 * math.cos(i / 8 * TAU), .5 + .46 * math.sin(i / 8 * TAU))], .025, "wood", 5) for i in range(8)]; tube(m, [(s * .5, -1.1, .62), (s * .5, -2.0, .10)], .045, "wood2", 6)
    return m
@hang
def falcon():
    m = Model(); lathe(m, [(-.30, .06, .05, .05), (-.25, .05, .10, .10), (-.10, .02, .13, .13), (.12, 0, .10, .10), (.30, 0, .05, .04)], "steel2", 14); lathe(m, [(-.20, -.02, .09, .08), (-.08, -.05, .115, .10), (.10, -.03, .085, .08)], "cream", 12); ball(m, (.085, .095, .085), (0, -.32, .09), "rack", n=14, k=10); ball(m, (.02, .05, .025), (0, -.42, .07), "petal", n=8, k=6); flat(m, [(-.05, 0), (.05, 0), (.10, .34), (-.10, .34)], T(0, .24, .0), "steel2", .02)
    for s in (-1, 1): ball(m, .017, (s * .065, -.37, .11), "ink", n=6, k=5); ball(m, (.03, .03, .05), (s * .062, -.345, .055), "rack3", n=8, k=6)
    return m
@hang
def wing(): m = Model(); flat(m, [(0, -.12), (.30, -.18), (.62, -.06), (.92, .20), (.60, .14), (.30, .16), (0, .14)], np.eye(4), "steel2", .025); flat(m, [(.05, .02), (.30, .0), (.60, .06), (.30, .13), (.05, .12)], T(0, 0, -.016), "stone3", .01); return m
@model
def pipe():
    m = Model(); spin(m, [(.62, 0), (.62, .85), (.50, .85), (.50, .10)], np.eye(4), "rust2", 28, cap=False); spin(m, [(.74, .82), (.76, .88), (.76, 1.14), (.72, 1.18), (.52, 1.18), (.50, 1.12), (.50, .8)], np.eye(4), "steel", 28, cap=False); cyl(m, .52, .03, (0, 0, .30), "ink", n=24, bevel=0); [ball(m, .04, (.755 * math.cos(a), .755 * math.sin(a), 1.0), "steel2", n=6, k=5) for a in (i / 10 * TAU for i in range(10))]; ring(m, .635, .03, .42, "rust", n=28); return m

# ---------------------------------------------------------------- comics and screens
@model
def porch():
    m = Model(); box(m, (4.6, 2.6, .34), (0, 0, .17), "wood2", bevel=.04); [box(m, (.42, 2.64, .06), (-2.1 + i * .467, 0, .36), "wood3" if i % 2 else "wood", bevel=.015) for i in range(10)]; box(m, (1.5, .5, .18), (0, -1.5, .09), "wood3", bevel=.03)
    for x in (-2.1, 2.1): box(m, (.15, .15, 2.3), (x, -1.1, 1.5), "white", bevel=.03); box(m, (.15, .15, 2.6), (x, 1.15, 1.6), "white", bevel=.03)
    for i in range(9): box(m, (.56, 2.9, .07), (-2.24 + i * .56, 0, 2.82), "red2" if i % 2 else "roof", (.10, 0, 0), .02)
    box(m, (4.5, .1, 2.3), (0, 1.22, 1.5), "cream", bevel=.02); box(m, (.8, .06, 1.5), (.9, 1.15, 1.12), "teal", bevel=.03); [box(m, (1.0 if i else 1.0, .07, .10), (s * 1.6, -1.12, .75 + .4 * i), "white", bevel=.02) for s in (-1, 1) for i in (0, 1)]; [box(m, (.06, .06, .62), (s * (1.25 + .23 * i), -1.12, .75), "white", bevel=.01) for s in (-1, 1) for i in range(4)]
    # a radio on a small table, and the chair pulled up to it
    cyl(m, .30, .06, (-1.45, .45, .84), "wood2", n=18); cyl(m, .05, .48, (-1.45, .45, .38), "wood2", n=8); box(m, (.50, .28, .40), (-1.45, .45, 1.09), "wood2", bevel=.05); spin(m, [(.25, 0), (.25, .28)], T(-1.45, .59, 1.27) @ R(math.pi / 2, "X"), "wood2", 24); box(m, (.24, .02, .16), (-1.52, .305, 1.06), "hay2", bevel=0); [cyl(m, .028, .03, (-1.30, .31, 1.02 + .08 * i), "gold", (math.pi / 2, 0, 0), n=10, bevel=.005) for i in range(2)]; flat(m, disc(.10, 16), T(-1.45, .303, 1.32) @ UP, "lamp", .01, .8)
    box(m, (.7, .6, .20), (-.55, .55, .62), "felt", bevel=.07); box(m, (.7, .18, .7), (-.55, .86, .95), "felt", bevel=.08); [box(m, (.16, .6, .40), (-.55 + s * .38, .55, .72), "felt", bevel=.06) for s in (-1, 1)]
    # a hook on the wall
    box(m, (.7, .05, .09), (1.75, 1.14, 1.98), "wood2", bevel=.02); [tube(m, [(1.55 + .2 * i, 1.12, 1.97), (1.55 + .2 * i, 1.02, 1.95), (1.55 + .2 * i, 1.0, 2.01)], .014, "gold", 5) for i in range(3)]; return m
@hang
def tanjacket():
    m = Model(); flat(m, [(-.20, 0), (.20, 0), (.27, -.08), (.24, -.82), (-.24, -.82), (-.27, -.08)], UP, "tan", .13); [tube(m, [(s * .24, 0, -.08), (s * .31, -.02, -.40), (s * .29, -.03, -.72)], .068, "tan", 8) for s in (-1, 1)]; flat(m, [(-.06, 0), (.06, 0), (.0, -.36)], T(0, -.068, 0) @ UP, "white", .012); [flat(m, [(s * .05, .01), (s * .14, -.02), (s * .13, -.22), (s * .015, -.40)], T(0, -.075, 0) @ UP, "tan2", .02) for s in (-1, 1)]; ball(m, .012, (.02, -.09, -.48), "tan2", n=6, k=4); return m
@model
def puppetstand():
    m = Model(); box(m, (3.4, 1.7, .22), (0, 0, .11), "wood2", bevel=.04); [box(m, (.14, .14, 3.4), (s * 1.5, .3, 1.8), "wood", bevel=.03) for s in (-1, 1)]; box(m, (3.3, .16, .16), (0, .3, 3.5), "wood", bevel=.03); [box(m, (.34, .05, 2.6), (s * 1.28, .32, 2.1), "red2", bevel=.02) for s in (-1, 1)]; box(m, (3.0, .05, .42), (0, .22, 3.22), "red", bevel=.02); [box(m, (.9 if k else .06, .06 if k else .7, .05), (0, .0, 3.05), "wood3", bevel=.01) for k in (0, 1)]; return m
@hang
def puppet():
    """a plain wooden artist's figure"""
    m = Model(); W, D = "wood3", "wood2"; ball(m, (.12, .12, .16), (0, 0, 1.36), W, n=14, k=10); cyl(m, .035, .10, (0, 0, 1.15), D, n=8, bevel=.01); spin(m, [(.09, .82), (.16, .98), (.19, 1.12), (.08, 1.18)], S(1, .7, 1), W, 14); ball(m, (.10, .08, .08), (0, 0, .82), D, n=10, k=8); spin(m, [(.13, .62), (.15, .72), (.09, .80)], S(1, .75, 1), W, 14)
    for s in (-1, 1): ball(m, .05, (s * .22, 0, 1.10), D, n=8, k=6); tube(m, [(s * .23, 0, 1.08), (s * .27, 0, .86)], .042, W, 8); ball(m, .04, (s * .27, 0, .84), D, n=8, k=6); tube(m, [(s * .27, 0, .82), (s * .28, -.05, .62)], .034, W, 8); ball(m, (.04, .03, .06), (s * .28, -.06, .57), D, n=8, k=6); ball(m, .055, (s * .09, 0, .60), D, n=8, k=6); tube(m, [(s * .09, 0, .58), (s * .10, 0, .34)], .050, W, 8); ball(m, .045, (s * .10, 0, .32), D, n=8, k=6); tube(m, [(s * .10, 0, .30), (s * .10, 0, .08)], .040, W, 8); box(m, (.09, .20, .06), (s * .10, -.05, .03), D, bevel=.02)
    return m
@hang
def threads(): m = Model(); [tube(m, [(x, y, 0), (x * 1.35, y, 1.7)], .008, "white", 3, .3) for x, y in ((-.28, 0), (.28, 0), (0, 0), (-.10, -.02), (.10, -.02))]; return m
@hang
def onethread(): m = Model(); tube(m, [(0, 0, 0), (.02, 0, 1.55)], .009, "white", 3, .3); return m
@hang
def islet():
    """a piece of town, out of the ground"""
    m = Model(); q = random.Random(8); n = 13; vs = []; rings_ = ((1.75, 0), (1.70, -.35), (1.25, -.95), (.65, -1.6), (.15, -2.1))
    for r, z in rings_: vs += [(r * (.85 + .3 * q.random()) * math.cos(i / n * TAU), r * (.85 + .3 * q.random()) * math.sin(i / n * TAU), z - (.2 * q.random() if z else 0)) for i in range(n)]
    for k, c in enumerate(("dirt", "bark", "stone2", "stone")): m.add(vs, [[k * n + i, (k + 1) * n + i, (k + 1) * n + (i + 1) % n, k * n + (i + 1) % n] for i in range(n)], np.eye(4), c)
    m.add(vs[:n], [list(range(n))], np.eye(4), "leaf"); [box(m, (w, d, h), (x, y, h / 2), c, bevel=.02) or box(m, (w * 1.1, d * 1.1, .08), (x, y, h + .02), "roof", bevel=.02) for x, y, w, d, h, c in ((-.6, .3, .6, .55, .8, "cream"), (.35, .55, .7, .5, 1.1, "stone3"), (.75, -.45, .5, .5, .6, "cream"))]; cyl(m, .16, 1.5, (-.15, -.55, 0), "stone3", n=12); cyl(m, .20, .34, (-.15, -.55, 1.5), "roof", r2=.02, n=12, bevel=0); return m
@model
def hull():
    m = Model(); n = 12; L = 1.7; sec = lambda t: (.62 * math.sin(math.pi * min(1, .12 + t * .80)) ** .7, .10 + .42 * abs(t * 2 - 1) ** 3); tube(m, [(0, (t / n - .5) * 2 * L, sec(t / n)[1] * .7 + .06) for t in range(n + 1)], .06, "wood2", 6); [tube(m, [(s * sec(t / n)[0], (t / n - .5) * 2 * L, .62 + .22 * abs(t / n * 2 - 1) ** 2.5) for t in range(n + 1)], .05, "wood2", 6) for s in (-1, 1)]; [box(m, (1.0, .24, .05), (0, y, .46), "wood2", bevel=.015) for y in (-.6, .6)]; [box(m, (.5, .12, .18), (0, y, .08), "stone2", bevel=.03) for y in (-1, 1)]; return m
def plank(i):
    def f():
        m = Model(); n = 10; L = 1.62; s = -1 if i % 2 else 1; k = i // 2; sec = lambda t: .62 * math.sin(math.pi * min(1, .12 + t * .80)) ** .7; f = (.40 + .155 * k); vs = []
        for j in range(n + 1): t = j / n; w = sec(t); z = .16 + .115 * k + .20 * abs(t * 2 - 1) ** 2.5 * (.7 + .1 * k); vs += [(s * w * f, (t - .5) * 2 * L, z), (s * w * (f + .15), (t - .5) * 2 * L, z + .125), (s * (w * (f + .15) + .05), (t - .5) * 2 * L, z + .11), (s * (w * f + .05), (t - .5) * 2 * L, z - .02)]
        fs = [[j * 4 + a, (j + 1) * 4 + a, (j + 1) * 4 + (a + 1) % 4, j * 4 + (a + 1) % 4] for j in range(n) for a in range(4)] + [[0, 1, 2, 3], [n * 4 + 3, n * 4 + 2, n * 4 + 1, n * 4]]; return m.add(vs, fs if s < 0 else [q[::-1] for q in fs], np.eye(4), "white")
    return f
for i in range(8): MODELS[f"plank{i}"] = plank(i); FLOAT.add(f"plank{i}")
@model
def stump():
    m = Model(); spin(m, [(.72, 0), (.56, .14), (.50, .50), (.47, .78), (.42, .80)], np.eye(4), "bark", 16); cyl(m, .42, .03, (0, 0, .79), "tan", n=16, bevel=0); [ring(m, r, .008, .822, "tan2", n=18, w=4) for r in (.12, .22, .32)]; [tube(m, [(-.24 + .17 * i, -.50, .66), (-.10 + .17 * i, -.535, .22)], lambda t: .034 * math.sin(math.pi * (.08 + t * .88)), "cream", 5) for i in range(3)]
    tube(m, [(-2.3, .5, .32), (-.95, .3, .32)], .30, "bark", 14); [cyl(m, .27, .02, (x, .3 + (-.95 - x) * -.148 * -1, .32), "tan", (0, s * math.pi / 2, 0), n=14, bevel=0) for x, s in ((-.94, 1),)]; return m
@model
def tvset():
    m = Model(); [box(m, (3.6 - .55 * k, 2.6 - .55 * k, .03), (0, -1.2, .015 + .012 * k), c, bevel=.008) for k, c in enumerate(("teal", "cream", "red", "gold"))]; box(m, (1.7, .7, .55), (0, .35, .28), "wood2", bevel=.04); [box(m, (.76, .03, .40), (s * .41, -.01, .28), "wood", bevel=.02) for s in (-1, 1)]
    box(m, (1.25, .85, .98), (0, .38, 1.06), "wood2", bevel=.06); box(m, (.92, .05, .76), (-.12, -.05, 1.08), "rack3", bevel=.03); box(m, (.24, .04, .76), (.46, -.05, 1.08), "beige2", bevel=.02); [cyl(m, .06, .05, (.46, -.06, 1.32 - .19 * i), "black", (math.pi / 2, 0, 0), n=12, bevel=.01) for i in range(2)]; [box(m, (.15, .02, .015), (.46, -.075, .86 + .05 * i), "rack3", bevel=0) for i in range(4)]; [tube(m, [(0, .4, 1.55), (s * .45, .4, 2.15)], .012, "steel", 5) for s in (-1, 1)]; [ball(m, .025, (s * .45, .4, 2.16), "steel", n=6, k=5) for s in (-1, 1)]
    spin(m, [(.10, 0), (.17, .06), (.20, .13)], T(-.85, -1.25, .06), "sky", 16); spin(m, [(.18, 0), (.18, .01)], T(-.85, -1.25, .15), "white", 14); [ball(m, .028, (-.85 + .12 * math.cos(i * 2.4) * (i / 10) ** .5, -1.25 + .12 * math.sin(i * 2.4) * (i / 10) ** .5, .175), ["orange", "red", "petaltip", "leaf"][i % 4], n=6, k=4) for i in range(11)]; box(m, (.30, .12, .44), (-1.25, -.85, .28), "gold", (0, 0, .4), .01); ball(m, (.36, .30, .16), (.55, -1.45, .14), "violet", n=16, k=8); return m
@model
def toybox():
    m = Model(); box(m, (1.3, .8, .62), (0, 0, .33), "blue", bevel=.04); [box(m, (1.34, .06, .09), (0, -.41, z), "petaltip", bevel=.02) for z in (.08, .60)]; flat(m, [(.17 * (1 if i % 2 == 0 else .45) * math.sin(i / 10 * TAU), .17 * (1 if i % 2 == 0 else .45) * math.cos(i / 10 * TAU)) for i in range(10)], T(0, -.42, .34) @ UP, "petaltip", .03); box(m, (1.3, .08, .8), (0, .44, .98), "blue", (-.25, 0, 0), .03)
    ball(m, .20, (-.38, -.05, .72), "red", n=14, k=10); ring(m, .20, .018, 0, "white", T(-.38, -.05, .72) @ R(.5, "X"), 20, 5); box(m, (.24, .24, .24), (.05, .1, .74), "leaf", (.3, .4, .2), .03); cyl(m, .04, .62, (.36, -.05, .5), "wood3", (.1, .35, 0), n=8, bevel=.01); box(m, (.30, .16, .12), (.40, .12, .70), "steel2", (0, -.3, .4), .03); ball(m, (.13, .11, .13), (.12, -.20, .74), "tan", n=10, k=8); [ball(m, .045, (.12 + s * .10, -.20, .85), "tan", n=6, k=5) for s in (-1, 1)]; return m
def channel(k):
    """what the television shows, as flat glowing shapes"""
    def f():
        m = Model(); B = lambda w, h, x, z, c, d=0, r=0: box(m, (w, .012, h), (x, -.012 * d, z), c, (0, r, 0), 0, glow=.75); O = lambda r, x, z, c, d=0, n=22: flat(m, disc(r, n), T(x, -.012 * d, z) @ UP, c, .012, .75); W, H = .84, .66
        if k == 0: B(W, H, 0, 0, "blue"); [B(.055, .62, -.16 + .16 * i, 0, "petaltip", 1, .42) for i in range(3)]
        if k == 1: B(W, H, 0, 0, "sky"); B(W, .20, 0, -.23, "leaf", 1); flat(m, [(-.38, -.18), (-.24, .06), (-.10, .10), (.02, -.04), (.10, -.18)], T(0, -.024, 0) @ UP, "pumpkin", .012, .5); [B(.05, .035, -.30 + (i * .11) % .36, -.12 + (i * .07) % .18, c, 3, i) for i in range(9) for c in (["red", "gold", "petal2"][i % 3],)]; B(.025, .46, .24, .0, "wood3", 3, .25); B(.16, .03, .185, -.22, "red2", 3, .25)
        if k == 2: B(W, H, 0, 0, "petaltip"); B(W, .14, 0, -.26, "lime", 1); tube(m, [(-.40, -.03, -.12), (-.28, -.03, .20), (-.18, -.03, .16), (-.10, -.03, -.10), (.02, -.03, -.12), (.14, -.03, .06), (.06, -.03, .20), (-.04, -.03, .08), (.06, -.03, -.10), (.22, -.03, -.02), (.40, -.03, .24)], .014, "red", 6, .6); [B(.012, .30, x, -.12, "white", 1) for x in (-.30, -.16, .28, .36)]; O(.07, .30, .22, "orange", 1)
        if k == 3: B(W, H, 0, 0, "blue"); B(W, .12, 0, -.27, "green2", 1); B(.10, .40, 0, -.10, "bark", 2); [O(r, x, z, c, 3) for r, x, z, c in ((.17, -.14, .12, "green"), (.17, .14, .12, "green"), (.18, 0, .20, "leaf"))]; B(.26, .17, .0, .08, "wood3", 5); flat(m, [(-.17, .16), (.17, .16), (0, .28)], T(0, -.084, 0) @ UP, "red2", .012, .6); B(.06, .06, -.05, .09, "lamp", 7); [B(.08, .012, .10, -.02 - .05 * i, "wood3", 6) for i in range(5)]
        if k == 4: B(W, H, 0, 0, "orange"); B(W, .20, 0, -.23, "pumpkin2", 1); flat(m, [(-.38, -.24), (-.24, .06), (-.16, -.05), (-.04, .20), (.12, -.24)], T(0, -.024, 0) @ UP, "bark", .012, .4); [O(.045, -.30 + .10 * i, .24 - .02 * (i - 3) ** 2, "petaltip", 3, 14) for i in range(7)]
        if k == 5: B(W, H, 0, 0, "leaf"); [B(.12, .10, -.36 + .14 * i, -.28, "bark", 1) for i in range(6)]; [B(.12, .10, .06 + .14 * i, -.02, "gold", 1) for i in range(2)]; O(.05, -.18, -.17, "violet", 1); B(.10, .20, .34, -.18, "steel", 1); O(.07, -.25, .2, "white", 1); O(.05, -.18, .2, "white", 1)
        if k == 6: B(W, H, 0, 0, "violet2"); B(.56, .07, 0, -.16, "steel", 1); B(.20, .03, -.16, .04, "stone3", 1); B(.20, .03, .16, .04, "stone3", 1); O(.06, -.10, -.06, "sky", 2); O(.06, .33, .12, "red", 2); [B(.10, .012, .20 + .03 * i, .02 + .05 * i, "white", 2, -.5) for i in range(3)]
        if k == 7: [B(W / 7, H, -W / 2 + W / 14 + i * W / 7, 0, c, 0) for i, c in enumerate(("white", "yellow", "sky", "leaf", "pink", "red", "blue"))]
        if k == 8: B(W, H, 0, 0, "teal"); B(W, .16, 0, -.25, "beige2", 1); [(O(.12, x, z, a, 2), O(.075, x, z, b, 4), O(.03, x, z, "white", 6)) for x, z, a, b in ((-.24, -.06, "red", "petaltip"), (.02, .04, "sky", "pink"), (.27, -.05, "violet", "lime"))]; O(.045, -.05, -.23, "steel", 3)
        return m
    return f
for k in range(9): MODELS[f"channel{k}"] = channel(k); FLOAT.add(f"channel{k}")
@model
def goldbrick(): m = Model(); box(m, (.46, .23, .09), (0, 0, .03), "yellow", bevel=.02); return m
def _ruby_bow(m, x, y, z, s=1.0):
    RUBY, GEM = hexc("D81132"), hexc("FF5C77")
    for k in (-1, 1):
        flat(m, [(0, -.018 * s), (k * .055 * s, -.032 * s), (k * .062 * s, .028 * s), (0, .016 * s)],
             T(x, y, z) @ UP @ R(k * .12, "Z"), RUBY, .016 * s, glow=.15)
    ball(m, (.018 * s, .016 * s, .020 * s), (x, y - .010 * s, z), GEM, n=8, k=6, glow=.45)
@hang
def shoe_f():
    m = Model(); RUBY, DEEP, SPARK = hexc("C80F2E"), hexc("8F0920"), hexc("FF6B81")
    ball(m, (.115, .178, .084), (0, -.055, -.35), RUBY, n=16, k=10, glow=.12)
    ring(m, .072, .020, -.275, DEEP, n=16); ball(m, (.065, .09, .02), (0, -.04, -.285), "cream", n=10, k=4)
    _ruby_bow(m, 0, -.198, -.295, 1.05)
    for dx, dy, dz in ((-.06, -.15, -.32), (.06, -.15, -.32), (0, -.22, -.34), (-.08, -.08, -.33), (.08, -.08, -.33)):
        ball(m, .010, (dx, dy, dz), SPARK, n=5, k=4, glow=.75)
    flat(m, [(-.028, 0), (.028, 0), (.018, -.095), (-.018, -.095)], T(0, .09, -.36) @ UP, DEEP, .048)
    return m
@hang
def shoe_b():
    m = Model(); RUBY, DEEP, SPARK = hexc("C80F2E"), hexc("8F0920"), hexc("FF6B81")
    ball(m, (.132, .175, .084), (0, -.05, -.40), RUBY, n=16, k=10, glow=.12)
    ring(m, .098, .024, -.31, DEEP, n=16); ball(m, (.085, .09, .02), (0, -.04, -.32), "cream", n=10, k=4)
    _ruby_bow(m, 0, -.205, -.355, 1.15)
    for dx, dy, dz in ((-.07, -.16, -.38), (.07, -.16, -.38), (0, -.22, -.39)):
        ball(m, .011, (dx, dy, dz), SPARK, n=5, k=4, glow=.75)
    return m
@model
def shoepair():
    m = Model(); RUBY, DEEP, SPARK = hexc("C80F2E"), hexc("8F0920"), hexc("FF6B81")
    cyl(m, .42, .10, (0, 0, 0), "stone3", n=20, bevel=.03)
    for s in (-1, 1):
        ball(m, (.078, .155, .070), (s * .11, -.03, .16), RUBY, (0, 0, s * -.12), n=14, k=8, glow=.14)
        ring(m, .055, .014, .20, DEEP, T(s * .11, .05, 0), 14, 5)
        flat(m, [(-.024, 0), (.024, 0), (.016, -.09), (-.016, -.09)], T(s * .12, .10, .16) @ UP, DEEP, .04)
        _ruby_bow(m, s * .10, -.162, .202, .75)
        for dx, dz in ((-.03, .19), (.03, .19), (0, .17)):
            ball(m, .009, (s * .10 + dx, -.17, dz), SPARK, n=5, k=4, glow=.8)
    return m
@hang
def twister(): m = Model(); [ring(m, .10 + .05 * i ** 1.35, .05 + .012 * i, .12 * i, ["stone3", "stone", "pale"][i % 3], T(.05 * math.sin(i * .9), .05 * math.cos(i * .9), 0), 22, 6) for i in range(12)]; return m
@model
def oldradio():
    m = Model(); box(m, (.9, .55, .5), (0, 0, .25), "steel2", bevel=.03); box(m, (.72, .36, .50), (0, 0, .76), "wood2", bevel=.05); box(m, (.34, .02, .30), (-.15, -.185, .77), "hay2", bevel=0); [box(m, (.34, .015, .012), (-.15, -.20, .67 + .05 * i), "wood2", bevel=0) for i in range(5)]; flat(m, disc(.09, 16), T(.20, -.19, .83) @ UP, "lamp", .012, .9); [cyl(m, .03, .03, (.13 + .13 * i, -.18, .65), "gold", (math.pi / 2, 0, 0), n=10, bevel=.005) for i in range(2)]; tube(m, [(.30, .1, 1.0), (.44, .1, 1.55)], .010, "steel", 4); return m
LETTERS = {"-": [[(.15, 1), (.85, 1)]], "A": [[(0, 0), (.5, 2), (1, 0)], [(.22, .85), (.78, .85)]], "T": [[(0, 2), (1, 2)], [(.5, 2), (.5, 0)]], "I": [[(.5, 0), (.5, 2)]], "M": [[(0, 0), (0, 2), (.5, .9), (1, 2), (1, 0)]], "D": [[(0, 0), (0, 2), (.55, 2), (1, 1.5), (1, .5), (.55, 0), (0, 0)]], "J": [[(1, 2), (1, .45), (.65, 0), (.3, 0), (0, .45)]]} | dict(N=[[(0, 0), (0, 2), (1, 0), (1, 2)]], O=[[(0, 0), (0, 2), (1, 2), (1, 0), (0, 0)]], W=[[(0, 2), (.25, 0), (.5, 1.2), (.75, 0), (1, 2)]], H=[[(0, 0), (0, 2)], [(1, 0), (1, 2)], [(0, 1), (1, 1)]], E=[[(1, 0), (0, 0), (0, 2), (1, 2)], [(0, 1), (.8, 1)]], R=[[(0, 0), (0, 2), (1, 2), (1, 1), (0, 1), (1, 0)]])
@model
def nowhere():
    m = Model(); tube(m, [(0, 0, 0), (.05, 0, 1.2), (.16, .02, 2.3)], .075, "wood2", 7)
    with m.under(T(.13, -.10, 1.86) @ R(.13, "Y")):
        box(m, (1.75, .08, .46), (0, 0, 0), "wood3", bevel=.02); box(m, (.10, .09, .50), (.70, 0, .0), "wood", (0, .05, 0), .01)
        for i, c in enumerate("NOWHERE"): [tube(m, [(-.74 + i * .215 + x * .14, -.05, -.13 + y * .13) for x, y in l], .016, "fur3", 4) for l in LETTERS[c]]
    [blade(m, .5, .03, "hay2", T(.16 * math.cos(i * 2.4), .16 * math.sin(i * 2.4), 0) @ R(i * 2.4, "Z") @ R(1.2, "X"), nx=1, ny=3) for i in range(7)]; box(m, (.5, .34, .06), (-.95, .1, .30), "wood2", (0, .08, 0), .02); [box(m, (.05, .05, .32), (-.95 + x, .1 + y, .15), "wood2", bevel=.01) for x in (-.2, .2) for y in (-.13, .13)]; return m
@model
def rug():
    """what was on the floor of one particular living room"""
    m = Model(); [box(m, (2.5 - .4 * k, 1.9 - .4 * k, .03), (0, 0, .015 + .012 * k), c, bevel=.008) for k, c in enumerate(("violet2", "violet", "sky"))]; z = .06
    cyl(m, .17, .02, (-.75, .35, z), "white", n=18, bevel=.005); cyl(m, .125, .035, (-.75, .35, z + .02), "tan", n=16, bevel=.012); [ball(m, .018, (-.75 + .08 * math.cos(i * 2.4) * (i / 6) ** .5, .35 + .08 * math.sin(i * 2.4) * (i / 6) ** .5, z + .055), "fur3", n=5, k=4) for i in range(7)]; spin(m, [(.06, 0), (.075, .22)], T(-.42, .42, z), "white", 14); spin(m, [(.064, .0), (.082, .26), (.076, .26)], T(-.42, .42, z), "glass2", 14, cap=False)
    box(m, (.62, .44, .03), (.35, .42, z + .015), "red", (0, 0, .15), .01); [box(m, (.29, .40, .03), (.35 + s * .15, .42 + s * .022, z + .045), "white", (0, s * -.06, .15), .008) for s in (-1, 1)]; ball(m, (.09, .07, .01), (.21, .42, z + .066), "steel", n=12, k=4); ball(m, (.06, .05, .01), (.50, .44, z + .066), "pink", n=12, k=4)
    with m.under(T(-.55, -.40, z) @ R(-.2, "Z")): box(m, (.46, .26, .05), (0, 0, .025), "stone3", bevel=.015); box(m, (.20, .15, .008), (0, .01, .052), "rack3", bevel=0); [ball(m, .016, (x, y, .052), "steel2", n=6, k=4) for x, y in ((.17, .03), (.17, -.03), (.14, 0), (.20, 0))]; box(m, (.09, .03, .01), (-.17, 0, .052), "steel2", bevel=0); box(m, (.03, .09, .01), (-.17, 0, .052), "steel2", bevel=0)
    with m.under(T(-.55, -.40, z) @ R(-.2, "Z") @ T(0, .13, .05) @ R(-.45, "X")): box(m, (.46, .04, .26), (0, 0, .13), "stone3", bevel=.015); box(m, (.24, .01, .17), (0, -.022, .13), "sky", bevel=0, glow=.7)
    with m.under(T(.45, -.42, z) @ R(.12, "Z")): box(m, (.62, .44, .03), (0, 0, .015), "white", bevel=.012); box(m, (.50, .38, .006), (0, 0, .032), "rack2", bevel=0, glow=.6); [box(m, (.07, .07, .006), (-.17 + .11 * (i % 4), .10 - .11 * (i // 4), .036), ["red", "gold", "leaf", "sky", "violet", "orange", "pink", "teal"][i % 8], bevel=0, glow=.7) for i in range(12)]
    return m
PR = 2.3
@hang
def planet():
    """small enough to run around"""
    m = Model(); q = random.Random(21); ball(m, PR, (0, 0, 0), "leaf", n=44, k=30); ico = lambda i, n: (lambda z, a: np.array([math.sqrt(1 - z * z) * math.cos(a), math.sqrt(1 - z * z) * math.sin(a), z]))(1 - 2 * (i + .5) / n, i * 2.399963)
    def on(d, turn=0, sink=0): d = d / np.linalg.norm(d); a = np.array([0, 0, 1.0]) if abs(d[2]) < .9 else np.array([1.0, 0, 0]); x = np.cross(a, d); x /= np.linalg.norm(x); M = np.eye(4); M[:3, 0], M[:3, 1], M[:3, 2], M[:3, 3] = x, np.cross(d, x), d, d * (PR - sink); return M @ R(turn, "Z")
    N = 46; kinds = [None] * N
    for i in range(N): kinds[i] = ["tree", "tuft", "flower", "tuft", "stone", "flower", "tuft"][i % 7]
    kinds[11] = "house"; kinds[29] = "crater"; kinds[38] = "well"
    for i in range(N):
        d = ico(i, N); k = kinds[i]
        if d[2] > .93 and k in ("tree", "house"): k = "tuft"
        with m.under(on(d, i * 1.3, .02) @ S(1.55 if k in ("tree", "house", "flower") else 1.25)):
            if k == "tree": tube(m, [(0, 0, 0), (.02, 0, .34)], .045, "bark", 6); ball(m, (.22, .22, .20), (0, 0, .46), ["orange", "green2", "pink"][i // 7 % 3], n=10, k=7)
            if k == "tuft": [blade(m, .16, .022, "green", R(j * 2.1, "Z") @ R(1.1, "X"), nx=1, ny=2) for j in range(4)]
            if k == "flower": tube(m, [(0, 0, 0), (0, 0, .15)], .009, "green", 3, close=False); [blade(m, .07, .026, "petal", T(0, 0, .15) @ R(j / 7 * TAU, "Z") @ R(.2, "X"), nx=1, ny=2) for j in range(7)]; ball(m, .025, (0, 0, .16), "seed", n=6, k=4)
            if k == "stone": ball(m, (.13, .11, .09), (0, 0, .03), "stone3", n=7, k=5)
            if k == "house": box(m, (.40, .36, .30), (0, 0, .14), "cream", bevel=.02); [box(m, (.30, .44, .04), (s * .12, 0, .36), "red2", (0, s * .72, 0), .01) for s in (-1, 1)]; box(m, (.10, .02, .16), (0, -.185, .09), "teal", bevel=0); box(m, (.07, .01, .07), (.12, -.185, .18), "lamp", bevel=0, glow=1)
            if k == "crater": ring(m, .30, .05, .02, "dirt", n=22, w=6); cyl(m, .28, .02, (0, 0, .0), "bark", n=18, bevel=0)
            if k == "well": cyl(m, .13, .14, (0, 0, 0), "stone", n=12, bevel=.02); cyl(m, .10, .02, (0, 0, .13), "blue", n=12, bevel=0)
    for a in range(60): t = a / 60 * TAU; d = np.array([math.cos(t), .22 * math.sin(3 * t), math.sin(t)]); m.under(on(d, 0, .012)).__enter__(); cyl(m, .13, .02, (0, 0, 0), "sand", n=9, bevel=0); m.at = np.eye(4)
    return m
@hang
def cane(): m = Model(); tube(m, [(0, 0, 0), (0, 0, 1.0), (0, -.03, 1.12), (0, -.12, 1.17), (0, -.20, 1.10)], .020, "white", 8); tube(m, [(0, 0, .02), (0, 0, .30)], .023, "red", 8); return m
@model
def redframe():
    m = Model(); [box(m, (.30, .26, 3.1), (s * 1.15, 0, 1.55), "red", bevel=.04) for s in (-1, 1)]; box(m, (2.9, .30, .34), (0, 0, 3.15), "red", bevel=.05); [box(m, (.10, .30, 2.9), (s * .97, 0, 1.45), "black", bevel=.01) for s in (-1, 1)]; box(m, (1.9, .30, .10), (0, 0, 2.94), "black", bevel=.01); box(m, (2.6, .5, .08), (0, 0, .04), "black", bevel=.02); return m

# ---------------------------------------------------------------- saturday and after
@hang
def tail():
    m = Model(); pts = [(0, 0, 0), (.02, .02, .45), (.02, .0, .85), (.10, -.02, 1.15), (.24, -.02, 1.30), (.36, 0, 1.28)]; p = np.array(pts); f = lambda t: [np.interp(t, np.linspace(0, 1, 6), p[:, k]) for k in range(3)]
    for i in range(12): tube(m, [f(i / 12), f((i + .5) / 12), f((i + 1) / 12)], .065 - .002 * i, "black" if i % 2 or i > 10 else "orange", 9)
    return m
@hang
def shade_(): m = Model(); ball(m, (.36, .36, .05), (0, 0, .04), "ink", n=18, k=6); [ball(m, (.10, .12, .03), (s * .28, .22, .04), "ink", n=10, k=5) for s in (-1, 1)]; [ball(m, (.05, .03, .02), (s * .12, -.12, .085), "petaltip", n=8, k=5, glow=1) for s in (-1, 1)]; return m
MODELS["shadow"] = MODELS.pop("shade"); FLOAT.discard("shade"); FLOAT.add("shadow")
@model
def tallgrass():
    m = Model(); [blade(m, .85 + .35 * ((i * 7) % 5) / 5, .05, "green" if i % 2 else "leaf", T(.22 * math.cos(i * 2.4) * (i / 9) ** .5, .22 * math.sin(i * 2.4) * (i / 9) ** .5, 0) @ R(i * 2.1, "Z") @ R(1.25, "X"), curl=-.15, nx=1, ny=3) for i in range(9)]; return m
@model
def pads():
    m = Model()
    for s in (-1, 1): cyl(m, .78, .10, (s * 1.15, 0, 0), "stone3", n=28, bevel=.04); ring(m, .60, .035, .105, "petal" if s < 0 else "fur", T(s * 1.15, 0, 0), 32, 6); [ball(m, (.08, .12, .02), (s * 1.15 + dx, dy, .105), "petal" if s < 0 else "fur", n=8, k=4) for dx, dy in ((-.14, .05), (.14, -.05))]
    box(m, (.8, .12, .06), (0, 0, .03), "stone2", bevel=.02); cyl(m, .13, .10, (0, 0, .02), "petaltip", n=16, bevel=.02, glow=.6); return m
@model
def gauge():
    m = Model(); cyl(m, .34, .12, (0, 0, 0), "stone2", n=18); cyl(m, .07, 1.5, (0, 0, .1), "steel2", n=10); cyl(m, .52, .16, (0, .08, 1.85), "steel", (math.pi / 2, 0, 0), n=30, bevel=.03); cyl(m, .45, .02, (0, -.085, 1.85), "white", (math.pi / 2, 0, 0), n=30, bevel=0); [box(m, (.02, .012, .09), (.38 * math.cos(a), -.108, 1.85 + .38 * math.sin(a)), "red" if i > 7 else "black", (0, math.pi / 2 - a, 0), 0) for i in range(11) for a in (math.pi * (1.2 - i * .14),)]
    for x, y, r in ((-1.3, .6, .42), (1.4, .5, .5), (1.1, -.9, .3), (-1.2, -.8, .34)): ball(m, (r, r * .9, r * .7), (x, y, r * .45), "stone", n=7, k=5)
    return m
@hang
def needle(): m = Model(); flat(m, [(-.022, -.06), (.022, -.06), (.004, .36), (-.004, .36)], UP, "red", .014); cyl(m, .04, .03, (0, .0, 0), "black", (math.pi / 2, 0, 0), n=10, bevel=.005); return m
@model
def thumper(): m = Model(); [tube(m, [(0, 0, .75), (.42 * math.cos(a), .42 * math.sin(a), 0)], .03, "steel2", 6) for a in (.5, 2.6, 4.7)]; cyl(m, .13, .85, (0, 0, .35), "rust2", n=14, bevel=.03); ring(m, .14, .02, .9, "gold", n=16); return m
@hang
def plunger(): m = Model(); cyl(m, .09, .18, (0, 0, 0), "steel", n=12); cyl(m, .03, .4, (0, 0, .15), "steel2", n=8, bevel=0); return m
@hang
def mound(): m = Model(); ball(m, (1.5, 2.6, .85), (0, 0, 0), "sand", n=20, k=10, shape=lambda v: (v[0] * (1 + .05 * math.sin(9 * v[1])), v[1], v[2] * (1 + .10 * math.sin(7 * v[1] + 1)))); return m
@model
def chest(): m = Model(); box(m, (1.2, .78, .55), (0, 0, .30), "wood2", bevel=.04); [box(m, (.12, .82, .58), (x, 0, .30), "gold", bevel=.02) for x in (-.45, .45)]; box(m, (1.08, .66, .05), (0, 0, .57), "ink", bevel=0); [flat(m, [(-.05, 0), (.05, 0), (0, .15)], T(-.46 + i * .115, -.34, .57) @ UP, "cream", .04) for i in range(9)]; [flat(m, [(-.05, 0), (.05, 0), (0, .12)], T(s * .54, -.2 + i * .13, .57) @ R(math.pi / 2, "Z") @ UP, "cream", .04) for i in range(4) for s in (-1, 1)]; ball(m, (.24, .44, .05), (.05, -.30, .60), "cheek", (.12, 0, 0), n=12, k=6); return m
@hang
def chestlid(): m = Model(); vs = [(x, -.39 + .39 * math.cos(a) , .30 * math.sin(a)) for x in (-.6, .6) for a in (math.pi * i / 10 for i in range(11))]; m.add(vs, [[i, i + 11, i + 12, i + 1] for i in range(10)] + [list(range(11)), [i + 11 for i in range(11)][::-1], [10, 21, 11, 0]], np.eye(4), "wood"); [m.add([(x + d, -.39 + .41 * math.cos(a), .32 * math.sin(a)) for d in (-.06, .06) for a in (math.pi * i / 10 for i in range(11))], [[i, i + 11, i + 12, i + 1] for i in range(10)], np.eye(4), "gold") for x in (-.45, .45)]; [flat(m, [(-.05, 0), (.05, 0), (0, -.13)], T(-.40 + i * .115, -.74, .0) @ UP, "cream", .04) for i in range(8)]; box(m, (.18, .05, .18), (0, -.79, .02), "gold", bevel=.02); [ball(m, (.05, .03, .06), (s * .22, -.72, .20), "ledr", n=8, k=6, glow=1) for s in (-1, 1)]; return m
@model
def bluebell(): m = Model(); [(tube(m, [(x, y, 0), (x * 1.3, y * 1.3, h)], .010, "green", 3, close=False), [blade(m, .10, .034, "sky" if i % 2 else "blue", T(x * 1.3, y * 1.3, h) @ R(i / 5 * TAU, "Z") @ R(.35, "X"), nx=1, ny=2) for i in range(5)], ball(m, .018, (x * 1.3, y * 1.3, h + .01), "white", n=5, k=4)) for x, y, h in ((0, 0, .34), (.10, .06, .26), (-.09, .05, .29), (.02, -.11, .22))]; return m
@hang
def moon():
    m = Model(); ball(m, 1.5, (0, 0, 0), "pale", n=34, k=22); q = random.Random(12)
    for i in range(15): a, u = -math.pi / 2 + (q.random() - .5) * 2.6, (q.random() - .5) * 1.5; n = np.array([math.cos(a) * math.sqrt(1 - u * u) if abs(u) < 1 else 0, math.sin(a) * math.sqrt(max(0, 1 - u * u)), u]); n /= np.linalg.norm(n); r = .12 + .22 * q.random(); up = np.array([0, 0, 1.0]); s = np.cross(up, n); s /= np.linalg.norm(s); M = np.eye(4); M[:3, 0], M[:3, 1], M[:3, 2], M[:3, 3] = s, np.cross(n, s), n, n * (1.5 - r * r * .36); m.add([(r * math.cos(b), r * math.sin(b), 0) for b in (j / 14 * TAU for j in range(14))], [list(range(14))], M, "stone3"); ring(m, r, .022, 0, "beige", M, 16, 5)
    return m
@model
def moonstand(): m = Model(); [tube(m, [(s * 1.9, .3, 0), (s * 1.9, .3, 4.4)], .08, "wood2", 7) for s in (-1, 1)]; tube(m, [(-2.0, .3, 4.4), (2.0, .3, 4.4)], .07, "wood2", 7); tube(m, [(0, .3, 4.4), (0, .3, 3.9)], .015, "rope", 4); [(box(m, (.6, .55, .06), (x, -2.4, .5), "steel2", bevel=.02), box(m, (.6, .06, .5), (x, -2.68, .82), "steel2", bevel=.02), [box(m, (.06, .06, .5), (x + a, -2.4 + b, .25), "steel2", bevel=.01) for a in (-.25, .25) for b in (-.22, .22)]) for x in (-.5, .5)]; [box(m, (.20, .10, .012), (.5 + .04 * i, -2.35 + .05 * i, .54 + .012 * i), "sky" if i else "petaltip", (0, 0, .5 * i), 0) for i in (0, 1)]; return m
@hang
def hungjacket(): m = Model(); flat(m, [(-.24, 0), (.24, 0), (.31, -.10), (.28, -.62), (-.28, -.62), (-.31, -.10)], UP, "yellow", .16); [tube(m, [(s * .28, 0, -.08), (s * .36, 0, -.35), (s * .34, 0, -.58)], .085, "yellow", 8) for s in (-1, 1)]; box(m, (.44, .20, .10), (0, 0, .02), "white", bevel=.04); box(m, (.58, .18, .03), (0, 0, -.40), "led", bevel=0, glow=.6); return m
@model
def ropes():
    m = Model(); box(m, (3.4, 3.4, .34), (0, 0, .17), "rack", bevel=.05); box(m, (3.2, 3.2, .06), (0, 0, .36), "sky", bevel=.02); [(cyl(m, .07, 1.35, (x * 1.5, y * 1.5, .34), "steel2", n=10), [box(m, (.18, .18, .12), (x * 1.43, y * 1.43, .78 + .30 * k), "gold", (0, 0, math.pi / 4), .03) for k in range(3)]) for x in (-1, 1) for y in (-1, 1)]
    for k, c in enumerate(("red", "white", "blue")): z = .78 + .30 * k; [tube(m, a, .028, c, 6) for a in ([(-1.5, 1.5, z), (1.5, 1.5, z)], [(-1.5, -1.5, z), (-1.5, 1.5, z)], [(1.5, -1.5, z), (1.5, 1.5, z)])]
    for z in (.78, 1.38): tube(m, [(-1.5, -1.5, z), (-.6, -1.58, z - .03), (.6, -1.58, z - .03), (1.5, -1.5, z)], .028, "red" if z < 1 else "blue", 6)
    return m
@hang
def hungmask(): m = Model(); ball(m, (.17, .15, .21), (0, 0, 0), "blue", n=16, k=12); [ball(m, (.05, .03, .04), (s * .07, -.135, .03), "gold", (0, s * -.4, 0), n=10, k=6) for s in (-1, 1)]; [ball(m, (.030, .03, .022), (s * .07, -.152, .03), "ink", (0, s * -.4, 0), n=8, k=5) for s in (-1, 1)]; ball(m, (.05, .03, .02), (0, -.13, -.09), "ink", n=8, k=5); flat(m, [(-.02, 0), (.02, 0), (0, .12)], T(0, -.145, .08) @ UP, "gold", .02); return m
@model
def monkey():
    m = Model(); F, G = "fur2", "muzzle"; box(m, (.8, .8, .5), (0, 0, .25), "wood3", bevel=.03); [box(m, (.84, .84, .06), (0, 0, z), "wood2", bevel=.02) for z in (.04, .46)]
    with m.under(T(0, 0, .5)):
        ball(m, (.20, .17, .24), (0, 0, .24), F, n=16, k=10); ball(m, (.13, .07, .16), (0, -.12, .23), G, n=12, k=8); ball(m, (.19, .17, .17), (0, -.03, .60), F, n=16, k=12); ball(m, (.14, .06, .12), (0, -.155, .59), G, n=14, k=8); ball(m, (.09, .06, .06), (0, -.19, .53), G, n=12, k=8)
        for s in (-1, 1): ball(m, (.03, .06, .07), (s * .20, -.02, .61), G, n=10, k=8); ball(m, .020, (s * .055, -.212, .63), "ink", n=8, k=6); tube(m, [(s * .17, -.02, .38), (s * .30, -.10, .24), (s * .20, -.24, .16)], .045, F, 8); ball(m, .055, (s * .19, -.25, .15), G, n=8, k=6); tube(m, [(s * .12, -.04, .08), (s * .22, -.26, .10), (s * .16, -.34, -.12)], .055, F, 8); ball(m, (.05, .09, .04), (s * .16, -.38, -.15), G, n=8, k=6)
        tube(m, [(0, .15, .08), (.02, .38, .10), (.08, .46, .34), (.02, .40, .52), (-.06, .46, .50)], .026, F, 6)
    return m
@model
def notebook(): m = Model(); box(m, (.40, .54, .06), (0, 0, .05), "ink", (0, 0, .35), .012); box(m, (.38, .52, .04), (.005, -.005, .05), "white", (0, 0, .35), 0); ball(m, (.10, .10, .095), (.42, -.12, .10), "red", n=14, k=10); tube(m, [(.42, -.12, .18), (.44, -.12, .25)], .010, "bark", 4); return m
@model
def sealed(): m = Model(); box(m, (.46, .34, .30), (0, 0, .47), "wood2", bevel=.02); cyl(m, .30, .32, (0, 0, 0), "stone2", n=12); [box(m, (.10, .355, .32), (x, 0, .47), "white", (0, .06 * i, 0), 0) for i, x in enumerate((-.10, .09))]; [box(m, (.03, .01, .20), (x, -.182, .47), "red", bevel=0) for x in (-.10, .09)]; tube(m, [(-.24, -.18, .52), (.24, -.18, .45)], .014, "red2", 5); return m
@model
def barbell(): m = Model(); tube(m, [(-.95, 0, .36), (.95, 0, .36)], .028, "steel", 8); [cyl(m, r, .09, (s * x - .045, 0, .36), c, (0, math.pi / 2, 0), n=22, bevel=.02) for s in (-1, 1) for x, r, c in ((.62, .36, "black"), (.74, .36, "black"), (.85, .26, "red2"))]; cyl(m, .22, .03, (0, -.55, 0), "white", n=18, bevel=.01); ball(m, (.17, .17, .11), (0, -.55, .10), "tan", n=14, k=8, shape=lambda v: tuple(c * (1 + .06 * math.sin(8 * v[0]) * math.cos(9 * v[1])) for c in v)); ball(m, (.13, .13, .06), (0, -.55, .17), "white", n=12, k=6); ball(m, (.12, .12, .06), (0, -.55, .22), "tan", n=12, k=6); return m
@model
def seedbag(): m = Model(); spin(m, [(.26, 0), (.30, .10), (.29, .34), (.20, .50), (.25, .60), (.22, .60)], np.eye(4), "rope", 16); ball(m, (.21, .21, .05), (0, 0, .57), "seed", n=12, k=5); ring(m, .21, .02, .49, "red", n=18); [ball(m, (.035, .055, .02), (.38 + .10 * math.cos(i * 2.4) * i ** .5, -.10 + .10 * math.sin(i * 2.4) * i ** .5, .02), "black" if i % 2 else "cream", (0, 0, i), n=6, k=4) for i in range(9)]; ball(m, (.05, .02, .05), (.16, -.25, .16), "ink", n=8, k=5); return m
@model
def attendance():
    """a class list on a rolling chalkboard, and one small desk"""
    m = Model(); q = random.Random(11)
    for s in (-1, 1): box(m, (.09, .09, 2.15), (s * .98, 0, 1.10), "wood2", bevel=.02); box(m, (.10, .80, .09), (s * .98, 0, .10), "wood2", bevel=.02)
    with m.under(T(0, -.02, 1.42) @ R(-.08, "X")):
        box(m, (1.86, .07, 1.24), (0, 0, 0), "wood", bevel=.02); box(m, (1.70, .03, 1.08), (0, -.035, 0), "felt", bevel=0); box(m, (1.7, .12, .05), (0, -.08, -.62), "wood3", bevel=.01)
        for x in (-.5, -.38, .3): box(m, (.09, .025, .025), (x, -.10, -.585), "white", bevel=0)
        for i, name in enumerate(("A-A-RON", "TIM-O-THEE", "IN-DER-JOT")):   # the class list, in chalk
            y, w = .22 - i * .30, .142; x0 = -len(name) * w / 2 + .10
            for j, ch in enumerate(name): [tube(m, [(x0 + j * w + a * .098, -.058, y + b * .098) for a, b in l], .016, "petaltip" if i == 2 else "white", 4, .55) for l in LETTERS[ch]]
        tube(m, [(-.70, -.058, .47), (.70, -.058, .47)], .008, "white", 4)
    box(m, (.62, .42, .05), (-.1, -1.45, .66), "wood3", bevel=.02); [box(m, (.05, .05, .64), (-.1 + a * .26, -1.45 + b * .16, .32), "steel2", bevel=0) for a in (-1, 1) for b in (-1, 1)]; ball(m, .07, (.08, -1.42, .75), "red", n=10, k=6)
    return m
@hang
def peanutcup(): m = Model(); n = 24; vs = [(r * (1 + .035 * (-1) ** j * k) * math.cos(j / n * TAU), r * (1 + .035 * (-1) ** j * k) * math.sin(j / n * TAU), z) for r, z, k in ((.21, -.13, 1), (.31, .06, 1), (.29, .10, .3), (.20, .085, 0)) for j in range(n)]; m.add(vs, [[i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j] for i in range(3) for j in range(n)] + [list(range(n))[::-1], [3 * n + j for j in range(n)]], np.eye(4), "bark"); return m
# the name on the bridge, in strokes: x across, and 0 to 2 up for a capital
bow = lambda x, y, rx, ry, a0, a1, n=14: [(x + rx * math.cos(math.radians(a0 + (a1 - a0) * i / n)), y + ry * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]
HAND = dict(Q=(1.2, [bow(.6, 1, .6, 1, 90, 450, 24), [(.72, .48), (1.18, -.10)]]), u=(.8, [[(0, 1.25)] + bow(.4, .4, .4, .4, 180, 360), [(.8, 1.25), (.8, 0)]]), e=(.84, [[(.02, .66), (.84, .66)], bow(.42, .625, .42, .625, 3, 318, 20)]),
            s=(.7, [bow(.35, .93, .31, .32, 35, 270, 10) + bow(.35, .31, .34, .31, 90, -145, 10)[1:]]), t=(.6, [[(.28, 1.75)] + bow(.56, .28, .28, .28, 180, 275, 6), [(0, 1.25), (.6, 1.25)]]), B=(.98, [[(0, 0), (0, 2)], [(0, 2)] + bow(.45, 1.53, .42, .47, 90, -90, 10) + [(0, 1.06)], [(0, 1.06)] + bow(.45, .53, .53, .53, 90, -90, 12) + [(0, 0)]]),
            r=(.52, [[(0, 1.25), (0, 0)], bow(.44, .75, .44, .5, 180, 75, 8)]), i=(.0, [[(0, 1.25), (0, 0)], [(0, 1.70), (0, 1.78)]]), d=(.84, [bow(.42, .625, .42, .625, 0, 360, 20), [(.84, 2), (.84, 0)]]), g=(.84, [bow(.42, .625, .42, .625, 0, 360, 20), [(.84, 1.25)] + bow(.42, -.18, .42, .42, 0, -150, 10)]))
@model
def bridgesign():
    """who the bridge is named for, on the outside of its right rail at the top of the arch; it shares the bridge's middle and bends with it"""
    m = Model(); k, gap, word = .19, .38, "QuestBridge"; bend = lambda x: 1.05 * (math.cos(math.pi * x / 11) - 1)
    plank = lambda w, h: [(x, bend(x) + s * h / 2) for s in (-1, 1) for x in (s * w * (.5 - i / 12) for i in range(13))]
    with m.under(T(1.42, 0, 1.73) @ R(math.pi / 2, "Z")):
        flat(m, plank(2.66, .60), UP, "wood3", .06, .22); flat(m, plank(2.54, .48), T(0, -.03, 0) @ UP, "wood2", .03, .09)
        x = -(sum(HAND[c][0] for c in word) + gap * (len(word) - 1)) / 2
        for c in word: [tube(m, [((x + a) * k, -.052, (b - .72) * k + bend((x + a) * k)) for a, b in l], .026, "cream", 5, .35) for l in HAND[c][1]]; x += HAND[c][0] + gap
    return m
# ---------------------------------------------------------------- snorlax & the robot gallery
@model
def snorlax():
    """sleeping big, blocking nothing important"""
    m = Model(); TEAL, BELLY, PAD = hexc("235769"), hexc("F3E4C6"), hexc("8A5236")
    # Big plump seated body + huge cream belly
    ball(m, (.86, .76, .84), (0, .05, .76), TEAL, n=26, k=16)
    ball(m, (.68, .26, .68), (0, -.54, .73), BELLY, n=24, k=14)
    # Round head + pointy ears
    ball(m, (.46, .42, .41), (0, -.04, 1.60), TEAL, n=22, k=14)
    ball(m, (.35, .14, .28), (0, -.36, 1.54), BELLY, n=18, k=12)
    # Widow's peak dip on forehead
    flat(m, [(-.14, .12), (.14, .12), (0, -.03)], T(0, -.455, 1.72) @ UP, TEAL, .05)
    for s in (-1, 1):
        flat(m, [(0, 0), (s * .22, -.02), (s * .14, .29)], T(s * .23, -.02, 1.88) @ R(s * -.18, "Y") @ UP, TEAL, .09)
        # Closed sleepy eyes
        tube(m, [(s * .07, -.475, 1.61), (s * .14, -.485, 1.622), (s * .21, -.465, 1.605)], .014, "ink", 6)
        # Chunky resting arms + tiny white claws
        tube(m, [(s * .72, -.05, 1.12), (s * .96, -.16, .74), (s * .84, -.42, .52)], lambda t: .22 - .04 * t, TEAL, 12)
        ball(m, (.17, .17, .15), (s * .82, -.46, .48), TEAL, n=10, k=8)
        for c in (-1, 0, 1):
            ball(m, (.026, .042, .026), (s * .82 + c * .05, -.61, .46), "white", n=6, k=4)
        # Big splayed cream feet with brown paw pads + 3 claws
        ball(m, (.28, .20, .33), (s * .56, -.64, .31), BELLY, (.18, 0, s * -.22), n=16, k=10)
        ball(m, (.16, .06, .18), (s * .58, -.82, .27), PAD, (.18, 0, s * -.22), n=12, k=8)
        for c in (-1, 0, 1):
            ball(m, (.038, .05, .055), (s * .56 + c * .085, -.74, .60), "white", n=6, k=5)
    # Happy curved smile + two tiny upward fangs
    tube(m, [(-.14, -.475, 1.46), (0, -.495, 1.44), (.14, -.475, 1.46)], .013, "ink", 6)
    for s in (-1, 1):
        flat(m, [(-.022, 0), (.022, 0), (0, .052)], T(s * .085, -.488, 1.455) @ UP, "white", .014)
    return m
@model
def walle():
    """compactor cube, treads, and binocular eyes"""
    m = Model(); Y, Y2, TR = hexc("D89B2B"), hexc("B4791C"), "rack3"
    # Triangular rubber treads on both sides
    for s in (-1, 1):
        tx = s * .39
        flat(m, [(-.28, .04), (.26, .04), (.06, .34), (-.16, .34)], T(tx, 0, 0) @ R(math.pi / 2, "Z") @ UP, TR, .15)
        for y, z, r in ((-.20, .12, .085), (.18, .12, .085), (-.04, .27, .075)):
            cyl(m, r, .17, (tx - .085, y, z), "steel2", (0, math.pi / 2, 0), n=12, bevel=.01)
    # Boxy yellow compactor torso
    box(m, (.60, .54, .56), (0, .02, .50), Y, bevel=.04)
    box(m, (.48, .05, .44), (0, -.26, .51), Y2, bevel=.02)
    box(m, (.42, .04, .11), (0, -.28, .66), "steel2", bevel=.01)
    # Solar charge gauge + front badge
    box(m, (.16, .03, .06), (.10, -.295, .66), "led", bevel=0, glow=.85)
    box(m, (.06, .03, .06), (-.12, -.295, .66), "red", bevel=0)
    for i in range(4):
        box(m, (.38, .03, .03), (0, -.285, .36 + i * .065), "steel2", bevel=0)
    # Arms on side rails + 3-prong hands
    for s in (-1, 1):
        tube(m, [(s * .31, -.04, .62), (s * .38, -.28, .54), (s * .30, -.46, .52)], .036, "steel2", 8)
        box(m, (.09, .14, .09), (s * .28, -.51, .52), Y2, bevel=.015)
        for dz in (-.03, .03):
            box(m, (.04, .11, .025), (s * .28, -.59, .52 + dz), "steel", bevel=.005)
    # Tall thin neck + iconic tilted binocular eyes
    tube(m, [(0, .04, .77), (0, .09, .95), (0, -.04, 1.07)], .042, "steel2", 8)
    for s in (-1, 1):
        with m.under(T(s * .135, -.07, 1.11) @ R(s * .16, "Y") @ R(.06, "X")):
            box(m, (.21, .24, .16), (0, 0, 0), "chrome", bevel=.045)
            cyl(m, .072, .05, (0, -.105, 0), "steel2", (math.pi / 2, 0, 0), n=16, bevel=.01)
            cyl(m, .056, .03, (0, -.128, 0), "ink", (math.pi / 2, 0, 0), n=16, bevel=0)
            ball(m, .016, (s * -.015, -.156, .022), "glass2", n=8, k=6, glow=.75)
    # Tiny boot with a green plant sprout beside him
    box(m, (.13, .22, .08), (.66, -.18, .04), "bark", (0, 0, -.3), .02)
    cyl(m, .062, .16, (.68, -.12, .05), "bark", n=10, bevel=.015)
    tube(m, [(.68, -.12, .20), (.68, -.12, .35)], .012, "green", 5)
    for s in (-1, 1):
        blade(m, .11, .042, "leaf", T(.68, -.12, .34) @ R(s * .9, "Z") @ R(.55, "X"), nx=2, ny=3)
    return m
@model
def baymax():
    """personal healthcare companion"""
    m = Model(); W = hexc("F7F9FD")
    # Soft marshmallow inflatable torso
    spin(m, [
        (.32, .34), (.54, .46), (.66, .72), (.68, 1.02),
        (.61, 1.32), (.50, 1.58), (.36, 1.78), (.18, 1.88)
    ], S(1, .88, 1), W, 28)
    # Stubby inflatable legs
    for s in (-1, 1):
        spin(m, [(.18, 0), (.21, .08), (.24, .34), (.25, .52)], T(s * .26, .02, 0), W, 18)
        # Long soft curved arms
        tube(m, [(s * .54, .0, 1.55), (s * .76, -.02, 1.20), (s * .78, -.10, .82), (s * .68, -.16, .62)],
             lambda t: .20 - .055 * t, W, 16)
        ball(m, (.13, .13, .15), (s * .66, -.17, .56), W, n=12, k=8)
    # Subtle healthcare access port on right chest
    ring(m, .065, .012, 0, "stone3", T(.24, -.52, 1.38) @ R(math.pi / 2 + .22, "X") @ R(-.28, "Y"), 18, 5)
    # Smooth oval head + iconic o---o face
    ball(m, (.26, .21, .19), (0, -.04, 2.02), W, n=24, k=14)
    for s in (-1, 1):
        ball(m, (.034, .022, .034), (s * .098, -.236, 2.02), "ink", n=12, k=8)
    tube(m, [(-.095, -.245, 2.02), (0, -.252, 2.02), (.095, -.245, 2.02)], .008, "ink", 6)
    return m
@model
def r2d2():
    """astromech droid"""
    m = Model(); B = hexc("1E55B0")
    # Cylindrical white body + cobalt blue chest stripes & vents
    cyl(m, .31, .60, (0, 0, .26), "white", n=26, bevel=.025)
    cyl(m, .24, .10, (0, 0, .18), "steel2", r2=.29, n=20, bevel=.01)
    for z in (.74, .65, .56):
        box(m, (.26, .04, .048), (0, -.30, z), B, bevel=.008)
    box(m, (.16, .04, .18), (0, -.30, .42), B, bevel=.01)
    box(m, (.10, .04, .10), (0, -.315, .42), "steel", bevel=.006)
    # Silver dome head + blue panels + photoreceptor eye
    ball(m, (.305, .305, .305), (0, 0, .86), "chrome", n=26, k=16,
         shape=lambda v: (v[0], v[1], max(0.0, v[2])))
    ring(m, .302, .018, .88, B, n=26, w=5)
    box(m, (.14, .06, .13), (0, -.28, 1.01), B, (.25, 0, 0), .012)
    ball(m, .042, (0, -.305, 1.02), "ink", n=12, k=8)
    ball(m, .020, (.10, -.29, .95), "ledr", n=8, k=6, glow=1)
    ball(m, .024, (-.11, -.285, .96), "sky", n=8, k=6, glow=.9)
    # Two angled outer legs + boxy feet + center stabilizer foot
    for s in (-1, 1):
        cyl(m, .10, .08, (s * .35 - .04, 0, .74), "white", (0, math.pi / 2, 0), n=14, bevel=.015)
        box(m, (.11, .16, .66), (s * .38, .02, .42), "white", (.08, 0, 0), .02)
        box(m, (.06, .08, .44), (s * .42, .02, .44), B, (.08, 0, 0), .01)
        box(m, (.16, .28, .12), (s * .38, -.01, .06), "white", bevel=.025, taper=.82)
        box(m, (.10, .10, .04), (s * .38, -.13, .08), B, bevel=.005)
    box(m, (.14, .22, .11), (0, -.26, .055), "white", bevel=.02, taper=.8)
    tube(m, [(0, -.12, .24), (0, -.25, .09)], .042, "steel2", 8)
    return m
@model
def irongiant():
    """you stay, i go; towering retro-steel giant"""
    m = Model(); IG, IG2, IG3 = hexc("5B6E7E"), hexc("3A4754"), hexc("7D90A0")
    # Sturdy iron boots + articulated legs
    for s in (-1, 1):
        box(m, (.34, .54, .18), (s * .34, -.06, .09), IG, bevel=.05)
        cyl(m, .16, .66, (s * .34, 0, .16), IG, r2=.18, n=14, bevel=.03)
        ball(m, .18, (s * .34, -.02, .84), IG2, n=12, k=8)
        cyl(m, .19, .62, (s * .34, 0, .86), IG, r2=.21, n=14, bevel=.03)
    # Pelvis, waist, and broad heroic tapered chest
    box(m, (.88, .46, .28), (0, 0, 1.54), IG2, bevel=.06)
    cyl(m, .32, .26, (0, 0, 1.66), IG2, n=16, bevel=.03)
    box(m, (1.16, .66, .82), (0, 0, 2.24), IG, bevel=.10, taper=1.18)
    for i in range(4):
        box(m, (.76, .06, .045), (0, -.35, 2.02 + i * .13), IG2, bevel=.01)
    # Huge rounded shoulders + powerful arms (right arm slightly raised in a gentle wave)
    for s in (-1, 1):
        ball(m, (.28, .28, .26), (s * .76, 0, 2.52), IG3, n=14, k=10)
    # Left arm relaxed
    tube(m, [(-.80, 0, 2.44), (-.94, -.05, 1.92), (-.90, -.18, 1.38)], lambda t: .15 + .03 * t, IG, 12)
    ball(m, .15, (-.92, -.06, 1.92), IG2, n=10, k=8)
    box(m, (.18, .20, .22), (-.90, -.20, 1.24), IG2, bevel=.04)
    # Right arm raised gently
    tube(m, [(.80, 0, 2.44), (1.02, -.12, 2.12), (1.12, -.34, 2.58)], lambda t: .15 + .02 * t, IG, 12)
    ball(m, .15, (1.02, -.12, 2.12), IG2, n=10, k=8)
    box(m, (.20, .14, .24), (1.14, -.36, 2.74), IG2, (.15, -.2, 0), .04)
    # Neck + iconic finned cranium, glowing warm eyes, and bolted underbite jaw
    cyl(m, .16, .18, (0, 0, 2.64), IG2, n=12, bevel=.02)
    ball(m, (.26, .28, .28), (0, -.02, 3.00), IG, n=18, k=12)
    flat(m, [(-.24, 0), (.24, 0), (.18, .18), (-.18, .16)], T(0, -.02, 3.22) @ R(math.pi / 2, "Z") @ UP, IG3, .065)
    box(m, (.42, .34, .18), (0, -.09, 2.81), IG3, bevel=.05)
    box(m, (.36, .04, .05), (0, -.265, 2.86), IG2, bevel=0)
    for s in (-1, 1):
        ball(m, (.058, .035, .052), (s * .105, -.265, 3.01), "lamp", n=10, k=8, glow=1)
        cyl(m, .045, .04, (s * .24 - .02, -.04, 2.84), IG2, (0, math.pi / 2, 0), n=10, bevel=.005)
    return m
@model
def bmo():
    """who wants to play video games"""
    m = Model(); BM, BM2, SCR = hexc("58C4B0"), hexc("3D9B8A"), hexc("C4F5DE")
    # Cute noodle legs + feet
    for s in (-1, 1):
        tube(m, [(s * .12, 0, .28), (s * .12, 0, .05), (s * .12, -.09, .04)], .036, BM2, 8)
    # Upright teal console body
    box(m, (.48, .32, .62), (0, 0, .57), BM, bevel=.045)
    # Glowing mint screen + happy pixel face
    box(m, (.38, .03, .26), (0, -.162, .69), SCR, bevel=.01, glow=.55)
    for s in (-1, 1):
        ball(m, (.022, .012, .026), (s * .078, -.180, .715), "ink", n=8, k=6)
    tube(m, [(-.055, -.180, .655), (0, -.184, .635), (.055, -.180, .655)], .010, "ink", 6)
    # Floppy slot, yellow D-pad, and iconic colorful face buttons
    box(m, (.22, .025, .028), (-.05, -.166, .51), "rack", bevel=0)
    ball(m, .022, (.12, -.166, .51), "blue", n=8, k=6)
    box(m, (.10, .025, .032), (-.12, -.168, .41), "yellow", bevel=.005)
    box(m, (.032, .025, .10), (-.12, -.168, .41), "yellow", bevel=.005)
    ball(m, .036, (.11, -.168, .38), "red", n=10, k=6)
    ball(m, .024, (.04, -.168, .44), "leaf", n=8, k=6)
    flat(m, [(-.032, -.02), (.032, -.02), (0, .034)], T(.14, -.174, .45) @ UP, "sky", .018)
    for x in (-.06, .03):
        box(m, (.055, .02, .018), (x, -.168, .32), "blue", bevel=.004)
    # Noodle arms waving cheerfully
    tube(m, [(-.24, 0, .56), (-.38, -.06, .66), (-.42, -.12, .80)], .032, BM2, 8)
    tube(m, [(.24, 0, .56), (.38, -.08, .50), (.40, -.16, .42)], .032, BM2, 8)
    return m
@model
def optimus():
    """freedom is the right of all sentient beings"""
    m = Model(); OR, OB, OS, OG = hexc("C8232C"), hexc("1E4899"), "chrome", "steel2"
    # Royal blue blocky legs + outer wheels + silver knee vents
    for s in (-1, 1):
        box(m, (.32, .48, .18), (s * .28, -.05, .09), OB, bevel=.03)
        box(m, (.30, .34, .74), (s * .28, 0, .54), OB, bevel=.035)
        box(m, (.18, .08, .16), (s * .28, -.18, .88), OS, bevel=.015)
        cyl(m, .15, .10, (s * .45 - .05, .04, .36), "black", (0, math.pi / 2, 0), n=16, bevel=.02)
        cyl(m, .08, .11, (s * .45 - .055, .04, .36), OS, (0, math.pi / 2, 0), n=12, bevel=.01)
        box(m, (.26, .26, .48), (s * .26, 0, 1.16), OS, bevel=.03)
    # Pelvis & radiator grille abs
    box(m, (.76, .38, .24), (0, 0, 1.44), OS, bevel=.03)
    box(m, (.22, .06, .16), (0, -.20, 1.44), "yellow", bevel=.01)
    box(m, (.42, .34, .32), (0, 0, 1.70), OS, bevel=.025)
    for i in range(4):
        box(m, (.32, .04, .03), (0, -.18, 1.59 + i * .07), OG, bevel=0)
    # Iconic red semi-truck cab chest + twin sky-blue windshields
    box(m, (1.06, .56, .62), (0, 0, 2.16), OR, bevel=.045)
    for s in (-1, 1):
        box(m, (.40, .05, .36), (s * .24, -.29, 2.20), "sky", (0, 0, s * -.06), .015, glow=.35)
        # Big red shoulders + tall silver smokestacks
        box(m, (.36, .42, .44), (s * .72, 0, 2.28), OR, bevel=.04)
        cyl(m, .055, .86, (s * .84, .10, 2.10), OS, n=12, bevel=.01)
        box(m, (.24, .24, .44), (s * .74, 0, 1.84), OR, bevel=.03)
        box(m, (.26, .28, .44), (s * .76, -.08, 1.40), OR, bevel=.03)
        box(m, (.20, .20, .18), (s * .76, -.10, 1.10), OB, bevel=.03)
    # Iconic blue helmet + ear antennae + silver faceplate + glowing blue eyes
    box(m, (.38, .40, .42), (0, 0, 2.68), OB, bevel=.06)
    box(m, (.10, .42, .16), (0, -.02, 2.89), OS, bevel=.02)
    for s in (-1, 1):
        box(m, (.06, .08, .34), (s * .21, .02, 2.78), OB, bevel=.01)
    box(m, (.26, .08, .18), (0, -.20, 2.58), OS, bevel=.02)
    for s in (-1, 1):
        box(m, (.10, .04, .055), (s * .075, -.205, 2.72), "sky", bevel=.006, glow=1)
    return m
@model
def irobot():
    """Sonny / NS-5: sleek pearl-white polymer shell over graphite joints"""
    m = Model(); W, J, ICE = hexc("F0F4F8"), hexc("454C59"), hexc("7EE4FF")
    # Slender futuristic legs (exposed dark joints + sculpted white plates)
    for s in (-1, 1):
        box(m, (.14, .28, .08), (s * .16, -.05, .04), W, bevel=.03)
        tube(m, [(s * .16, 0, .08), (s * .17, .02, .48)], lambda t: .062 + .018 * t, W, 12)
        ball(m, .078, (s * .17, 0, .52), J, n=10, k=8)
        tube(m, [(s * .17, 0, .56), (s * .15, 0, .96)], lambda t: .078 + .022 * t, W, 12)
    # Dark waist core + sculpted aerodynamic white chest armor
    cyl(m, .15, .28, (0, 0, .96), J, r2=.13, n=14, bevel=.02)
    ball(m, (.24, .18, .28), (0, -.01, 1.38), W, n=18, k=12)
    box(m, (.36, .08, .26), (0, -.15, 1.41), W, bevel=.035)
    box(m, (.16, .05, .18), (0, -.14, 1.15), J, bevel=.01)
    # Slender articulated arms
    for s in (-1, 1):
        ball(m, .095, (s * .28, 0, 1.50), W, n=12, k=8)
        tube(m, [(s * .30, 0, 1.46), (s * .34, -.02, 1.14)], .062, W, 10)
        ball(m, .062, (s * .34, -.02, 1.12), J, n=10, k=8)
        tube(m, [(s * .34, -.02, 1.10), (s * .32, -.10, .82)], .054, W, 10)
        ball(m, (.055, .07, .08), (s * .31, -.12, .75), W, n=8, k=6)
    # Translucent-style neck + smooth ovoid NS-5 head with calm ice-blue eyes
    cyl(m, .065, .14, (0, 0, 1.58), J, n=12, bevel=.01)
    ball(m, (.145, .165, .185), (0, -.01, 1.80), W, n=20, k=14)
    for s in (-1, 1):
        ball(m, (.032, .016, .018), (s * .054, -.162, 1.825), ICE, n=10, k=6, glow=.95)
    box(m, (.065, .01, .010), (0, -.168, 1.735), J, bevel=0)
    return m
@model
def ultron():
    """there are no strings on me"""
    m = Model(); U1, U2, CR = hexc("6E7584"), hexc("323642"), hexc("FF2438")
    # Armored titanium legs
    for s in (-1, 1):
        box(m, (.20, .34, .11), (s * .22, -.05, .055), U2, bevel=.03)
        tube(m, [(s * .22, 0, .10), (s * .23, .02, .56)], lambda t: .085 + .025 * t, U1, 10)
        ball(m, .095, (s * .23, -.02, .60), U2, n=10, k=8)
        tube(m, [(s * .23, 0, .64), (s * .20, 0, 1.12)], lambda t: .10 + .025 * t, U1, 10)
    # Ribbed dark core + broad angular plated chest + glowing crimson reactor
    cyl(m, .19, .34, (0, 0, 1.10), U2, r2=.16, n=14, bevel=.02)
    box(m, (.68, .40, .54), (0, 0, 1.62), U1, bevel=.06, taper=1.18)
    flat(m, [(-.14, .10), (.14, .10), (0, -.14)], T(0, -.22, 1.66) @ UP, CR, .035, glow=1)
    # Sharp swept shoulder pauldrons + clawed arms
    for s in (-1, 1):
        box(m, (.28, .32, .22), (s * .46, 0, 1.82), U1, (0, s * .25, 0), .04)
        box(m, (.06, .08, .12), (s * .34, -.21, 1.72), CR, (0, s * -.3, 0), 0, glow=1)
        tube(m, [(s * .48, 0, 1.74), (s * .56, -.08, 1.34), (s * .52, -.24, .98)], lambda t: .09 - .015 * t, U1, 10)
        box(m, (.12, .14, .14), (s * .51, -.26, .90), U2, bevel=.02)
    # Sleek menacing Ultron skull + swept ear fins + crimson eyes & snarling mouth grille
    cyl(m, .085, .14, (0, 0, 1.88), U2, n=10, bevel=.01)
    ball(m, (.17, .20, .22), (0, -.02, 2.12), "chrome", n=18, k=12)
    for s in (-1, 1):
        flat(m, [(0, -.04), (.18, .14), (.10, .18), (-.04, .06)], T(s * .16, .02, 2.16) @ R(math.pi / 2, "Z") @ UP, U1, .03)
        box(m, (.072, .025, .028), (s * .065, -.205, 2.16), CR, (0, s * -.22, 0), .004, glow=1)
    box(m, (.16, .04, .065), (0, -.205, 2.02), CR, bevel=.008, glow=1)
    for x in (-.05, 0, .05):
        box(m, (.014, .05, .072), (x, -.212, 2.02), U2, bevel=0)
    return m
@model
def hal9000():
    """i'm sorry dave, i'm afraid i can't do that"""
    m = Model(); RED, CORE, BLUE = hexc("D80014"), hexc("FFAA22"), hexc("2B76C9")
    # Dark brushed floor plinth
    box(m, (.76, .42, .10), (0, 0, .05), "rack3", bevel=.025)
    # Brushed aluminum outer frame + glossy black monolith glass panel
    box(m, (.62, .20, 1.98), (0, 0, 1.09), "chrome", bevel=.025)
    box(m, (.54, .21, 1.90), (0, -.005, 1.09), "ink", bevel=.012)
    # Iconic top HAL | 9000 split badge
    box(m, (.23, .02, .11), (-.12, -.112, 1.88), BLUE, bevel=.004)
    box(m, (.23, .02, .11), (.12, -.112, 1.88), "rack2", bevel=.004)
    # Iconic recessed circular metallic lens + glowing crimson eye + amber pinpoint core
    ring(m, .205, .030, 0, "chrome", T(0, -.115, 1.24) @ R(math.pi / 2, "X"), 32, 8)
    ring(m, .165, .022, 0, "steel2", T(0, -.120, 1.24) @ R(math.pi / 2, "X"), 28, 6)
    ball(m, (.155, .045, .155), (0, -.105, 1.24), "ink", n=24, k=12)
    ball(m, (.105, .036, .105), (0, -.125, 1.24), RED, n=20, k=10, glow=.92)
    ball(m, (.032, .024, .032), (0, -.148, 1.24), CORE, n=12, k=8, glow=1)
    # Lower speaker grille panel
    box(m, (.46, .02, .48), (0, -.110, .44), "steel2", bevel=.008)
    for i in range(7):
        box(m, (.38, .024, .018), (0, -.116, .26 + i * .06), "rack3", bevel=0)
    return m
# ---------------------------------------------------------------- picnic bears (production detail)

@model
def picnicbear_honey():
    """Winnie the Pooh: chubby pear tummy, cropped red shirt, sculpted HUNNY pot with dripping honey & dipper."""
    m = Model()
    GOLD   = hexc("F0A922")
    GOLD2  = hexc("C97E12")
    PAD    = hexc("F7CE72")
    BLUSH  = hexc("E87C5A")
    RED    = hexc("CE2229")
    RED2   = hexc("9E161C")
    POT    = hexc("8E522B")
    POT2   = hexc("6B3A1B")
    HONEY  = hexc("F7B918")
    HSHINE = hexc("FFE169")
    LABEL  = hexc("F6E9C8")
    DIPPER = hexc("B87A42")
    MOUTH  = hexc("4A1A14")
    TONGUE = hexc("DF6969")
    INK    = hexc("1A100C")

    # 10-point lathed pear-shaped tummy (z = 0.00 -> 0.60) + front plump belly + plush tail
    spin(m, [
        (.165, .000), (.245, .045), (.298, .125), (.312, .210), (.304, .295),
        (.280, .375), (.248, .455), (.205, .525), (.152, .575), (.105, .600),
    ], S(1.0, .94, 1.0), GOLD, 28)
    ball(m, (.225, .155, .165), (0, -.162, .185), GOLD, n=18, k=12)
    ball(m, (.058, .058, .054), (0, .275, .145), GOLD, n=12, k=8)

    # Cropped red t-shirt hugging upper chest + rolled hem, collar, and front collar seam
    spin(m, [
        (.304, .332), (.300, .380), (.272, .455), (.226, .528), (.166, .578), (.138, .592),
    ], S(1.0, .95, 1.0), RED, 28)
    ring(m, .303, .016, .335, RED2, S(1.0, .95, 1.0), 28, 7)
    ring(m, .150, .017, .586, RED2, S(1.0, .95, 1.0), 22, 7)
    box(m, (.014, .014, .042), (0, -.188, .542), RED2, (.28, 0, 0), .004)

    # Iconic Pooh head: fuller lower cheeks, narrower rounded crown
    hc, hr = (0.0, -.032, .775), (.234, .214, .226)
    ball(m, hr, hc, GOLD, n=32, k=18, shape=_cheek_shape(lower=0.16, upper=0.10))
    hy = lambda x, z, pad=0.0: _cy(hc[0], hc[1], hc[2], hr[0], hr[1], hr[2], x, z, pad, lower=0.16, upper=0.10)

    # Rounded golden muzzle + chubby sculpted cheeks
    mc, mr = (0.0, -.206, .722), (.114, .106, .084)
    ball(m, mr, mc, GOLD, n=24, k=16)
    my = lambda x, z, pad=0.0: _ey(mc[0], mc[1], mc[2], mr[0], mr[1], mr[2], x, z, pad)
    for s in (-1, 1):
        ball(m, (.084, .062, .068), (s * .148, hy(s * .148, .705, -.016), .705), GOLD, n=16, k=10)
        # Layer 1: Soft warm peach cheek blush
        bx, bz = s * .142, .722
        ball(m, (.034, .012, .022), (bx, hy(bx, bz, pad=0.008), bz), BLUSH, (0, 0, s * .36), n=12, k=8)

    # Round golden ears with recessed deeper-gold inner bowls
    for s in (-1, 1):
        ball(m, (.072, .040, .072), (s * .176, .002, .948), GOLD, (0, s * -.20, s * .12), n=16, k=12)
        ball(m, (.044, .024, .044), (s * .178, -.026, .948), GOLD2, (0, s * -.20, s * .12), n=12, k=8)

    # Layer 2–4: Sculpted black button nose + specular highlight
    _glossy_nose(m, 0.0, .758, my, .044, .028, .030, INK, pad=0.016)

    # Layer 3–4: Glossy black bead eyes with twin catchlights + high curved Pooh eyebrows
    for s in (-1, 1):
        _bead_eye(m, s * .076, .816, hy, .022, .018, .028, INK, s=s, yaw=0.22, pad=0.016)
        brow_xz = [(s * .042, .872), (s * .076, .888), (s * .112, .874)]
        tube(m, _arc(brow_xz, hy, pad=0.015),
             lambda t: .0052 + .0030 * math.sin(t * math.pi), INK, 7)

    # Warm smiling mouth + happy peek of open mouth/tongue + twin dimples hugging the muzzle
    mz = .666
    ball(m, (.044, .016, .026), (0.0, my(0.0, mz, pad=0.008), mz), MOUTH, n=14, k=8,
         shape=lambda v: (v[0], v[1], min(v[2], .16 + .45 * v[0] ** 2)))
    ball(m, (.026, .012, .014), (0.0, my(0.0, mz - .010, pad=0.013), mz - .010), TONGUE, n=10, k=6)
    smile_xz = [(-.076, .688), (-.044, .668), (0.0, .660), (.044, .668), (.076, .688)]
    tube(m, _arc(smile_xz, my, pad=0.015),
         lambda t: .0055 + .0025 * math.sin(t * math.pi), INK, 7)
    for s in (-1, 1):
        tube(m, _arc([(s * .068, .696), (s * .080, .686), (s * .084, .676)], my, pad=0.014), .0048, INK, 5)

    # Short puffy red sleeves + cuffs + chubby arms hugging the ceramic HUNNY pot
    for s in (-1, 1):
        tube(m, [(s * .215, -.02, .51), (s * .285, -.13, .445)], lambda t: .088 - .006 * t, RED, 14)
        ring(m, .080, .013, 0, RED2, T(s * .285, -.13, .445) @ R(.58, "X") @ R(s * -.42, "Y"), 16, 6)
        tube(m, [(s * .275, -.13, .435), (s * .265, -.29, .305), (s * .175, -.415, .205)],
             lambda t: .070 - .009 * t, GOLD, 14)
        ball(m, (.066, .064, .058), (s * .160, -.430, .200), GOLD, n=14, k=10)
        ball(m, (.024, .022, .022), (s * .128, -.448, .232), GOLD, n=8, k=6)  # thumb bud

    # Bulbous ceramic HUNNY pot nestled in lap (y = -0.39)
    py_pot = -.395
    spin(m, [
        (.086, .004), (.128, .035), (.158, .105), (.160, .165), (.146, .222),
        (.112, .258), (.138, .288), (.134, .308), (.102, .306), (.096, .270),
    ], T(0, py_pot, 0), POT, 28)
    ring(m, .134, .014, .298, POT2, T(0, py_pot, 0), 26, 6)

    # Brimming glossy golden honey pool + 5 thick oozing honey drips + wooden honey dipper
    ball(m, (.108, .108, .038), (0, py_pot, .300), HONEY, n=18, k=10)
    ball(m, (.036, .024, .014), (-.030, py_pot - .030, .326), HSHINE, n=10, k=6, glow=.35)
    for ang_deg, depth, r_drip in ((0, .148, .021), (-24, .195, .016), (22, .208, .016), (-52, .225, .014), (48, .218, .014)):
        ang = math.radians(ang_deg)
        sx_d, sy_d = math.sin(ang), -math.cos(ang)
        pts = [
            (sx_d * .085, py_pot + sy_d * .085, .312),
            (sx_d * .144, py_pot + sy_d * .144, .300),
            (sx_d * .146, py_pot + sy_d * .146, .262),
            (sx_d * .164, py_pot + sy_d * .164, depth + .032),
            (sx_d * .168, py_pot + sy_d * .168, depth),
        ]
        tube(m, pts, lambda t, rd=r_drip: rd * (0.72 + 0.45 * t), HONEY, 8)
        ball(m, r_drip * 1.18, (sx_d * .168, py_pot + sy_d * .168, depth - .005), HONEY, n=8, k=6)

    # Jaunty wooden honey dipper sticking out of the pot
    tube(m, [(.025, py_pot + .01, .28), (.115, py_pot - .03, .43)], .010, DIPPER, 8)
    for k in range(3):
        ring(m, .026 - .003 * abs(k - 1), .008, 0, DIPPER,
             T(.095 + .012 * k, py_pot - .022 - .005 * k, .40 + .018 * k) @ R(-.52, "Y") @ R(.22, "X"), 12, 5)

    # Curved parchment label patch on pot front + crisp 3D "HUNNY" lettering (classic backwards N)
    box(m, (.142, .016, .064), (0, py_pot - .160, .132), LABEL, bevel=.005)
    ly = py_pot - .170
    for x0, x1, z0, z1 in (
        # H
        (-.055, -.055, .117, .147), (-.038, -.038, .117, .147), (-.055, -.038, .132, .132),
        # U
        (-.028, -.028, .119, .147), (-.012, -.012, .119, .147), (-.028, -.012, .119, .119),
        # N (backwards classic Pooh style)
        (-.002, -.002, .117, .147), (.014,  .014,  .117, .147), (-.002, .014,  .119, .145),
        # N
        (.024,  .024,  .117, .147), (.040,  .040,  .117, .147), (.024,  .040,  .145, .119),
        # Y
        (.049,  .056,  .147, .133), (.063,  .056,  .147, .133), (.056,  .056,  .133, .117),
    ):
        tube(m, [(x0, ly, z0), (x1, ly, z1)], .0028, INK, 4)

    # Chubby seated legs splayed around the pot + cute foot pads
    for s in (-1, 1):
        tube(m, [(s * .175, -.07, .125), (s * .285, -.27, .115)], lambda t: .108 - .012 * t, GOLD, 16)
        ball(m, (.096, .112, .092), (s * .325, -.37, .115), GOLD, (0, 0, s * -.35), n=16, k=12)
        _paw_pads(m, s * .362, -.462, .115, PAD, s=1.12, rot=(0, 0, s * -.35))

    return m


@model
def picnicbear_noodles():
    """Po (Kung Fu Panda): rotund panda in patchwork trousers & sash holding a steaming noodle bowl & chopsticks."""
    m = Model()
    W      = hexc("F5F0E4")
    B      = hexc("202026")
    PANTS  = hexc("725036")
    PATCH1 = hexc("566C44")
    PATCH2 = hexc("9D7950")
    PATCH3 = hexc("8F4432")
    SASH   = hexc("D89A34")
    SASH_R = hexc("B53428")
    GREEN  = hexc("4DB836")
    GREEN2 = hexc("246A1B")
    MOUTH  = hexc("3B1012")
    TONGUE = hexc("DF6268")
    BOWL   = hexc("F0E8D8")
    B_RED  = hexc("BA2828")
    BROTH  = hexc("E2A83B")
    NOOD   = hexc("F4D57A")
    SCALL  = hexc("48A432")
    NARUTO = hexc("F27E92")
    YOLK   = hexc("F6B624")
    WOOD   = hexc("C89958")
    PAD    = hexc("CFAF94")
    INK    = hexc("121216")

    # 10-point lathed jovial white panda torso + plush rear white tail puff
    spin(m, [
        (.200, .000), (.295, .048), (.358, .135), (.372, .225), (.360, .315),
        (.328, .410), (.285, .495), (.235, .568), (.178, .618), (.125, .650),
    ], S(1.0, .93, 1.0), W, 30)
    ball(m, (.066, .064, .060), (0, .335, .155), W, n=12, k=8)

    # Black panda upper chest & shoulder band wrapping 360°
    spin(m, [
        (.332, .445), (.292, .528), (.238, .592), (.172, .635), (.135, .652),
    ], S(1.0, .94, 1.0), B, 28)

    # Patchwork Kung Fu trousers (z = 0.00 -> 0.34) + 5 fabric patches front & back
    spin(m, [
        (.220, .000), (.318, .052), (.376, .145), (.384, .240), (.372, .315), (.356, .342),
    ], S(1.0, .94, 1.0), PANTS, 28)
    for loc_p, rot_p, sz_p, col_p in (
        ((-.155, -.330, .185), (0, 0,  .38), (.092, .018, .086), PATCH1),
        (( .165, -.322, .155), (0, 0, -.42), (.086, .018, .078), PATCH2),
        (( .000, -.362, .140), (0, 0,  .06), (.078, .018, .072), PATCH3),
        ((-.140,  .332, .180), (0, 0, -.36), (.088, .018, .080), PATCH2),
        (( .145,  .328, .160), (0, 0,  .38), (.084, .018, .076), PATCH1),
    ):
        box(m, sz_p, loc_p, col_p, rot_p, .008)

    # Thick golden-ochre waist sash + crimson trim stripes + knot + hanging tails
    ring(m, .366, .031, .330, SASH, S(1.0, .94, 1.0), 30, 8)
    ring(m, .372, .010, .348, SASH_R, S(1.0, .94, 1.0), 28, 6)
    ring(m, .372, .010, .312, SASH_R, S(1.0, .94, 1.0), 28, 6)
    ball(m, (.060, .044, .050), (0, -.372, .325), SASH, n=14, k=10)
    for s in (-1, 1):
        tube(m, [(s * .024, -.376, .310), (s * .060, -.386, .225), (s * .082, -.388, .140)],
             lambda t: .028 + .009 * t, SASH, 8)
        tube(m, [(s * .076, -.396, .165), (s * .084, -.398, .140)], .012, SASH_R, 6)

    # Expressive Po head: wide cheeks + signature 3-tuft fuzzy crown + side cheek fur tufts
    hc, hr = (0.0, -.042, .832), (.264, .234, .244)
    ball(m, hr, hc, W, n=32, k=18, shape=_cheek_shape(lower=0.16, upper=0.12))
    hy = lambda x, z, pad=0.0: _cy(hc[0], hc[1], hc[2], hr[0], hr[1], hr[2], x, z, pad, lower=0.16, upper=0.12)
    # 3-piece fuzzy white top tuft
    ball(m, (.048, .044, .064), (0.0, -.042, 1.084), W, (.16, 0, 0), n=12, k=8)
    ball(m, (.032, .030, .048), (.030, -.036, 1.070), W, (0, -.32, 0), n=10, k=6)
    ball(m, (.028, .026, .042), (-.028, -.038, 1.066), W, (0, .30, 0), n=10, k=6)

    # Large round black panda ears + subtle cheek fur tufts
    for s in (-1, 1):
        ball(m, (.084, .044, .084), (s * .198, -.010, 1.018), B, (0, s * -.22, s * .14), n=16, k=12)
        ball(m, (.046, .036, .034), (s * .268, -.055, .755), W, (0, 0, s * .25), n=10, k=6)

    # Broad white panda muzzle + sculpted cheek cushions
    mc, mr = (0.0, -.232, .772), (.128, .106, .086)
    ball(m, mr, mc, W, n=24, k=16)
    my = lambda x, z, pad=0.0: _ey(mc[0], mc[1], mc[2], mr[0], mr[1], mr[2], x, z, pad)
    for s in (-1, 1):
        ball(m, (.096, .062, .072), (s * .168, hy(s * .168, .758, -.018), .758), W, n=16, k=10)

    # Layer 1–4: Angled black eye patches -> sclera -> emerald iris -> pupil -> twin catchlights -> raised brows
    for s in (-1, 1):
        px, pz = s * .098, .864
        py = hy(px, pz, pad=0.008)
        rot_p = (0.0, s * -.28, s * .24)
        ball(m, (.070, .022, .084), (px, py, pz), B, rot_p, n=20, k=14)

        ex, ez = s * .088, .870
        ey_s = py - .018
        rot_e = (0.0, 0.0, s * .20)
        # Sclera
        ball(m, (.028, .014, .033), (ex, ey_s, ez), "white", rot_e, n=14, k=10)
        # Dark iris outer ring + vivid emerald green iris + jet-black pupil
        ball(m, (.020, .011, .024), (ex - s * .002, ey_s - .009, ez), GREEN2, rot_e, n=12, k=8)
        ball(m, (.017, .010, .021), (ex - s * .002, ey_s - .012, ez), GREEN, rot_e, n=12, k=8)
        ball(m, (.010, .008, .013), (ex - s * .002, ey_s - .017, ez), INK, rot_e, n=10, k=8)
        # Dual crisp catchlights
        ball(m, (.006, .004, .007), (ex - .007, ey_s - .024, ez + .009), "white", n=6, k=5, glow=.85)
        ball(m, (.003, .003, .003), (ex + .006, ey_s - .023, ez - .007), "white", n=5, k=4, glow=.85)

        # Joyful arched black eyebrow
        brow_xz = [(s * .048, .948), (s * .096, .964), (s * .142, .944)]
        tube(m, _arc(brow_xz, hy, pad=0.016),
             lambda t: .009 + .004 * math.sin(t * math.pi), B, 8)

    # Glossy broad panda nose + vertical philtrum + big open grin with teeth & coral tongue
    _glossy_nose(m, 0.0, .812, my, .048, .030, .032, INK, pad=0.015)
    tube(m, _arc([(0.0, .792), (0.0, .754)], my, pad=0.013), .0055, INK, 5)

    mz = .726
    my_m = my(0.0, mz, pad=0.006)
    ball(m, (.078, .024, .050), (0.0, my_m, mz), MOUTH, n=18, k=12,
         shape=lambda v: (v[0], v[1] + 0.45 * (v[0] ** 2), min(v[2], .22 + .35 * v[0] ** 2)))
    ball(m, (.048, .018, .024), (0.0, my_m - .014, mz - .022), TONGUE, n=14, k=8)
    box(m, (.084, .012, .015), (0.0, my_m - .018, mz + .018), "white", bevel=.004)
    smile_xz = [(-.088, .744), (-.046, .718), (0.0, .710), (.046, .718), (.088, .744)]
    tube(m, _arc(smile_xz, my, pad=0.015), .0072, INK, 7)

    # Seated black legs + rolled trouser cuffs + detailed panda foot pads
    for s in (-1, 1):
        tube(m, [(s * .21, -.07, .125), (s * .33, -.28, .115)], lambda t: .116 - .012 * t, B, 16)
        ring(m, .120, .022, 0, PANTS, T(s * .25, -.15, .125) @ R(math.pi / 2, "X") @ R(s * -.45, "Z"), 18, 6)
        ball(m, (.108, .122, .102), (s * .365, -.38, .115), B, (0, 0, s * -.38), n=16, k=12)
        _paw_pads(m, s * .410, -.482, .115, PAD, s=1.22, rot=(0, 0, s * -.38))

    # Left arm (+X) cradling the large steaming ramen bowl cleanly in front
    bx, by, bz = .155, -.460, .410
    tube(m, [(.285, -.03, .55), (.345, -.22, .455), (.285, -.40, .410)], lambda t: .088 - .012 * t, B, 14)
    ball(m, (.074, .072, .064), (.260, -.442, .410), B, n=14, k=10)

    # Lathed porcelain ramen bowl + crimson bands + broth + 7 noodle coils + garnishes + rising steam
    spin(m, [
        (.074, .000), (.098, .022), (.138, .072), (.160, .126),
        (.150, .134), (.138, .106),
    ], T(bx, by, bz), BOWL, 26)
    ring(m, .158, .010, bz + .124, B_RED, T(bx, by, 0), 26, 6)
    ring(m, .136, .007, bz + .072, B_RED, T(bx, by, 0), 26, 5)
    ball(m, (.138, .138, .034), (bx, by, bz + .108), BROTH, n=18, k=10)
    for k in range(7):
        ang = k / 7 * TAU
        r_n = .042 + .038 * (k % 3) * 0.5
        pts = [(bx + math.cos(ang + t * 2.5) * r_n, by + math.sin(ang + t * 2.5) * r_n,
                bz + .130 + .020 * math.sin(t * math.pi)) for t in (0, .25, .5, .75, 1.0)]
        tube(m, pts, .012, NOOD, 6)
    # Green scallions, pink narutomaki fishcake, and soft-boiled egg half
    for dx, dy in ((-.048, -.038), (.046, -.026), (.012, .052), (-.018, -.056)):
        cyl(m, .015, .010, (bx + dx, by + dy, bz + .142), SCALL, n=8, bevel=.002)
    cyl(m, .034, .014, (bx - .055, by + .025, bz + .142), "white", (.28, .20, 0), n=14, bevel=.003)
    ball(m, .014, (bx - .055, by + .020, bz + .156), NARUTO, n=8, k=6)
    ball(m, (.034, .026, .014), (bx + .056, by + .032, bz + .144), "white", (0, -.25, .4), n=12, k=8)
    ball(m, (.018, .016, .012), (bx + .056, by + .030, bz + .154), YOLK, n=10, k=6)
    # Wispy rising white steam curls
    for sx_s, sy_s, sh in ((-.038, .010, .17), (.030, -.016, .20), (.002, .038, .15)):
        pts = [(bx + sx_s + .018 * math.sin(i * 1.45), by + sy_s, bz + .178 + i * sh / 4) for i in range(5)]
        tube(m, pts, lambda t: .011 * (1.0 - .55 * t), "white", 6)

    # Right arm (-X) lifting twin bamboo chopsticks + dangling golden noodle loop
    tube(m, [(-.285, -.03, .55), (-.325, -.24, .545), (-.185, -.415, .565)], lambda t: .086 - .012 * t, B, 14)
    ball(m, (.070, .068, .064), (-.158, -.440, .570), B, n=14, k=10)
    for dy, dz in ((-.012, .008), (.012, -.008)):
        tube(m, [(-.225, -.445 + dy, .615 + dz), (bx - .012, by + dy * .6, bz + .145)], .007, WOOD, 6)
    tube(m, [(bx - .012, by, bz + .145), (bx - .052, by - .012, bz + .210), (bx - .082, by, bz + .145)], .010, NOOD, 6)

    return m
# ---------------------------------------------------------------- We Bare Bears: The Bear Stack
# All three models render simultaneously at the picnic blanket:
#   picnicbear_lunch3 = Ice Bear (bottom, z = 0.00 -> 0.62)
#   picnicbear_lunch2 = Panda    (middle, z = 0.54 -> 1.16)
#   picnicbear_lunch1 = Grizz    (top,    z = 1.08 -> 1.80)

def _wbb_torso(m, z_base, col, n=26):
    """Smooth 10-point horizontal We Bare Bears pill torso along Y (-0.25 front -> +0.26 back)."""
    zc = z_base + 0.34
    lathe(m, [
        (-.245, zc + .010, .085, .075),
        (-.215, zc + .012, .178, .155),
        (-.155, zc + .014, .232, .198),
        (-.075, zc + .010, .248, .212),
        ( .015, zc + .004, .250, .214),
        ( .105, zc + .002, .246, .210),
        ( .180, zc + .000, .225, .192),
        ( .230, zc - .004, .165, .145),
        ( .258, zc - .006, .082, .075),
    ], col, n)


def _wbb_quad_legs(m, z_base, col, pad_col, claw_col=None, wave_left=False):
    """Four sturdy Bear-Stack legs planting paws cleanly on `z_base` (with optional waving left arm)."""
    # Hind legs (+Y) straddling the bear below / blanket
    for s in (-1, 1):
        tube(m, [(s * .175, .165, z_base + .29), (s * .185, .160, z_base + .15), (s * .185, .130, z_base + .055)],
             lambda t: .082 - .010 * t, col, 14)
        ball(m, (.080, .105, .054), (s * .185, .105, z_base + .050), col, n=14, k=10)
        _paw_pads(m, s * .185, .105, z_base + .006, pad_col, s=0.82, rot=(-math.pi / 2, 0, 0))
        if claw_col:
            for dx in (-.032, 0.0, .032):
                ball(m, (.012, .022, .012), (s * .185 + dx, .005, z_base + .030), claw_col, n=6, k=5)

    # Front right leg (-X) planted cleanly
    tube(m, [(-.175, -.155, z_base + .30), (-.185, -.165, z_base + .15), (-.185, -.190, z_base + .055)],
         lambda t: .080 - .010 * t, col, 14)
    ball(m, (.078, .102, .052), (-.185, -.215, z_base + .050), col, n=14, k=10)
    _paw_pads(m, -.185, -.215, z_base + .006, pad_col, s=0.80, rot=(-math.pi / 2, 0, 0))
    if claw_col:
        for dx in (-.030, 0.0, .030):
            ball(m, (.012, .022, .012), (-.185 + dx, -.312, z_base + .030), claw_col, n=6, k=5)

    # Front left leg (+X): either planted cleanly or lifted high in a cheerful Grizz wave
    if not wave_left:
        tube(m, [(.175, -.155, z_base + .30), (.185, -.165, z_base + .15), (.185, -.190, z_base + .055)],
             lambda t: .080 - .010 * t, col, 14)
        ball(m, (.078, .102, .052), (.185, -.215, z_base + .050), col, n=14, k=10)
        _paw_pads(m, .185, -.215, z_base + .006, pad_col, s=0.80, rot=(-math.pi / 2, 0, 0))
        if claw_col:
            for dx in (-.030, 0.0, .030):
                ball(m, (.012, .022, .012), (.185 + dx, -.312, z_base + .030), claw_col, n=6, k=5)
    else:
        tube(m, [(.195, -.145, z_base + .34), (.310, -.205, z_base + .46), (.345, -.265, z_base + .60)],
             lambda t: .076 - .010 * t, col, 14)
        ball(m, (.068, .056, .068), (.352, -.278, z_base + .632), col, n=14, k=10)
        _paw_pads(m, .352, -.334, z_base + .632, pad_col, s=0.88)


@model
def picnicbear_lunch3():
    """Ice Bear (We Bare Bears — Stack Bottom): stoic white polar bear on all fours + vintage metal lunchbox."""
    m = Model()
    W     = hexc("F6F9FD")
    ICE   = hexc("DCE5F0")
    PAD   = hexc("C9D4E2")
    CLAW  = hexc("E8EEF5")
    INK   = hexc("16181F")
    LBOX  = hexc("C92830")
    LBOX2 = hexc("9A1B22")
    TEAL  = hexc("3E9AA4")

    z0 = 0.0
    _wbb_torso(m, z0, W, n=28)
    _wbb_quad_legs(m, z0, W, PAD, claw_col=CLAW, wave_left=False)
    # Cute round white polar bear tail puff at back
    ball(m, (.056, .052, .054), (0.0, .278, z0 + .355), W, n=12, k=8)

    # Sleek polar bear head facing forward (-Y)
    hc, hr = (0.0, -.235, z0 + .405), (.196, .186, .178)
    ball(m, hr, hc, W, n=30, k=18, shape=_cheek_shape(lower=0.08, upper=0.06))
    hy = lambda x, z, pad=0.0: _cy(hc[0], hc[1], hc[2], hr[0], hr[1], hr[2], x, z, pad, lower=0.08, upper=0.06)

    # Neat rounded ears with cool pale-ice inner bowls
    for s in (-1, 1):
        ball(m, (.056, .032, .056), (s * .142, -.205, z0 + .548), W, (0, s * -.16, s * .12), n=14, k=10)
        ball(m, (.032, .018, .032), (s * .142, -.228, z0 + .548), ICE, (0, s * -.16, s * .12), n=10, k=6)

    # Refined polar snout
    mc, mr = (0.0, -.372, z0 + .372), (.082, .078, .062)
    ball(m, mr, mc, W, n=22, k=14)
    my = lambda x, z, pad=0.0: _ey(mc[0], mc[1], mc[2], mr[0], mr[1], mr[2], x, z, pad)

    # Crisp black nose + specular glint
    _glossy_nose(m, 0.0, z0 + .398, my, .034, .022, .022, INK, pad=0.015)

    # Signature stoic Ice Bear deadpan eyes + heavy-lidded upper brow bars
    for s in (-1, 1):
        ex, ez = s * .066, z0 + .440
        _bead_eye(m, ex, ez, hy, .018, .014, .019, INK, s=s, yaw=0.20, pad=0.016)
        # Calm horizontal deadpan eyelid/brow line
        tube(m, _arc([(s * .044, z0 + .466), (s * .088, z0 + .466)], hy, pad=0.015), .0055, ICE, 6)

    # Composed vertical philtrum + stoic calm mouth
    tube(m, _arc([(0.0, z0 + .382), (0.0, z0 + .348)], my, pad=0.013), .0045, INK, 5)
    tube(m, _arc([(-.034, z0 + .346), (0.0, z0 + .344), (.034, z0 + .346)], my, pad=0.013), .0052, INK, 6)

    # Vintage crimson-and-chrome metal lunchbox + mini teal thermos resting neatly beside his left paw
    with m.under(T(.41, -.18, 0.0) @ R(.24, "Z")):
        box(m, (.21, .12, .12), (0, 0, .062), LBOX, bevel=.020)
        box(m, (.218, .128, .042), (0, 0, .142), LBOX2, bevel=.016)
        box(m, (.222, .132, .014), (0, 0, .122), "chrome", bevel=.004)
        box(m, (.036, .018, .032), (0, -.066, .124), "chrome", bevel=.004)
        box(m, (.018, .022, .010), (0, -.070, .122), "steel2", bevel=.002)
        box(m, (.042, .006, .028), (-.056, -.062, .064), "yellow", (0, .16, 0), .002)
        box(m, (.036, .006, .026), (.054, -.062, .058), "sky", (0, -.18, 0), .002)
        for s in (-1, 1):
            box(m, (.018, .020, .018), (s * .048, 0, .170), "chrome", bevel=.004)
        tube(m, [(-.048, 0, .172), (-.036, 0, .212), (0, 0, .220), (.036, 0, .212), (.048, 0, .172)], .010, INK, 8)
        cyl(m, .030, .138, (.148, .01, 0.0), TEAL, n=14, bevel=.007)
        cyl(m, .032, .036, (.148, .01, .136), "chrome", n=14, bevel=.007)

    return m


@model
def picnicbear_lunch2():
    """Panda (We Bare Bears — Stack Middle): blushing black-and-white panda perched cleanly on Ice Bear's back."""
    m = Model()
    W      = hexc("F6F3EB")
    B      = hexc("222228")
    INK    = hexc("121216")
    BLUSH  = hexc("F595A8")
    MOUTH  = hexc("46181E")
    TONGUE = hexc("E67484")
    PAD    = hexc("7E7A76")
    PHONE  = hexc("2A303B")
    SCR    = hexc("7EE2FF")

    z0 = 0.54  # Paws nestle 2 cm into Ice Bear's plush back (top at z = 0.56)
    _wbb_torso(m, z0, W, n=28)
    # Sleek black panda shoulder/chest saddle band wrapping 360° around front torso
    lathe(m, [
        (-.220, z0 + .352, .182, .162),
        (-.160, z0 + .354, .240, .206),
        (-.085, z0 + .350, .258, .220),
        (-.040, z0 + .346, .256, .218),
    ], B, 26)
    _wbb_quad_legs(m, z0, B, PAD, wave_left=False)
    # Cute round black tail puff
    ball(m, (.056, .052, .054), (0.0, .275, z0 + .348), B, n=12, k=8)

    # Glowing smartphone tucked cleanly beside his right front paw on Ice Bear's shoulder
    with m.under(T(-.245, -.255, z0 + .095) @ R(.32, "X") @ R(.28, "Z")):
        box(m, (.082, .016, .132), (0, 0, 0), PHONE, bevel=.008)
        box(m, (.068, .008, .112), (0, -.007, .004), SCR, bevel=.002, glow=.70)
        box(m, (.040, .005, .014), (-.008, -.011, .032), "white", bevel=.002, glow=.45)
        box(m, (.038, .005, .014), (.008, -.011, .008), BLUSH, bevel=.002, glow=.45)

    # Soft rounded white Panda head
    hc, hr = (0.0, -.235, z0 + .402), (.198, .184, .180)
    ball(m, hr, hc, W, n=30, k=18, shape=_cheek_shape(lower=0.11, upper=0.06))
    hy = lambda x, z, pad=0.0: _cy(hc[0], hc[1], hc[2], hr[0], hr[1], hr[2], x, z, pad, lower=0.11, upper=0.06)

    # Round black panda ears
    for s in (-1, 1):
        ball(m, (.058, .032, .058), (s * .146, -.205, z0 + .545), B, (0, s * -.18, s * .12), n=14, k=10)

    # Soft white muzzle
    mc, mr = (0.0, -.368, z0 + .368), (.082, .072, .062)
    ball(m, mr, mc, W, n=22, k=14)
    my = lambda x, z, pad=0.0: _ey(mc[0], mc[1], mc[2], mr[0], mr[1], mr[2], x, z, pad)

    # Layer 1–4: Angled black panda eye patches + big shiny anime eyes + twin catchlights + rosy blushes
    for s in (-1, 1):
        px, pz = s * .072, z0 + .436
        py = hy(px, pz, pad=0.008)
        ball(m, (.048, .020, .064), (px, py, pz), B, (0.0, s * -.22, s * .22), n=18, k=12)

        # Big glossy dark eye inside patch with two bright anime catchlights
        ex, ez = s * .068, z0 + .440
        ey_e = py - .016
        ball(m, (.019, .012, .022), (ex, ey_e, ez), INK, (0, 0, s * .18), n=12, k=8)
        ball(m, (.008, .006, .010), (ex - .005, ey_e - .011, ez + .007), "white", n=8, k=6, glow=.85)
        ball(m, (.004, .004, .005), (ex + .006, ey_e - .011, ez - .006), "white", n=6, k=5, glow=.85)

        # Sweet softly-angled eyebrow
        brow_xz = [(s * .042, z0 + .504), (s * .076, z0 + .512), (s * .108, z0 + .500)]
        tube(m, _arc(brow_xz, hy, pad=0.014), .0055, B, 6)

        # Signature rosy pink anime cheek blushes right under outer eye patches
        bx_c, bz_c = s * .114, z0 + .376
        ball(m, (.030, .011, .018), (bx_c, hy(bx_c, bz_c, pad=0.010), bz_c), BLUSH, (0, 0, s * .32), n=12, k=8)

    # Neat black button nose + shy happy open smile with tiny pink tongue
    _glossy_nose(m, 0.0, z0 + .394, my, .032, .022, .022, INK, pad=0.015)
    tube(m, _arc([(0.0, z0 + .376), (0.0, z0 + .352)], my, pad=0.012), .0042, INK, 5)
    mz = z0 + .342
    ball(m, (.030, .014, .020), (0.0, my(0.0, mz, pad=0.006), mz), MOUTH, n=12, k=8,
         shape=lambda v: (v[0], v[1], min(v[2], .22 + .35 * v[0] ** 2)))
    ball(m, (.018, .010, .011), (0.0, my(0.0, mz - .008, pad=0.011), mz - .008), TONGUE, n=8, k=6)
    tube(m, _arc([(-.038, z0 + .354), (0.0, z0 + .342), (.038, z0 + .354)], my, pad=0.014), .0055, INK, 6)

    return m


@model
def picnicbear_lunch1():
    """Grizz (We Bare Bears — Stack Top): enthusiastic chestnut grizzly atop Panda, waving & grinning wide."""
    m = Model()
    BRN    = hexc("86512E")
    BRN2   = hexc("653A1E")
    MUZ    = hexc("A16C45")
    PAD    = hexc("BA8A62")
    MOUTH  = hexc("481515")
    TONGUE = hexc("E3656C")
    INK    = hexc("1A110C")

    z0 = 1.08  # Paws nestle 2 cm into Panda's plush back (top at z = 1.10); ears reach z ≈ 1.79 <= 1.90
    _wbb_torso(m, z0, BRN, n=28)
    _wbb_quad_legs(m, z0, BRN, PAD, wave_left=True)
    # Cute round brown grizzly tail puff
    ball(m, (.058, .054, .056), (0.0, .275, z0 + .348), BRN, n=12, k=8)

    # Enthusiastic Grizz head leaning eagerly forward
    hc, hr = (0.0, -.230, z0 + .412), (.200, .186, .182)
    ball(m, hr, hc, BRN, n=30, k=18, shape=_cheek_shape(lower=0.10, upper=0.05))
    hy = lambda x, z, pad=0.0: _cy(hc[0], hc[1], hc[2], hr[0], hr[1], hr[2], x, z, pad, lower=0.10, upper=0.05)

    # Round brown ears with recessed darker inner bowls
    for s in (-1, 1):
        ball(m, (.058, .034, .058), (s * .148, -.200, z0 + .558), BRN, (0, s * -.18, s * .12), n=14, k=10)
        ball(m, (.034, .020, .034), (s * .148, -.224, z0 + .558), BRN2, (0, s * -.18, s * .12), n=10, k=6)

    # Warm tan rounded grizzly muzzle
    mc, mr = (0.0, -.366, z0 + .376), (.092, .080, .068)
    ball(m, mr, mc, MUZ, n=22, k=14)
    my = lambda x, z, pad=0.0: _ey(mc[0], mc[1], mc[2], mr[0], mr[1], mr[2], x, z, pad)

    # Broad glossy black nose + specular glint
    _glossy_nose(m, 0.0, z0 + .406, my, .038, .024, .025, INK, pad=0.015)

    # Friendly glossy black bead eyes + twin catchlights + cheerful raised eyebrows
    for s in (-1, 1):
        _bead_eye(m, s * .068, z0 + .454, hy, .019, .015, .022, INK, s=s, yaw=0.20, pad=0.016)
        brow_xz = [(s * .042, z0 + .496), (s * .070, z0 + .508), (s * .098, z0 + .496)]
        tube(m, _arc(brow_xz, hy, pad=0.015), .0065, BRN2, 6)

    # Big enthusiastic open Grizz grin + white upper teeth bar + plump pink tongue + cheek dimples
    mz = z0 + .342
    my_m = my(0.0, mz, pad=0.006)
    ball(m, (.058, .020, .036), (0.0, my_m, mz), MOUTH, n=16, k=10,
         shape=lambda v: (v[0], v[1] + 0.42 * (v[0] ** 2), min(v[2], .22 + .35 * v[0] ** 2)))
    ball(m, (.036, .015, .018), (0.0, my_m - .012, mz - .016), TONGUE, n=12, k=6)
    box(m, (.062, .010, .012), (0.0, my_m - .016, mz + .014), "white", bevel=.003)
    tube(m, _arc([(-.068, z0 + .358), (-.034, z0 + .338), (0.0, z0 + .332), (.034, z0 + .338), (.068, z0 + .358)],
                 my, pad=0.015), .0060, INK, 7)
    for s in (-1, 1):
        tube(m, _arc([(s * .062, z0 + .366), (s * .072, z0 + .356), (s * .074, z0 + .346)], my, pad=0.014),
             .0045, INK, 5)
    return m
def bark(name):
    """the picnic is shaded with somebody sitting on it, and each bear with the picnic around it, so neither looks like it's floating. The sunflower's head and eyes are shaded together, then parted"""
    if name in ("you_head", "flower_eye_l", "flower_eye_r"):
        m = you_head(); n = len(m.parts); left = flower_eye(-1).parts; k = len(left); m.parts += left + flower_eye(1).parts
        v, *rest = bake(m, True, slice(n) if name == "you_head" else slice(n, n + k) if name == "flower_eye_l" else slice(n + k, None))
        if name != "you_head": x, y, z = EYE_AT; v = v - np.array((-x if name == "flower_eye_l" else x, z, -y), np.float32)
        return (name, v, *rest)
    seated = name.startswith("picnicbear_")
    if name != "picnic" and not seated: return (name, *bake(MODELS[name](), name in FLOAT))
    m = MODELS["picnic"](); n = len(m.parts); bear = MODELS[name if seated else "picnicbear_strawberry"]()
    m.parts += [(v @ SEAT[:3, :3].T + SEAT[:3, 3], *rest) for v, *rest in bear.parts]; v, nn, *rest = bake(m, False, slice(n, None) if seated else slice(n))
    if seated: k = UP[:3, :3].T; back = k @ SEAT[:3, :3] @ k.T; v = ((v - k @ SEAT[:3, 3]) @ back).astype(np.float32); nn = (nn @ back).astype(np.float32)
    return (name, v, nn, *rest)
@model
def tinwoodman():
    """the woodman of the 1900 book: all tin, a square soldered over his heart, and an axe and an oil-can to hand"""
    m = Model(); T1, T2, T3 = hexc("C2CFDC"), hexc("9AAABB"), hexc("64728A"); DARK = "rack3"
    for s in (-1, 1):
        # stovepipe legs, jointed at the knee, over round-toed tin shoes
        ball(m, (.125, .21, .11), (s * .165, -.07, .02), T2, n=16, k=10, shape=lambda v: (v[0], v[1], max(0, v[2])))
        cyl(m, .078, .36, (s * .165, 0, .08), T1, r2=.088, n=14, bevel=.012); ring(m, .084, .014, .12, T2, T(s * .165, 0, 0), 16, 5)
        ball(m, .082, (s * .165, -.005, .475), T3, n=12, k=8); cyl(m, .092, .34, (s * .165, 0, .51), T1, r2=.102, n=14, bevel=.012)
        ball(m, .098, (s * .165, 0, .87), T3, n=12, k=8)
    # hips and a boiler of a body, banded top and bottom, with one seam down the side
    cyl(m, .27, .13, (0, 0, .87), T2, r2=.29, n=24, bevel=.02); cyl(m, .305, .60, (0, 0, .985), T1, r2=.285, n=28, bevel=.03)
    ring(m, .305, .017, 1.03, T2, n=28, w=6); ring(m, .288, .017, 1.545, T2, n=28, w=6)
    ball(m, (.285, .285, .10), (0, 0, 1.575), T1, n=28, k=10, shape=lambda v: (v[0], v[1], max(0, v[2])))
    # the square that was cut out for his heart and soldered back
    with m.under(R(.36, "Z") @ T(0, -.292, 1.36) @ R(-.03, "X")):
        box(m, (.17, .024, .17), (0, 0, 0), "chrome", bevel=.006)
        for x in (-1, 1):
            for z in (-1, 1): ball(m, .013, (x * .070, -.014, z * .070), T3, n=6, k=4)
    for z in (1.12, 1.23): ball(m, .021, (0, -.302, z), T3, n=10, k=6)
    # a tin bow tie on a tin collar
    cyl(m, .115, .09, (0, 0, 1.645), T2, r2=.125, n=18, bevel=.01)
    for s in (-1, 1): flat(m, [(0, -.018), (s * .125, -.062), (s * .125, .062), (0, .018)], T(0, -.165, 1.665) @ UP, T2, .035)
    ball(m, (.028, .026, .028), (0, -.178, 1.665), T3, n=8, k=6)
    # his right arm hangs easy, and his left holds the axe
    for s, el, ha in ((-1, (-.455, .0, 1.215), (-.425, -.13, .945)), (1, (.475, -.05, 1.23), (.455, -.31, 1.13))):
        sh = (s * .345, 0, 1.49); ball(m, .098, sh, T3, n=12, k=8); tube(m, [sh, el], .066, T1, 12); ball(m, .070, el, T3, n=12, k=8); tube(m, [el, ha], .060, T1, 12)
        a, b = np.array(el), np.array(ha); tube(m, [a + (b - a) * .84, a + (b - a) * 1.02], .073, T2, 12); ball(m, (.066, .066, .072), tuple(a + (b - a) * 1.12), T2, n=12, k=8)
    tube(m, [(.46, -.355, .02), (.455, -.345, .90), (.45, -.335, 1.86)], .024, "wood2", 8)
    flat(m, [(-.045, -.075), (.05, -.075), (.25, -.17), (.30, -.02), (.25, .15), (.05, .075), (-.045, .075)], T(.45, -.335, 1.72) @ UP, T2, .052); flat(m, [(.235, -.165), (.262, -.176), (.322, -.02), (.262, .156), (.235, .145), (.285, -.02)], T(.45, -.335, 1.72) @ UP, "white", .030)
    # a round tin head with a hinged jaw and a kind face
    cyl(m, .172, .33, (0, 0, 1.735), T1, r2=.178, n=26, bevel=.035); ring(m, .175, .010, 1.825, T2, n=26, w=5)
    for s in (-1, 1):
        ball(m, (.040, .020, .048), (s * .066, -.166, 1.945), "white", n=12, k=8); ball(m, (.021, .014, .027), (s * .062, -.182, 1.941), "ink", n=10, k=6); cyl(m, .042, .035, (s * .188 - .0175, 0, 1.91), T3, (0, math.pi / 2, 0), n=12, bevel=.008)
        tube(m, [(s * .030, -.176, 2.012), (s * .068, -.170, 2.024), (s * .108, -.148, 2.008)], .008, T3, 6)
    cyl(m, .030, .115, (0, -.165, 1.885), T2, (math.pi / 2, 0, 0), r2=.012, n=12, bevel=.006)
    tube(m, [(.074 * t / 5, -.178 + .020 * (t / 5) ** 2, 1.792 + .024 * (t / 5) ** 2) for t in range(-5, 6)], .008, DARK, 6)
    # a funnel for a hat
    with m.under(T(.01, .015, 2.055) @ E(.05, .09, 0)): spin(m, [(.20, .0), (.232, .0), (.236, .022), (.20, .055), (.058, .225), (.044, .245), (.034, .40), (.026, .40)], np.eye(4), T2, 26); ring(m, .232, .012, .012, T3, n=26, w=5)
    # and the oil-can, by his foot
    with m.under(T(-.47, -.26, 0) @ R(-1.15, "Z") @ S(1.25)): cyl(m, .085, .12, (0, 0, 0), "gold", r2=.078, n=16, bevel=.012); spin(m, [(.078, .12), (.026, .185), (.020, .20)], np.eye(4), "gold", 16); tube(m, [(0, 0, .19), (0, -.07, .29), (0, -.17, .36)], lambda t: .016 - .009 * t, "gold", 8); tube(m, [(0, .075, .03), (0, .145, .06), (0, .13, .13), (0, .07, .12)], .011, "wood2", 6)
    return m

# ---------------------------------------------------------------- by the yellow bricks
LI, LI2, LI3 = hexc("D69A4A"), hexc("B87832"), hexc("F0CB8C")
@model
def lion():
    """the lion of the 1900 book, on all fours; his head is lionhead, so it can turn"""
    m = Model()
    lathe(m, [(-.78, .98, .06, .08), (-.72, .98, .20, .24), (-.56, .95, .285, .335), (-.32, .91, .30, .335), (0, .89, .265, .285), (.30, .91, .265, .28), (.52, .92, .28, .29), (.68, .92, .20, .22), (.76, .92, .07, .08)], LI, 22)
    ball(m, (.20, .42, .15), (0, -.12, .70), LI3, n=16, k=10); ball(m, (.225, .20, .27), (0, -.66, .90), LI3, n=16, k=10)
    for s in (-1, 1):
        # front legs straight, back legs bent at the hock
        ball(m, (.14, .19, .25), (s * .19, -.46, .82), LI, n=14, k=10); tube(m, [(s * .195, -.48, .78), (s * .20, -.47, .42), (s * .20, -.50, .10)], lambda t: .118 - .034 * t, LI, 12)
        ball(m, (.15, .24, .27), (s * .20, .48, .80), LI, n=14, k=10); tube(m, [(s * .21, .47, .70), (s * .215, .40, .48), (s * .215, .60, .30), (s * .215, .55, .09)], lambda t: .125 - .05 * t, LI, 12)
        for y in (-.55, .49):
            ball(m, (.125, .17, .085), (s * .205, y, .07), LI, n=14, k=8, shape=lambda v: (v[0], v[1], max(-.8, v[2])))
            for x in (-.065, 0, .065): ball(m, (.040, .055, .050), (s * .205 + x, y - .135, .050), LI3, n=8, k=6)
    # a tail that ends in a tuft
    path = [(0, .74, .96), (.02, .94, .98), (.05, 1.07, .84), (.10, 1.12, .64), (.20, 1.20, .52), (.33, 1.24, .58)]; tube(m, path, lambda t: .046 - .014 * t, LI, 9)
    ball(m, (.075, .075, .115), (.37, 1.24, .62), "seed2", (0, .75, 0), n=10, k=7)
    for i in range(9): a = i / 9 * TAU; blade(m, .27, .075, LI2 if i % 2 else "seed2", T(.31, 1.235, .565) @ R(-.95, "Y") @ R(a, "Z") @ T(0, .012, 0) @ R(1.18, "X"), curl=.16, nx=2, ny=4)
    return m
@hang
def lionhead():
    """a sunflower for a mane: three rows of petals, a ring of seeds, and a lion's face in the middle"""
    m = Model()
    with m.under(T(0, .06, 0) @ R(math.pi / 2, "X")):
        head(m, .40, [(17, .40, .115, .20, "petal"), (17, .42, .115, .02, "petal2"), (17, .44, .115, -.18, "petal")], "seed", n=30)
    for i in range(46): a = i / 46 * TAU; r = .365 + .018 * (i % 2); ball(m, (.020, .018, .020), (r * math.cos(a), .06 - .144 * math.sqrt(max(0, 1 - (r / .40) ** 2)) - .012, r * math.sin(a)), "gold" if i % 2 else "seed2", n=6, k=4)
    ball(m, (.285, .235, .275), (0, -.06, -.01), LI, n=26, k=16)
    # round ears, standing up out of the petals
    for s in (-1, 1): ball(m, (.105, .060, .110), (s * .235, -.075, .245), LI, n=14, k=10); ball(m, (.064, .034, .068), (s * .235, -.120, .245), LI2, n=12, k=8)
    # a long broad muzzle, chin and nose
    ball(m, (.105, .155, .20), (0, -.205, .045), LI, n=16, k=10)
    for s in (-1, 1): ball(m, (.098, .105, .080), (s * .062, -.300, -.090), LI3, n=16, k=10)
    ball(m, (.070, .075, .055), (0, -.270, -.170), LI3, n=12, k=8)
    ball(m, (.066, .040, .046), (0, -.385, -.020), "fur3", n=12, k=8, shape=lambda v: (v[0] * (1 + .35 * v[2]), v[1], v[2])); tube(m, [(0, -.402, -.055), (0, -.402, -.095)], .008, "fur3", 6)
    for s in (-1, 1):
        # not sure about any of this: small mouth, wide eyes, brows up in the middle
        tube(m, [(0, -.402, -.095), (s * .035, -.400, -.122), (s * .075, -.392, -.122), (s * .108, -.365, -.108)], .008, "fur3", 6)
        ball(m, (.052, .028, .060), (s * .128, -.248, .075), "white", n=14, k=10); ball(m, (.031, .018, .038), (s * .120, -.270, .070), "seed", n=12, k=8); ball(m, .009, (s * .110, -.287, .086), "white", n=6, k=4)
        tube(m, [(s * .062, -.268, .178), (s * .115, -.262, .168), (s * .172, -.230, .138)], lambda t: .017 - .007 * t, "seed2", 7)
        for z in (-.075, -.100): ball(m, (.008, .008, .008), (s * .095, -.392, z), "fur3", n=5, k=4)
    return m
def pack(done, path):
    raw = open(path, "rb").read(); k = struct.unpack("<I", raw[:4])[0]; old = json.loads(raw[4:4 + k]); body = raw[4 + k:]; names = {d[0] for d in done}; out, blob = {}, bytearray()
    drop = {"mural", "plinth"}   # no longer placed
    size = lambda m: (m["n"] * 6, m["n"] * 3, m["n"] * 4, m["n"], m["t"] * (4 if m["wide"] else 2))
    for name, m in old.items():
        if name in names or name in drop: continue
        at = []
        for o, s in zip(m["at"], size(m)): blob += b"\0" * (-len(blob) % 4); at.append(len(blob)); blob += body[o:o + s]
        out[name] = {**m, "at": at}
    for name, v, n, c, f, t in done:
        s = float(np.abs(v).max()); wide = len(v) > 65535; at = []
        for a in (np.round(v / s * 32767).astype("<i2"), np.round(n * 127).astype("i1"), np.round(np.concatenate([c, f[:, :1]], 1) * 255).astype("u1"), np.round(f[:, 1:] * 255).astype("u1"), t.astype("<u4" if wide else "<u2")): blob += b"\0" * (-len(blob) % 4); at.append(len(blob)); blob += a.tobytes()
        out[name] = dict(n=len(v), t=int(t.size), s=s, wide=wide, at=at)
    blob += b"\0" * (-len(blob) % 4); h = json.dumps(out, separators=(",", ":")).encode(); h += b" " * (-len(h) % 4); open(path, "wb").write(struct.pack("<I", len(h)) + h + bytes(blob)); return len(blob)

if __name__ == "__main__":
    from multiprocessing import Pool
    want = sys.argv[1:] or list(MODELS)
    with Pool(4) as pool: done = pool.map(bark, want, 1)
    for d in done: print(f"{d[0]:12} {len(d[1]):6} verts {len(d[5]):6} tris")
    print(pack(done, "../world.bin") / 1e6, "MB")
