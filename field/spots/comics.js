/* Things to wear, a picnic, some cats, and somebody asleep on the path. Same rules as ../finds.js. The words are in copy.txt. */
import { CLIPS } from "../clips.js";

/* Who's sitting at the picnic. Each line goes with the same line of [field picnic] in copy.txt, in order, and comes out when that one is pressed.
   A list of names shows them all together. Any that aren't in world.bin yet are skipped, and whoever is there stays. How to add one is in field/make/extras.py, above picnicbear_strawberry. */
export const PICNIC_BEARS = {
  start:"picnicbear_strawberry",
  honey:"picnicbear_honey",
  noodles:"picnicbear_noodles",
  strawberry:"picnicbear_strawberry",
  stick:"picnicbear_teddy",
  lunchboxes:["picnicbear_lunch1", "picnicbear_lunch2", "picnicbear_lunch3"],
};
/* Where a bear sits when it isn't in the middle: [to the right, toward you], in metres from the middle of the seat. */
export const PICNIC_SPOTS = {picnicbear_lunch1:[-1.03, .02], picnicbear_lunch2:[-.32, -.05], picnicbear_lunch3:[.39, -.05]};

/* The pink picnic bear's colours. Change a hex and reload; nothing needs rebuilding. */
export const BEAR_PALETTES = {
  picnic:{fur:"#C73E72", soles:"#9C2756", muzzleAndBelly:"#FFE9C9", nose:"#7A153E", eyes:"#05030A"},
};
/* what those same parts are painted in world.bin: leave these alone, they're how each part is found */
const BAKED = {
  picnic:{fur:"#C73E72", soles:"#9C2756", muzzleAndBelly:"#FFE9C9", nose:"#7A153E", eyes:"#05030A"},
};
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
/* a copy of a model with one bear's colours put on it, so nothing else that shares the model changes */
const recolour = (geometry, bear) => {
  const g = geometry.clone(), tint = g.attributes.tint.array, swaps = Object.entries(BAKED[bear]).map(([part, hex]) => [rgb(hex), rgb(BEAR_PALETTES[bear][part])]);
  for (let i = 0; i < g.attributes.tint.count; i++) { const o = i * 4, hit = swaps.find(([from]) => from.every((c, k) => Math.abs(c - tint[o + k]) < 2)); hit && hit[1].forEach((c, k) => { tint[o + k] = c; }); }
  return g;
};
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ease = (dt, k) => 1 - Math.exp(-dt * k), TAU = Math.PI * 2, smooth = k => k * k * (3 - 2 * k);
const PHONES = [38.6, -21.6], STUMP = [-30.5, -26], BENCH = [18.4, 4.4], BOARD = [16.8, -10.6], FRAME = [-25, 30], ROCK = [-32, 41.5], PICNIC = [-17, -50.2], SLEEPER = [-33.5, 5.2], FLUTE = [-31.0, 3.0], LAWN = [10, -52.2], MONKEY = [5.6, -45.6], NOTE = [11.5, 4.5], BOX = [-15.4, -46.0], BARBELL = [-6.0, 28.6], SEEDS = [1.7, 16.5];
/* where crops and trees shouldn't grow */
export const CLEAR = [[...PHONES, 1.7], [STUMP[0] - .7, STUMP[1], 2.6], [...BOARD, 1.5], [...FRAME, 2.2], [FRAME[0], FRAME[1] + 2.6, 1.7], [FRAME[0], FRAME[1] - 2.6, 1.7], [...ROCK, 3.6], [ROCK[0] + 1, ROCK[1] + 4, 2.4], [...PICNIC, 3.4], [...SLEEPER, 3.2], [...FLUTE, 1.4], [-34.7, 8.0, 2.8], [-35.9, 10.1, 3.4], [LAWN[0] - 1.6, LAWN[1], 3.6], [LAWN[0] + 1.8, LAWN[1], 3], [LAWN[0] + 1, LAWN[1] + 5, 3.4], [...MONKEY, 1.4], ...[BOX, BARBELL, SEEDS].flatMap(([x, z]) => [[x, z, 1.4], [x + .9, z + 1.5, 1.5]])];

export default ({T, U, V, paint, put, many, mesh, scene, puff, api, spot, beats, wall, walls, sky}) => {
  /* every solid thing in the field: handed over, or picked up once the page has it */
  const all = () => walls || (walls = window.field && field.world.walls) || [];
  const group = (x, z, r = 0, y = 0) => { const g = new T.Group(); g.position.set(x, y, z); g.rotation.y = r; scene.add(g); return g; }, tinted = c => paint("", {uTint:{value:V(...c)}}), look = (at, name, run, r = 1.9, y = 1.6) => spot(at[0], at[1], () => api.t(`field looks/${name}`), () => { api.say(at[0], y + .7, at[1], api.t(`field looks/${name} says`), 3.4); api.play("tick"); run && run(); }, {r, y});

  /* ---------- headphones, on the tallest flower down by the web. Your song plays while they're on, wherever you are, and waits while the planet has its own ---------- */
  { const [x, z] = PHONES, s = 1.75, g = group(x, z, .5), flower = mesh("crop"), pair = mesh("headphones"); flower.scale.setScalar(s); pair.position.set(0, 1.09 * s, .10 * s); pair.rotation.x = -.42; pair.scale.setScalar(.80); g.add(flower, pair); wall([x, z, .22]); let nod = 0, asked = false;
    spot(x, z, () => api.w(api.on("headphones") ? "phones back" : "phones"), () => { const on = !api.on("headphones"); api.wear("headphones", on); if (!on) api.play("tick"); else api.there("headphones").then(song => song || !api.on("headphones") || api.clip("city") || api.play("sunflower")); if (on) { api.medal("offbeat"); puff(x, 1.9, z, 26, {speed:1.8}); } }, {r:2.1, y:3});
    beats.push((dt, me) => { const on = api.on("headphones"); if (!asked && api.live && api.loud() && Math.hypot(me.x - x, me.z - z) < CLIPS.city.near) { asked = true; api.there("headphones").then(song => song || api.cue("city")); } api.loop("headphones", !!(api.live && on && !api.waltzing)); pair.visible = !on; nod += ((on ? 1 : 0) - nod) * ease(dt, 3); const t = U.uTime.value * 5.2; flower.rotation.set(nod * .10 * Math.max(0, Math.sin(t)), 0, nod * .07 * Math.sin(t / 2)); }); }

  /* ---------- a stump, and what's stuck in it ---------- */
  { const [x, z] = STUMP; put("stump", x, z, {r:.25}); wall([x, z, .62], [x - 1.2, z - .1, .42], [x - 2.0, z + .15, .42]); const blades = put("claws", x + .02, z, {y:1.42}); blades.rotation.set(Math.PI + .10, .35, .06); blades.scale.setScalar(1.5);
    spot(x, z, () => api.w(api.on("claws") ? "claws back" : "claws"), () => { const on = !api.on("claws"); api.wear("claws", on); api.play(on ? "steel" : "clunk"); if (on) { api.medal("claws"); puff(x, 1, z, 24, {what:.4, speed:2}); } }, {r:2.3, y:2.2}); beats.push(() => { blades.visible = !api.on("claws"); }); }

  /* ---------- a bench, a cane, and what you notice with your eyes shut ---------- */
  { const [x, z] = BENCH, stick = put("cane", x + .86, z - .62, {r:.8}); stick.rotation.set(-.20, .8, .26, "YXZ"); let quiet = 0; const seen = new Set();
    spot(x, z, () => quiet > 0 ? "" : api.w("cane"), () => { quiet = 6.4; sky.dark = 6.8; seen.clear(); api.play("rain"); api.medal("listen"); }, {r:2.2, y:1.9});
    const EVERY = 1.3, FAR = 15; beats.push((dt, me) => { if (quiet <= 0) return; const t0 = 6.4 - quiet, t1 = t0 + dt; quiet -= dt;
      for (let k = Math.max(0, Math.floor((t0 - 1.6) / EVERY)); k * EVERY <= t1 && k < 5; k++) { const a = (t0 - k * EVERY) * 9.5, b = (t1 - k * EVERY) * 9.5; if (b < .4 || a > FAR) continue; const n = api.calm ? 6 : 18; for (let i = 0; i < n; i++) { const q = Math.random() * TAU; puff(me.x + Math.cos(q) * b, .15, me.z + Math.sin(q) * b, 1, {what:.2, speed:.2, up:.9, life:.45}); }
        /* the ring draws whatever it runs into */
        for (const w of all()) { const d = Math.hypot(w.x - me.x, w.z - me.z); if (d < a || d >= b || w.r < .2) continue; for (let i = 0; i < 7; i++) { const q = Math.random() * TAU; puff(w.x + Math.cos(q) * w.r, .2 + i * .28, w.z + Math.sin(q) * w.r, 1, {what:.2, speed:.12, up:.55, life:.9}); } } } }); }

  /* ---------- a silver board, standing in the bank ---------- */
  { const home = {x:BOARD[0], z:BOARD[1]}, plank = put("board", home.x, home.z, {y:1.0, mat:tinted([1.35, 1.35, 1.4])}); let was = false; const seat = spot(home.x, home.z, () => api.on("board") ? api.speed() < 1.4 ? api.w("board off") : "" : api.w("board"), () => { api.wear("board", !api.on("board")); api.play("hum"); puff(seat.x, .6, seat.z, 24, {speed:2}); }, {r:2.1, y:2.7});
    const stand = (x, z) => { seat.x = x; seat.z = z; plank.position.set(x, 1.0, z); plank.rotation.set(-1.34, -.5, 0, "YXZ"); }; stand(home.x, home.z);
    beats.push((dt, me) => { const on = api.on("board"); plank.visible = !on; if (on) { seat.x = me.x; seat.z = me.z; seat.r = .4; seat.y = 3.4; } else if (was) { if (me.swim || Math.abs(me.y) > .6) stand(home.x, home.z); else stand(me.x + .9, me.z - .7); } if (!on) { seat.r = 2.1; seat.y = 2.7; } was = on; }); }

  /* ---------- a door frame with nothing on either side ---------- */
  { const [x, z] = FRAME; put("redframe", x, z); wall([x - 1.15, z, .24], [x + 1.15, z, .24]); let side = 0, times = 0; beats.push((dt, me) => { const d = me.z - z, by = Math.abs(me.x - x) < .95; if (Math.abs(d) < .12) return; const now = Math.sign(d); if (side && now !== side && by && Math.abs(d) < 1.5 && me.air < 2) { const n = times++ % 3 + 1; api.say(x, 4.1, z, api.w(n === 3 && api.touch ? "frame 3 touch" : `frame ${n}`), 3.8); api.play("knock"); if (n === 3) api.medal("fourth"); } side = now; }); }

  /* ---------- four cats on a rock ---------- */
  { const [x, z] = ROCK, K = 1.3; put("greatrock", x, z, {s:K}); wall([x, z - .35 * K, 1.1 * K], [x - 1.15 * K, z + .25 * K, .72 * K], [x + 1.1 * K, z + .35 * K, .78 * K], [x + .1 * K, z + .95 * K, .58 * K]);
    const cats = [[0, 1.05, -.35, [.60, .61, .70], 1.7], [-1.15, .55, .25, [.24, .22, .30], 1.45], [1.1, .42, .35, [.74, .52, .38], 1.45], [.1, .26, .95, [1.02, .95, .84], 1.3]].map(([cx, cy, cz, coat, s], i) => { const g = group(x + cx * K, z + cz * K, .4 - i * .2, cy * K), face = new T.Group(); g.scale.setScalar(s); g.add(mesh("cat", tinted(coat)), face); const f = mesh("catface"); face.position.y = .60; f.position.y = -.60; face.add(f); if (i === 1) g.add(mesh("roundears")); return {g, face, yaw:.4 - i * .2, home:.4 - i * .2, wink:1 + i * 1.3}; }); let sat = 0;
    spot(x, z + 1.4, () => sat > 0 ? "" : api.w("cats"), () => { sat = 8; api.medal("gathering"); api.play("bell", 1); puff(x, 2.4, z, 40, {speed:1.6, up:.8, life:2}); }, {r:2.9, y:3.6});
    beats.push((dt, me) => { sat -= dt; const t = U.uTime.value; cats.forEach((c, i) => { const p = c.g.position, dx = me.x - p.x, dz = me.z - p.z, near = Math.hypot(dx, dz) < 8, want = near ? Math.atan2(dx, dz) : c.home + .25 * Math.sin(t * .3 + i * 2), turn = Math.atan2(Math.sin(want - c.yaw), Math.cos(want - c.yaw)); c.yaw += turn * ease(dt, sat > 0 ? 6 : 1.6 + i * .5); c.g.rotation.set(0, c.yaw, .03 * Math.sin(t * .8 + i * 1.7)); c.g.scale.y = c.g.scale.x * (1 + .012 * Math.sin(t * 2 + i)); c.wink -= dt; if (c.wink < -.16) c.wink = 2 + Math.random() * 4; c.face.scale.y = c.wink < 0 ? .12 : 1; }); }); }

  /* ---------- a blanket with something for everybody ---------- */
  { const [x, z] = PICNIC, at = (dx, dz) => [x + dx, z + dz]; put("picnic", x, z); wall([...at(-.15, -.45), .30]); const S = [1.35, 1.15, .95], loose = [[2.15, .15], [2.35, -.75], [2.85, -.15]], boxes = [1, 2, 3].map((n, i) => { const o = put("lunch" + n, ...at(...loose[i]), {s:S[i], r:.3 - i * .35}); return {o, y:0}; }); wall([...at(2.3, -.2), .55]); let stacked = 0, up = 0, bow = 0;
    /* the bears, all in one seat: a set for each line, and only the ones that have been made */
    const seat = group(...at(-.15, -.45), -.12, .04), made = {}, bear = name => { if (name in made) return made[name]; const o = mesh(name); if (!o.geometry.attributes.position) return made[name] = null; if (name === "picnicbear_strawberry") o.geometry = recolour(o.geometry, "picnic"); o.visible = false; const [right, near] = PICNIC_SPOTS[name] || [0, 0]; o.position.set(right, 0, near); seat.add(o); return made[name] = o; };
    const { start, ...turns } = PICNIC_BEARS, cast = names => [names].flat().map(bear).filter(Boolean), sets = Object.values(turns).map(cast); let here = [], sprung = 9;
    /* two more solid spots, for bears on either side; out past the fence when nobody is in them */
    const AWAY = 999, V3 = V(), spare = [0, 1, 2].map(() => ({x, z:AWAY, r:.30})); let known = false; beats.push(() => { if (!known && all().length) { known = true; all().push(...spare); } });
    const sit = set => { if (!set || !set.length || set.length === here.length && set.every((o, i) => o === here[i])) return false; here.forEach(o => { o.visible = false; }); set.forEach(o => { o.visible = true; }); here = set; spare.forEach((w, i) => { const o = set.filter(o => Math.abs(o.position.x) > .3)[i]; if (o) { seat.updateMatrixWorld(); V3.copy(o.position).applyMatrix4(seat.matrixWorld); w.x = V3.x; w.z = V3.z; } else w.z = AWAY; }); return true; };
    sit(cast(start));
    const swap = i => { if (!sit(sets[i])) return; sprung = 0; puff(seat.position.x, .55, seat.position.z, api.calm ? 10 : 30, {what:.4, speed:1.7, up:.9, life:.6}); };
    beats.push(dt => { if (sprung > 1.2) return; sprung += dt; const k = api.calm || sprung > 1.2 ? 0 : .42 * Math.exp(-sprung * 5.5) * Math.cos(sprung * 15); seat.scale.set(1 + k * .45, 1 - k, 1 + k * .45); });
    /* seven bands, each a row of short glowing pieces bent over the blanket */
    const HUES = [[.95, .06, .05], [.95, .30, .03], [.90, .62, .05], [.08, .70, .16], [.04, .42, .95], [.16, .10, .85], [.52, .10, .80]], N = 22, M = new T.Matrix4(), Q = new T.Quaternion(), P = V(), W = V(), Z = V(0, 0, 1), YAW = new T.Quaternion().setFromAxisAngle(V(0, 1, 0), .42);
    const bands = HUES.map((c, j) => { const o = many("beamblade", Array.from({length:N}, () => [x, z, 0, .001]), tinted(c), false); o.visible = false; o.frustumCulled = false; return {o, R:3.05 - j * .15}; });
    const bend = (from, to) => bands.forEach(({o, R}) => { for (let i = 0; i < N; i++) { const k = (i + .5) / N, a = Math.PI * (1 - k), on = clamp((to * (N + 3) - i) / 3) * (1 - clamp((from * (N + 3) - i) / 3)), len = Math.PI * R / N / 1.15 * 1.04; Q.setFromAxisAngle(Z, a); P.set(Math.cos(a) * R, Math.sin(a) * R, 0).sub(W.set(0, .915 * len, 0).applyQuaternion(Q)).applyQuaternion(YAW); P.x += x; P.z += z - .2; Q.premultiply(YAW); o.setMatrixAt(i, M.compose(P, Q, W.set(2.3 * on + .001, len, 2.3 * on + .001))); } o.instanceMatrix.needsUpdate = true; });
    api.talk(x, z, "field picnic", {r:2.9, y:2.3, up:2.7, each:i => { swap(i); if (!i) stacked = 0; if (i === 4) { stacked = 1; api.play("clunk"); } else api.play("bell", i); }, done:() => { bow = 7; api.play("chord"); api.medal("picnic"); puff(x, 1.2, z, 70, {speed:3, up:2, life:1.8}); }});
    beats.push(dt => { up += (stacked - up) * ease(dt, 5); boxes.forEach(({o}, i) => { const k = clamp(up * 1.5 - i * .25), [ax, az] = loose[i], y = [0, .30 * S[0], .30 * (S[0] + S[1])][i]; o.position.set(x + ax + (2.3 - ax) * k, y * k + Math.sin(k * Math.PI) * .5 * (i ? 1 : 0), z + az + (-.2 - az) * k); });
      if (bow <= 0) return; bow = Math.max(0, bow - dt); bands.forEach(({o}) => { o.visible = bow > 0; }); bend(smooth(clamp((1.4 - bow) / 1.4)), smooth(clamp((7 - bow) / 1.4))); }); }

  /* ---------- somebody very large, asleep across the path ---------- */
  { const [x, z] = SLEEPER, A = .985, S = 1.935, FACE = .61, FAR = 5.4, side = [-Math.cos(A), Math.sin(A)], front = [Math.sin(FACE), Math.cos(FACE)], right = [front[1], -front[0]], cx = x + .575, cz = z + .38, bear = mesh("snorlax"); bear.rotation.y = FACE; scene.add(bear); /* FACE is the way the camera looks from, so you always see its face */
    /* it rolls about its middle. FLOOR is how high the middle has to be, at each of 48 steps round, for the lowest part of it to just touch the ground */
    const MID = 1.055 * S, at = bear.geometry.attributes.position, FLOOR = Array.from({length:49}, (_, i) => { const c = Math.cos(i / 48 * TAU), n = Math.sin(i / 48 * TAU); let low = 0; for (let j = 0; j < at.count; j++) low = Math.min(low, at.getX(j) * S * n + (at.getY(j) * S - MID) * c); return -low; }), REST = MID - FLOOR[0], floor = k => { const i = Math.min(47, Math.floor(k * 48)); return FLOOR[i] + (FLOOR[i + 1] - FLOOR[i]) * (k * 48 - i); };
    /* body, feet and arms, as [to its left, towards you, how wide]. They move out of the way when it does */
    const solid = [[0, 0, 1.55], [-1.1, .85, .8], [1.1, .85, .8], [-1.75, .45, .5], [1.75, .45, .5]].map(([a, b, r]) => ({x:cx + right[0] * a + front[0] * b, z:cz + right[1] * a + front[1] * b, r})), home = solid.map(w => [w.x, w.z]); let known = false, moved = 0, to = 0, back = 0, snore = 1, first = true;
    put("flute", ...FLUTE, {r:.4}); wall([...FLUTE, .45]);
    spot(...FLUTE, () => to ? "" : api.w("flute"), () => { [2, 5, 4].forEach((n, i) => setTimeout(() => { api.play("key", n); puff(FLUTE[0], 1.0, FLUTE[1], 6, {speed:.8, up:1.4, life:1}); }, i * 330)); to = 1; back = 24; first = true; }, {r:2.1, y:1.7});
    beats.push((dt, me) => { if (!known && all().length) { known = true; all().push(...solid); } const t = U.uTime.value; if (to && (back -= dt) <= 0 && Math.hypot(me.x - x, me.z - z) > 9) to = 0; const was = moved; moved += clamp((to && back < 23 ? 1 : 0) - moved, -dt * .42, dt * .42); const k = smooth(moved), dx = side[0] * FAR * k, dz = side[1] * FAR * k;
      if (was < .5 && moved >= .5 && to && first) { first = false; api.play("thump", 9); puff(cx + dx, .3, cz + dz, 50, {what:.4, speed:2.6, up:1, life:1}); api.say(cx + side[0] * FAR, 5.0, cz + side[1] * FAR, api.w("flute says"), 3.6); api.medal("snore"); }
      /* once right over, on its own side. With reduced motion it only moves across */
      const a = api.calm ? 0 : k * TAU, h = REST + floor(a / TAU), b = Math.sin(t * 1.5) * (1 - Math.sin(k * Math.PI)), off = MID * Math.sin(a); bear.rotation.z = a; bear.position.set(cx + dx + right[0] * off, h - MID * Math.cos(a), cz + dz + right[1] * off); solid.forEach((w, i) => { w.x = home[i][0] + dx; w.z = home[i][1] + dz; });
      bear.scale.set(S * (1 - b * .018), S * (1 + b * .035), S * (1 + b * .022));
      if ((snore -= dt) < 0 && !(moved > 0 && moved < 1)) { snore = 2.7; puff(cx + dx + front[0] * 1.1, 3.2, cz + dz + front[1] * 1.1, 3, {what:.4, speed:.25, up:.75, life:1.8}); } }); }

  /* ---------- a front lawn, five rows deep ---------- */
  { const [x, z] = LAWN; put("lane", x, z); const mower = put("mower", x - 4.0, z, {r:Math.PI / 2}); wall([x - 4.0, z, .42]); const gold = tinted([1.05, .40, .05]), rows = [0, 3, 1, 4, 2], beds = rows.map((j, i) => { const o = put("crop", x - 2.3 + (i % 2) * .5, z + 1.6 - j * .8, {r:.3 * i, s:.01}); o.visible = false; return {o, k:0, on:false}; }), suns = Array.from({length:8}, () => { const o = put("bulb", x, z, {y:-9, s:.42, mat:gold}); o.visible = false; return {o, t:9, x:0, z:0, a:0}; }); let n = 0, next = 0, drive = 0;
    const pop = p => { for (let i = 0; i < 3; i++) { const s = suns[next++ % suns.length]; Object.assign(s, {t:-i * .28, x:p.x, z:p.z, a:i * 2.1 + .5}); } };
    spot(x - 1.2, z, () => n < 5 ? api.w("lawn") : "", () => { const b = beds[n++]; b.on = b.o.visible = true; api.play("bell", n); puff(b.o.position.x, .2, b.o.position.z, 14, {what:.4, speed:1.2, life:.6}); pop(b.o.position); if (n === 5) { drive = 9; setTimeout(() => { api.say(x, 2.6, z, api.w("lawn says"), 3.6); api.play("rumble", 1); }, 900); } }, {r:3.4, y:2.3});
    beats.push(dt => { beds.forEach(b => { if (!b.on || b.k >= 1) return; b.k = Math.min(1, b.k + dt * 2.2); b.o.scale.setScalar(Math.max(.01, 1 - (1 - b.k) ** 3 + .16 * Math.sin(b.k * Math.PI))); });
      suns.forEach(s => { if (s.t > 2.2) { s.o.visible = false; return; } s.t += dt; const t = s.t; s.o.visible = t > 0; if (t <= 0) return; s.o.position.set(s.x + Math.cos(s.a) * Math.min(t, .7) * 1.1, Math.max(.28, 1.2 + 2.6 * t - 5.2 * t * t), s.z + Math.sin(s.a) * Math.min(t, .7) * .9); s.o.scale.setScalar(.42 * clamp((2.2 - t) * 4) * clamp(t * 8)); if (t > 2.05 && t - dt <= 2.05) puff(s.o.position.x, .4, s.o.position.z, 6, {speed:1.2, up:1}); });
      if (drive > 0) { drive = Math.max(0, drive - dt); const t = 9 - drive, k = t < 4 ? smooth(clamp((t - 1) / 3)) : 1 - smooth(clamp((t - 5.5) / 3)); mower.position.x = x - 4.0 + 7.6 * k; mower.position.y = .05 * clamp(k * 8); mower.rotation.z = Math.sin(t * 40) * .012 * (drive > 0 ? 1 : 0); if (t > 1 && t < 4 && Math.random() < dt * 24) puff(mower.position.x - .5, .2, z, 2, {what:.4, speed:1.4, up:1, life:.6}); } }); }

  /* ---------- a monkey, and hats ---------- */
  { const [x, z] = MONKEY, r = .45, m = put("monkey", x, z, {r}); wall([x, z, .55]); const lid = put("tophat", x - Math.sin(r) * .03, z - Math.cos(r) * .03, {r, y:1.25, s:.62}); lid.rotation.set(-.08, r, .16); lid.visible = false;
    spot(x, z, () => lid.visible ? "" : api.w("monkey"), () => { lid.visible = true; api.play("bell", 3); puff(x, 1.7, z, 24, {speed:1.6}); api.say(x, 2.5, z, api.w("monkey says"), 3.2); }, {r:2, y:2.4}); beats.push(() => { m.rotation.z = .02 * Math.sin(U.uTime.value * 1.6); }); }

  /* ---------- four small things ---------- */
  { const o = put("notebook", ...NOTE, {r:.4, s:1.5, y:.16}); o.rotation.set(.30, .4, 0, "YXZ"); } look(NOTE, "notebook", () => puff(NOTE[0], .3, NOTE[1], 10, {what:.4, speed:1}), 1.6, 1.3);
  put("sealed", ...BOX, {r:.35, s:1.2}); wall([...BOX, .36]); look(BOX, "box", () => { sky.dark = Math.max(sky.dark, 1.4); }, 1.9, 1.7);
  put("barbell", ...BARBELL, {r:.35, s:1.1}); wall([...BARBELL, .4]); look(BARBELL, "barbell", () => api.lunge(), 1.7, 1.6);
  put("seedbag", ...SEEDS, {r:.2, s:1.15}); wall([...SEEDS, .3]); look(SEEDS, "seeds", 0, 1.7, 1.6);
};
