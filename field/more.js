/* The second handful of things to find: lanterns, a mustard field, a shelf, a screen, a stage. Same rules as finds.js. */
import * as T from "../lib/three.min.js";
import { U, V, paint } from "./gl.js";

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ease = (dt, k) => 1 - Math.exp(-dt * k), TAU = Math.PI * 2;
/* where crops and trees shouldn't grow */
export const CLEAR2 = [[0, 38.5, 5.4], [-22, 44, 6.2], [20.5, 43.5, 4.8], [-9, 33, 2.2], [9.6, 34.6, 2.6], [38.2, 32.6, 4], [31.6, 40.2, 3.6], [-37.5, 31.5, 3], [-42, 24, 2.9], [43.5, -24, 3.2], [0, -49.6, 4.6], [17, -49.8, 2.4], [-36.6, -39, 3.6], [41.6, -3.6, 1.6]];

export const makeMore = ({put, many, mesh, scene, puff, api, spot, beats, wall, sky}) => {
  const w = (k, fills) => api.w(k, fills), flash = v => { U.uFlash.value = api.calm ? .12 : v; };

  /* ---------- seven lanterns, and the one in the middle ---------- */
  put("pedestal", 0, 38.5); wall([0, 38.5, 1.2]); const FELT = [[1, .16, .12], [1, .30, .02], [1, .84, .06], [.06, .80, .18], [.08, .28, 1], [.30, .12, .85], [1, .24, .70]], DARK = [.05, .04, .08], PANE = [1.00, 0.85, 0.54];
  const beam = (x, z, c, wide) => { const o = put("beamblade", x, z, {y:1.2, mat:paint("", {uTint:{value:V(...c)}})}); o.scale.set(wide, .001, wide); return o; };
  const seven = FELT.map((c, i) => { const a = Math.PI * (1.08 + i * 1.34 / 6) + .28, x = Math.cos(a) * 4.1, z = 38.5 - Math.sin(a) * 4.1, tint = V(...DARK); put("lantern", x, z, {r:-a, s:1.1}); put("lamp", x, z, {r:-a, s:1.1, mat:paint("", {uTint:{value:tint}})}); wall([x, z, .3]); return {c, tint, x, z, on:false, k:0, pane:V(...c.map((v, j) => v / PANE[j])), up:beam(x, z, c, 2.2)}; });
  const mid = V(...DARK), white = beam(0, 38.5, [1, 1, 1], 7); put("lantern", 0, 38.5, {y:.4, s:1.5}); put("lamp", 0, 38.5, {y:.4, s:1.5, mat:paint("", {uTint:{value:mid}})}); let all = 0, glow = 0;
  seven.forEach((l, i) => spot(l.x, l.z, () => l.on ? "" : w("lantern"), () => { l.on = true; api.play("bell", i); api.say(l.x, 3, l.z, w(`lantern ${i + 1}`), 2.6); puff(l.x, 1.8, l.z, 26, {speed:1.8, up:1.2}); if (seven.every(q => q.on)) { all = 14; flash(.5); api.play("chord"); api.medal("lanterns"); } }, {r:1.9, y:2.5}));
  beats.push(dt => { if (all > 0 && (all -= dt) <= 0) seven.forEach(l => { l.on = false; }); glow += ((all > 0 ? 1 : 0) - glow) * ease(dt, 2.5); mid.set(...DARK).lerp(V(2.4, 2.4, 2.4), glow); white.scale.y = Math.max(.001, glow * 9); white.position.y = 2.7 - .34 * white.scale.y; white.visible = glow > .01; seven.forEach(l => { l.k += ((l.on ? 1 : 0) - l.k) * ease(dt, 4); l.tint.set(...DARK).lerp(l.pane, l.k); l.up.scale.y = Math.max(.001, l.k * (1.6 + glow * 5)); l.up.position.y = 1.75 - .34 * l.up.scale.y; l.up.visible = l.k > .01; }); });

  /* ---------- a mustard field, a drum, and room to open your arms ---------- */
  const gold = []; for (let i = 0; i < 420; i++) { const a = i * 2.39996, r = Math.sqrt(i / 420) * 5.7, x = -22 + Math.cos(a) * r, z = 44 + Math.sin(a) * r; if (Math.hypot(x + 21.6, z - 43.4) < 1.1 || Math.hypot(x + 18.4, z - 41.2) < 1.3 || Math.hypot(x + 25, z - 45.4) < 1.7) continue; gold.push([x, z, i, 1 + (i * 7 % 5) * .08]); }
  many("mustard", gold, paint("LEAF")).frustumCulled = true; put("tractor", -25, 45.4, {r:.9}); wall([-25.5, 45.1, .8], [-24.4, 45.8, .8]); put("dhol", -18.4, 41.2, {r:.3, s:1.15}); wall([-18.4, 41.2, .55]);
  spot(-18.4, 41.2, () => w("dhol"), () => { api.play("dhol"); api.dance(); api.medal("dhol"); for (let i = 0; i < 6; i++) setTimeout(() => puff(-18.4, 1.3, 41.2, 10, {speed:2}), i * 420); }, {r:2, y:2.2});
  spot(-21.6, 43.4, () => w("arms"), () => { api.open(); api.play("chord"); puff(-21.6, 1.2, 43.4, 90, {speed:3, up:2.4, life:2.4}); api.medal("arms"); }, {r:1.5, y:3});

  /* ---------- movie night ---------- */
  put("moviescreen", 20.5, 41.6); wall([18.2, 41.9, .6], [19.4, 41.9, .6], [20.5, 41.9, .6], [21.6, 41.9, .6], [22.8, 41.9, .6]); const reels = [0, 1, 2].map(i => { const o = put("reel" + i, 20.5, 41.76, {y:2.95}); o.visible = !i; return o; }); let reel = 0;
  spot(20.5, 43.6, () => w("screen"), () => { reel = (reel + 1) % 3; reels.forEach((o, i) => { o.visible = i === reel; }); api.play("tick"); api.sheet("films"); api.medal("movies"); }, {r:2, y:2.4});

  /* ---------- tea ---------- */
  put("teatable", 9.6, 34.6, {r:.4}); wall([9.6, 34.6, 1]); let steam = 0; spot(9.6, 34.6, () => w("tea"), () => { steam = 7; api.play("pour"); api.say(9.6, 2.4, 34.6, w("tea says"), 2.6); api.medal("tea"); }, {r:2.7, y:1.8});
  beats.push(dt => { steam -= dt; if (Math.random() < dt * (steam > 0 ? 14 : 1.6)) puff(10.1, 1.1, 34.4, 1, {what:.4, speed:.15, up:.9, life:1.6}); });

  /* ---------- a sundial, which can be asked or stopped ---------- */
  put("sundial", -9, 33, {r:-.3}); wall([-9, 33, 1.1]); let asked = 0; spot(-9, 33, () => w(asked % 2 ? "stop" : "time"), () => { if (asked++ % 2) { sky.stop = 5; api.play("tick"); api.medal("stop"); } else { api.say(-9, 2.5, 33, w("time says"), 2.6); api.play("bell", 4); api.medal("adventure"); } }, {r:2.7, y:1.9});

  /* ---------- a rock, and what was left in it ---------- */
  put("anvilrock", -37.5, 31.5, {r:.4}); wall([-37.5, 31.5, 1.15]); const hilt = put("hilt", -37.4, 31.6, {y:1.0}); hilt.rotation.z = .2; let pick = 0; beats.push(() => { hilt.visible = !api.on("saber"); }); const KYBER = [[.35, 1, .45], [.35, .62, 1], [.78, .42, 1], [1, .86, .30]];
  spot(-37.5, 31.5, () => w(api.on("saber") ? "rock back" : "rock"), () => { const on = !api.on("saber"); if (on) { api.kyber.set(...KYBER[pick++ % 4]); api.medal("saber"); } api.wear("saber", on); api.play("hum"); }, {r:2.7, y:2.4});

  /* ---------- an even trade ---------- */
  put("alchemy", -42, 24); let trade = 0; spot(-42, 24, () => w("trade"), () => { trade = 1; flash(.35); api.play("zap"); for (let i = 0; i < 12; i++) puff(-42 + Math.cos(i / 12 * TAU) * 1.9, .2, 24 + Math.sin(i / 12 * TAU) * 1.9, 6, {what:.2, speed:.9, up:2.6}); api.swap(); api.medal("trade"); }, {r:2, y:2.6});

  /* ---------- the machine, and a field of hats ---------- */
  put("coil", 0, -49.8); wall([0, -49.8, 1.35]); const hats = Array.from({length:13}, (_, i) => { const a = i * 2.39996 + .9, r = 2.2 + (i % 4) * .55, o = put("tophat", Math.cos(a) * r, -49.8 + Math.sin(a) * r * .8, {r:i, s:.95}); o.rotation.z = (i % 3 - 1) * .13; o.visible = i < 2; return o; }), arc = put("strike", 0, -49.8, {y:3.4}); arc.visible = false; let worn = 2, spark = 0;
  spot(0, -49.8, () => w("switch"), () => { spark = .55; flash(.7); api.play("zap"); if (worn < 13) { const h = hats[worn++]; h.visible = true; puff(h.position.x, .4, h.position.z, 18, {what:.4, speed:1.4}); } if (worn === 5 && !api.have("tophat")) api.wear("tophat", true); if (worn === 5) api.medal("prestige"); else api.say(0, 5, -49.8, w(worn < 5 ? "switch says" : "switch after"), 2.6); }, {r:3.6, y:4.6});
  beats.push(dt => { spark -= dt; arc.visible = spark > 0 && (api.calm || Math.sin(spark * 70) > -.3); arc.rotation.set(.5, Math.floor(spark * 12) * 1.9, .5); });

  /* ---------- the bicycle ---------- */
  const bike = put("bike", 17, -49.8, {r:1.1}); const riding = () => api.on("bike"), seat = spot(17, -49.8, () => riding() ? api.speed() < 1.2 ? w("bike off") : "" : w("bike"), () => { const on = !riding(); api.play("ring"); api.wear("bike", on); if (on) api.medal("bike"); }, {r:1.9, y:2.2});
  beats.push((dt, me) => { const on = riding(); bike.visible = !on; if (on) { seat.x = bike.position.x = me.x; seat.z = bike.position.z = me.z; bike.rotation.y = me.face; seat.r = .4; seat.y = 3.4; } else { seat.r = 1.9; seat.y = 2.2; } });

  /* ---------- a shelf with something behind it ---------- */
  put("bookcase", -36.6, -39.6, {r:.35}); wall([-38, -39.1, .55], [-37, -39.45, .55], [-36.1, -39.8, .55], [-35.2, -40.1, .55]); const hole = put("hole", -40.6, -37.6, {y:3.4, s:1.1}); let near = 0;
  spot(-36.2, -38.4, () => w("books"), () => { api.sheet("shelf"); api.medal("shelf"); }, {r:2.1, y:2.4});
  beats.push((dt, me) => { hole.rotation.y += dt * .25; hole.position.y = 3.4 + Math.sin(U.uTime.value * .4) * .12; near = clamp(1 - (Math.hypot(me.x + 38, me.z + 40) - 4) / 5); sky.fast = 1 + near * 6; });
  api.push = () => { api.play("tick"); api.say(-36.2, 4, -39.4, w("push says"), 3.4); puff(-36.2, 2, -39.1, 30, {what:.4, speed:1.2}); api.medal("stay"); };

  /* ---------- under the river, more or less ---------- */
  put("pineapple", 22, -20, {y:-1.0, r:.5}); wall([22, -20, 1.1]); spot(22, -20, () => w("pineapple"), () => { api.play("knock"); api.say(22, 3.4, -20, w("pineapple says"), 3); api.medal("pineapple"); }, {r:2.6, y:3});
  const carp = Array.from({length:7}, (_, i) => put("carp", 3, -16, {s:1.5})); let crumbs = 0; spot(0, -17, () => w("carp"), () => { crumbs = 9; api.play("bell", 1); puff(1.9, .5, -17, 16, {speed:.8, up:.8, life:1}); api.medal("carp"); }, {r:1.6, y:3.2});
  beats.push(dt => { crumbs -= dt; const t = U.uTime.value; carp.forEach((o, i) => { const r = crumbs > 0 ? .5 + i * .10 : 1.5 + i * .16, a = t * (crumbs > 0 ? 1.4 : .45) * (i % 2 ? 1 : -1) + i * 1.7, x = 3.0 + Math.cos(a) * r, z = -16.8 + Math.sin(a) * r * 1.1; o.position.x += (x - o.position.x) * ease(dt, 2); o.position.z += (z - o.position.z) * ease(dt, 2); o.position.y = -.36; o.rotation.y = -a + (i % 2 ? Math.PI : 0); }); });

  /* ---------- a lamp made of bricks ---------- */
  put("spotlight", 41.6, -3.6, {r:-2.4, s:1.15}); wall([41.6, -3.6, .75]); const bats = Array.from({length:14}, () => { const o = put("bat", 41.6, -3.6, {s:1.5}); o.visible = false; return o; }); let night = 0;
  /* the bat: black on the lens all the time, so you know whose lamp it is, and thrown up into the dark when you switch it on */
  const HALF = [[0, -.30], [.05, -.30, .075, -.44], [.10, -.36, .13, -.24], [.20, -.17, .30, -.20], [.40, -.25, .43, -.44], [.72, -.36, .95, .02], [.76, -.06, .62, .12], [.44, .00, .30, .17], [.12, .10, 0, .42]];
  const batMap = (() => { const c = document.createElement("canvas"); c.width = c.height = 512; const g = c.getContext("2d"); g.translate(256, 256); g.scale(250, -250); g.fillStyle = "#fff"; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(-s * .004, HALF[0][1]); for (const q of HALF) q.length > 2 ? g.quadraticCurveTo(s * q[0], q[1], s * q[2], q[3]) : g.lineTo(s * q[0], q[1]); g.lineTo(-s * .004, .42); g.fill(); } const t = new T.DataTexture(g.getImageData(0, 0, 512, 512).data, 512, 512, T.RGBAFormat); t.magFilter = t.minFilter = T.LinearFilter; t.needsUpdate = true; return t; })();
  const lamp = V(41.6, 0, -3.6), lens = V(0, .7 + .6 * Math.cos(.7), -.1 - .6 * Math.sin(.7)), out = V(0, Math.cos(.7), -Math.sin(.7)), shine = {value:0}, light = (g, vertexShader, fragmentShader, uniforms) => { const o = mesh(g, new T.ShaderMaterial({uniforms:{map:{value:batMap}, shine, ...uniforms}, vertexShader, fragmentShader, transparent:true, depthWrite:false, depthTest:!uniforms, side:T.DoubleSide}), false); scene.add(o); return o; };
  const badge = light(new T.PlaneGeometry(.92, .92), "varying vec2 q; void main(){ q=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }", "uniform sampler2D map; varying vec2 q; void main(){ float a=texture2D(map,q).a; if(a<.02) discard; gl_FragColor=vec4(.035,.02,.06,a); }");
  badge.matrixAutoUpdate = false; badge.matrix.makeRotationY(-2.4).scale(V(1.15, 1.15, 1.15)).setPosition(lamp).multiply(new T.Matrix4().makeBasis(V(-1, 0, 0), V(0, Math.sin(.7), Math.cos(.7)), out).setPosition(lens.clone().addScaledVector(out, .06)));
  const from = lens.clone().applyAxisAngle(V(0, 1, 0), -2.4).multiplyScalar(1.15).add(lamp), over = from.clone().add(V(0, 3.6, 0)), WIDE = 1.75;
  const ray = light(new T.PlaneGeometry(2, 1), `uniform vec3 a, b, uEye; varying vec2 q; void main(){ q=vec2(position.x,uv.y); vec3 side=normalize(cross(b-a,uEye-a)); gl_Position=projectionMatrix*viewMatrix*vec4(mix(a,b,q.y)+side*q.x*mix(.5,${WIDE.toFixed(2)},q.y),1.); }`, "uniform float shine; varying vec2 q; void main(){ gl_FragColor=vec4(1.,.90,.58,shine*.34*smoothstep(1.,.55,abs(q.x))*(1.-.55*q.y)); }", {a:{value:from}, b:{value:over}, uEye:U.uEye});
  const sign = light(new T.PlaneGeometry(2, 2), `uniform vec3 b; varying vec2 q; void main(){ q=position.xy; vec4 m=viewMatrix*vec4(b,1.); m.xy+=q*${(WIDE * 1.12).toFixed(2)}; gl_Position=projectionMatrix*m; }`, "uniform sampler2D map; uniform float shine; varying vec2 q; void main(){ float d=length(q)*1.12, disc=smoothstep(1.,.95,d), bat=texture2D(map,q*1.12/.88*.5+.5).a*step(d,.95); vec3 c=mix(vec3(1.,.93,.62)*(1.12-.22*d*d),vec3(.05,.03,.09),bat); gl_FragColor=vec4(c,shine*max(disc*.96,.30*smoothstep(1.12,1.,d))); }", {b:{value:over}});
  ray.renderOrder = 8; sign.renderOrder = 9; badge.renderOrder = 10; ray.visible = sign.visible = false;
  spot(41.6, -3.6, () => night > 0 ? "" : w("lamp"), () => { if (night > 0) return; night = 8; sky.dark = 7.4; api.play("off"); api.medal("bat"); }, {r:2, y:2.3});
  beats.push(dt => { if (night <= 0) return; night -= dt; const t = 8 - night;
    /* it catches with a flicker, unless you've asked for less motion */
    shine.value = clamp((t - .25) * 3) * clamp(night * 1.6) * (api.calm || t > .95 ? 1 : .72 + .28 * Math.sin(t * 34)); ray.visible = sign.visible = shine.value > .01;
    bats.forEach((o, i) => { const u = t - i * .10; o.visible = u > 0 && night > 0; o.position.set(41.6 - u * 3.2 + Math.sin(u * 3 + i) * .8, 1.6 + u * 1.1 + Math.sin(u * 5 + i * 2) * .4, -3.6 + Math.sin(i * 2.4) * u * .9); o.rotation.set(.5, -1.2, Math.sin(U.uTime.value * 16 + i) * .5); }); });

  /* ---------- a web that holds ---------- */
  put("webposts", 43.5, -24); const web = put("web", 43.5, -24, {y:.9}); let dip = 0, dv = 0, bounced = 0;
  beats.push((dt, me) => { dv += (-120 * dip - 7 * dv) * dt; dip += dv * dt; web.scale.y = 1 + dip * 6; if (api.live && Math.hypot(me.x - 43.5, me.z + 24) < 1.75 && me.air < 1.0 && me.vy <= 0 && !me.swim) { api.bounce(Math.min(13, 8 + bounced * 1.6)); dv = -5; api.play("bell", bounced); if (++bounced === 3) api.medal("web"); } else if (Math.hypot(me.x - 43.5, me.z + 24) > 3) bounced = 0; });

  /* ---------- a stage, a chair, and a bus that costs nothing ---------- */
  put("stage", 38.4, 32.2, {r:.25}); wall([36.4, 32.7, 1.1], [37.7, 32.4, 1.2], [39.1, 32.0, 1.2], [40.4, 31.7, 1.1]); put("chair", 35.0, 35.1, {r:.7, s:1.15}); wall([35, 35.1, .45]); many("rose", [[36.2, 34.7, 0, .95], [36.8, 34.4, 1, 1.1], [40.6, 33.5, 2, 1], [41.1, 33.3, 3, 1.15], [41.6, 33.0, 4, .95]]);
  spot(38.7, 33.9, () => w("mic"), () => { sky.dawn = 25; api.play("chord"); api.open(); puff(38.7, 1.8, 33.9, 70, {speed:3, up:2, life:2}); api.medal("rally"); }, {r:1.9, y:3});
  put("bus", 31.6, 40.4, {r:1.2}); wall([30.2, 39.9, 1], [31.6, 40.4, 1], [33, 40.9, 1]); put("stopsign", 29.0, 38.8, {r:.4}); wall([29, 38.8, .15]); put("stopsign", 20.0, -32.4, {r:.4}); wall([20, -32.4, .15]);
  spot(29.9, 38.4, () => w("bus"), () => { api.play("ring"); api.go(20.6, -31.4, w("bus north")); api.medal("bus"); }, {r:2.1, y:2.9}); spot(20.0, -32.4, () => w("bus"), () => { api.play("ring"); api.go(29.6, 37.8, w("bus south")); }, {r:1.6, y:2.9});
};
