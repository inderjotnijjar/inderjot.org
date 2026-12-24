/* The second handful of things to find: lanterns, a mustard field, a shelf, a screen, a stage. Same rules as finds.js. */
import * as T from "../lib/three.min.js";
import { U, V, paint } from "./gl.js";

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ease = (dt, k) => 1 - Math.exp(-dt * k), TAU = Math.PI * 2;
/* where crops and trees shouldn't grow */
export const CLEAR2 = [[0, 38.5, 5.4], [-22, 44, 6.2], [20.5, 43.5, 4.8], [-9, 33, 2.2], [9.6, 34.6, 2.6], [38.2, 32.6, 4], [31.6, 40.2, 3.6], [-37.5, 31.5, 3], [-42, 24, 2.9], [43.5, -24, 3.2], [0, -49.6, 4.6], [-16, -50.4, 4], [17, -49.8, 2.4], [-36.6, -39, 3.6], [41.6, -3.6, 1.6]];

export const makeMore = ({put, many, mesh, scene, puff, api, spot, beats, wall, sky}) => {
  const flash = v => { U.uFlash.value = api.calm ? .12 : v; };

  /* ---------- seven lanterns, and the one in the middle ---------- */
  put("pedestal", 0, 38.5); wall([0, 38.5, 1.2]); const FELT = [["Rage", [1, .16, .12]], ["Greed", [1, .30, .02]], ["Fear", [1, .84, .06]], ["Will", [.06, .80, .18]], ["Hope", [.08, .28, 1]], ["Compassion", [.30, .12, .85]], ["Love", [1, .24, .70]]], DARK = [.05, .04, .08], PANE = [1.00, 0.85, 0.54];
  const beam = (x, z, c, wide) => { const o = put("beamblade", x, z, {y:1.2, mat:paint("", {uTint:{value:V(...c)}})}); o.scale.set(wide, .001, wide); return o; };
  const seven = FELT.map(([name, c], i) => { const a = Math.PI * (1.08 + i * 1.34 / 6) + .28, x = Math.cos(a) * 4.1, z = 38.5 - Math.sin(a) * 4.1, tint = V(...DARK); put("lantern", x, z, {r:-a, s:1.1}); put("lamp", x, z, {r:-a, s:1.1, mat:paint("", {uTint:{value:tint}})}); wall([x, z, .3]); return {name, c, tint, x, z, on:false, k:0, pane:V(...c.map((v, j) => v / PANE[j])), up:beam(x, z, c, 2.2)}; });
  const mid = V(...DARK), white = beam(0, 38.5, [1, 1, 1], 7); put("lantern", 0, 38.5, {y:.4, s:1.5}); put("lamp", 0, 38.5, {y:.4, s:1.5, mat:paint("", {uTint:{value:mid}})}); let all = 0, glow = 0;
  seven.forEach((l, i) => spot(l.x, l.z, () => l.on ? "" : "Light it", () => { l.on = true; api.play("bell", i); api.say(l.x, 3, l.z, l.name, 2.6); puff(l.x, 1.8, l.z, 26, {speed:1.8, up:1.2}); if (seven.every(q => q.on)) { all = 14; flash(.5); api.play("chord"); api.medal("lanterns"); } }, {r:1.9, y:2.5}));
  beats.push(dt => { if (all > 0 && (all -= dt) <= 0) seven.forEach(l => { l.on = false; }); glow += ((all > 0 ? 1 : 0) - glow) * ease(dt, 2.5); mid.set(...DARK).lerp(V(2.4, 2.4, 2.4), glow); white.scale.y = Math.max(.001, glow * 9); white.position.y = 2.7 - .34 * white.scale.y; white.visible = glow > .01; seven.forEach(l => { l.k += ((l.on ? 1 : 0) - l.k) * ease(dt, 4); l.tint.set(...DARK).lerp(l.pane, l.k); l.up.scale.y = Math.max(.001, l.k * (1.6 + glow * 5)); l.up.position.y = 1.75 - .34 * l.up.scale.y; l.up.visible = l.k > .01; }); });

  /* ---------- a mustard field, a drum, and room to open your arms ---------- */
  const gold = []; for (let i = 0; i < 420; i++) { const a = i * 2.39996, r = Math.sqrt(i / 420) * 5.7, x = -22 + Math.cos(a) * r, z = 44 + Math.sin(a) * r; if (Math.hypot(x + 21.6, z - 43.4) < 1.1 || Math.hypot(x + 18.4, z - 41.2) < 1.3 || Math.hypot(x + 25, z - 45.4) < 1.7) continue; gold.push([x, z, i, 1 + (i * 7 % 5) * .08]); }
  many("mustard", gold, paint("LEAF")).frustumCulled = true; put("tractor", -25, 45.4, {r:.9}); wall([-25.5, 45.1, .8], [-24.4, 45.8, .8]); put("dhol", -18.4, 41.2, {r:.3, s:1.15}); wall([-18.4, 41.2, .55]);
  spot(-18.4, 41.2, "Play the dhol", () => { api.play("dhol"); api.dance(); api.medal("dhol"); for (let i = 0; i < 6; i++) setTimeout(() => puff(-18.4, 1.3, 41.2, 10, {speed:2}), i * 420); }, {r:2, y:2.2});
  spot(-21.6, 43.4, "Open your arms", () => { api.open(); api.play("chord"); puff(-21.6, 1.2, 43.4, 90, {speed:3, up:2.4, life:2.4}); api.medal("arms"); }, {r:1.5, y:3});

  /* ---------- movie night ---------- */
  put("moviescreen", 20.5, 41.6); wall([18.2, 41.9, .6], [19.4, 41.9, .6], [20.5, 41.9, .6], [21.6, 41.9, .6], [22.8, 41.9, .6]); const reels = [0, 1, 2].map(i => { const o = put("reel" + i, 20.5, 41.76, {y:2.95}); o.visible = !i; return o; }); let reel = 0;
  spot(20.5, 43.6, "Movie night", () => { reel = (reel + 1) % 3; reels.forEach((o, i) => { o.visible = i === reel; }); api.play("tick"); api.sheet("films"); api.medal("movies"); }, {r:2, y:2.4});

  /* ---------- tea ---------- */
  put("teatable", 9.6, 34.6, {r:.4}); wall([9.6, 34.6, 1]); let steam = 0; spot(9.6, 34.6, "Share some tea", () => { steam = 7; api.play("pour"); api.say(9.6, 2.4, 34.6, "Jasmine.", 2.6); api.medal("tea"); }, {r:2.7, y:1.8});
  beats.push(dt => { steam -= dt; if (Math.random() < dt * (steam > 0 ? 14 : 1.6)) puff(10.1, 1.1, 34.4, 1, {what:.4, speed:.15, up:.9, life:1.6}); });

  /* ---------- a sundial, which can be asked or stopped ---------- */
  put("sundial", -9, 33, {r:-.3}); wall([-9, 33, 1.1]); let asked = 0; spot(-9, 33, () => asked % 2 ? "Stop time" : "What time is it?", () => { if (asked++ % 2) { sky.stop = 5; api.play("tick"); api.medal("stop"); } else { api.say(-9, 2.5, 33, "Adventure time.", 2.6); api.play("bell", 4); api.medal("adventure"); } }, {r:2.7, y:1.9});

  /* ---------- a rock, and what was left in it ---------- */
  put("anvilrock", -37.5, 31.5, {r:.4}); wall([-37.5, 31.5, 1.15]); const hilt = put("hilt", -37.4, 31.6, {y:1.0}); hilt.rotation.z = .2; let mine = false, pick = 0; const KYBER = [[.35, 1, .45], [.35, .62, 1], [.78, .42, 1], [1, .86, .30]];
  spot(-37.5, 31.5, () => mine ? "Put it back" : "Pick it up", () => { mine = !mine; hilt.visible = !mine; if (mine) { api.kyber.set(...KYBER[pick++ % 4]); api.medal("saber"); } api.wear("saber", mine); api.play("hum"); }, {r:2.7, y:2.4});

  /* ---------- an even trade ---------- */
  put("alchemy", -42, 24); let trade = 0; spot(-42, 24, "Make a trade", () => { trade = 1; flash(.35); api.play("zap"); for (let i = 0; i < 12; i++) puff(-42 + Math.cos(i / 12 * TAU) * 1.9, .2, 24 + Math.sin(i / 12 * TAU) * 1.9, 6, {what:.2, speed:.9, up:2.6}); api.swap(); api.medal("trade"); }, {r:2, y:2.6});

  /* ---------- the machine, and a field of hats ---------- */
  put("coil", 0, -49.8); wall([0, -49.8, 1.35]); const hats = Array.from({length:13}, (_, i) => { const a = i * 2.39996 + .9, r = 2.2 + (i % 4) * .55, o = put("tophat", Math.cos(a) * r, -49.8 + Math.sin(a) * r * .8, {r:i, s:.95}); o.rotation.z = (i % 3 - 1) * .13; o.visible = i < 2; return o; }), arc = put("strike", 0, -49.8, {y:3.4}); arc.visible = false; let worn = 2, spark = 0;
  spot(0, -49.8, "Throw the switch", () => { spark = .55; flash(.7); api.play("zap"); if (worn < 13) { const h = hats[worn++]; h.visible = true; puff(h.position.x, .4, h.position.z, 18, {what:.4, speed:1.4}); } if (worn === 5) api.medal("prestige"); else api.say(0, 5, -49.8, worn < 5 ? "Another hat. Nobody’s sure whose." : "Which one’s yours?", 2.6); }, {r:3.6, y:4.6});
  beats.push(dt => { spark -= dt; arc.visible = spark > 0 && (api.calm || Math.sin(spark * 70) > -.3); arc.rotation.set(.5, Math.floor(spark * 12) * 1.9, .5); });

  /* ---------- names on a wall ---------- */
  put("mural", -16, -50.6); wall([-18.4, -50.6, .6], [-17.2, -50.6, .6], [-16, -50.6, .6], [-14.8, -50.6, .6], [-13.6, -50.6, .6]); spot(-16, -49.4, "Who’s on the wall?", () => { api.sheet("people"); api.medal("wall"); }, {r:2.3, y:2.4});

  /* ---------- the bicycle ---------- */
  const bike = put("bike", 17, -49.8, {r:1.1}); let riding = false; const seat = spot(17, -49.8, () => riding ? api.speed() < 1.2 ? "Hop off" : "" : "Take the bike", () => { riding = !riding; api.play("ring"); api.wear("bike", riding); bike.visible = !riding; if (riding) api.medal("bike"); }, {r:1.9, y:2.2});
  beats.push((dt, me) => { if (riding) { seat.x = bike.position.x = me.x; seat.z = bike.position.z = me.z; bike.rotation.y = me.face; seat.r = .4; seat.y = 3.4; } else { seat.r = 1.9; seat.y = 2.2; } });

  /* ---------- a shelf with something behind it ---------- */
  put("bookcase", -36.6, -39.6, {r:.35}); wall([-38, -39.1, .55], [-37, -39.45, .55], [-36.1, -39.8, .55], [-35.2, -40.1, .55]); const hole = put("hole", -40.6, -37.6, {y:3.4, s:1.1}); let near = 0;
  spot(-36.2, -38.4, "Look through the books", () => { api.sheet("shelf"); api.medal("shelf"); }, {r:2.1, y:2.4});
  beats.push((dt, me) => { hole.rotation.y += dt * .25; hole.position.y = 3.4 + Math.sin(U.uTime.value * .4) * .12; near = clamp(1 - (Math.hypot(me.x + 38, me.z + 40) - 4) / 5); sky.fast = 1 + near * 6; });
  api.push = () => { api.play("tick"); api.say(-36.2, 4, -39.4, "The second hand moves.", 3.4); puff(-36.2, 2, -39.1, 30, {what:.4, speed:1.2}); api.medal("stay"); };

  /* ---------- under the river, more or less ---------- */
  put("pineapple", 22, -20, {y:-1.0, r:.5}); wall([22, -20, 1.1]); spot(22, -20, "Knock on the pineapple", () => { api.play("knock"); api.say(22, 3.4, -20, "Nobody’s home. The grill must be on.", 3); api.medal("pineapple"); }, {r:2.6, y:3});
  const carp = Array.from({length:7}, (_, i) => put("carp", 3, -16, {s:1.5})); let crumbs = 0; spot(0, -17, "Feed the carp", () => { crumbs = 9; api.play("bell", 1); puff(1.9, .5, -17, 16, {speed:.8, up:.8, life:1}); api.medal("carp"); }, {r:1.6, y:3.2});
  beats.push(dt => { crumbs -= dt; const t = U.uTime.value; carp.forEach((o, i) => { const r = crumbs > 0 ? .5 + i * .10 : 1.5 + i * .16, a = t * (crumbs > 0 ? 1.4 : .45) * (i % 2 ? 1 : -1) + i * 1.7, x = 3.0 + Math.cos(a) * r, z = -16.8 + Math.sin(a) * r * 1.1; o.position.x += (x - o.position.x) * ease(dt, 2); o.position.z += (z - o.position.z) * ease(dt, 2); o.position.y = -.36; o.rotation.y = -a + (i % 2 ? Math.PI : 0); }); });

  /* ---------- a lamp made of bricks ---------- */
  put("spotlight", 41.6, -3.6, {r:-2.4, s:1.15}); wall([41.6, -3.6, .75]); const bats = Array.from({length:14}, () => { const o = put("bat", 41.6, -3.6, {s:1.5}); o.visible = false; return o; }); let night = 0;
  spot(41.6, -3.6, "Switch it on", () => { if (night > 0) return; night = 6; sky.dark = 4; api.play("off"); api.medal("bat"); }, {r:2, y:2.3});
  beats.push(dt => { if (night <= 0) return; night -= dt; const t = 6 - night; bats.forEach((o, i) => { const u = t - i * .10; o.visible = u > 0 && night > 0; o.position.set(41.6 - u * 3.2 + Math.sin(u * 3 + i) * .8, 1.6 + u * 1.1 + Math.sin(u * 5 + i * 2) * .4, -3.6 + Math.sin(i * 2.4) * u * .9); o.rotation.set(.5, -1.2, Math.sin(U.uTime.value * 16 + i) * .5); }); });

  /* ---------- a web that holds ---------- */
  put("webposts", 43.5, -24); const web = put("web", 43.5, -24, {y:.9}); let dip = 0, dv = 0, bounced = 0;
  beats.push((dt, me) => { dv += (-120 * dip - 7 * dv) * dt; dip += dv * dt; web.scale.y = 1 + dip * 6; if (api.live && Math.hypot(me.x - 43.5, me.z + 24) < 1.75 && me.air < 1.0 && me.vy <= 0 && !me.swim) { api.bounce(Math.min(13, 8 + bounced * 1.6)); dv = -5; api.play("bell", bounced); if (++bounced === 3) api.medal("web"); } else if (Math.hypot(me.x - 43.5, me.z + 24) > 3) bounced = 0; });

  /* ---------- a stage, a chair, and a bus that costs nothing ---------- */
  put("stage", 38.4, 32.2, {r:.25}); wall([36.4, 32.7, 1.1], [37.7, 32.4, 1.2], [39.1, 32.0, 1.2], [40.4, 31.7, 1.1]); put("chair", 35.0, 35.1, {r:.7, s:1.15}); wall([35, 35.1, .45]); many("rose", [[36.2, 34.7, 0, .95], [36.8, 34.4, 1, 1.1], [40.6, 33.5, 2, 1], [41.1, 33.3, 3, 1.15], [41.6, 33.0, 4, .95]]);
  spot(38.7, 33.9, "Take the mic", () => { sky.dawn = 25; api.play("chord"); api.open(); puff(38.7, 1.8, 33.9, 70, {speed:3, up:2, life:2}); api.medal("rally"); }, {r:1.9, y:3});
  put("bus", 31.6, 40.4, {r:1.2}); wall([30.2, 39.9, 1], [31.6, 40.4, 1], [33, 40.9, 1]); put("stopsign", 29.0, 38.8, {r:.4}); wall([29, 38.8, .15]); put("stopsign", 20.0, -32.4, {r:.4}); wall([20, -32.4, .15]);
  spot(29.9, 38.4, "Catch the bus", () => { api.play("ring"); api.go(20.6, -31.4, "No fare. Doors open on the north side."); api.medal("bus"); }, {r:2.1, y:2.9}); spot(20.0, -32.4, "Catch the bus", () => { api.play("ring"); api.go(29.6, 37.8, "Back where you started, for free."); }, {r:1.6, y:2.9});
};
