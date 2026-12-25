/* The place itself: what stands where, what grows, and what can be knocked over. */
import * as T from "../lib/three.min.js";
import * as C from "../lib/cannon.min.js";
import { makeFinds, CLEAR } from "./finds.js";
import { point, restyle } from "./style.js";
import { U, V, LAMPS, paint, ground, water, grass, COMMON } from "./gl.js";

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), TAU = Math.PI * 2;
let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;

/* ---------- files ---------- */
export const fetchAll = async tick => {
  const get = async (url, share, from) => { const r = await fetch(new URL(url, import.meta.url)); if (!r.ok) throw Error(url); const all = +r.headers.get("content-length") || 0; if (!r.body) return r.arrayBuffer(); const read = r.body.getReader(), got = []; let n = 0; for (;;) { const {done, value} = await read.read(); if (done) break; got.push(value); n += value.length; tick(from + share * clamp(n / (all || 1.4e6))); } const o = new Uint8Array(n); let i = 0; for (const g of got) { o.set(g, i); i += g.length; } return o.buffer; };
  const [map, bin] = await Promise.all([get("map.png", 0, 0), get("world.bin", .9, 0), window.copy ? copy.ready : 0]);
  const n = new DataView(bin).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(bin, 4, n))), models = {};
  for (const [name, m] of Object.entries(head)) { const [a, b, c, d, e] = m.at.map(x => x + 4 + n), g = new T.BufferGeometry(), p = new Int16Array(bin, a, m.n * 3), f = new Float32Array(m.n * 3); for (let i = 0; i < f.length; i++) f[i] = p[i] / 32767 * m.s;
    g.setAttribute("position", new T.BufferAttribute(f, 3)); g.setAttribute("normal", new T.BufferAttribute(new Int8Array(bin, b, m.n * 3), 3, true)); g.setAttribute("tint", new T.BufferAttribute(new Uint8Array(bin, c, m.n * 4), 4, true)); g.setAttribute("glow", new T.BufferAttribute(new Uint8Array(bin, d, m.n), 1, true));
    g.setIndex(new T.BufferAttribute(m.wide ? new Uint32Array(bin, e, m.t) : new Uint16Array(bin, e, m.t), 1)); models[name] = g; }
  const img = await createImageBitmap(new Blob([map], {type:"image/png"}), {colorSpaceConversion:"none", premultiplyAlpha:"none"}), cv = document.createElement("canvas"); cv.width = cv.height = 1024; const cx = cv.getContext("2d", {willReadFrequently:true}); cx.drawImage(img, 0, 0); const px = cx.getImageData(0, 0, 1024, 1024).data;
  const tex = new T.DataTexture(new Uint8Array(px), 1024, 1024); tex.magFilter = tex.minFilter = T.LinearFilter; tex.needsUpdate = true; U.uMap.value = tex;
  /* the plan, readable from here too: k is 0 path, 1 grass, 2 river */
  const plan = (x, z, k) => { const i = clamp(Math.floor((x / 128 + .5) * 1024), 0, 1023), j = clamp(Math.floor((z / 128 + .5) * 1024), 0, 1023); return px[(j * 1024 + i) * 4 + k] / 255; };
  tick(1); return {models, plan};
};

/* ---------- the five questions, and what stands beside each ---------- */
export const PLACES = [
  {x:-18.2, z:11.2, at:[-23, 4.6], zoom:1.32}, {x:27.0, z:10.6, at:[23, 5.6], zoom:1.34}, {x:5.2, z:-33.4, at:[0, -39], zoom:1.26}, {x:-21.6, z:-33.2, at:[-26, -37.6], zoom:1.12}, {x:24.6, z:-31.6, at:[27, -38], zoom:1.36},
];
export const BRIDGE = {x:0, z:-17, half:5.5, wide:1.12, y:z => { const t = (z + 17) / 11 + .5; return t < 0 || t > 1 ? 0 : .31 + 1.05 * Math.sin(Math.PI * t); }};
export const TOLL = 10;
/* how far you can walk: 1 is the edge. The fence stands just past it. */
export const EDGE = [58, 56], edge = (x, z) => Math.hypot(x / EDGE[0], z / EDGE[1]);

export const makeWorld = (scene, {models, plan}, coarse) => {
  const solid = paint(), walls = [], tick = [], M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), P = V(), S = V();
  const mesh = (g, mat = solid, cast = true) => { const o = new T.Mesh(typeof g === "string" ? models[g] : g, mat); o.frustumCulled = false; if (cast) o.layers.enable(1); return o; };
  /* things whose shape is moved by the shader, or that travel, are always drawn */
  const still = new Set(["cape", "flag", "bulb"]), put = (name, x, z, {r = 0, s = 1, y = 0, mat, to = scene, wall = 0} = {}) => { const o = mesh(name, mat); o.position.set(x, y, z); o.rotation.y = r; o.scale.setScalar(s); o.frustumCulled = to === scene && !still.has(name); to.add(o); if (wall) walls.push({x, z, r:wall}); return o; };
  const many = (name, list, mat = solid, cast = true) => { const o = new T.InstancedMesh(typeof name === "string" ? models[name] : name, mat, list.length); o.frustumCulled = false; if (cast) o.layers.enable(1); list.forEach(([x, z, r = 0, s = 1, y = 0], i) => o.setMatrixAt(i, M.compose(P.set(x, y, z), Q.setFromEuler(E.set(0, r, 0)), S.setScalar(s)))); scene.add(o); return o; };
  const floor = mesh(new T.PlaneGeometry(200, 200, 200, 200).rotateX(-Math.PI / 2), ground(), false); scene.add(floor);
  const river = mesh(new T.PlaneGeometry(200, 60).rotateX(-Math.PI / 2), water(), false); river.position.set(0, -.36, -15); river.renderOrder = 2; scene.add(river);
  const lawn = grass(coarse ? 16000 : 62000, coarse ? 40 : 52); scene.add(lawn);

  /* ---------- the farm ---------- */
  put("bridge", 0, -17); put("bridgesign", 0, -11.4); put("booth", 3.0, -9.3, {r:-.12, wall:.95}); put("post", 1.72, -10.3, {wall:.25});
  const toll = new T.Group(); toll.position.set(1.72, 1.0, -10.3); toll.rotation.y = Math.PI; toll.add(mesh("arm")); scene.add(toll);
  /* the boards point at the real places: the gates, the river where the path meets it, and Kansas, where the capsule came down */
  { const x = -2.6, z = 5.4, r = .35, to = (a, b) => [a - x, b - z], post = put("signpost", x, z, {r, wall:.25}); post.geometry = point(restyle(post.geometry, {parts:{words:[2, 4, 6]}, glow:{words:.55}}), [{parts:[1, 2], at:.35, tip:1, to:to(0, -25.1)}, {parts:[3, 4], at:-.35, tip:1, to:to(5, -15)}, {parts:[5, 6], at:.15, tip:-1, to:to(-30.5, 20.5)}], r); }
  put("well", 7.6, 5.2, {r:.5, wall:1.25}); put("windmill", -36, -1.5, {r:.5, wall:1.4}); put("scarecrow", 9.5, 17.6, {r:.3, wall:.3}); put("scarecrow", -12, -45.5, {r:.6, wall:.3});
  const rotor = put("rotor", -36, -1.5, {y:6.45, r:.5}); rotor.rotation.order = "YXZ"; rotor.position.x += Math.sin(.5) * .55; rotor.position.z += Math.cos(.5) * .55;
  const posts = []; const rail = (x0, z0, x1, z1) => { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.round(L / 2.15), r = -Math.atan2(z1 - z0, x1 - x0); for (let i = 0; i < n; i++) { const t = (i + .5) / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t; posts.push([x, z, r]); for (const k of [-.7, 0, .7]) walls.push({x:x + Math.cos(r) * k, z:z - Math.sin(r) * k, r:.22}); } };
  rail(-15.6, 13.4, -4.6, 13.2); rail(4.2, 13.4, 9.0, 13.6); rail(3.2, 11.2, 7.5, 12.4); rail(-7, -26.5, -15, -27.5); rail(8, -26.8, 16, -28.4); rail(32, 11.5, 35, 17); many("fence", posts);
  many("bench", [[-4.4, 9.6, 2.2], [18.4, 4.4, .8], [-5.6, -36, 1.2]]); walls.push({x:-4.4, z:9.6, r:.7}, {x:18.4, z:4.4, r:.7}, {x:-5.6, z:-36, r:.7});
  const LANTERNS = [[3.4, 3.2], [-2.9, -8.6], [-9.6, 7.9], [-15.2, 12.9], [12.6, 7.7], [2.4, 19], [-4.9, -25.4], [2.6, -22.3], [-9.6, -28.2], [-18.8, -29.2], [10, -27.4], [19.6, -29.4], [30.5, -31.6], [-31, 9.6]];
  many("lantern", LANTERNS.map(([x, z], i) => [x, z, i])); const flames = paint(); many("lamp", LANTERNS.map(([x, z], i) => [x, z, i]), flames, false); LANTERNS.forEach(([x, z]) => walls.push({x, z, r:.28}));
  const finds = makeFinds({put, many, walls, mesh, scene, puff:(...a) => puff(...a), plan});
  /* ---------- the fence round all of it: rails on land, a line of floats where the river goes under ---------- */
  { const A = EDGE[0] + .6, B = EDGE[1] + .6, at = a => [Math.cos(a) * A, Math.sin(a) * B], round = []; let all = 0, a = 0; const long = []; for (let i = 0; i < 2000; i++) { const [x0, z0] = at(i / 2000 * TAU), [x1, z1] = at((i + 1) / 2000 * TAU); long.push(all); all += Math.hypot(x1 - x0, z1 - z0); } const n = Math.round(all / 2.2);
    for (let i = 0; i < n; i++) { while (a < 1999 && long[a + 1] < i / n * all) a++; const next = (a + 1 < 2000 ? long[a + 1] : all) - long[a]; round.push(at((a + (i / n * all - long[a]) / next) / 2000 * TAU)); }
    const land = Array.from({length:10}, () => []), wet = []; round.forEach(([x0, z0], i) => { const [x1, z1] = round[(i + 1) % n], x = (x0 + x1) / 2, z = (z0 + z1) / 2, turn = -Math.atan2(z1 - z0, x1 - x0), b = plan(x, z, 2); if (b > .30) wet.push([x, z, turn, 1, -.36]); else land[Math.floor(i / n * 10)].push([x, z, turn + Math.PI, 1, -1.35 * b]); });
    [...land.map(l => ["rail", l]), ["float", wet.filter(p => p[0] > 0)], ["float", wet.filter(p => p[0] < 0)]].forEach(([name, l]) => { if (!l.length) return; const o = many(name, l); o.computeBoundingSphere(); o.frustumCulled = true; }); }
  const onFence = (x, z, room) => Math.abs(edge(x, z) - 1.0105) * 57 < room;
  const stones1 = [], stones2 = []; for (let i = 0; i < 900 && stones1.length + stones2.length < 130; i++) { const x = (rnd() - .5) * 110, z = (rnd() - .5) * 104, b = plan(x, z, 2); if ((b > .04 && b < .5) || (rnd() < .06 && plan(x, z, 1) > .5)) (rnd() < .5 ? stones1 : stones2).push([x, z, rnd() * 6, .4 + rnd() * 1.1, b > .2 ? -.35 : -.05]); }
  many("rock1", stones1); many("rock2", stones2); [...stones1, ...stones2].forEach(([x, z, , s]) => { if (s > .8) walls.push({x, z, r:s * .4}); });
  const reeds = []; for (let i = 0; i < 2600 && reeds.length < 90; i++) { const x = (rnd() - .5) * 116, z = -30 + rnd() * 26, b = plan(x, z, 2); if (b > .12 && b < .55 && Math.abs(x) > 3) reeds.push([x, z, rnd() * 6, .8 + rnd() * .6, -.3]); } many("reed", reeds, paint("LEAF"));

  /* ---------- trees: a trunk, and a few hundred leaves around each clump ---------- */
  const canopy = (A, B, seedling) => {
    const blobs = [[0, 3.1, 0, 1.25], [.85, 2.7, .1, .9], [-.75, 2.85, -.1, .95], [.1, 2.75, .8, .85], [-.1, 3.8, -.2, .8]], pos = [], nor = [], tint = [], n = coarse ? 380 : 820, q = V(), u = V(), w = V(), d = V();
    for (let i = 0; i < n; i++) { const [bx, by, bz, br] = blobs[i % 5], a = i * 2.39996 + seedling, y = 1 - 2 * ((i * .618) % 1), r = Math.sqrt(1 - y * y), k = br * (.72 + .34 * rnd()); d.set(Math.cos(a) * r, y, Math.sin(a) * r); q.copy(d).multiplyScalar(k).add(V(bx, by, bz)); u.set(rnd() - .5, rnd() - .5, rnd() - .5).normalize(); w.copy(u).cross(d).normalize(); u.copy(w).cross(d).normalize().lerp(d, .35).normalize(); const z = .15 + .10 * rnd(), t = rnd(), c = A.map((v, j) => (v + (B[j] - v) * t) / 255), ao = clamp(.45 + .35 * (k / br) + .28 * d.y);
      const pt = (e, f) => { pos.push(q.x + u.x * e * z + w.x * f * z * .62, q.y + u.y * e * z + w.y * f * z * .62, q.z + u.z * e * z + w.z * f * z * .62); nor.push(d.x, d.y * .8 + .25, d.z); tint.push(...c, ao); };
      pt(-1, 0); pt(0, -1); pt(1, 0); pt(-1, 0); pt(1, 0); pt(0, 1); }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute("normal", new T.BufferAttribute(new Float32Array(nor), 3)); g.setAttribute("tint", new T.BufferAttribute(new Float32Array(tint), 4)); g.setAttribute("glow", new T.BufferAttribute(new Float32Array(pos.length / 3), 1)); return g;
  };
  const near = [[11.8, 2.6, 1.0], [-14.2, 3.2, 1.25], [16.5, 14.6, 1.1], [-29.5, 13.2, 1.3], [30.6, 3.0, 1.2], [-7.2, -8.0, 1.0], [8.2, -8.4, 1.2], [-6.2, -25.4, 1.1], [-10.6, -35.6, 1.2], [9.8, -40.8, 1.15], [-32.6, -31, 1.25], [-19.4, -43, 1.2], [18.2, -40.6, 1.2], [36.8, -29.8, 1.15], [-30, -4.4, 1.1], [33.5, -6.6, 1.2], [-41, 8, 1.3], [40, 8, 1.2], [21, -26.6, .9], [-16, -26, .9]];
  const trees = [[], [], []]; near.forEach(([x, z, s], i) => { trees[i % 3].push([x, z, i * 1.7, s]); walls.push({x, z, r:.42 * s}); });
  /* the camera never turns, so no tree may stand between it and something you can do */
  const hides = (x, z) => finds.spots.some(s => { const a = (x - s.x) * .573 + (z - s.z) * .82, b = (x - s.x) * .82 - (z - s.z) * .573; return a > .4 && a < 7.5 && Math.abs(b) < 2.9; });
  for (let i = 0; i < 1200 && trees[0].length + trees[1].length + trees[2].length < 74; i++) { const a = rnd() * TAU, r = 45 + rnd() * 16, x = Math.cos(a) * r, z = Math.sin(a) * r * .95; if (plan(x, z, 2) < .02 && plan(x, z, 0) < .1 && !onFence(x, z, 2) && !hides(x, z) && !CLEAR.some(c => Math.hypot(c[0] - x, c[1] - z) < c[2] + 1.6)) { trees[i % 3].push([x, z, rnd() * 6, 1 + rnd() * .6]); walls.push({x, z, r:.5}); } }
  const leaf = paint("LEAF"); many("trunk", trees.flat()); [[[244, 176, 62], [232, 128, 44]], [[150, 176, 78], [98, 146, 74]], [[246, 158, 106], [232, 112, 84]]].forEach(([a, b], i) => many(canopy(a, b, i), trees[i], leaf));

  /* ---------- the planted field, in rows ---------- */
  const crowd = [], plots = [[-16.6, -3.4, 14.6, 22.6], [3.4, 17.2, 14.6, 22.4], [-62, 62, 28, 62], [31.5, 62, -2, 28], [-62, -34, 9, 28], [-62, -44, -6, 9], [-62, 62, -62, -46], [-62, -34, -46, -26], [38, 62, -46, -26], [-15, -4, -45.6, -38.5], [12, 19, -45, -36.5]];
  for (const [x0, x1, z0, z1] of plots) for (let z = z0; z < z1; z += 1.02) for (let x = x0; x < x1; x += .80) { const px = x + (rnd() - .5) * .24, pz = z + (rnd() - .5) * .22; if (Math.max(plan(px, pz, 0), plan(px + .7, pz, 0), plan(px - .7, pz, 0), plan(px, pz + .7, 0), plan(px, pz - .7, 0)) > .05 || plan(px, pz, 1) < .3 || onFence(px, pz, .75) || CLEAR.some(c => Math.hypot(c[0] - px, c[1] - pz) < c[2]) || walls.some(w => w.r > .5 && Math.hypot(w.x - px, w.z - pz) < w.r + .3)) continue; crowd.push({x:px, z:pz, r:.32 + (rnd() - .5) * .7, s:.92 + rnd() * .38, k:rnd(), bx:0, bz:0, vx:0, vz:0, still:true}); }
  const plant = (name, max) => { const g = new T.InstancedBufferGeometry(), src = models[name]; g.index = src.index; for (const k of Object.keys(src.attributes)) g.setAttribute(k, src.attributes[k]); for (const k of ["iPos", "iBend"]) { const a = new T.InstancedBufferAttribute(new Float32Array(max * 4), 4); a.setUsage(T.DynamicDrawUsage); g.setAttribute(k, a); } const o = mesh(g, paint("CROP")); scene.add(o); return {g, max, n:0}; };
  const close = plant("crop", 700), far = plant("cropfar", 3600);
  /* a stem is a spring: you push it, it swings back */
  const spring = (f, dt, you) => {
    const dx = f.x - you.x, dz = f.z - you.z, d = Math.hypot(dx, dz), hit = d < .95 ? (1 - d / .95) * clamp((1.25 - you.air) * 2) : 0;
    if (hit > .02) { const k = hit * (46 + you.speed * 11) * dt / (d || 1); f.vx += dx * k + you.vx * hit * dt * 3; f.vz += dz * k + you.vz * hit * dt * 3; if (f.still && hit > .35 && you.speed > 2) puff(f.x, 1.15, f.z, 4, {speed:1, life:.9}); f.still = false; } if (f.still) return;
    f.vx += (-85 * f.bx - 4 * f.vx) * dt; f.vz += (-85 * f.bz - 4 * f.vz) * dt; f.bx = clamp(f.bx + f.vx * dt, -.75, .75); f.bz = clamp(f.bz + f.vz * dt, -.75, .75); if (hit <= .02 && Math.abs(f.bx) + Math.abs(f.bz) + Math.abs(f.vx) * .1 + Math.abs(f.vz) * .1 < .004) { f.bx = f.bz = f.vx = f.vz = 0; f.still = true; }
  };
  const sow = (dt, you, cam, wide) => {
    const s = Math.sin(cam.yaw), c = Math.cos(cam.yaw), f = U.uFocus.value, z = cam.zoom; close.n = far.n = 0;
    for (const p of crowd) { const dx = p.x - f.x, dz = p.z - f.z, u = -(dx * s + dz * c), v = dx * c - dz * s; if (u < -11 * z || u > 46 * z || Math.abs(v) > (7.5 + (u + 11) * .28) * z * wide + 3) continue;
      if (dt && Math.abs(p.x - you.x) + Math.abs(p.z - you.z) < 14) spring(p, dt, you); const t = u < 10 && close.n < close.max ? close : far; if (t.n >= t.max) continue; const i = t.n++ * 4, A = t.g.attributes.iPos.array, B = t.g.attributes.iBend.array; A[i] = p.x; A[i + 1] = p.z; A[i + 2] = p.r; A[i + 3] = p.s; B[i] = p.bx; B[i + 1] = p.bz; B[i + 2] = p.k; }
    for (const t of [close, far]) { t.g.instanceCount = t.n; for (const k of ["iPos", "iBend"]) { const a = t.g.attributes[k]; a.clearUpdateRanges(); a.addUpdateRange(0, t.n * 4); a.needsUpdate = true; } }
  };

  /* ---------- loose bits: pollen, water, seeds on the wind ---------- */
  const dotsOf = n => { const g = new T.BufferGeometry(), p = new Float32Array(n * 3), d = new Float32Array(n * 2); for (const [k, a, s] of [["position", p, 3], ["dot", d, 2]]) { const b = new T.BufferAttribute(a, s); b.setUsage(T.DynamicDrawUsage); g.setAttribute(k, b); }
    const m = new T.Points(g, new T.ShaderMaterial({uniforms:{...U, uPx}, transparent:true, depthWrite:false, vertexShader:COMMON + `attribute vec2 dot; uniform float uPx; varying float vA, vK; void main(){ vec4 m=viewMatrix*vec4(position,1.); vA=min(1.,dot.x*4.); vK=dot.y; gl_PointSize=dot.x<=0.?0.:uPx*(vK>.5?.24:.13)/max(1.,-m.z); gl_Position=dot.x<=0.||distance(position.xz,START)>uReveal-1.?vec4(2.,2.,2.,1.):projectionMatrix*m; }`,
      fragmentShader:COMMON + `varying float vA, vK; void main(){ vec2 q=gl_PointCoord-.5; float r=length(q)*2.; if(vK>.5){ float a=atan(q.y,q.x), ray=smoothstep(.3,1.,cos(a*8.))*smoothstep(1.,.7,r)+smoothstep(.35,.1,r); gl_FragColor=vec4(mix(vec3(1.,.88,.80),vec3(1.),uDay),clamp(ray,0.,1.)*vA*.9); } else { vec3 c=vK>.3?vec3(1.,.80,.62):vK>.1?vec3(.72,.95,1.):vec3(1.25,.92,.42); gl_FragColor=vec4(c,smoothstep(1.,.35,r)*vA); } }`})); m.frustumCulled = false; m.renderOrder = 4; scene.add(m); return {p, d, send:() => { g.attributes.position.needsUpdate = g.attributes.dot.needsUpdate = true; }}; };
  const uPx = {value:1000}, N = coarse ? 400 : 1000, bits = dotsOf(N), vel = new Float32Array(N * 3), left = new Float32Array(N); let at = 0;
  /* what: 0 pollen, .2 water, .4 dust, 1 dandelion seed */
  const puff = (x, y, z, n, {what = 0, speed = 1.6, up = .6, vx = 0, vz = 0, life = 1.2} = {}) => { for (let i = 0; i < n; i++) { const k = at++ % N, a = Math.random() * TAU, u = Math.random() * 2 - 1, s = Math.sqrt(1 - u * u), v = speed * (.35 + Math.random() * .65), dx = s * Math.cos(a), dz = s * Math.sin(a), o = what === 1 ? .28 : .08; bits.p.set([x + dx * o, y + u * o, z + dz * o], k * 3); vel.set([dx * v + vx, u * v + up, dz * v + vz], k * 3); left[k] = life * (.6 + Math.random() * .8); bits.d[k * 2] = 1; bits.d[k * 2 + 1] = what; } };

  /* rain to gather, strung along the paths */
  const strings = [[[-3, 11], [-19, 12.6]], [[3, 9.6], [21, 12.6]], [[0, 11], [0, 21]], [[3, 23], [22, 21.5]], [[-3, 23], [-23, 21]], [[0, 4], [0, -7]], [[0, -13], [0, -21]], [[-3, -29.6], [-21, -32]], [[3, -29.6], [21, -32]]], drops = [];
  for (const [[x0, z0], [x1, z1]] of strings) { const n = Math.min(6, Math.round(Math.hypot(x1 - x0, z1 - z0) / 2.2)); for (let i = 0; i < n; i++) { const t = n > 1 ? i / (n - 1) : 0, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t; drops.push({x, z, y:.85 + Math.max(0, Math.sin(t * Math.PI)) * (drops.length % 3 ? .1 : 1.2) + (Math.abs(x) < 1 && z < -11 && z > -23 ? BRIDGE.y(z) : 0), on:1}); } }
  const rain = many("drop", drops.map(d => [d.x, d.z]), paint("", {uGlow:{value:.5}, uTint:{value:V(.62, .95, 1.12)}})); let got = 0, paid = false; const open = () => paid || got >= TOLL;
  /* dandelion clocks */
  const PER = coarse ? 60 : 110, clocks = [[-5.6, 6.4], [5.2, 10.8], [-12, 12.4], [14.6, 12], [-1.9, 16], [2, -7.2], [-3, -31], [14.5, -32.4], [-14.6, -33], [-20, 6], [20, 13.6], [27.6, -34.8]].map(([x, z], i) => ({x, z, y:1.0 + (i % 3) * .16, full:1, wait:0})), fluff = dotsOf(clocks.length * PER);
  clocks.forEach((c, i) => { for (let j = 0; j < PER; j++) { const u = 1 - 2 * (j + .5) / PER, s = Math.sqrt(1 - u * u), a = j * 2.39996, k = i * PER + j; fluff.p.set([c.x + s * Math.cos(a) * .27, c.y + u * .27, c.z + s * Math.sin(a) * .27], k * 3); fluff.d.set([1, 1], k * 2); } });
  { const o = new T.InstancedMesh(models.stick, paint("", {uTint:{value:V(.75, 1.15, .45)}}), clocks.length); clocks.forEach((c, i) => o.setMatrixAt(i, M.compose(P.set(c.x, 0, c.z), Q.identity(), S.set(.4, c.y / .8, .4)))); o.frustumCulled = false; scene.add(o); }

  /* ---------- the five places ---------- */
  const places = PLACES.map((p, i) => {
    const g = new T.Group(); g.position.set(p.x, 0, p.z); g.rotation.y = .5; scene.add(g); g.add(mesh("tallstem")); walls.push({x:p.x, z:p.z, r:.42});
    const top = new T.Group(); top.position.set(0, 3.28, .16); top.rotation.x = 1.12; g.add(top); top.add(mesh("tallface")); const petals = new T.InstancedMesh(models.tallpetal, solid, 36); petals.frustumCulled = false; petals.layers.enable(1); top.add(petals);
    return {...p, g, top, petals, open:.12, want:.12, tilt:0, tv:0, on:false, k:0};
  });
  const A4 = new T.Matrix4(), B4 = new T.Matrix4(), petal = p => { for (let i = 0; i < 36; i++) { const l = i < 18 ? 0 : 1, a = (i + l * .5 + .15 * Math.sin(i * 5.1)) / 18 * TAU, o = p.open; A4.makeRotationY(a); B4.makeTranslation(0, -.03 - l * .05, -.5); A4.multiply(B4); B4.makeRotationX(1.62 - o * (1.42 + l * .16) + .05 * Math.sin(i * 3.1)); A4.multiply(B4); const s = (l ? 1 : 1.08) * (.86 + .14 * o); B4.makeScale(s, s, s); p.petals.setMatrixAt(i, A4.multiply(B4)); } p.petals.instanceMatrix.needsUpdate = true; };
  places.forEach(petal);
  const levers = [[-19.8, 6.9], [19.4, 8.8], [-3.6, -34.6], [-22.4, -36.2], [28.6, -33.6]].map(([x, z]) => { put("lever", x, z, {r:.4, wall:.4}); const s = put("stick", x, z, {y:.14}); s.rotation.set(0, .4, .5, "YXZ"); return {x, z, s, a:.5}; });
  /* 1: a castle built out of servers */
  const castleGlow = {value:1}; put("castle", -23.6, 3.4, {mat:paint("", {uGlow:castleGlow}), r:.12}); [[0, 0, 2.6], [-2.2, 1.7, 1.2], [2.2, 1.7, 1.2], [-2.2, -1.7, 1.2], [2.2, -1.7, 1.2]].forEach(([x, z, r]) => walls.push({x:-23.6 + x, z:3.4 + z, r})); const flag = put("flag", -23.6, 2.95, {y:6.8, mat:paint("FLAG")});
  /* 2: one light, or many */
  put("tower", 23.2, 4.2, {r:.3, wall:1.9}); const big = {value:1}, small = {value:0}, bulb = put("bulb", 23.2, 4.2, {y:5.55, mat:paint("", {uGlow:big})}); const RING = Array.from({length:8}, (_, i) => { const a = i / 8 * TAU + .2; return [23.2 + Math.cos(a) * 5.6, 5.8 + Math.sin(a) * 5.0]; }).filter(([x, z]) => Math.hypot(x - 27, z - 10.6) > 1.6 && Math.hypot(x - 19.4, z - 8.8) > 1.2);
  many("lantern", RING.map(([x, z], i) => [x, z, i, .8])); many("lamp", RING.map(([x, z], i) => [x, z, i, .8]), paint("", {uGlow:small}), false); RING.forEach(([x, z]) => walls.push({x, z, r:.26}));
  /* 3: a scale with a company on one side and a government on the other */
  put("scalebase", 0, -39, {wall:1.5}); const beam = put("beam", 0, -39, {y:4.15}), pans = [put("pan", 0, -39), put("pan", 0, -39)], loads = [put("firm", 0, -39), put("state", 0, -39)]; let lean = .10, lv = 0;
  /* 4: a glasshouse with its shades drawn */
  put("greenhouse", -26, -38, {r:.15}); [[-1.9, -1.2], [-1.9, .4], [0, 0], [0, -1.2], [1.9, -1.2], [1.9, .4], [-1, 1], [1, 1]].forEach(([x, z]) => walls.push({x:-26 + x, z:-38 + z, r:.95})); const shades = [1, -1].map(s => { const g = new T.Group(); g.position.set(-26, 3.36, -38); g.rotation.y = .15 + (s > 0 ? 0 : Math.PI); const o = mesh("shade"); o.rotation.x = -.64; g.add(o); scene.add(g); return o; });
  const beds = [[-1.6, .1], [-1, -.5], [-.7, .3], [.7, -.4], [1.3, .2], [1.7, -.5]].map(([x, z], i) => put("crop", -26 + x, -38 - z * .9 + .2, {y:.72, s:.6 + .05 * (i % 3), r:.3 * i}));
  /* 5: a house, and what it shares a wire with */
  put("house", 22.8, -37.6, {r:.1}); [[0, 0], [-.9, .6], [.9, .6], [.9, -.5], [-.9, -.5]].forEach(([x, z]) => walls.push({x:22.8 + x, z:-37.6 + z, r:1.0})); const panes = {value:1}, hum = {value:.12}; put("window", 22.8, -37.6, {r:.1, mat:paint("", {uGlow:panes})}); put("mailbox", 20.6, -34.6, {r:.4, wall:.3}); put("center", 32.8, -38.4, {mat:paint("", {uGlow:hum})}); [-2.2, -.8, .8, 2.2].forEach(x => [-.7, .7].forEach(z => walls.push({x:32.8 + x, z:-38.4 + z, r:1.15}))); put("pole", 27.8, -39.6, {wall:.3});
  const fans = [-1.9, 0, 1.9].map(x => put("fan", 32.8 + x, -38.7, {y:3.24, s:.95})), line = [V(23.2, 3.1, -38.2), V(27.1, 4.45, -39.6), V(28.5, 4.45, -39.6), V(30.6, 3.0, -39)], wire = t => { const k = t < .5 ? 0 : 2, u = (t % .5) * 2; return P.copy(line[k]).lerp(line[k + 1], u).setY(P.y - Math.sin(u * Math.PI) * .45); };
  { const v = [], n = [], c = [], q = V(), r = V(); for (const s of [0, .5]) for (let i = 0; i < 12; i++) { q.copy(wire(s + i / 24.1)); r.copy(wire(s + (i + 1) / 24.1)); for (const [a, h] of [[q, 0], [r, 0], [r, 1], [q, 0], [r, 1], [q, 1]]) { v.push(a.x, a.y + h * .05, a.z); n.push(0, .4, 1); c.push(.16, .12, .24, 1); } } const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(new Float32Array(v), 3)); g.setAttribute("normal", new T.BufferAttribute(new Float32Array(n), 3)); g.setAttribute("tint", new T.BufferAttribute(new Float32Array(c), 4)); g.setAttribute("glow", new T.BufferAttribute(new Float32Array(v.length / 3), 1)); scene.add(mesh(g, solid, false)); }
  const sparks = Array.from({length:7}, () => { const o = put("bulb", 0, 0, {s:.22}); o.visible = false; return o; });

  /* ---------- things with weight ---------- */
  const phys = new C.World({gravity:new C.Vec3(0, -15, 0)}); phys.broadphase = new C.SAPBroadphase(phys); phys.allowSleep = true; phys.defaultContactMaterial.friction = .45; phys.defaultContactMaterial.restitution = .18;
  const LAND = 1, LOOSE = 2, STILL = 4, YOU = 8, plane = new C.Body({mass:0, shape:new C.Plane(), collisionFilterGroup:LAND}); plane.quaternion.setFromEuler(-Math.PI / 2, 0, 0); phys.addBody(plane);
  walls.forEach(w => { const b = new C.Body({mass:0, shape:new C.Cylinder(w.r, w.r, 3, 8), collisionFilterGroup:STILL, position:new C.Vec3(w.x, 1.5, w.z)}); phys.addBody(b); });
  const you = new C.Body({mass:0, type:C.Body.KINEMATIC, shape:new C.Sphere(.44), collisionFilterGroup:YOU, collisionFilterMask:LOOSE, allowSleep:false}); phys.addBody(you);
  const loose = (name, shape, mass, list, turn) => { const o = many(name, list.map(l => [l[0], l[2]])); return list.map(([x, y, z, r = 0], i) => { const b = new C.Body({mass, shape, position:new C.Vec3(x, y, z), collisionFilterGroup:LOOSE, collisionFilterMask:LAND | LOOSE | STILL | YOU, linearDamping:.12, angularDamping:.22, sleepSpeedLimit:.25, sleepTimeLimit:.5}); b.quaternion.setFromEuler(turn || 0, r, 0, "YXZ"); b.sleep(); phys.addBody(b); return {b, o, i, mass}; }); };
  const things = [
    ...loose("crate", new C.Box(new C.Vec3(.45, .45, .45)), 5, [[5.2, .46, .6, .1], [6.2, .46, .3, -.1], [5.7, 1.37, .5, .3], [-6.4, .46, -30.6, .2], [-5.4, .46, -31, 0], [-5.9, 1.37, -30.8, .4], [17.4, .46, 8.0, .5], [-30, .46, 5.6, .3], [16.6, .46, -34.4, .2]]),
    ...loose("pumpkin", new C.Sphere(.39), 2.2, [[-6.6, .36, 5.0], [-7.4, .36, 5.3], [-7.0, .36, 4.4], [-7.0, .95, 4.9], [10.4, .36, 6.2], [11.1, .36, 6.7], [3.6, .36, 20.4], [4.3, .36, 20.9], [-10.5, .36, -32.8], [-11.2, .36, -32.4], [-10.9, .9, -32.7], [12.4, .36, -28.6], [20.2, .36, -40.2], [19.5, .36, -39.6]]),
    ...loose("hay", new C.Cylinder(.62, .62, 1.05, 14), 7, [[-10.2, .62, 5.4, .5], [13.6, .62, 4.6, 1.2], [-17, .62, 16.2, .2], [15.2, .62, 26.6, .7], [-8.4, .62, -38.6, .3], [15.4, .62, -30, 1.4]], Math.PI / 2),
    ...finds.weigh((...a) => loose(...a), C),
  ];
  things.forEach(s => { s.p0 = s.b.position.clone(); s.q0 = s.b.quaternion.clone(); });
  const tidy = () => things.forEach(s => { if (s.hidden) return; s.b.position.copy(s.p0); s.b.quaternion.copy(s.q0); s.b.velocity.setZero(); s.b.angularVelocity.setZero(); s.b.sleep(); s.done = false; });
  things.forEach(t => { if (t.o.geometry === models.hay) t.fix = new T.Quaternion().setFromEuler(new T.Euler(-Math.PI / 2, 0, 0)).multiply(new T.Quaternion().setFromEuler(new T.Euler(Math.PI / 2, 0, 0))); });

  /* ---------- each frame ---------- */
  const flat = V(), spin = {v:.6};
  const lamps = [...LANTERNS.map(([x, z]) => ({x, y:1.55, z, w:() => 1.15 - .8 * U.uDay.value})), ...RING.map(([x, z]) => ({x, y:1.3, z, w:() => small.value * 1.3})), {x:23.2, y:5.5, z:5.4, w:() => big.value * 2.4}];
  const step = (dt, me, on) => {
    const t = U.uTime.value; rotor.rotation.z = -t * .9; toll.rotation.z += ((open() ? 1.25 : 0) - toll.rotation.z) * Math.min(1, dt * 3);
    /* physics, with the river holding things up */
    you.velocity.set(me.vx * 1.05, me.air > .1 ? me.vy : 0, me.vz * 1.05); you.position.set(me.x, me.y + .55, me.z);
    for (const s of things) { const p = s.b.position; if (p.y < -20) continue; const e = edge(p.x, p.z) / .985; if (e > 1) { p.x /= e; p.z /= e; s.b.velocity.x *= .2; s.b.velocity.z *= .2; } const wet = plan(p.x, p.z, 2) > .42 && !(Math.abs(p.x) < 1.4 && Math.abs(p.z + 17) < 5.5); s.b.collisionFilterMask = LOOSE | STILL | YOU | (wet ? 0 : LAND); if (wet && p.y < .1) { s.b.wakeUp(); s.b.force.y += s.mass * clamp(-.05 - p.y, 0, .8) * 60; s.b.velocity.scale(1 - Math.min(.9, dt * 2), s.b.velocity); s.b.angularVelocity.scale(1 - Math.min(.9, dt * 2), s.b.angularVelocity); s.b.velocity.x += dt * .9; if (!s.wet && p.y < -.1) { on.splash(); finds.api.medal("overboard"); puff(p.x, -.2, p.z, 26, {what:.2, speed:2.2, up:2.4, life:.8}); } } s.wet = wet && p.y < -.1; }
    if (dt) phys.step(1 / 60, dt, 3);
    for (const s of things) { if (s.b.sleepState === C.Body.SLEEPING && s.done) continue; s.done = s.b.sleepState === C.Body.SLEEPING; const p = s.b.position, q = s.b.quaternion; Q.set(q.x, q.y, q.z, q.w); if (s.fix) Q.multiply(s.fix); s.o.setMatrixAt(s.i, M.compose(P.set(p.x, p.y, p.z), Q, S.setScalar(1))); s.o.instanceMatrix.needsUpdate = true; }
    /* rain */
    drops.forEach((d, i) => { if (!d.on) return; const dx = me.x - d.x, dy = me.y + .8 - d.y, dz = me.z - d.z, r = Math.hypot(dx, dy, dz); if (on.live && r < 1.7) { const k = Math.min(1, dt * (4 + 14 * (1.7 - r))); d.x += dx * k; d.y += dy * k; d.z += dz * k; } if (on.live && r < .6) { d.on = 0; got++; puff(d.x, d.y, d.z, 10, {what:.2, speed:1.8, life:.6}); on.drop(got); rain.setMatrixAt(i, M.makeScale(0, 0, 0)); } else rain.setMatrixAt(i, M.compose(P.set(d.x, d.y + Math.sin(t * 2.2 + i) * .08, d.z), Q.setFromEuler(E.set(0, t * 1.4 + i, 0)), S.setScalar(1.05))); }); rain.instanceMatrix.needsUpdate = true;
    clocks.forEach((c, i) => { const was = c.full; if (c.full > .9 && on.live && Math.hypot(me.x - c.x, me.z - c.z) < .8 && me.air < 1) { c.full = 0; c.wait = 20; c.blown = true; if (clocks.every(q => q.blown)) finds.api.medal("wish"); puff(c.x, c.y, c.z, coarse ? 36 : 80, {what:1, speed:1.4, up:.5, vx:me.vx * .35, vz:me.vz * .35, life:6}); on.hush(); } else if (c.wait > 0) c.wait -= dt; else if (c.full < 1) c.full = Math.min(1, c.full + dt * .5); if (c.full !== was || !c.sent) { c.sent = 1; for (let j = 0; j < PER; j++) fluff.d[(i * PER + j) * 2] = c.full; fluff.send(); } });
    let live = false; for (let k = 0; k < N; k++) { if (left[k] <= 0) continue; live = true; left[k] -= dt; const w = bits.d[k * 2 + 1], s = w > .5, i = k * 3, drag = Math.exp(-dt * (s ? 1 : 2.4)); vel[i] = vel[i] * drag + (s ? .7 * dt : 0); vel[i + 1] = vel[i + 1] * drag - (s ? -.03 : w > .1 && w < .3 ? 7 : .8) * dt; vel[i + 2] *= drag; bits.p[i] += vel[i] * dt; bits.p[i + 1] += vel[i + 1] * dt; bits.p[i + 2] += vel[i + 2] * dt; bits.d[k * 2] = clamp(left[k] * (s ? .6 : 1.4)); } if (live) bits.send();
    /* the places */
    places.forEach((p, i) => { p.k += ((p.on ? 1 : 0) - p.k) * Math.min(1, dt * 3.2); const l = levers[i]; l.a += ((p.on ? -.5 : .5) - l.a) * Math.min(1, dt * 9); l.s.rotation.z = l.a; const was = p.open; p.open += (p.want - p.open) * Math.min(1, dt * 2.6); if (Math.abs(p.open - was) > .0004) petal(p); p.g.rotation.z = Math.sin(t * .9 + i) * .015; });
    const [a, b, c, d, e] = places; finds.api.live = on.live; finds.step(dt, me); const lights = 1 - U.uGloom.value; castleGlow.value = (1 - a.k * .97) * lights; flag.position.y = 6.8 - a.k * 1.2; big.value = (1 - b.k * .9) * lights; small.value = b.k * lights; flames.uniforms.uGlow.value = (1 - .45 * U.uDay.value) * lights;
    lv += (-(lean - (c.on ? -.22 : .16) - .02 * Math.sin(t * .8)) * 9 - lv * .9) * dt; lean += lv * dt; beam.rotation.z = lean; [-1, 1].forEach((s, i) => { const x = Math.cos(lean) * 3.1 * s, y = 4.15 + Math.sin(lean) * 3.1 * s, w = lv * .25; pans[i].position.set(x, y - 2.6, -39); pans[i].rotation.z = loads[i].rotation.z = -w * .4; loads[i].position.set(x, y - 2.56, -39); });
    shades.forEach(s => { s.rotation.x = -.64 + d.k * 1.95; }); beds.forEach((o, i) => { const s = (.6 + .05 * (i % 3)); o.scale.set(s, s * (.62 + .5 * d.k), s); o.rotation.z = (1 - d.k) * .55 * (i % 2 ? 1 : -1); });
    spin.v += ((e.on ? 16 : .5) - spin.v) * Math.min(1, dt * 1.2); fans.forEach(f => { f.rotation.y += spin.v * dt; }); hum.value = (.12 + e.k * .88) * lights; panes.value = lights - e.k * (.62 + .22 * Math.sin(t * 13) * Math.sin(t * 4.1)); sparks.forEach((s, i) => { s.visible = e.k > .2; if (s.visible) s.position.copy(wire(((t * .32 + i / 7) % 1) * .999)); });
    /* the nearest lanterns are the ones that light things */
    const f = U.uFocus.value; for (const l of lamps) l.d = (l.x - f.x) ** 2 + (l.z - f.z) ** 2; lamps.sort((p, q) => p.d - q.d); for (let i = 0; i < LAMPS; i++) { const l = lamps[i]; U.uLamps.value[i].set(l.x, l.y, l.z, lights * l.w() * (.92 + .08 * Math.sin(t * 9 + l.x)) * (Math.hypot(l.x, l.z - 8) < U.uReveal.value - 1 ? 1 : 0)); }
  };
  return {finds, tidy, lanterns:LANTERNS, step, sow, puff, walls, places, levers, plan, drops, things, lawn, uPx, clocks, total:drops.length, got:() => got, pay:() => { paid = true; }, open, crowd, counts:() => [close.n, far.n]};
};
