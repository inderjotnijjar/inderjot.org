/* What was on the living room floor, a planet small enough to run around, and what came after school. */
import { waltz } from "./music.js";
import { CLIPS } from "../clips.js";

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ease = (dt, k) => 1 - Math.exp(-dt * k), TAU = Math.PI * 2;
export const CLEAR = [[-49, 13, 5.2], [-50, 18, 4], [-45, 17.5, 4.4], [48, 25, 4.2], [-49.5, 2, 2.9], [-10, -42, 2.7], [-27.6, -46.2, 3.8], [-14.5, 29.5, 3.4]];

export default ({T, U, V, paint, put, many, mesh, scene, puff, api, spot, beats, wall}) => {
  const group = (x, z, r = 0, y = 0) => { const g = new T.Group(); g.position.set(x, y, z); g.rotation.y = r; scene.add(g); return g; };
  const around = (g, x, z) => { const c = Math.cos(g.rotation.y), s = Math.sin(g.rotation.y); return [g.position.x + x * c + z * s, g.position.z - x * s + z * c]; };
  const flash = v => { U.uFlash.value = api.calm ? .12 : v; };

  /* ---------- the living room ---------- */
  { const R = .5, S = 1.3, room = put("tvset", -50.2, 11.4, {r:R, s:S, y:.1}), at = (x, z) => around(room, x, z), glass = group(...at(-.12 * S, .10 * S), R, 1.08 * S + .1); glass.scale.setScalar(S);
    wall([...at(-.6, -.45), .7], [...at(.6, -.45), .7]);
    const channels = [0, 1, 2, 3, 8, 4, 5, 6, 7].map(k => { const o = mesh("channel" + k); o.visible = false; glass.add(o); return o; });
    const snow = new T.Mesh(new T.PlaneGeometry(.84, .66), new T.ShaderMaterial({uniforms:{uTime:U.uTime}, vertexShader:`varying vec2 q; void main(){ q=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`, fragmentShader:`uniform float uTime; varying vec2 q; void main(){ vec2 p=floor(q*vec2(46.,34.))+floor(uTime*22.)*7.; float n=fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); gl_FragColor=vec4(vec3(.16+.80*n)*vec3(.92,.98,1.08),1.); }`})); snow.position.z = .10; snow.visible = false; glass.add(snow);
    let show = -1, hiss = 0; const [tx, tz] = at(-.1, 2.3), near = V(tx, 0, tz);
    api.talk(tx, tz, "field channels", {r:1.9, y:4.5, up:5.2, each:i => { show = i % channels.length; hiss = .32; api.play("tick"); }, done:() => api.medal("saturday")});
    beats.push((dt, me) => { if (Math.hypot(me.x - near.x, me.z - near.z) < 2.2 && !me.air) api.look(.72, .9); hiss -= dt; snow.visible = hiss > 0; channels.forEach((o, i) => { o.visible = hiss <= 0 && i === show; }); });
    const [bx, bz] = at(3.3, .25); put("toybox", bx, bz, {r:R - .25}); wall([bx - .3, bz + .1, .5], [bx + .3, bz - .1, .5]); spot(...at(3.3, 1.0), () => api.w("toys"), () => { api.play("clunk"); api.sheet("toys"); puff(bx, 1, bz, 20, {speed:1.6, up:1.2}); }, {r:1.35, y:2});
    const [rx, rz] = at(3.5, 3.3); put("rug", rx, rz, {r:R, y:.14, s:1.15}); api.talk(rx, rz, "field rug", {r:1.6, y:1.5, up:2.3, each:i => { api.play("bell", i); puff(rx, .4, rz, 8, {speed:1, up:.8, life:.7}); }}); }

  /* ---------- a very small planet ---------- */
  { const X = 48, Z = 25, R = 2.3, H = 2.7, ball = put("planet", X, Z, {y:H}), axis = V(), q = new T.Quaternion(), tilt = V(.35, 1, .2).normalize(), tune = waltz((n, v) => api.play(n, v)); wall([X, Z, 1.75]);
    let on = false, gone = 0, spin = 0, dim = 0, first = true, twinkle = 0, intro = 0, rolling = 0, speed = 0;
    const roll = (dt, vx, vz) => { const v = speed = Math.hypot(vx, vz); if (v < .05) return; /* the ground goes the other way */ ball.quaternion.premultiply(q.setFromAxisAngle(axis.set(-vz / v, 0, vx / v), v * dt / R)).normalize(); gone += v * dt; if (gone > TAU * R) api.medal("planet"); if (v > .8) rolling = CLIPS.planet.grace; };
    const leave = () => { on = false; intro = rolling = speed = 0; api.pin(null); tune.stop(); api.loop("planet", false); }, off = () => { leave(); api.shove(-7, 3); };
    const s = spot(X, Z, () => api.w(on ? "planet down" : "planet"), () => { if (on) { api.play("bell", 0); off(); return; } on = true; gone = rolling = 0; tune.stop(); api.pin({x:X, z:Z, y:H + R - .05, move:roll}); intro = api.loop("planet", false) ? 0 : 5.6; if (intro) api.play("overture"); puff(X, H + R + .4, Z, 60, {speed:3, up:1.6, life:1.6}); if (first) { first = false; api.say(X, H + R + 2.9, Z, api.w("planet says"), 4); } }, {r:3.5, y:H + R + .5});
    beats.push((dt, me) => { const d = Math.hypot(me.x - X, me.z - Z); if (on && d > 1.5) leave(); api.waltzing = on; if (api.live && d < CLIPS.planet.near) api.cue("planet");
      /* your file sounds while the planet is turning under you, faster or slower with your feet, and waits while you stand still. If it only arrives during the overture, it lets that finish */
      const yours = api.loop("planet", !!(api.live && on && rolling > 0 && intro <= 0), speed / 8.8); rolling -= dt;
      s.r = on ? 1 : 3.5; s.y = on ? H + R + 2.9 : H + R + .5; spin += ((on ? 0 : .16) - spin) * ease(dt, 2); if (spin > .002) ball.quaternion.premultiply(q.setFromAxisAngle(tilt, spin * dt));
      dim += ((on ? 1 : 0) - dim) * ease(dt, 1.4); if (dim > .01) U.uGloom.value = Math.max(U.uGloom.value, .46 * dim); if (!on) return; api.look(1.28, .6);
      if ((twinkle -= dt) < 0) { twinkle = .16; const a = Math.random() * TAU, r = 3 + Math.random() * 2.6; puff(X + Math.cos(a) * r, 1.6 + Math.random() * 6, Z + Math.sin(a) * r, 2, {speed:.18, up:.06, life:2.4}); }
      if (intro > 0) { intro -= dt; return; }
      if (api.live !== false && api.loud() && !yours) tune.step(dt); else tune.stop(); }); }

  /* ---------- a gauge that wasn't built for this ---------- */
  { const X = -49.5, Z = 2, R = .5, face = group(X, Z, R); face.scale.setScalar(1.35); put("gauge", 0, 0, {to:face}); wall([X, Z, .5]); const hand = mesh("needle"); hand.position.set(0, 1.85, .125); face.add(hand);
    const stones = Array.from({length:7}, (_, i) => { const a = i / 7 * TAU + .3, r = 1.75 + (i % 3) * .28; return {o:put("rock" + (1 + i % 2), X + Math.cos(a) * r, Z + Math.sin(a) * r, {r:i, s:.34 + (i % 3) * .09, y:-.03}), i}; }); let n = 0, v = 0, lift = 0, calm = 0, fly = 0; const vel = V();
    spot(X, Z, () => fly > 0 ? "" : api.w("charge"), () => { n++; calm = 7; api.play(n < 3 ? "zap" : "thunder"); api.open(); flash(.2 + n * .22); puff(X, .4, Z, 26 * n, {speed:1.6 + n, up:2.4, life:1.2}); api.say(X, 4.4, Z, api.w("charge " + n), 3); if (n === 3) { fly = 7; vel.set(1.6, 9.5, 2.2); api.wear("aura", true); api.medal("over"); } }, {r:2.6, y:3.7});
    beats.push(dt => { const t = U.uTime.value; if (n && fly <= 0 && (calm -= dt) < 0) n = 0; if (n < 3 || fly <= 0) { v += (Math.min(1, n * .45) - v) * ease(dt, 3); hand.rotation.set(0, 0, Math.PI * (1.2 - 1.4 * v) - Math.PI / 2 + (n ? Math.sin(t * 47) * .035 * n : 0)); }
      lift += ((n ? .35 + n * .4 : 0) - lift) * ease(dt, n ? 2 : 4); stones.forEach(({o, i}) => { o.position.y = -.03 + lift * (.55 + (i * 5 % 7) * .13) + (lift > .05 ? Math.sin(t * 2.4 + i * 2) * .06 : 0); o.rotation.x = lift * Math.sin(t * .9 + i) * .6; });
      if (fly > 0) { fly -= dt; vel.y -= 13 * dt; hand.position.addScaledVector(vel, dt); hand.rotation.z += dt * 19; hand.visible = hand.position.y > 0; if (fly <= 0) { n = 0; v = 0; hand.position.set(0, 1.85, .125); hand.visible = true; } } }); }

  /* ---------- a chest, in some flowers ---------- */
  { const X = -10, Z = -42, S = 1.5, trunk = group(X, Z, .5), box = put("chest", 0, 0, {to:trunk}), hinge = new T.Group(); trunk.scale.setScalar(S); hinge.position.set(0, .58, -.39); trunk.add(hinge); hinge.add(mesh("chestlid")); wall([X, Z, .95]);
    many("bluebell", Array.from({length:60}, (_, i) => { const a = i * 2.39996, r = 1.35 + Math.sqrt(i / 60) * 1.5; return [X + Math.cos(a) * r, Z + Math.sin(a) * r, i, 1.35 + (i * 7 % 5) * .12]; }), paint("LEAF"));
    let bite = 0, gape = 0, due = false; const you = {x:0, z:1}; spot(X, Z, () => bite > 0 ? "" : api.w("chest"), () => { bite = 2.6; due = true; api.play("clunk"); }, {r:2.7, y:2.9});
    const snap = () => { due = false; const dx = you.x - X, dz = you.z - Z, k = Math.hypot(dx, dz) || 1; api.shove(dx / k * 9, dz / k * 9); api.play("thump", 8); puff(X, .8, Z, 34, {what:.4, speed:2.4}); api.say(X, 3, Z, api.w("chest says"), 3.2); api.medal("mimic"); };
    beats.push((dt, me) => { you.x = me.x; you.z = me.z; bite = Math.max(0, bite - dt); if (due && bite < 2.2) snap(); const near = Math.hypot(me.x - X, me.z - Z) < 4.5, t = U.uTime.value, want = bite > 2.2 ? 1.1 : bite > .3 ? .12 + .8 * Math.abs(Math.sin(bite * 11)) : near ? .05 + .035 * Math.sin(t * 2.2) : 0; gape += (want - gape) * ease(dt, bite > 0 ? 26 : 5); hinge.rotation.x = -gape; box.scale.y = 1 + (bite > 0 ? Math.sin(bite * 22) * .05 : 0); }); }

  /* ---------- a paper moon, and two chairs ---------- */
  { const X = -27.6, Z = -46.4, R = .5, stand = put("moonstand", X, Z, {r:R}), at = (x, z) => around(stand, x, z), [mx, mz] = at(0, -.3), moon = put("moon", mx, mz, {y:2.42, r:R, mat:paint("", {uTint:{value:V(1.12, 1.12, 1.22)}})}), [jx, jz] = at(-.5, 2.74), coat = put("hungjacket", jx, jz, {y:1.12, r:R, s:.82});
    wall([...at(-1.9, -.3), .2], [...at(1.9, -.3), .2], [mx, mz, .95], [...at(-.5, 2.45), .34], [...at(.5, 2.45), .34]);
    spot(...at(-.5, 2.5), () => api.w(api.on("jacket") ? "jacket back" : "jacket"), () => { const w = !api.on("jacket"); api.wear("jacket", w); api.play(w ? "chord" : "tick"); if (w) { api.medal("tickets"); puff(jx, 1.2, jz, 24, {speed:1.6}); } }, {r:1.9, y:2.1});
    beats.push(() => { const t = U.uTime.value; coat.visible = !api.on("jacket"); moon.rotation.y = R + Math.sin(t * .23) * .35; moon.position.y = 2.42 + Math.sin(t * .6) * .03; }); }

  /* ---------- the ropes ---------- */
  { const X = -14.5, Z = 29.5, R = .5, S = 1.2, ring = put("ropes", X, Z, {r:R, s:S, y:.08}), at = (x, z) => around(ring, x * S, z * S), [px, pz] = at(-1.5, 1.5), [hx, hz] = at(1.5, 1.5), mask = put("hungmask", hx, hz, {y:2.36, r:R, s:1.8});
    for (const x of [-1.15, 0, 1.15]) for (const z of [-1.15, 0, 1.15]) wall([...at(x, z), .86]);
    let turn = -1, swung = false; const arc = {x:0, z:0, y:0, move() {}}, FROM = R - .93, SWEEP = 4.2;
    spot(...at(-.9, 2.3), () => turn >= 0 ? "" : api.w("ropes"), () => { turn = 0; api.play("thump", 5); }, {r:1.6, y:3.2});
    spot(...at(1.7, 2.2), () => !swung || turn >= 0 ? "" : api.w(api.on("mask") ? "mask back" : "mask") || api.t("field outfit/mask"), () => { const w = !api.on("mask"); api.wear("mask", w); api.play(w ? "chord" : "tick"); }, {r:1.4, y:3.6});
    beats.push(dt => { mask.visible = !api.on("mask"); if (turn < 0) return; turn = Math.min(1, turn + dt / .95); const k = turn * turn * (3 - 2 * turn), a = FROM + k * SWEEP; arc.x = px + Math.cos(a) * 1.6; arc.z = pz - Math.sin(a) * 1.6; arc.y = Math.sin(k * Math.PI) * 1.9; api.pin(arc); if (Math.random() < dt * 30) puff(arc.x, arc.y + .4, arc.z, 2, {speed:.8, life:.5}); if (turn >= 1) { turn = -1; swung = true; api.pin(null); api.shove(Math.cos(a) * 6, -Math.sin(a) * 6); api.play("thump", 9); api.medal("ropes"); } }); }
};
