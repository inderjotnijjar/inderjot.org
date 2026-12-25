/* Things to find and do that aren't the five questions. Each has a place, a way it moves, and an achievement. */
import * as T from "../lib/three.min.js";
import { U, V, COMMON, paint } from "./gl.js";
import { makeMore, CLEAR2 } from "./more.js";
import brown, { CLEAR as C1 } from "./spots/brown.js";
import lab, { CLEAR as C2 } from "./spots/lab.js";
import comics, { CLEAR as C3 } from "./spots/comics.js";
import home, { CLEAR as C4 } from "./spots/home.js";
import games, { CLEAR as C5 } from "./spots/games.js";

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ease = (dt, k) => 1 - Math.exp(-dt * k), GATE = -25.1;
/* where crops shouldn't grow */
export const CLEAR = [[-30.5, 20.5, 4], [30.4, 23.6, 5], [6.2, 27, 3], [-8, 27, 3], [-41.5, -3.6, 3.4], [37.6, -35.6, 2.6], [38.6, -4.6, 3], [-12.4, -8, 3], [13, -33.8, 3], [35, -42.6, 2], [9.5, 17.6, 1.6], [24.2, 23, 2], [19.8, -39.9, 1], ...CLEAR2, ...C1, ...C2, ...C3, ...C4, ...C5];

export const makeFinds = ({put, many, walls, mesh, scene, puff, plan}) => {
  /* field.js fills these in for real once there is somebody to play; until then they do nothing. Words come from ../copy.txt */
  const no = () => {}, t = (id, fills, other) => window.copy ? copy.t(id, fills, other) : other || "", api = {kyber:V(.35, 1, .45), live:false, touch:false, calm:false, t, w:(k, fills) => t(`field things/${k}`, fills), list:part => window.copy ? copy.list(part) : [], loud:() => false, speed:() => 0, who:() => "flower", have:() => false, on:() => false, perched:() => false};
  for (const k of ["medal", "say", "play", "sheet", "note", "table", "wear", "be", "join", "swap", "go", "visit", "bounce", "shove", "hop", "lunge", "open", "dance", "look", "perch", "pin", "cue", "clip", "loop"]) api[k] = no; api.there = () => Promise.resolve(false);
  const w = (k, fills) => api.w(k, fills), spots = [], beats = [], group = (x, z, r = 0, y = 0) => { const g = new T.Group(); g.position.set(x, y, z); g.rotation.y = r; scene.add(g); return g; };
  const spot = (x, z, label, run, {r = 2.1, y = 1.9} = {}) => { const s = {x, z, r, y, label:typeof label === "function" ? label : () => label, run}; spots.push(s); return s; }, wall = (...list) => list.forEach(([x, z, r]) => walls.push({x, z, r}));
  /* a conversation: "- button | reply" lines from copy.txt, one after another */
  api.talk = (x, z, part, {r = 2.2, y = 2, up = 2.6, each = no, done = no} = {}) => { let i = 0; return spot(x, z, () => { const all = api.list(part); return all.length ? all[i % all.length][0] : ""; }, () => { const all = api.list(part), k = i % all.length; if (all[k][1]) api.say(x, up, z, all[k][1], 2.4 + all[k][1].length * .045); each(k); i = k + 1; if (i === all.length) { i = 0; done(); } }, {r, y}); };
  const around = (g, x, z) => { const c = Math.cos(g.rotation.y), s = Math.sin(g.rotation.y); return [g.position.x + x * c + z * s, g.position.z - x * s + z * c]; };

  /* ---------- Kansas: a crater, something in it, and what was left on the line ---------- */
  put("capsule", -30.5, 20.5, {r:.7}); wall([-30.5, 20.5, .8]); put("line", -26.8, 24.6, {r:.5}); wall([-28.1, 25.3, .2], [-25.5, 23.9, .2]);
  const hung = put("cape", -26.8, 24.6, {y:2.08, r:.5, mat:paint("CAPE", {uFly:{value:.15}})}); beats.push(() => { hung.visible = !api.on("cape"); });
  spot(-26.8, 24.6, () => w(api.on("cape") ? "cape back" : "cape"), () => { const on = !api.on("cape"); api.wear("cape", on); api.play("chord"); if (on) { api.medal("cape"); api.say(-26.8, 2.6, 24.6, w(api.touch ? "fly touch" : "fly"), 4); } }, {r:2.3, y:2.6});

  /* ---------- Providence: the gates ---------- */
  put("gate", 0, GATE); wall([-1.8, GATE, .52], [1.8, GATE, .52], [-4, GATE, .42], [4, GATE, .42]); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) walls.push({x:s * (2.5 + i * .36), z:GATE, r:.2});
  const wings = [-1, 1].map(s => { const g = group(s * 1.36, GATE); const o = mesh("gatewing"); o.scale.x = -s; g.add(o); return {g, s, a:0}; }); let side = 0, went = 0;
  beats.push((dt, me) => { const dz = me.z - GATE, by = Math.abs(me.x) < 1.6, close = by && Math.abs(dz) < 3.2; if (Math.abs(dz) > .7) { const now = Math.sign(dz); if (side && now !== side && by && Math.abs(dz) < 2 && me.air < 2) { if (now < 0 && !(went & 1)) { went |= 1; api.say(0, 4.7, GATE, w("gates in"), 3.6); } else if (now > 0 && went === 1) { went = 3; api.say(0, 4.7, GATE, w("gates out"), 3.6); api.medal("gates"); } } side = now; }
    wings.forEach(w => { if (!close) w.to = 0; else if (!w.to) w.to = dz > 0 ? 1 : -1; w.a += ((w.to || 0) * 1.45 - w.a) * ease(dt, 6); w.g.rotation.y = w.a * w.s * -1; }); });

  /* ---------- the card table, down by the river ---------- */
  put("table", -12.4, -8, {r:.4}); wall([-12.4, -8, 1.3]); spot(-12.4, -8, () => w("card table"), () => api.table(), {r:3, y:1.7});
  const CARDS = [["card10", 24.6, -.6, 1.1], ["cardJ", -3.4, -43.6, 1.1], ["cardQ", -37.8, 6.4, 1.1], ["cardK", 35.2, -42.4, 1.1], ["cardA", 13.6, -18.6, .5]].map(([name, x, z, y]) => ({o:put(name, x, z, {y}), x, y, z, on:true})); let hand = 0;
  beats.push((dt, me) => { const t = U.uTime.value; CARDS.forEach((c, i) => { if (!c.on) return; c.o.rotation.y = t * 1.3 + i; c.o.position.y = c.y + Math.sin(t * 2 + i) * .1; if (api.live && Math.hypot(me.x - c.x, me.z - c.z) < 1.3 && Math.abs(me.y - c.y) < 2.4) { c.on = false; c.o.visible = false; hand++; puff(c.x, c.y, c.z, 40, {speed:2.4}); api.play("bell", hand + 2); if (hand === 5) api.medal("flush"); else api.say(c.x, c.y + 1.4, c.z, w("card", {card:w(`card ${i + 1}`), n:5 - hand}), 3); } }); });

  /* ---------- the well: rain, then light ---------- */
  let rain = 0, struck = 1; const streaks = (() => { const n = 700, p = new Float32Array(n * 6), k = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const x = Math.random(), y = Math.random(), z = Math.random(); p.set([x, y, z, x, y, z], i * 6); k.set([0, 1], i * 2); }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(p, 3)); g.setAttribute("k", new T.BufferAttribute(k, 1)); const o = new T.LineSegments(g, new T.ShaderMaterial({uniforms:{...U}, transparent:true, depthWrite:false, vertexShader:COMMON + `attribute float k; varying float vK; void main(){ vec3 q=position; vec2 b=mod(q.xz*44.-uFocus.xz,44.)-22.+uFocus.xz; float y=mod(q.y*14.-uTime*19.,14.); vK=k*uWet; gl_Position=projectionMatrix*viewMatrix*vec4(b.x+(y+k*.8)*.10,y+k*.8,b.y,1.); }`, fragmentShader:`varying float vK; void main(){ gl_FragColor=vec4(.80,.93,1.,vK*.62); }`})); o.frustumCulled = false; o.renderOrder = 5; o.visible = false; scene.add(o); return o; })();
  const bolt = put("strike", 7.6, 5.2, {y:.6}); bolt.visible = false; let shine = 0;
  spot(7.6, 5.2, () => w("well"), () => { rain = 16; struck = 0; api.play("rain"); }, {r:2.7, y:3});
  beats.push((dt, me) => { rain = Math.max(0, rain - dt); const falling = rain > 3 ? 1 : 0; U.uWet.value += (falling - U.uWet.value) * ease(dt, 1.6); if (falling) U.uGrow.value += (1 - U.uGrow.value) * ease(dt, .25); streaks.visible = U.uWet.value > .02; if (!struck && rain < 11) { struck = 1; shine = .5; bolt.position.set(me.x - 3.5, .1, me.z - 3.5); U.uFlash.value = api.calm ? .15 : 1; api.play("thunder"); api.medal("rain"); } U.uFlash.value = Math.max(0, U.uFlash.value - dt * 2.2); shine -= dt; bolt.visible = shine > 0; if (falling && Math.random() < dt * 14) puff(me.x + (Math.random() - .5) * 16, .06, me.z + (Math.random() - .5) * 14, 2, {what:.2, speed:.8, up:1, life:.35}); });

  /* ---------- the golden seed, and what it was holding back ---------- */
  put("altar", 30.4, 23.6, {r:-.2}); wall([30.4, 23.6, .62], [28.8, 23.5, .45], [32, 23, .45]); const seed = put("idol", 30.4, 23.6, {y:1.13, s:1.25}), rock = put("boulder", 34.6, 25.6, {y:1.2}), WAY = [[34.6, 25.6], [31.2, 26.2], [27.6, 23.4], [24.6, 20.6], [19.5, 23.2], [13, 25], [6.5, 23.8], [0.5, 22]].map(p => V(p[0], 0, p[1])); let roll = -1, pace = 0;
  const curve = new T.CatmullRomCurve3(WAY), LONG = curve.getLength(), at = V(), axis = V(), last = V(), turn = new T.Quaternion();
  spot(30.4, 23.6, () => roll >= 0 ? "" : w("seed"), () => { if (roll >= 0) return; seed.visible = false; roll = 0; pace = 1.4; last.copy(WAY[0]); api.play("clunk"); api.say(30.4, 2.6, 23.6, w("seed run"), 2.4); }, {r:2.2, y:2.4});
  beats.push((dt, me) => { if (roll < 0) return; if (roll >= LONG) { roll = -1; puff(rock.position.x, 1, rock.position.z, 90, {what:.4, speed:3.4, up:1.4, life:1.3}); rock.position.set(34.6, 1.2, 25.6); seed.visible = true; api.wear("fedora", true); api.medal("indy"); return; }
    pace = Math.min(7.0, pace + dt * 3.2); roll = Math.min(LONG, roll + pace * dt); curve.getPointAt(roll / LONG, at); axis.set(at.z - last.z, 0, last.x - at.x); const d = axis.length(); if (d > 1e-5) rock.quaternion.premultiply(turn.setFromAxisAngle(axis.divideScalar(d), d / 1.2)); last.copy(at); rock.position.set(at.x, 1.2, at.z); if (Math.random() < dt * 24) puff(at.x, .1, at.z, 3, {what:.4, speed:1.2, up:.7, life:.7}); api.play("rumble", dt);
    if (Math.hypot(me.x - at.x, me.z - at.z) < 1.65 && me.air < 1.7) { roll = -1; const k = Math.hypot(me.x - at.x, me.z - at.z) || 1; api.shove((me.x - at.x) / k * 9, (me.z - at.z) / k * 9); api.play("thump", 9); api.say(me.x, 2.8, me.z, w("flat"), 3.4); rock.position.set(34.6, 1.2, 25.6); seed.visible = true; } });

  /* ---------- the bag ---------- */
  const ringside = put("bagframe", -8, 27, {r:.6}), bag = put("bag", ...around(ringside, .12, 0), {y:2.9, r:.6}); wall([...around(ringside, -1.1, .4), .5], [...around(ringside, -1.1, -.4), .5]); const swing = {x:0, z:0, vx:0, vz:0}; let hits = 0; const [bx, bz] = around(ringside, .12, 0); wall([bx, bz, .3]);
  const you = {x:0, z:0}; spot(bx, bz, () => hits && hits < 10 ? w("bag again", {n:hits}) : w("bag"), () => { const dx = bx - you.x, dz = bz - you.z, k = Math.hypot(dx, dz) || 1; swing.vx += dx / k * 3.4; swing.vz += dz / k * 3.4; api.lunge(); api.play("thump", 5); puff(bx, 1.6, bz, 10, {what:.4, speed:1.6, life:.4}); if (++hits === 10) api.medal("ring"); }, {r:2, y:3.3});
  beats.push((dt, me) => { you.x = me.x; you.z = me.z; for (const k of ["x", "z"]) { swing["v" + k] += (-16 * swing[k] - 1.3 * swing["v" + k]) * dt; swing[k] += swing["v" + k] * dt; } bag.rotation.set(-swing.z * .55, 0, swing.x * .55); });

  /* ---------- a piano you play with your feet ---------- */
  const piano = group(-11.6, -1.9, .35); piano.add(mesh("keybox")); const keys = Array.from({length:8}, (_, i) => { const m = paint("", {uTint:{value:V(1, 1, 1)}}), o = mesh("key", m); o.position.x = (i - 3.5) * .78; piano.add(o); return {o, m, k:0}; }), played = new Set(); let under = -1, mute = false;
  const onPiano = (x, z) => { const c = Math.cos(.35), s = Math.sin(.35), dx = x - piano.position.x, dz = z - piano.position.z; return [dx * c - dz * s, dx * s + dz * c]; };
  beats.push((dt, me) => { const [x, z] = onPiano(me.x, me.z), i = me.air < .06 && Math.abs(z) < 1.05 && Math.abs(x) < 3.12 ? clamp(Math.floor(x / .78 + 4), 0, 7) : -1; if (i !== under && i >= 0 && api.live) { api.play("key", i); keys[i].k = 1; played.add(i); puff(me.x, .4, me.z, 4, {speed:1.2, up:1.2, life:.7}); if (!api.loud() && !mute) { mute = true; api.say(me.x, 2.8, me.z, w("piano quiet"), 3.4); } if (played.size === 8) api.medal("piano"); } under = i; keys.forEach((k, j) => { k.k += ((j === i ? 1 : 0) - k.k) * ease(dt, j === i ? 20 : 5); k.o.position.y = -.07 * k.k; k.m.uniforms.uTint.value.set(1 + .1 * k.k, 1 - .22 * k.k, 1 - .72 * k.k); }); });

  /* ---------- a sundae, and the habit of adding to it ---------- */
  put("stand", 7.6, 28.2, {r:.3}); wall([7.0, 28.4, .6], [7.6, 28.2, .6], [8.3, 28.0, .6]); put("glass", 5.0, 27.2, {s:1.4}); wall([5.0, 27.2, .45]); const PILE = ["scoop1", "scoop2", "scoop3", "cookie", "scoop1", "peanutcup", "scoop2", "cookie", "cherry"], pile = []; let high = 0, fell = 0;
  spot(5.0, 27.2, () => fell > 0 ? "" : w(high ? "topping more" : "topping"), () => { if (fell > 0) return; const p = pile[high], b = p.b; b.position.set(5.0 + Math.sin(high * 2.4) * .035 * high, 1.32 + high * .40, 27.2 + Math.cos(high * 1.7) * .03 * high); b.velocity.setZero(); b.angularVelocity.setZero(); b.quaternion.set(0, 0, 0, 1); b.sleep(); p.done = false; api.play("bell", high); puff(5, b.position.y, 27.2, 8, {speed:1.3, life:.5}); if (++high === PILE.length) { fell = 9; setTimeout(() => { pile.forEach((q, i) => { q.b.wakeUp(); q.b.velocity.set(1.0 + i * .34, .6, 1.2 + (i % 3) * .5); q.b.angularVelocity.set(3, 1, -4); }); api.play("thump", 8); api.medal("sundae"); }, 650); } }, {r:2.3, y:2.6});
  beats.push(dt => { if (fell > 0 && (fell -= dt) <= 0) { high = 0; pile.forEach((p, i) => { p.b.position.set(i, -30, 27); p.b.velocity.setZero(); p.b.sleep(); p.done = false; }); } });

  /* ---------- a sword nobody needs ---------- */
  put("longship", -33, -16.2, {r:1.25, y:-.12}); wall([-33, -16.2, 1.1], [-31.2, -16.8, .9], [-34.8, -15.6, .9]); put("sword", -41.5, -3.6, {r:.4, s:1.15}); wall([-41.5, -3.6, .25]); const straw = Array.from({length:150}, (_, i) => { const a = i * 2.39996, r = .55 + Math.sqrt(i / 150) * 2.5; return [-41.5 + Math.cos(a) * r, -3.6 + Math.sin(a) * r, i, 1 + (i * 7 % 5) * .07]; }), wheat = many("wheat", straw.map(s => [s[0], s[1], s[2], .001]), paint("LEAF")); let sown = 0, sprout = 0; const M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), P = V(), S = V();
  spot(-41.5, -3.6, () => sown ? "" : w("sword"), () => { if (sown) return; sown = 1; api.play("chord"); api.medal("sword"); }, {r:2.3, y:2.6});
  beats.push(dt => { if (!sown || sprout >= 1) return; sprout = Math.min(1, sprout + dt * .4); straw.forEach(([x, z, r, s], i) => { const k = clamp(sprout * 2.2 - i / 150 * 1.2), e = 1 - (1 - k) ** 3; wheat.setMatrixAt(i, M.compose(P.set(x, 0, z), Q.setFromEuler(E.set(0, r, 0)), S.setScalar(Math.max(.001, e * s * 1.25)))); }); wheat.instanceMatrix.needsUpdate = true; });

  /* ---------- a bell tower with no bell ---------- */
  put("belltower", 13, -33.8, {r:.5}); wall([13, -33.8, 1.15]); const gong = put("gong", 13, -33.8, {y:5.0, r:.5}); let gv = 0, ga = 0; const sky = {dawn:0, dark:0, fast:1, stop:0};
  spot(13, -33.8, () => w("steel"), () => { gv += 5; sky.dawn = 30; api.play("steel"); puff(13, 4.4, -33.8, 24, {speed:3}); api.medal("wake"); }, {r:2.9, y:3});
  /* ---------- an arcade machine wired to more than it should be ---------- */
  put("arcade", 37.6, -35.6, {r:.55}); wall([37.6, -35.6, .75]); const lit = {value:.9}; { const o = put("screen", 37.6 + Math.sin(.55) * .11, -35.6 + Math.cos(.55) * .11, {y:1.52, r:.55, mat:paint("", {uGlow:lit})}); o.rotation.order = "YXZ"; o.rotation.x = -.16; }
  spot(37.6, -35.6, () => sky.dark > 0 ? "" : w("coin"), () => { if (sky.dark > 0) return; sky.dark = 7; api.play("off"); api.say(37.6, 3.2, -35.6, w("coin says"), 5); api.medal("friend"); }, {r:2.2, y:2.9});
  beats.push(dt => { sky.dawn = Math.max(0, sky.dawn - dt); sky.dark = Math.max(0, sky.dark - dt); U.uGloom.value += ((sky.dark > .8 ? 1 : 0) - U.uGloom.value) * ease(dt, 7); lit.value = .8 + .2 * Math.sin(U.uTime.value * 9); gv += (-26 * ga - 1.1 * gv) * dt; ga += gv * dt; gong.rotation.x = ga * .3; });

  /* ---------- people to talk to ---------- */
  let hi = 0; spot(9.5, 17.6, () => w("hello"), () => { const all = api.list("field hellos"), n = all.length || 1; api.say(9.5, 3.1, 17.6, (all[hi % n] || [""])[0], 3.4); api.play("bell", hi % 5); if (++hi === n) api.medal("hello"); }, {r:2.3, y:2.7});
  let knocks = 0; spot(23.6, -35.6, () => w(knocks ? "knock again" : "knock"), () => { const all = api.list("field knocks"); api.play("knock"); api.say(23.4, 3.4, -36.4, (all[Math.min(all.length - 1, knocks)] || [""])[0], 3); if (++knocks === 3) api.medal("door"); }, {r:1.7, y:2.4});

  makeMore({put, many, mesh, scene, puff, api, spot, beats, wall, sky});
  for (const add of [brown, lab, comics, home, games]) add({T, U, V, paint, put, many, mesh, scene, puff, api, spot, beats, wall, walls, sky, plan});

  /* things that need weight are added once there is physics */
  let truck, toys = [], ouch = 0; const weigh = (loose, C) => {
    [truck] = loose("buggy", new C.Box(new C.Vec3(.5, .48, .88)), 7, [[-4.6, .49, -3.4, .9]]); truck.keep = true; const s = spot(-4.6, -3.4, () => w("truck"), () => { api.medal("bruno"); api.note(); }, {r:2, y:2.1}); beats.push(() => { s.x = truck.b.position.x; s.z = truck.b.position.z; });
    toys = ["toy1", "toy2", "toy3", "toy4"].flatMap((n, k) => loose(n, new C.Box(new C.Vec3(.28, .1, .14)), .5, Array.from({length:7}, (_, i) => { const a = (i * 4 + k) * 2.4, r = .35 + Math.sqrt(i * 4 + k) * .34; return [38.6 + Math.cos(a) * r, .12 + (i * 4 + k < 6 ? .22 : 0), -4.6 + Math.sin(a) * r, a * 1.7]; })));
    PILE.forEach((n, i) => pile.push(loose(n, new C.Sphere(.27), .8, [[i, -30, 27]])[0])); pile.forEach(p => { p.hidden = true; }); return [truck, ...toys, ...pile];
  };
  beats.push((dt, me) => { ouch -= dt; if (ouch > 0 || !api.live || me.air > .15 || me.speed < 1) return; for (const t of toys) { const p = t.b.position; if (p.y < .5 && Math.hypot(p.x - me.x, p.z - me.z) < .42) { ouch = 2.4; api.hop(); api.say(me.x, 2.8, me.z, w("ow"), 1.6); api.medal("lego"); break; } } });

  return {api, spots, sky, weigh, floor:(x, z) => { const [a, b] = onPiano(x, z); return Math.abs(b) < 1.05 && Math.abs(a) < 3.12 ? .14 : 0; }, step:(dt, me) => beats.forEach(f => f(dt, me))};
};
