"""Front-clearance audit + 4-view shaded PNG renderer for extras.py models.
Run inside make/:  python3 verify_preview.py
Needs only numpy + matplotlib (standard on Mac Python)."""
import math
import numpy as np
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.collections import PolyCollection
import extras


def combine(*models):
    parts = []
    for m in models:
        parts.extend(m.parts)
    return parts


def audit_clearance(label, parts, head_z_range):
    """Print part count, bounding box, and front (-Y) depth check in the head zone."""
    all_v = np.vstack([np.asarray(p[0], float) for p in parts])
    lo, hi = all_v.min(0), all_v.max(0)

    # Identify the largest-volume part whose centroid sits inside head_z_range (the base head)
    head_idx, head_score = -1, -1.0
    front_parts = []
    for idx, p in enumerate(parts):
        v = np.asarray(p[0], float)
        c = v.mean(0)
        if head_z_range[0] <= c[2] <= head_z_range[1]:
            span = v.max(0) - v.min(0)
            vol = float(span[0] * span[1] * span[2])
            if vol > head_score:
                head_score, head_idx = vol, idx
            front_parts.append((idx, float(v[:, 1].min()), c, span))

    head_v = np.asarray(parts[head_idx][0], float)
    head_min_y = float(head_v[:, 1].min())
    proud_features = [fp for fp in front_parts if fp[0] != head_idx and fp[1] < head_min_y]
    most_front_y = min(fp[1] for fp in front_parts)

    print(f"[{label}] parts={len(parts):3d} | "
          f"X:[{lo[0]:+.2f},{hi[0]:+.2f}] Y:[{lo[1]:+.2f},{hi[1]:+.2f}] Z:[{lo[2]:+.2f},{hi[2]:+.2f}]")
    print(f"    Head base min(-Y)={head_min_y:+.4f} | Most-front feature min(-Y)={most_front_y:+.4f} "
          f"| Clearance={head_min_y - most_front_y:+.4f} ({len(proud_features)} proud facial parts)")
    assert most_front_y < head_min_y - 0.005, f"FAIL: facial features buried inside {label} head!"


def render_4view(label, parts, out_png):
    """Depth-sorted orthographic 4-view shaded render (front -Y, 3/4 front-left, side +X, back +Y)."""
    # Unpack all triangles + per-triangle shaded RGB
    tris_list, cols_list, glows_list = [], [], []
    for v, faces, col, glow, *_ in parts:
        va = np.asarray(v, float)
        rgb = np.asarray(col, float)
        for f in faces:
            for j in range(1, len(f) - 1):
                tris_list.append((va[f[0]], va[f[j]], va[f[j + 1]]))
                cols_list.append(rgb)
                glows_list.append(float(glow))

    tris = np.asarray(tris_list, float)      # (M, 3, 3)
    cols = np.asarray(cols_list, float)      # (M, 3)
    glows = np.asarray(glows_list, float)    # (M,)

    # Center & normalize framing
    pts = tris.reshape(-1, 3)
    center = (pts.min(0) + pts.max(0)) * 0.5
    radius = float(np.linalg.norm(pts.max(0) - pts.min(0))) * 0.58
    tris_c = tris - center

    # Triangle normals for Lambertian + hemisphere shading
    nors = np.cross(tris_c[:, 1] - tris_c[:, 0], tris_c[:, 2] - tris_c[:, 0])
    nlen = np.linalg.norm(nors, axis=1, keepdims=True)
    nors = np.divide(nors, np.maximum(nlen, 1e-12))

    # Camera views: (title, yaw_deg around Z, pitch_deg) where yaw=0 looks from -Y toward +Y
    views = [
        ("Front (-Y)",       0.0,  10.0),
        ("3/4 Front-Left", -38.0,  16.0),
        ("Side (+X)",      -90.0,  10.0),
        ("Back (+Y)",      180.0,  12.0),
    ]

    fig, axes = plt.subplots(1, 4, figsize=(16, 4.4), dpi=160)
    fig.patch.set_facecolor("#1E222B")
    fig.suptitle(f"{label}  ({len(parts)} parts, {len(tris)} tris)", color="#F5F7FA", fontsize=13, fontweight="bold")

    for ax, (title, yaw_d, pitch_d) in zip(axes, views):
        ya, pa = math.radians(yaw_d), math.radians(pitch_d)
        # Camera basis: right, up, forward (pointing FROM scene TO camera)
        fwd = np.array([math.sin(ya) * math.cos(pa), -math.cos(ya) * math.cos(pa), math.sin(pa)])
        right = np.array([math.cos(ya), math.sin(ya), 0.0])
        up = np.cross(fwd, right)

        # Project vertices
        px = np.einsum("ijk,k->ij", tris_c, right)
        py = np.einsum("ijk,k->ij", tris_c, up)
        pz = np.einsum("ijk,k->ij", tris_c, fwd)

        # Backface cull optional (keep two-sided for blades), painter's sort back-to-front
        depth = pz.mean(axis=1)
        order = np.argsort(depth)

        # Soft 3-point key light tied to camera so every angle reads cleanly
        light = fwd * 0.72 + right * 0.36 + up * 0.58
        light /= np.linalg.norm(light)
        ndotl = np.abs(nors @ light)
        hemi = 0.5 + 0.5 * nors[:, 2]
        shade = np.clip(0.32 + 0.56 * ndotl + 0.16 * hemi, 0.0, 1.0)
        shaded = np.clip(cols * (shade[:, None] * (1.0 - glows[:, None]) + glows[:, None]), 0.0, 1.0)

        polys = np.stack([px[order], py[order]], axis=-1)
        pc = PolyCollection(polys, facecolors=shaded[order], edgecolors="none", antialiaseds=False)
        ax.add_collection(pc)
        ax.set_xlim(-radius, radius)
        ax.set_ylim(-radius, radius)
        ax.set_aspect("equal")
        ax.set_facecolor("#272C38")
        ax.set_title(title, color="#DDE3EE", fontsize=10)
        ax.axis("off")

    plt.tight_layout()
    plt.savefig(out_png, facecolor=fig.get_facecolor())
    plt.close(fig)
    print(f"    Saved -> {out_png}")


if __name__ == "__main__":
    targets = [
        ("you_head_assembled",
         combine(extras.you_head(), extras.flower_eye_l(), extras.flower_eye_r()),
         (-0.35, 0.35)),
        ("picnicbear_honey",
         combine(extras.picnicbear_honey()),
         (0.60, 1.02)),
        ("picnicbear_noodles",
         combine(extras.picnicbear_noodles()),
         (0.66, 1.12)),
        ("picnicbear_lunch1", combine(extras.picnicbear_lunch1()), (0.50, 0.88)),
        ("picnicbear_lunch2", combine(extras.picnicbear_lunch2()), (0.50, 0.88)),
        ("picnicbear_lunch3", combine(extras.picnicbear_lunch3()), (0.50, 0.88)),
    ]
    for name, parts, z_rng in targets:
        audit_clearance(name, parts, z_rng)
        render_4view(name, parts, f"preview_{name}.png")
    print("All front-clearance audits passed!")