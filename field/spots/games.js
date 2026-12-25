/* Things to play: a mine and what guards it, something under the sand, a square tree, a long way down, a drain, and tall grass. */
import { restyle } from "../style.js";

/* the pipes you go down: any hex colour works. Both ends share it */
export const PIPE_STYLE = {
  pipe: "#5E9A3C",
  rim: "#74AE45",
  band: "#3F7A35",
  bolts: "#3F7A35",
};
const PIPE_PARTS = {pipe:[0], rim:[1], bolts:[3], band:[4]};

const PIT = [49, 15, 4.7], MINE = [50.6, 16.7], SPINY = [51.4, 12.4], DRUM = [46.5, 12.1], TREE = [47, 5], TOWER = [16, 31.5], CART = [16, 36.3], PIPES = [[24, 32], [-46, -21.5]], GRASS = [9, 45, 2.1], SNORLAX = [4.8, 44.8];
/* a little more room on the side you look from, so no tree stands in the way */
const front = ([x, z], r) => [[x, z, r], [x + 1.5, z + 2.1, r], [x + 3, z + 4.2, .9]];
export const CLEAR = [[PIT[0], PIT[1], 5.2], ...front(TREE, 2.7), [...TOWER, 2.2], [16, 35.4, 2.6], ...PIPES.flatMap(p => front(p, 1.9)), ...front(GRASS, 2.7), [...SNORLAX, 2.3], [12.2, 42.9, 1.1], [13.6, 41.9, 1]];

export default ({T, U, V, paint, put, many, mesh, scene, puff, api, spot, beats, wall}) => {
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ease = (dt, k) => 1 - Math.exp(-dt * k), TAU = Math.PI * 2, w = (k, f) => api.w(k, f), far = (me, [x, z]) => Math.hypot(me.x - x, me.z - z);

  /* ---------- ten of them, and fifteen seconds ---------- */
  put("mine", ...MINE); wall([...MINE, 1.1]); const gems = Array.from({length:16}, () => { const o = put("gem", ...MINE, {y:-2, s:1.7}); o.visible = false; return {o, on:0, x:0, z:0, y:0, vx:0, vy:0, vz:0, t:0}; }); let held = 0, next = 0, count = 0, tell = 0, lost = 0, angle = 0;
  const throwGem = (x, y, z, vx, vy, vz) => { const g = gems.find(q => !q.on); if (!g) return; Object.assign(g, {on:1, x, y, z, vx, vy, vz, t:0}); g.o.visible = true; };
  const drop = me => { for (let i = 0; i < Math.min(held, 6); i++) { const a = Math.random() * TAU; throwGem(me.x, 1, me.z, Math.cos(a) * 2.6, 4 + Math.random() * 1.5, Math.sin(a) * 2.6); } held = Math.max(0, held - 6); count = tell = 0; lost = 1.8; };
  beats.push((dt, me) => {
    const near = far(me, PIT), t = U.uTime.value; if (near > 24 && !held && !gems.some(g => g.on)) return;
    next -= dt; if (next < 0 && near < 13 && held < 10 && gems.filter(g => g.on).length < 9) { next = 1.1; angle += 2.4; const r = 1.5 + Math.random() * .9; throwGem(MINE[0], .5, MINE[1], Math.cos(angle) * r, 6.2, Math.sin(angle) * r); puff(MINE[0], .6, MINE[1], 7, {speed:1.6, up:1.8, life:.6}); }
    for (const g of gems) { if (!g.on) continue; g.t += dt; if (g.y > .45 || g.vy > 0) { g.vy -= 13 * dt; g.x += g.vx * dt; g.z += g.vz * dt; g.y = Math.max(.45, g.y + g.vy * dt); if (g.y <= .45) g.vy = 0; } g.o.position.set(g.x, g.y + (g.vy ? 0 : Math.sin(t * 3 + g.x * 5) * .07), g.z); g.o.rotation.y = t * 2 + g.z;
      if (api.live && g.t > .7 && held < 10 && Math.hypot(me.x - g.x, me.z - g.z) < .95 && Math.abs(me.y - g.y + .5) < 1.6) { g.on = 0; g.o.visible = false; held++; lost = 0; tell = 1.6; puff(g.x, g.y, g.z, 10, {speed:1.8, life:.5}); api.play("bell", held - 1); if (held === 10) { count = 15; api.play("chord"); } } else if (g.t > 40 || (near > 24)) { g.on = 0; g.o.visible = false; } }
    if (held && near > 17) { held = count = tell = 0; lost = 1.8; }
    if (count > 0) { const was = Math.ceil(count); count -= dt; const now = Math.ceil(count); if (now !== was && now < 6 && now > 0) api.play("bell", 5 - now); if (count <= 0) { count = held = 0; api.medal("gems"); api.play("chord"); puff(me.x, me.y + 1.4, me.z, 70, {speed:3.4, up:2}); gems.forEach(g => { g.on = 0; g.o.visible = false; }); next = 6; } else api.say(me.x, me.y + 2.7, me.z, w("gems count", {n:now}), .25); }
    else if ((lost -= dt) > 0) api.say(me.x, me.y + 2.7, me.z, w("gems lost"), .25); else if ((tell -= dt) > 0) api.say(me.x, me.y + 2.7, me.z, w("gems", {n:held}), .25);
  });
  /* what stands guard: it only looks mean */
  const spiny = put("cactus", ...SPINY, {r:-.3}), spikes = many("needle", Array.from({length:10}, () => [SPINY[0], SPINY[1], 0, .001, -5]), paint("", {uTint:{value:V(1.5, 2.2, 1.6)}})); let burst = 2, fly = -1, sore = 0; const M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), P = V(), S = V(), wob = {x:0, v:0};
  beats.push((dt, me) => {
    const d = far(me, SPINY); sore -= dt; wob.v += (-150 * wob.x - 7 * wob.v) * dt; wob.x += wob.v * dt; spiny.scale.set(1 - wob.x * .4, 1 + wob.x, 1 - wob.x * .4);
    if (d < 1.12 && me.y < 2 && sore <= 0 && api.live) { sore = .7; wob.v = 3; const k = d || 1; api.shove((me.x - SPINY[0]) / k * 9, (me.z - SPINY[1]) / k * 9); api.hop(); api.play("thump", 6); burst = 0; if (held) drop(me); }
    burst -= dt; if (burst < 0 && d < 9 && fly < 0) { burst = held ? 2.2 : 4; fly = 0; wob.v = 2.4; }
    if (fly >= 0) { fly += dt; const done = fly > .8; for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + .3, r = .5 + fly * 5.4; spikes.setMatrixAt(i, M.compose(P.set(SPINY[0] + Math.sin(a) * r, 1.15 + fly * 1.1 - fly * fly * 3, SPINY[1] + Math.cos(a) * r), Q.setFromEuler(E.set(1.45 + fly * .9, a, 0, "YXZ")), S.setScalar(done ? .001 : 1))); } spikes.instanceMatrix.needsUpdate = true; if (done) fly = -1; }
  });

  /* ---------- something under the sand ---------- */
  put("thumper", ...DRUM); wall([...DRUM, .45]); const drum = put("plunger", ...DRUM, {y:1.15}), worm = put("mound", 0, 0, {y:-2}); worm.visible = false; let beat = -1, struck = 0; const FROM = [48.6, 19.2], heading = Math.atan2(DRUM[0] - FROM[0], DRUM[1] - FROM[1]);
  spot(...DRUM, () => beat < 0 ? w("thumper") : "", () => { beat = struck = 0; api.play("clunk"); api.say(DRUM[0], 2.7, DRUM[1], w("thumper says"), 3); }, {r:1.9, y:2.2});
  beats.push((dt, me) => {
    if (beat < 0) return; const was = beat; beat += dt; const HIT = 6.6, going = beat < HIT;
    if (going && Math.floor(was / .72) !== Math.floor(beat / .72)) { api.play("thump", 7); puff(DRUM[0], .12, DRUM[1], 9, {what:.4, speed:1.8, up:.4, life:.6}); } drum.position.y = 1.15 + (going ? Math.max(0, 1 - (beat % .72) * 3) * -.16 + (beat % .72) * .2 : 0);
    /* it comes up as it gets close, and goes back down underneath you */
    const u = clamp((beat - 3.4) / (HIT - 3.4)), up = beat < 3.4 ? -1.1 : going ? -.95 + .82 * Math.min(1, u * 2.2) : -.13 + .5 * Math.max(0, 1 - Math.abs(beat - HIT - .15) * 4) - Math.max(0, beat - HIT - .3) * 1.6; worm.visible = beat > 3.4 && up > -1; worm.position.set(FROM[0] + (DRUM[0] - FROM[0]) * u * 1.0, up, FROM[1] + (DRUM[1] - FROM[1]) * u); worm.rotation.set(Math.sin(beat * 7) * .05, heading, 0);
    if (worm.visible) { api.play("rumble", dt); if (Math.random() < dt * 34) puff(worm.position.x + (Math.random() - .5) * 2, .2, worm.position.z + (Math.random() - .5) * 2.6, 3, {what:.4, speed:1.4, up:1, life:.8}); }
    if (beat >= HIT && !struck) { struck = 1; api.play("thump", 10); puff(DRUM[0], .4, DRUM[1], 110, {what:.4, speed:4.4, up:3, life:1.4}); if (far(me, PIT) < PIT[2] && me.air < 1 && api.live) api.bounce(12.5); }
    if (beat > HIT + 1.6) { beat = -1; worm.visible = false; api.medal("rhythm"); }
  });

  /* ---------- a tree with corners ---------- */
  const tree = put("squaretree", ...TREE), cubes = Array.from({length:3}, (_, i) => { const a = -.15 + i * .85, o = put("cube", ...TREE, {y:1.4, s:1.4}); o.visible = false; return {o, x:TREE[0] + Math.sin(a) * 2.7, z:TREE[1] + Math.cos(a) * 2.7}; }); wall([...TREE, .6]); let punch = 0, loose = -1, shake = 0;
  spot(...TREE, () => loose < 0 ? w("cube") : "", () => { api.lunge(); api.play("thump", 6); shake = 1; puff(TREE[0] + .3, 1.2, TREE[1] + .5, 14, {what:.4, speed:2, up:.6, life:.6}); if (++punch === 4) { punch = 0; loose = 0; api.play("chord"); api.medal("cube"); api.say(TREE[0], 2.9, TREE[1] + 1.4, w("cube says"), 3.4); } }, {r:1.7, y:2.5});
  beats.push(dt => { shake = Math.max(0, shake - dt * 3); tree.rotation.z = Math.sin(shake * 22) * .02 * shake; if (loose < 0) return; loose += dt; const t = U.uTime.value; cubes.forEach((c, i) => { const u = clamp(loose / .7 - i * .15), k = u * (2 - u); c.o.visible = loose < 16; c.o.position.set(TREE[0] + (c.x - TREE[0]) * k, .45 + Math.sin(u * Math.PI) * 1.4 + (1 - u) * .9 + (u === 1 ? Math.sin(t * 2.6 + i) * .09 : 0), TREE[1] + (c.z - TREE[1]) * k); c.o.rotation.y = t * 1.6 + i; }); if (loose > 16) loose = -1; });

  /* ---------- up, and then not ---------- */
  put("lookout", ...TOWER); wall([TOWER[0] - .8, TOWER[1] - .8, .42], [TOWER[0] + .8, TOWER[1] - .8, .42], [TOWER[0] - .8, TOWER[1] + .8, .42], [TOWER[0] + .8, TOWER[1] + .8, .42], [...TOWER, .7]); put("haycart", ...CART); let inHay = 0; wall([...CART, {valueOf:() => falling || inHay ? -.36 : 1.1}]); /* solid, unless you come from above */
  const bird = new T.Group(), wings = [-1, 1].map(s => { const g = new T.Group(), o = mesh("wing"); o.scale.x = s; g.position.set(s * .09, .03, .06); g.add(o); bird.add(g); return {g, s}; }); bird.add(mesh("falcon")); bird.scale.setScalar(1.5); scene.add(bird); const SIT = V(TOWER[0] - .35, 8.62, TOWER[1] - .85), at = SIT.clone(), to = V(); let aloft = 0, fold = 1, falling = 0, up = false, nudge = 0;
  spot(TOWER[0], TOWER[1] + 1.2, () => up || falling ? "" : w("climb"), () => { api.go(TOWER[0], TOWER[1] + 2.9); up = "wait"; }, {r:1.7, y:3});
  beats.push((dt, me) => {
    const t = U.uTime.value, over = Math.hypot(me.x - TOWER[0], me.z - TOWER[1] - 2.9);
    if (up === "wait" && over < .1 && me.air < .1) { up = true; aloft = 16; api.perch(7.78); api.say(TOWER[0], 10.6, TOWER[1] + 2.9, w("climb says"), 4); } else if (up === true && !api.perched()) { up = false; falling = 1; }
    if (up === true) api.look(1.75, 6.2);
    /* wherever you step off, the hay is where you end up */
    if (falling) { api.look(1.6, me.air * .7); const h = me.air - 1.1, v = me.vy, s = Math.max(.12, (v + Math.sqrt(Math.max(0, v * v + 34 * Math.max(0, h)))) / 17); nudge -= dt; const ex = me.x + me.vx * s - CART[0], ez = me.z + me.vz * s - CART[1]; if (nudge < 0 && s > .15 && Math.hypot(ex, ez) > .4) { nudge = .16; api.shove((CART[0] - me.x) / s, (CART[1] - me.z) / s); } aloft = Math.max(aloft, 5);
      if (me.air < 1.35 && far(me, CART) < 1.6) { falling = 0; inHay = 1; api.perch(1.12, ...CART); api.play("thump", 5); puff(CART[0], 1.5, CART[1], 80, {what:.4, speed:3.4, up:2.6, life:1.5}); api.medal("stoop"); } else if (me.air < .02) falling = 0; }
    if (inHay && !api.perched() && far(me, CART) > 1.45) inHay = 0;
    /* the bird leaves when you arrive, and is faster than you on the way down */
    aloft -= dt; const flying = aloft > 0 && (up === true || aloft < 15); if (flying) { if (falling) to.set(me.x + 1.6, me.y + .9, me.z - .8); else { const a = t * .9; to.set(TOWER[0] + Math.cos(a) * 5.5, 9.3 + Math.sin(t * .7) * .7, TOWER[1] + 2.2 + Math.sin(a) * 4.6); } } else to.copy(SIT);
    const px = at.x, py = at.y, pz = at.z; at.lerp(to, ease(dt, falling ? 9 : 2.2)); const vx = at.x - px, vz = at.z - pz, go = Math.hypot(vx, vz) / Math.max(dt, .001), air = at.distanceTo(SIT) > .12; bird.position.copy(at); fold += ((air ? falling ? .75 : 0 : 1) - fold) * ease(dt, 7); if (go > .6) { let a = Math.atan2(vx, vz) - bird.rotation.y; a = Math.atan2(Math.sin(a), Math.cos(a)); bird.rotation.y += a * ease(dt, 7); } else if (!air) { let a = .5 - bird.rotation.y; a = Math.atan2(Math.sin(a), Math.cos(a)); bird.rotation.y += a * ease(dt, 4); }
    bird.rotation.order = "YXZ"; bird.rotation.x = clamp((py - at.y) / Math.max(dt, .001) * .12, -.6, 1.2); wings.forEach(({g, s}) => { g.rotation.set(0, s * 1.32 * fold, s * (Math.sin(t * 7) * .38 * (1 - fold) - .22 * fold)); });
  });

  /* ---------- down one, up the other ---------- */
  PIPES.forEach(([x, z], i) => { const o = put("pipe", x, z, {r:i}); o.geometry = restyle(o.geometry, {parts:PIPE_PARTS, colours:PIPE_STYLE}); wall([x, z, .8]); spot(x, z, () => w("pipe"), () => { const [a, b] = PIPES[1 - i]; api.play("clunk"); puff(x, 1.3, z, 24, {what:.4, speed:1.6, up:1.4}); api.go(a, b + 1.5, w("pipe says")); out = 1 - i; }, {r:1.9, y:2.3}); }); let out = -1;
  beats.push((dt, me) => { if (out < 0) return; const [a, b] = PIPES[out]; if (Math.hypot(me.x - a, me.z - b - 1.5) < .3) { out = -1; api.hop(); api.play("bell", 6); puff(a, 1.3, b, 24, {what:.4, speed:1.6, up:1.6}); api.medal("shortcut"); } });

  /* ---------- tall grass ---------- */
  const [gx, gz, gr] = GRASS, blades = Array.from({length:96}, (_, i) => { const r = Math.sqrt((i + .5) / 96) * gr, a = i * 2.39996; return {x:gx + Math.cos(a) * r, z:gz + Math.sin(a) * r, r:i * 1.7, s:1.05 + (i * 7 % 5) * .09, a:0, b:0}; }), lawn = many("tallgrass", blades.map(b => [b.x, b.z, b.r, b.s]), paint("LEAF"));
  const tail = put("tail", gx, gz, {y:-2, s:1.45}), shade = put("shadow", gx, gz, {y:-2, s:1.5}); tail.visible = shade.visible = false; let walked = 0, need = 2.2, found = 0, stir = null, swish = -1, dart = -1, px = 0, pz = 0; const course = {x:0, z:0, a:0};
  beats.push((dt, me) => {
    const d = Math.hypot(me.x - gx, me.z - gz); if (d > 16 && swish < 0 && dart < 0) { px = me.x; pz = me.z; return; } const t = U.uTime.value, inside = d < gr && me.air < .6 && api.live; if (inside) walked += Math.min(.5, Math.hypot(me.x - px, me.z - pz)); px = me.x; pz = me.z;
    if (stir && (stir.t -= dt) <= 0) stir = null;
    if (inside && walked > need && swish < 0 && dart < 0 && !stir) { walked = 0; need = 1.8 + Math.random() * 2; const a = Math.random() * TAU; api.play("tick");
      if (found === 0) { found = 1; stir = {x:gx + Math.cos(a) * 1.1, z:gz + Math.sin(a) * 1.1, t:1.6}; api.say(stir.x, 2.2, stir.z, w("grass 1"), 2.4); }
      else if (found === 1) { found = 2; swish = 0; const k = d || 1; course.a = Math.atan2((gx - me.x) / k, (gz - me.z) / k) + .4; course.x = me.x + Math.sin(course.a) * .9; course.z = me.z + Math.cos(course.a) * .9; }
      else { found = 0; dart = 0; course.a = Math.atan2(16.4 - me.x, 39.6 - me.z); /* out through the gap and over the path, where you can see it go */ course.x = me.x; course.z = me.z; api.play("off"); } }
    if (swish >= 0) { swish += dt; const u = swish / 3.4, x = course.x + Math.sin(course.a) * u * 3.2, z = course.z + Math.cos(course.a) * u * 3.2; tail.visible = true; tail.position.set(x, -1.9 + 2.25 * Math.sin(Math.PI * clamp(u) ** .7), z); tail.rotation.set(0, course.a + Math.PI / 2, Math.sin(swish * 7) * .24); stir = {x, z, t:.2}; if (swish > .5 && swish - dt <= .5) api.say(x, 2.5, z, w("grass 2"), 2.4); if (u >= 1) { swish = -1; tail.visible = false; } }
    if (dart >= 0) { dart += dt; const u = Math.max(0, dart - .7), k = u * 3 + u * u * 4; shade.visible = true; shade.position.set(course.x + Math.sin(course.a) * k, .12, course.z + Math.cos(course.a) * k); shade.rotation.y = course.a; shade.scale.set(2.1 * Math.min(1, dart * 2.4), 2.1, 2.1 * Math.min(1, dart * 2.4) * (1 + Math.min(.7, u * .6))); stir = {x:shade.position.x, z:shade.position.z, t:.2}; if (dart > 1 && dart - dt <= 1) { api.say(me.x, me.y + 2.7, me.z, w("grass 3"), 3); api.medal("tall"); } if (dart > 2.8) { dart = -1; shade.visible = false; } }
    let moved = false; blades.forEach((b, i) => { let A = 0, B = 0; for (const q of [me.air < 1 ? me : null, stir]) { if (!q) continue; const dx = b.x - q.x, dz = b.z - q.z, r = Math.hypot(dx, dz), k = clamp(1 - r / .95) * .95; A += dx / (r + .05) * k; B += dz / (r + .05) * k; if (q === stir && k) { A += Math.sin(t * 26 + i) * .2; } } const e = ease(dt, 9), na = b.a + (A - b.a) * e, nb = b.b + (B - b.b) * e; if (Math.abs(na - b.a) + Math.abs(nb - b.b) < .0004) return; b.a = na; b.b = nb; moved = true; lawn.setMatrixAt(i, M.compose(P.set(b.x, 0, b.z), Q.setFromEuler(E.set(nb, b.r, -na, "XZY")), S.setScalar(b.s))); }); if (moved) lawn.instanceMatrix.needsUpdate = true;
  });
  /* ---------- sleeping snorlax ---------- */
  {
    const [sx, sz] = SNORLAX, snor = put("snorlax", sx, sz, {r:.45, s:1.15});
    wall([sx, sz, 1.25]);
    let wiggle = 0;
    spot(sx, sz, () => "Snorlax", () => {
      wiggle = 1;
      api.play("snore");
      api.say(sx, 2.9, sz, "Zzz... (fast asleep)", 3.2);
      puff(sx, 2.1, sz, 10, {what:.4, speed:.5, up:.8, life:1.1});
    }, {r:2.3, y:2.7});
    beats.push(dt => {
      const t = U.uTime.value;
      wiggle = Math.max(0, wiggle - dt * 1.8);
      const b = Math.sin(t * 1.5);
      snor.scale.set(1.15 * (1 - b * .018), 1.15 * (1 + b * .035 + Math.sin(wiggle * Math.PI) * .06), 1.15 * (1 + b * .022));
      snor.rotation.z = Math.sin(wiggle * Math.PI * 3) * .045 * wiggle;
    });
  }
};
