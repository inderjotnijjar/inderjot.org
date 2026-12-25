/* Two places I'm from: the bear, the library and the yellow bricks at one end, and Nowhere at the other. */
import { restyle } from "../style.js";

/* The shoes by the yellow bricks, on their stand and on your feet. Change a hex and reload; nothing needs rebuilding. */
export const SHOE_STYLE = {
  color:"#C80F2E",      /* the shoe itself */
  metallic:"#8F0920",   /* the rim and the heel */
  bow:"#D81132",        /* the bow */
  gem:"#FF5C77",        /* the knot in the bow */
  sparkle:"#FF6B81",    /* the dots of light on each shoe */
  sparkleGlow:0,        /* 0 leaves the glow as it was made; above 0 to 1 sets how much the dots light up */
};
/* which pieces of each model are which: leave these alone, they're how each part is found */
const SHOE_PARTS = {shoepair:{color:[1, 6], metallic:[2, 7], bow:[3, 8], gem:[4, 9], sparkle:[5, 10]}, shoe_f:{color:[0], metallic:[1, 6], bow:[3], gem:[4], sparkle:[5]}, shoe_b:{color:[0], metallic:[1], bow:[3], gem:[4], sparkle:[5]}};
export const shoeStyle = (geometry, name) => restyle(geometry, {parts:SHOE_PARTS[name], colours:SHOE_STYLE, glow:{sparkle:SHOE_STYLE.sparkleGlow}});

const PORCH = [-43, -28.5, .22], TOWER = [-9, -52.6], ROLL = [-4.2, -49.6], BEAR = [5.6, -26.9, -.45], LION = [4.3, -23.6, -.45, 1.15];
export const CLEAR = [[BEAR[0], BEAR[1], 2.4], [1.8, -23.8, 1.2], [LION[0], LION[1], 2], [-46, 7.5, 2.8], [PORCH[0], PORCH[1], 4], [-40.4, -24.6, 2], [TOWER[0], TOWER[1], 4.4], [-7, -48, 2], [ROLL[0], ROLL[1], 2.7], [-3.2, -46.4, 1.6], [-5, -45, 1]];

export default ({T, U, V, put, many, mesh, scene, puff, api, spot, beats, wall, paint}) => {
  const w = (k, fills) => api.w(k, fills), clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ease = (dt, k) => 1 - Math.exp(-dt * k);

  /* ---------- seven feet of bronze, and what somebody put on it ---------- */
  { const [x, z, r] = BEAR; put("bronze", x, z, {r}); wall([x, z, 1.25]); const knit = put("sweater_f", x, z, {r, y:.74}); knit.scale.set(3.5, 2.6, 3.0);
    spot(x, z, () => w(api.on("sweater") ? "sweater back" : "sweater"), () => { const on = !api.on("sweater"); api.wear("sweater", on); api.play(on ? "chord" : "tick"); if (on) api.medal("sweater"); }, {r:2.9, y:3.4}); beats.push(() => { knit.visible = !api.on("sweater"); }); }

  /* ---------- yellow bricks, from the bridge up through the gates ---------- */
  { let seed = 5; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, bricks = []; for (let row = 0; row < 25; row++) { const z = -22.75 - row * .255, wide = 1 - clamp((row - 19) / 6) * .5; for (let i = -2; i <= 2; i++) { const x = (i + (row % 2 ? .25 : -.25)) * .5; if (Math.abs(x) > .95 * wide || rnd() < (row > 20 ? .35 : .05)) continue; bricks.push([x + (rnd() - .5) * .05, z + (rnd() - .5) * .04, (rnd() - .5) * .14, .97 + rnd() * .06, rnd() * .018 - .012]); } } many("goldbrick", bricks);
    const x = 1.8, z = -23.8, pair = put("shoepair", x, z, {r:.4}); pair.geometry = shoeStyle(pair.geometry, "shoepair"); wall([x, z, .42]);
    spot(x, z, () => w(api.on("shoes") ? "shoes back" : "shoes"), () => { const on = !api.on("shoes"); api.wear("shoes", on); api.play(on ? "chord" : "tick"); if (on) { api.medal("shoes"); api.say(x, 2.5, z, w("shoes says"), 3.4); } }, {r:1.8, y:1.7}); beats.push(() => { pair.visible = !api.on("shoes"); });
    /* three clicks: hop on the spot three times and you're back in Kansas */
    let up = false, clicks = 0, since = 9; beats.push((dt, me) => { since += dt; if (since > 1.7 || me.speed > 1.2) clicks = 0; const now = me.air > .05; if (now && !up && api.live && api.on("shoes") && !api.on("cape") && !api.perched() && me.speed < 1.2) { since = 0; api.play("bell", clicks * 2); puff(me.x, .3, me.z, 10, {speed:1.4}); if (++clicks === 3) { clicks = 0; api.go(-28.6, 17.4, w("gates out")); } } up = now; }); }

  /* ---------- a lion beside the bricks, as the 1900 book has him: four legs, and no nerve at all ---------- */
  { const [x, z, r, K] = LION, c = Math.cos(r) * K, s = Math.sin(r) * K, at = (a, b) => [x + a * c + b * s, z - a * s + b * c], body = put("lion", x, z, {r, s:K}), tall = 1.27 * K, head = put("lionhead", ...at(0, .84), {y:tall, r, s:K}); head.rotation.order = "YXZ"; head.frustumCulled = false;
    wall([...at(0, .55), .55], [...at(0, -.1), .45], [...at(0, -.65), .4]); many("crop", [[5.7, -23.5, .3, 1.2], [6.0, -24.4, .7, 1.05], [3.1, -24.55, .5, 1.1]]);
    let roar = 0, shy = 0; const [hx, hz] = at(0, .84);
    api.talk(...at(0, 1.1), "field lion", {r:2, y:2.7, up:3, each:i => { if (i !== 1) return api.play("bell", 2); roar = 1; api.play("roar"); const [a, b] = at(0, 1.5); puff(a, 1.3, b, 26, {speed:2, up:.4, vx:s * 2, vz:c * 2, life:.8}); }});
    beats.push((dt, me) => { const t = U.uTime.value, d = Math.hypot(me.x - hx, me.z - hz), off = Math.atan2(me.x - hx, me.z - hz) - r, want = d < 7 ? clamp(Math.atan2(Math.sin(off), Math.cos(off)), .1, .9) : .45; if (roar > 0 && (roar -= dt * .9) <= 0) shy = 2.4; shy = Math.max(0, shy - dt); const open = roar > 0 ? Math.sin(Math.min(1, roar) * Math.PI) : 0;
      head.rotation.y += (r + want - head.rotation.y) * ease(dt, 3); head.rotation.x += ((shy > 0 ? .34 : -open * .38) - head.rotation.x) * ease(dt, 7); head.rotation.z = Math.sin(t * .8) * .03 + (roar > 0 ? Math.sin(t * 46) * .03 * open : 0); head.position.y = tall + Math.sin(t * 1.7) * .012 - (shy > 0 ? .07 : 0); body.scale.y = K * (1 + Math.sin(t * 1.7) * .008); }); }

  /* ---------- the middle of it ---------- */
  { const x = -46, z = 7.5; put("nowhere", x, z, {r:.45}); wall([x, z, .2]); spot(x, z, () => api.t("field looks/sign"), () => { api.play("tick"); api.say(x, 3.2, z, api.t("field looks/sign says"), 3.2); }, {r:2, y:2.8});
    const wind = put("twister", -60, 20, {mat:paint("", {uTint:{value:V(.62, .55, .52)}})}); wind.visible = false; let t = 30; beats.push((dt, me) => { t = (t + dt) % 70; const k = t / 26; wind.visible = k < 1 && me.x < -14; if (!wind.visible) return; const a = 2.62 + k * .95; wind.position.set(Math.cos(a) * 65 + Math.sin(t * .9) * 1.4, -.1, Math.sin(a) * 62 + Math.cos(t * .7) * 1.2); wind.rotation.set(Math.sin(t * 1.1) * .10, -t * 7, 0); const big = clamp(Math.min(k, 1 - k) * 9); wind.scale.set(1.15 * big, 5 * big, 1.15 * big); if (Math.random() < dt * 12) puff(wind.position.x + 1, .3, wind.position.z + 1, 3, {what:.4, speed:2, up:1.2, life:1}); }); }

  /* ---------- a porch ---------- */
  if (api.t("field porch/show", {}, "on").trim().toLowerCase() !== "off") { const [x, z, r] = PORCH, c = Math.cos(r), s = Math.sin(r), at = (a, b) => [x + a * c + b * s, z - a * s + b * c]; put("porch", x, z, {r}); wall(...[-1.7, -.6, .6, 1.7].flatMap(a => [[...at(a, .55), .75], [...at(a, -.5), .75]]));
    put("tophat", ...at(-1.6, 1.12), {r:r + .3, y:1.2, s:.95}); put("tanjacket", ...at(2.1, 1.27), {r, y:2.05, s:1.1});
    api.talk(...at(.9, 2.2), "field porch", {r:2.7, y:3.3, up:3.9, each:i => { api.play(["hum", "tick", "bell"][i % 3], 3); const [a, b] = at([-1.45, -1.6, 2.1][i % 3], [-.2, 1.2, 1.4][i % 3]); puff(a, 1.6, b, 10, {speed:1.2}); }, done:() => api.medal("porch")}); }

  /* ---------- a library with eighty windows and nothing better to do ---------- */
  { const [X, Z] = TOWER, COLS = 8, ROWS = 10, CW = .335, CH = .80; put("scili", X, Z); wall([X - 2, Z + .4, 1.5], [X - .7, Z + .4, 1.5], [X + .7, Z + .4, 1.5], [X + 2, Z + .4, 1.5], [X - 1.4, Z - .9, 1.4], [X + 1.4, Z - .9, 1.4]);
    const cells = []; for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) cells.push([X - 1.34 + (i + .5) * CW, Z + 1.33, 0, 1, 1.62 + (j + .5) * CH - .06]);
    const panes = many("pane", cells, paint("", {uGlow:{value:1}}), false), tint = V(0, 0, 0), light = (i, c, k = 1) => panes.setColorAt(i, tint.set(c[0] * k, c[1] * k, c[2] * k)), LOOK = [[.05, .06, .12], [1, .62, .16], [.95, .24, .18], [.24, .70, .98], [.42, .82, .36], [.66, .42, .95]], late = cells.map((_, i) => (i * 37 + 11) % 100 / 100);
    const SHAPES = [[[0, 0], [1, 0]], [[0, 0], [1, 0], [2, 0]], [[0, 0], [1, 0], [2, 0], [3, 0]], [[0, 0], [1, 0], [1, 1]], [[0, 0], [1, 0], [0, 1]]];
    let grid, piece = null, on = false, hue = 0, slide = 0, fall = 0, flash = 0, full = [], away = 0; const wipe = () => { grid = Array.from({length:ROWS}, () => Array(COLS).fill(0)); }; wipe();
    const free = (p, x, y) => p.cells.every(([a, b]) => x + a >= 0 && x + a < COLS && y + b >= 0 && (y + b >= ROWS || !grid[y + b][x + a]));
    /* the next one always fits the widest gap in the lowest row that isn't finished */
    const deal = () => { const row = grid.find(r => r.some(v => !v)) || grid[0]; let run = 0, gap = 0; row.forEach(v => { run = v ? 0 : run + 1; gap = Math.max(gap, run); }); const fit = SHAPES.filter(s => 1 + Math.max(...s.filter(c => !c[1]).map(c => c[0])) <= gap), all = fit.length ? fit : [[[0, 0]]], s = all[Math.floor(Math.random() * all.length)]; piece = {cells:s, wide:1 + Math.max(...s.map(c => c[0])), x:0, y:ROWS - 2, down:false}; slide = Math.random() * 6; hue = hue % 5 + 1; };
    /* a near miss is a hit: one or two columns over, if it would come to rest lower there */
    const rest = (p, x) => { if (x < 0 || x + p.wide > COLS) return 99; let y = p.y; while (free(p, x, y - 1)) y--; return y + p.cells.filter(([a, b]) => !b && y && !grid[y - 1][x + a]).length * .3; }, nudge = p => [0, -1, 1, -2, 2].map(d => p.x + d).reduce((best, x) => rest(p, x) < rest(p, best) - .01 ? x : best, p.x);
    const start = () => { wipe(); on = true; away = 0; deal(); };
    const lever = spot(X, Z + 3.3, () => w(on ? "tower drop" : "tower"), () => { if (!on) { start(); api.play("chord"); api.say(X, 3.9, Z + 3.3, w("tower says"), 3.4); } else if (piece && !piece.down) { piece.x = nudge(piece); piece.down = true; fall = 0; api.play("tick"); } }, {r:3, y:2.5});
    const land = () => { piece.cells.forEach(([a, b]) => { if (piece.y + b < ROWS) grid[piece.y + b][piece.x + a] = hue; }); const top = piece.y >= ROWS - 3; piece = null; api.play("clunk"); full = grid.map((r, j) => r.every(Boolean) ? j : -1).filter(j => j >= 0); if (full.length) { flash = .7; api.play("chord"); puff(X, 1.9 + full[0] * CH, Z + 1.7, 50, {speed:3}); api.medal("tower"); } else if (top) { api.say(X, 3.9, Z + 3.3, w("tower full"), 3); start(); } else deal(); };
    beats.push((dt, me) => { const near = Math.hypot(me.x - X, me.z - Z - 3.3); if (near > 34) return; lever.y = on ? -1.5 : 2.5;
      if (on) { if (near < 5.5) { away = 0; api.look(1.35, 4.2); } else if ((away += dt) > 1.5) { on = false; piece = null; }
        if (flash > 0 && (flash -= dt) <= 0) { grid = grid.filter((_, j) => !full.includes(j)); while (grid.length < ROWS) grid.push(Array(COLS).fill(0)); full = []; deal(); }
        if (piece && !piece.down) { slide += dt * 3.6; const room = COLS - piece.wide, k = Math.floor(slide) % Math.max(1, room * 2); piece.x = k <= room ? k : room * 2 - k; }
        else if (piece) { fall += dt; while (piece && fall > .05) { fall -= .05; if (free(piece, piece.x, piece.y - 1)) piece.y--; else land(); } } }
      const dark = clamp(1 - U.uDay.value * .75 + U.uGloom.value * .5), here = new Map(); if (piece) piece.cells.forEach(([a, b]) => here.set((piece.y + b) * COLS + piece.x + a, 1));
      cells.forEach((_, i) => { const j = Math.floor(i / COLS); let c, k = 1; if (on) { const v = here.has(i) ? hue : grid[j][i % COLS]; c = LOOK[v]; if (full.includes(j)) { c = [1, 1, .9]; k = .5 + .5 * Math.cos(flash * 26); } } else { const lit = late[i] < .12 + dark * .42; c = lit ? LOOK[1] : LOOK[0]; k = lit ? .35 + dark * .6 : 1; } light(i, c, k); }); panes.instanceColor.needsUpdate = true; }); cells.forEach((_, i) => light(i, LOOK[0])); }

  /* ---------- class is in session ---------- */
  { const [X, Z] = ROLL, R = .5, S = 1.5, at = (x, z) => [X + (x * Math.cos(R) + z * Math.sin(R)) * S, Z + (-x * Math.sin(R) + z * Math.cos(R)) * S]; put("attendance", X, Z, {r:R, s:S}); wall([...at(-.75, 0), .5], [...at(0, 0), .5], [...at(.75, 0), .5], [...at(-.1, 1.45), .5]);
    const desk = at(1.0, 1.35); api.talk(...desk, "field attendance", {r:2.6, y:.2, up:5.1, each:() => api.play("tick")});
    beats.push((dt, me) => { if (Math.hypot(me.x - desk[0], me.z - desk[1]) < 2.6 && me.speed < 1) api.look(.74, 1.7); }); }
};
