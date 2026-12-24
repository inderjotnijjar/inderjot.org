/* Walk the field: five questions, planted, and one sunflower who got up to visit them.
   Three.js draws it, cannon-es gives things weight, the models are made by make/models.py. No build step. */
import * as T from "../lib/three.min.js";
import { U, V, stage } from "./gl.js";
import { fetchAll, makeWorld, BRIDGE, TOLL } from "./world.js";
import { makeYou } from "./you.js";
import { sound } from "./sound.js";

const $ = id => document.getElementById(id), doc = document.body, TAU = Math.PI * 2;
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches, coarse = matchMedia("(pointer: coarse)").matches;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ease = (dt, k) => 1 - Math.exp(-dt * k), angle = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const items = [...document.querySelectorAll("#list li")], view = $("view");
doc.classList.toggle("touch", coarse);

/* ---------- loading: a seed head fills, one seed at a time, on the golden angle ---------- */
const seeds = (() => {
  const c = $("seeds"), x = c.getContext("2d"), n = 233, k = Math.min(2, devicePixelRatio); c.width = c.height = 260 * k; let shown = 0, want = 0, done;
  const all = new Promise(r => { done = r; });
  const draw = () => { shown = Math.min(want * n, shown + Math.max(1.6, (want * n - shown) * .12)); x.setTransform(k, 0, 0, k, 130 * k, 130 * k); x.clearRect(-130, -130, 260, 260);
    for (let i = 0; i < n; i++) { const r = 7.4 * Math.sqrt(i + .5), a = i * 2.399963, on = clamp(shown - i), s = 1.1 + on * (1.4 + r / 70); x.beginPath(); x.arc(Math.cos(a) * r, Math.sin(a) * r, s, 0, TAU); x.fillStyle = on ? `rgba(255,${200 - r * .7 | 0},${90 - r * .5 | 0},${.35 + on * .65})` : "rgba(255,226,190,.16)"; x.fill(); }
    if (shown >= n - .5) done(); else requestAnimationFrame(draw); };
  draw(); return {to:v => { want = Math.max(want, v); }, all};
})();

let renderer; const fail = () => { doc.classList.add("plain"); $("noview").hidden = false; $("read").hidden = true; };
try { renderer = new T.WebGLRenderer({canvas:view, antialias:false, powerPreference:"high-performance"}); } catch (e) { fail(); throw e; }
renderer.outputColorSpace = T.LinearSRGBColorSpace; /* the shaders already work in screen colours */ renderer.setClearColor(0x160D22, 1); renderer.autoClear = false; renderer.info.autoReset = false;
let files; try { files = await fetchAll(v => seeds.to(v * .96)); } catch (e) { fail(); throw e; }

const scene = new T.Scene(), camera = new T.PerspectiveCamera(28, 1, 4, 170), look = stage(renderer, scene, camera, coarse);
const world = makeWorld(scene, files, coarse), you = makeYou(files.models); scene.add(you.root); you.root.scale.setScalar(1.14);

/* ---------- you, and a camera that follows but never turns ---------- */
const me = {x:0, y:0, z:8, vx:0, vy:0, vz:0, air:0, hops:0, face:.6, turn:0, phase:0, rest:9, flip:0, speed:0}, cam = {yaw:.61, tilt:.72, zoom:1, near:0, side:0, at:null, focus:V(0, 0, 8)};
const RIGHT = V(Math.cos(cam.yaw), 0, -Math.sin(cam.yaw)), AHEAD = V(-Math.sin(cam.yaw), 0, -Math.cos(cam.yaw));
let ratio = Math.min(devicePixelRatio, coarse ? 1.5 : 1.75), going = false, near = -1, ended = false, day = 0, menu = false; const seen = new Set();
const tall = () => camera.aspect < .8, unzoom = () => tall() ? 1.45 : camera.aspect < 1.2 ? 1.15 : 1;

/* ---------- hands ---------- */
const keys = new Set(), KEY = {ArrowUp:"f", KeyW:"f", ArrowDown:"b", KeyS:"b", ArrowLeft:"l", KeyA:"l", ArrowRight:"r", KeyD:"r"}; let hold = null, moved = 0;
const jump = () => { if (me.hops > 1) return; me.vy = me.hops ? 5.6 : 6.4; if (me.hops && !reduce) me.flip = 1; me.hops++; me.air = Math.max(me.air, .01); you.squeeze(-2.6); sound.hop(); };
addEventListener("keydown", e => {
  if (!going || e.metaKey || e.ctrlKey || e.altKey || doc.classList.contains("plain")) return;
  if (e.key === "Escape" && menu) return places(false); const k = KEY[e.code]; if (k && !menu) { keys.add(k); e.preventDefault(); } if (e.key === "Shift") keys.add("run");
  if (e.code === "Space" && !e.repeat && !e.target.closest("a,button")) { jump(); e.preventDefault(); } if (e.code === "KeyE" && !e.repeat) act();
});
addEventListener("keyup", e => { keys.delete(KEY[e.code]); if (e.key === "Shift") keys.delete("run"); }); addEventListener("blur", () => { keys.clear(); hold = null; });
/* hold the mouse, or a thumb, and walk toward it */
view.addEventListener("pointerdown", e => { if (!going || (e.pointerType !== "touch" && e.button)) return; view.setPointerCapture(e.pointerId); const touch = e.pointerType === "touch"; hold = {id:e.pointerId, touch, x0:e.clientX, y0:e.clientY, x:e.clientX, y:e.clientY, t:e.timeStamp, still:true}; if (touch) { $("stick").style.transform = `translate(${e.clientX}px,${e.clientY}px)`; } });
view.addEventListener("pointermove", e => { if (!hold || hold.id !== e.pointerId) return; hold.x = e.clientX; hold.y = e.clientY; if (hold.touch) { const dx = hold.x - hold.x0, dy = hold.y - hold.y0, d = Math.hypot(dx, dy); if (d > 8) { hold.still = false; $("stick").classList.add("on"); const m = Math.min(1, 46 / d); $("stick").firstElementChild.style.transform = `translate(${dx * m}px,${dy * m}px)`; } } });
["pointerup", "pointercancel", "lostpointercapture"].forEach(t => view.addEventListener(t, e => { if (!hold || hold.id !== e.pointerId) return; if (t === "pointerup" && hold.touch && hold.still && e.timeStamp - hold.t < 300) jump(); hold = null; $("stick").classList.remove("on"); }));
view.addEventListener("contextmenu", e => e.preventDefault()); let mouse = {x:innerWidth * .4, y:innerHeight * .5}; addEventListener("pointermove", e => { mouse = {x:e.clientX, y:e.clientY}; });

/* ---------- the paper: cards, places, buttons ---------- */
const card = $("card"), pips = [...$("pips").children];
const bloom = i => { const p = world.places[i]; if (seen.has(i)) return; seen.add(i); pips[i].classList.add("on"); $("pips").setAttribute("aria-label", `${seen.size} of 5 questions visited`); p.want = 1; world.puff(p.x, 3.6, p.z + .3, coarse ? 50 : 120, {speed:3.6, up:1.4, life:1.8}); sound.chord(); you.wave(); };
const showCard = i => { near = i; card.classList.toggle("on", i >= 0); card.inert = i < 0; if (i < 0) return; $("cardbody").replaceChildren(...[...items[i].childNodes].map(n => n.cloneNode(true))); $("num").textContent = `${i + 1} of 5`; card.dataset.i = i; bloom(i); };
const ACTS = [["Pull the plug", "Plug it back in"], ["Share the light", "Gather the light"], ["Tip the scale", "Tip it back"], ["Open the shades", "Close the shades"], ["Switch on the servers", "Switch them off"]];
let reach = -1; const act = () => { if (reach < 0) return; const p = world.places[reach]; p.on = !p.on; sound.clunk(); you.squeeze(1.4); $("act").lastChild.textContent = ACTS[reach][+p.on]; };
$("act").addEventListener("click", () => { act(); view.focus({preventScroll:true}); });
const places = on => { menu = on; $("places").classList.toggle("on", on); $("places").inert = !on; $("go").setAttribute("aria-expanded", on); if (on) { keys.clear(); $("places").querySelector("button").focus(); } else view.focus({preventScroll:true}); };
$("go").addEventListener("click", () => places(!menu));
items.forEach((li, i) => { const b = document.createElement("button"); b.type = "button"; b.textContent = li.querySelector("h2").textContent; b.addEventListener("click", () => { places(false); visit(i); }); const l = document.createElement("li"); l.append(b); $("placelist").append(l); });
/* the short way: fade out, stand you beside the flower, fade in */
let fade = 0, fadeTo = 0, then = null; const visit = i => { fadeTo = 1; then = () => { const p = world.places[i]; if (p.z < -17) world.pay(); me.x = p.x - .4; me.z = p.z + 2; me.y = me.air = me.vx = me.vz = 0; me.face = cam.yaw; cam.focus.set(p.x, 0, p.z); fadeTo = 0; count(); }; };
const count = () => { $("got").textContent = world.got(); $("drops").setAttribute("aria-label", `${world.got()} of ${world.total} raindrops`); }; count(); $("all").textContent = world.total;
$("sound").addEventListener("click", () => { const on = $("sound").getAttribute("aria-pressed") !== "true"; sound.set(on); $("sound").setAttribute("aria-pressed", on); $("sound").querySelector("span").textContent = on ? "Sound on" : "Sound off"; });
$("read").addEventListener("click", () => { const on = !doc.classList.contains("plain"); doc.classList.toggle("plain", on); $("read").querySelector("span").innerHTML = on ? "Back to the field" : `Read<span class="long"> as a list</span>`; $("read").setAttribute("aria-pressed", on); keys.clear(); hold = null; if (!on) { last = 0; requestAnimationFrame(loop); } });
$("start").addEventListener("click", () => { going = true; doc.classList.add("going"); view.focus({preventScroll:true}); you.wave(); sound.chord(); });
$("stay").addEventListener("click", () => { $("end").classList.remove("on"); $("end").inert = true; view.focus({preventScroll:true}); });
const finish = () => { ended = true; const n = world.got(); $("carried").textContent = n ? `You gathered ${n === world.total ? "every drop of rain" : n + (n === 1 ? " drop" : " drops") + " of rain on the way"}. ` : ""; $("end").classList.add("on"); $("end").inert = false; };
const on = {get live() { return going; }, drop:n => { count(); $("drops").classList.remove("pop"); void $("drops").offsetWidth; $("drops").classList.add("pop"); sound.bell((n - 1) % 10, .09); if (n === TOLL) sound.chord(); }, hush:() => sound.hush(), splash:() => sound.splash()};
const tags = items.map((li, i) => { const d = document.createElement("div"); d.className = "tag"; d.innerHTML = "<i></i><b></b>"; d.lastChild.textContent = li.querySelector("h2").textContent; $("tags").append(d); return d; }), v3 = V();
const spot = (x, y, z) => { v3.set(x, y, z).project(camera); return [(v3.x + 1) / 2 * innerWidth, (1 - v3.y) / 2 * innerHeight]; };

/* ---------- moving ---------- */
const crossing = (x, z) => Math.abs(x) < BRIDGE.wide + .12 && Math.abs(z - BRIDGE.z) < BRIDGE.half + .3;
const canStand = (x, z) => (crossing(x, z) || world.plan(x, z, 2) < .42) && Math.hypot(x / 58, z / 56) < 1 && !(Math.abs(z - BRIDGE.z) < BRIDGE.half && Math.abs(x) > BRIDGE.wide && Math.abs(x) < BRIDGE.wide + .6);
const step = dt => {
  let sx = (keys.has("r") ? 1 : 0) - (keys.has("l") ? 1 : 0), sy = (keys.has("f") ? 1 : 0) - (keys.has("b") ? 1 : 0), pull = Math.hypot(sx, sy) ? (keys.has("run") ? 1 : .6) : 0;
  if (hold && !pull && !menu) { if (hold.touch) { if (!hold.still) { sx = hold.x - hold.x0; sy = hold.y0 - hold.y; pull = clamp(Math.hypot(sx, sy) / 60, .3, 1); } } else { const [px, py] = spot(me.x, me.y + .7, me.z); sx = hold.x - px; sy = (py - hold.y) / Math.sin(cam.tilt); const d = Math.hypot(sx, sy); pull = d < 26 ? 0 : d > Math.min(innerWidth, innerHeight) * .36 || keys.has("run") ? 1 : .6; } }
  const l = Math.hypot(sx, sy) || 1, top = pull * 8.8, wx = (RIGHT.x * sx + AHEAD.x * sy) / l * top, wz = (RIGHT.z * sx + AHEAD.z * sy) / l * top, k = ease(dt, me.air > .05 ? 2.5 : pull ? 8 : 10);
  me.vx += (wx - me.vx) * k; me.vz += (wz - me.vz) * k; let x = me.x + me.vx * dt, z = me.z + me.vz * dt;
  /* things you can't walk through push you round them */
  for (const w of world.walls) { const dx = x - w.x, dz = z - w.z, r = w.r + .36, d = dx * dx + dz * dz; if (d < r * r) { const s = Math.sqrt(d) || .01, n = (me.vx * dx + me.vz * dz) / s; x = w.x + dx / s * r; z = w.z + dz / s * r; if (n < 0) { me.vx -= dx / s * n; me.vz -= dz / s * n; } } }
  if (!world.open() && z < -9.9 && me.z >= -9.9 - .5 && Math.abs(x) < 3.4 && z > -13) { if (me.vz < -2) { sound.thump(4); $("toll").classList.remove("no"); void $("toll").offsetWidth; $("toll").classList.add("no"); } z = Math.max(z, -9.9); me.vz = Math.max(0, me.vz); }
  if (!canStand(x, z)) { if (canStand(x, me.z)) { z = me.z; me.vz = 0; } else if (canStand(me.x, z)) { x = me.x; me.vx = 0; } else { x = me.x; z = me.z; me.vx = me.vz = 0; } }
  const gone = Math.hypot(x - me.x, z - me.z); me.x = x; me.z = z; me.speed = Math.hypot(me.vx, me.vz); moved += gone; if (moved > 9) doc.classList.add("knows");
  const floor = crossing(x, z) ? BRIDGE.y(z) : -1.35 * world.plan(x, z, 2), was = me.air; if (me.hops) { me.vy -= 17 * dt; me.air += me.vy * dt; if (me.air <= 0) { you.squeeze(clamp(-me.vy * .34, 0, 2.8)); sound.step(); world.puff(x, floor + .1, z, 8, {what:floor < -.2 ? .2 : .4, speed:1.4, up:.6, life:.5}); me.air = me.vy = me.hops = 0; } }
  me.y += (floor - me.y) * ease(dt, 18); const old = me.phase; me.phase += gone * (2.5 - clamp(me.speed / 9) * .85);
  if (!me.air && Math.floor(old / Math.PI) !== Math.floor(me.phase / Math.PI)) { if (floor < -.1) { sound.splash(); world.puff(x, -.25, z, 8, {what:.2, speed:1.3, up:1.4, life:.5}); } else { sound.step(); if (me.speed > 6) world.puff(x - me.vx * .04, floor + .06, z - me.vz * .04, 2, {what:.4, speed:.6, up:.4, life:.5}); } }
};
const place = dt => {
  const p = near >= 0 ? world.places[near] : reach >= 0 ? world.places[reach] : null, still = me.speed < 1.4, t = U.uTime.value;
  cam.near += ((p && still ? 1 : 0) - cam.near) * (reduce ? 1 : ease(dt, 2.4)); if (p) cam.at = p; const n = cam.near, q = cam.at || world.places[0]; cam.side += ((near >= 0 ? 1 : 0) - cam.side) * (reduce ? 1 : ease(dt, 2.4));
  /* a little ahead of you as you run; settling on the whole scene when you stop at a question */
  const lead = reduce ? 0 : .28, gx = me.x + me.vx * lead, gz = me.z + me.vz * lead, off = tall() ? 0 : 4.1 * cam.side, down = tall() ? 5.2 * cam.side : 0;
  const px = (q.x * .5 + q.at[0] * .5) + RIGHT.x * off - AHEAD.x * down, pz = (q.z * .5 + q.at[1] * .5) + RIGHT.z * off - AHEAD.z * down;
  const hx = going ? 0 : tall() ? 0 : -2.9, hy = going ? 0 : tall() ? -2.7 : -.2, k = going ? (reduce ? 1 : ease(dt, 4.2)) : 1;
  cam.focus.x += (gx + (px - gx) * n + RIGHT.x * hx + AHEAD.x * hy - cam.focus.x) * k; cam.focus.z += (gz + (pz - gz) * n + RIGHT.z * hx + AHEAD.z * hy - cam.focus.z) * k; cam.focus.y += (.8 + n * 1.1 + me.air * .15 - cam.focus.y) * ease(dt, 4);
  const z = going ? unzoom() * (1 + clamp(me.speed / 9) * .10 * (1 - n)) * (1 + (q.zoom - 1) * n) : tall() ? .92 : .68; cam.zoom += (z - cam.zoom) * (going ? (reduce ? 1 : ease(dt, 1.9)) : 1);
  const D = 29 * cam.zoom, c = Math.cos(cam.tilt) * D; camera.position.set(cam.focus.x + Math.sin(cam.yaw) * c, cam.focus.y + Math.sin(cam.tilt) * D, cam.focus.z + Math.cos(cam.yaw) * c); camera.lookAt(cam.focus); camera.updateMatrixWorld();
  U.uEye.value.copy(camera.position); U.uFocus.value.set(cam.focus.x, 0, cam.focus.z); world.uPx.value = innerHeight * ratio / (2 * Math.tan(14 * Math.PI / 180));
  /* you: facing where you walk, and turning to look back at whoever holds the mouse once you stop */
  me.rest = me.speed < .5 && !me.air ? me.rest + dt : 0; const back = me.rest > .8, want = back ? cam.yaw - .1 : me.speed > .5 ? Math.atan2(me.vx, me.vz) : me.face, d = angle(want, me.face); me.face += d * (reduce ? 1 : ease(dt, back ? 5 : 12)); me.turn += (clamp(d * 4, -4, 4) - me.turn) * ease(dt, 8); me.flip = Math.max(0, me.flip - dt * 1.9);
  const [hxp, hyp] = spot(me.x, me.y + 1.4, me.z), eyes = back && !coarse ? [clamp((mouse.x - hxp) / 420, -1, 1), clamp((mouse.y - hyp) / 380, -1, 1)] : [0, back ? -.35 : 0];
  const bob = you.pose(dt, {phase:me.phase, speed:me.speed, air:me.air, vy:me.vy, look:eyes, idle:back, t, turn:me.turn}); you.root.position.set(me.x, me.y + me.air + bob, me.z); you.root.rotation.set(back ? -.16 : 0, me.face + (1 - (1 - me.flip) ** 2) * TAU, 0); U.uYou.value.set(me.x, me.y + me.air, me.z);
  /* every flower you open brings the sun up */
  day += (seen.size / 5 - day) * ease(dt, .55); U.uDay.value = day; const a = -.95 + day * .45, h = .52 + day * .36; U.uSun.value.set(Math.sin(a) * Math.cos(h), Math.sin(h), Math.cos(a) * Math.cos(h)).normalize();
  if (going && U.uReveal.value < 110) U.uReveal.value = reduce ? 110 : U.uReveal.value + dt * (5 + U.uReveal.value * .85);
  fade += clamp(fadeTo - fade, -dt * 3, dt * 3); look.last.uniforms.uFade.value = fade; look.last.uniforms.uSoft.value = going ? 1 : 0; if (fade >= 1 && then) { then(); then = null; }
};
const paper = () => {
  let best = -1, bd = near >= 0 ? 4.3 : 3.3; world.places.forEach((p, i) => { const d = Math.hypot(me.x - p.x, me.z - p.z); if (d < bd) { bd = d; best = i; } }); if (going && best !== near && !then) { showCard(best); if (best < 0 && seen.size === 5 && !ended) finish(); }
  let r = -1; world.levers.forEach((l, i) => { if (Math.hypot(me.x - l.x, me.z - l.z) < 2.1) r = i; }); if (r !== reach) { reach = r; $("act").classList.toggle("on", r >= 0); $("act").inert = r < 0; if (r >= 0) $("act").lastChild.textContent = ACTS[r][+world.places[r].on]; }
  if (r >= 0) { const l = world.levers[r], [x, y] = spot(l.x, 1.7, l.z); $("act").style.transform = `translate(-50%,-100%) translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; }
  const toll = going && !world.open() && Math.hypot(me.x, me.z + 10) < 9; $("toll").classList.toggle("on", toll); if (toll) { const [x, y] = spot(.2, 2.1, -10.3); $("toll").style.transform = `translate(-50%,-100%) translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; }
  /* where the unopened ones are: their names when you can see them, an arrow at the edge when you can't */
  const W = innerWidth, H = innerHeight, m = coarse ? 34 : 44; tags.forEach((el, i) => { const p = world.places[i], [x, y] = spot(p.x, 4.7, p.z), out = x < m || x > W - m || y < 96 || y > H - 110, show = going && near < 0 && !menu && !seen.has(i) && U.uReveal.value > 40; el.classList.toggle("on", show); el.classList.toggle("far", out); if (!show) return; const cx = clamp(x, m, W - m), cy = clamp(y, 96, H - 110); el.style.transform = `translate(${cx.toFixed(1)}px,${cy.toFixed(1)}px)`; if (out) el.firstChild.style.transform = `rotate(${Math.atan2(y - cy, x - cx).toFixed(2)}rad)`; });
};

/* ---------- each frame ---------- */
const size = () => { renderer.setPixelRatio(ratio); renderer.setSize(innerWidth, innerHeight, false); look.size(Math.round(innerWidth * ratio), Math.round(innerHeight * ratio)); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }; addEventListener("resize", size); size();
let last = 0, slow = 0, frames = 0, level = 0, trial = null, capped = false; const LEVELS = [[1, 1], [.75, .6], [.58, .35]], base = {ratio, blades:world.lawn.geometry.instanceCount}, fixed = new URLSearchParams(location.search).has("fixed");
const set = l => { level = l; ratio = Math.max(.75, base.ratio * LEVELS[l][0]); world.lawn.geometry.instanceCount = Math.round(base.blades * LEVELS[l][1]); size(); };
/* slow frames: draw a lighter picture. If that is no faster, the browser is holding the frame rate and the computer is fine, so put it back. */
const pace = avg => { if (avg <= 22 || capped) { trial = null; return; } if (trial && avg < 36 && avg > trial.avg * .92) { capped = true; set(trial.level); return; } if (level === 2) return; trial = trial || {avg, level}; set(level + 1); };
const loop = now => {
  if (doc.classList.contains("plain")) return; const raw = last ? now - last : 16; last = now; const dt = Math.min(.05, raw / 1000); U.uTime.value += dt * (reduce ? .3 : 1); renderer.info.reset();
  if (going && !then) step(dt); place(dt); world.step(dt, {...me, y:me.y + me.air}, on); world.sow(dt, me, cam, camera.aspect); paper(); look.draw();
  if (raw < 400 && !fixed && going) { slow += raw; if (++frames === 60) { pace(slow / frames); slow = frames = 0; } } requestAnimationFrame(loop);
};
/* for checking the page by hand from the console */
window.field = {me, cam, world, seen, visit, jump, act, U, run:s => { for (let i = 0; i < s * 30; i++) { U.uTime.value += 1 / 30; if (!then) step(1 / 30); place(1 / 30); world.step(1 / 30, {...me, y:me.y + me.air}, on); world.sow(1 / 30, me, cam, camera.aspect); paper(); } }, state:() => ({x:+me.x.toFixed(2), z:+me.z.toFixed(2), near, reach, seen:[...seen], day:+day.toFixed(2), got:world.got(), level, ratio, crops:world.counts(), triangles:renderer.info.render.triangles, calls:renderer.info.render.calls})};
place(0); world.step(0, {...me, y:0}, on); seeds.to(1); requestAnimationFrame(loop); await seeds.all; doc.classList.add("ready"); $("start").disabled = false;
