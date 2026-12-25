/* Puts your colours and sizes on a model as it loads, so nothing in world.bin has to be rebuilt.
   A model is a row of pieces, in the order field/make/ built them, and a new piece starts wherever the colour changes. Parts are lists of piece numbers. */
import * as T from "../lib/three.min.js";

const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
/* which piece each corner belongs to */
const pieces = g => { const c = g.attributes.tint.array, n = g.attributes.tint.count; let k = -1; return Array.from({length:n}, (_, i) => { const o = i * 4; if (!i || c[o] !== c[o - 4] || c[o + 1] !== c[o - 3] || c[o + 2] !== c[o - 2]) k++; return k; }); };
/* sizes grow from the middle of the underside of a part */
const foot = (g, of, list) => { const p = g.attributes.position, lo = [1 / 0, 1 / 0, 1 / 0], hi = lo.map(v => -v); of.forEach((k, i) => { if (list.includes(k)) [p.getX(i), p.getY(i), p.getZ(i)].forEach((v, a) => { lo[a] = Math.min(lo[a], v); hi[a] = Math.max(hi[a], v); }); }); return [(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2]; };

/* a copy of a model: colours is {part: hex}, glow is {part: 0 to 1}, sizes is {part: [width, height, depth]}, where 1 is the size it was made */
export const restyle = (geometry, {parts, colours = {}, glow = {}, blocks = {}, sizes = {}}) => {
  const g = geometry.clone(), of = pieces(geometry), tint = g.attributes.tint.array, shine = g.attributes.glow.array, at = g.attributes.position;
  for (const [part, list] of Object.entries(parts)) { const c = colours[part] && rgb(colours[part]); of.forEach((k, i) => { if (!list.includes(k)) return; if (c) tint.set(c, i * 4); if (glow[part]) shine[i] = Math.round(glow[part] * 255); }); }
  for (const [name, list] of Object.entries(blocks)) { const s = sizes[name]; if (!s || s.every(v => v === 1)) continue; const f = foot(geometry, of, list); of.forEach((k, i) => { if (list.includes(k)) at.setXYZ(i, f[0] + (at.getX(i) - f[0]) * s[0], f[1] + (at.getY(i) - f[1]) * s[1], f[2] + (at.getZ(i) - f[2]) * s[2]); }); }
  g.boundingBox = g.boundingSphere = null; return g;
};
/* somewhere to hang a separate model, like a face, so it follows the part it sits on */
export const follow = (geometry, list, size) => { const o = new T.Group(), f = foot(geometry, pieces(geometry), list); if (size.some(v => v !== 1)) { o.position.set(...f.map((v, a) => v * (1 - size[a]))); o.scale.set(...size); } return o; };
/* a post with boards on it: each board swings round the post until its tip points along `to`, [x, z] from the post. `at` is how far round it was made, and `tip` is the end it points with, 1 right or -1 left */
export const point = (geometry, boards, turned = 0) => {
  const g = geometry.clone(), of = pieces(geometry), Y = new T.Vector3(0, 1, 0), v = new T.Vector3();
  for (const {parts, at, tip, to:[x, z]} of boards) { const a = Math.atan2(-z * tip, x * tip) - at - turned; for (const k of ["position", "normal"]) { const b = g.attributes[k]; of.forEach((p, i) => { if (parts.includes(p)) { v.fromBufferAttribute(b, i).applyAxisAngle(Y, a); b.setXYZ(i, v.x, v.y, v.z); } }); } }
  return g;
};
