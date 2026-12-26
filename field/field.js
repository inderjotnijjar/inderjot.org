/* Walk the field: five questions, planted, and one sunflower who got up to visit them.
   Three.js draws it, cannon-es gives things weight, the models are made by make/models.py. No build step. */
import * as T from "../lib/three.min.js";
import { U, V, stage } from "./gl.js";
import { fetchAll, makeWorld, BRIDGE, TOLL } from "./world.js";
import { makeYou, makeBear, makeBoth, KYBER } from "./you.js";
import { ART, GROUPS } from "./medals.js";
import { dealer } from "./cards.js";
import { sound } from "./sound.js";
import { makePlaying } from "./playing.js";

/* every word comes from ../copy.txt */
const { copy } = window; await copy.ready; const F = (key, fills, other) => copy.t(`field/${key}`, fills, other);
const $ = id => document.getElementById(id), doc = document.body, TAU = Math.PI * 2;
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches, coarse = matchMedia("(pointer: coarse)").matches;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ease = (dt, k) => 1 - Math.exp(-dt * k), angle = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
document.querySelectorAll("[data-list]").forEach(el => el.replaceChildren(...copy.list(el.dataset.list).map(([name, by]) => { const li = document.createElement("li"), b = document.createElement("b"); b.textContent = name; li.append(b); if (by) { const s = document.createElement("span"); s.textContent = by; li.append(" ", s); } return li; }))); copy.fill(); document.querySelectorAll("a[href^=http]").forEach(a => { a.target = "_blank"; a.rel = "noopener"; });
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
const world = makeWorld(scene, files, coarse), cast = {flower:makeYou(files.models), bear:makeBear(files.models), both:makeBoth(files.models)}; let who = "flower", you = cast.flower; for (const c of Object.values(cast)) { scene.add(c.root); c.root.scale.setScalar(1.14); c.root.visible = false; }

/* ---------- you, and a camera that follows but never turns ---------- */
const me = {x:0, y:0, z:8, vx:0, vy:0, vz:0, air:0, hops:0, face:.6, turn:0, phase:0, rest:9, flip:0, speed:0, swim:false, climb:false, surf:false}, cam = {yaw:.61, tilt:.72, zoom:1, near:0, side:0, back:1, lift:0, at:null, focus:V(0, 0, 8)};
const RIGHT = V(Math.cos(cam.yaw), 0, -Math.sin(cam.yaw)), AHEAD = V(-Math.sin(cam.yaw), 0, -Math.cos(cam.yaw));
let ratio = Math.min(devicePixelRatio, coarse ? 1.5 : 1.75), going = false, near = -1, ended = false, day = 0, menu = false; const seen = new Set();
const tall = () => camera.aspect < .8, unzoom = () => tall() ? 1.45 : camera.aspect < 1.2 ? 1.15 : 1;

/* ---------- hands ---------- */
const keys = new Set(), KEY = {ArrowUp:"f", KeyW:"f", ArrowDown:"b", KeyS:"b", ArrowLeft:"l", KeyA:"l", ArrowRight:"r", KeyD:"r"}; let hold = null, moved = 0, lift = false, big = false;
const jump = () => { if (roost) { roost = null; me.hops = 0; } if (me.hops > 1 || (me.swim && me.hops)) return; me.vy = me.hops ? 5.6 : 6.4; if (me.hops && !reduce) me.flip = 1; me.hops++; me.air = Math.max(me.air, .01); you.squeeze(-2.6); sound.hop(); };
addEventListener("keydown", e => {
  if (!going || e.metaKey || e.ctrlKey || e.altKey || doc.classList.contains("plain")) return;
  if (e.key === "Escape") { if (shown()) return shut(); return places(!menu); } const k = KEY[e.code]; if (k && !e.repeat) code(k); if (k && !menu) { keys.add(k); e.preventDefault(); } if (e.key === "Shift") keys.add("run");
  if (e.code === "Space" && !e.repeat && !e.target.closest("a,button")) { jump(); lift = true; e.preventDefault(); } if (e.repeat) return; if (e.code === "KeyE") act(); if (e.code === "KeyR") back(); if (e.code === "KeyC") turn(); if (e.code === "KeyM") places(!menu);
});
addEventListener("keyup", e => { if (e.code === "Space") lift = false; keys.delete(KEY[e.code]); if (e.key === "Shift") keys.delete("run"); }); addEventListener("blur", () => { keys.clear(); hold = null; lift = false; });
$("jump").addEventListener("pointerdown", e => { e.preventDefault(); $("jump").setPointerCapture(e.pointerId); jump(); lift = true; }); ["pointerup", "pointercancel", "lostpointercapture"].forEach(t => $("jump").addEventListener(t, () => { lift = false; }));
/* up, up, down, down */
let recent = ""; const code = k => { recent = (recent + k).slice(-8); if (recent === "ffbblrlr") { recent = ""; big = !big; if (big) medal("cheat"); sound.chord(); } };
/* hold the mouse, or a thumb, and walk toward it */
view.addEventListener("pointerdown", e => { if (!going || (e.pointerType !== "touch" && e.button)) return; view.setPointerCapture(e.pointerId); const touch = e.pointerType === "touch"; hold = {id:e.pointerId, touch, x0:e.clientX, y0:e.clientY, x:e.clientX, y:e.clientY, t:e.timeStamp, still:true}; if (touch) { $("stick").style.transform = `translate(${e.clientX}px,${e.clientY}px)`; } });
view.addEventListener("pointermove", e => { if (!hold || hold.id !== e.pointerId) return; hold.x = e.clientX; hold.y = e.clientY; if (hold.touch) { const dx = hold.x - hold.x0, dy = hold.y - hold.y0, d = Math.hypot(dx, dy); if (d > 8) { if (hold.still) code(Math.abs(dx) > Math.abs(dy) ? dx > 0 ? "r" : "l" : dy > 0 ? "b" : "f"); hold.still = false; $("stick").classList.add("on"); const m = Math.min(1, 46 / d); $("stick").firstElementChild.style.transform = `translate(${dx * m}px,${dy * m}px)`; } } });
["pointerup", "pointercancel", "lostpointercapture"].forEach(t => view.addEventListener(t, e => { if (!hold || hold.id !== e.pointerId) return; if (t === "pointerup" && hold.touch && hold.still && e.timeStamp - hold.t < 300) jump(); hold = null; $("stick").classList.remove("on"); }));
view.addEventListener("contextmenu", e => e.preventDefault()); let mouse = {x:innerWidth * .4, y:innerHeight * .5}; addEventListener("pointermove", e => { mouse = {x:e.clientX, y:e.clientY}; });

/* ---------- the paper: cards, places, buttons ---------- */
const card = $("card"), pips = [...$("pips").children];
const bloom = i => { const p = world.places[i]; if (seen.has(i)) return; seen.add(i); pips[i].classList.add("on"); $("pips").setAttribute("aria-label", `${seen.size} of 5 questions visited`); p.want = 1; world.puff(p.x, 3.6, p.z + .3, coarse ? 50 : 120, {speed:3.6, up:1.4, life:1.8}); sound.chord(); you.wave(); };
const showCard = i => { near = i; card.classList.toggle("on", i >= 0); card.inert = i < 0; if (i < 0) return; $("cardbody").replaceChildren(...[...items[i].childNodes].map(n => n.cloneNode(true))); $("num").textContent = F("counter", {n:i + 1}, `${i + 1} of 5`); card.dataset.i = i; bloom(i); };
const ACTS = copy.list("field levers");
/* levers first, then everything else you can do something with */
const spots = [...world.levers.map((l, i) => ({x:l.x, z:l.z, r:2.1, y:1.7, label:() => ACTS[i] ? ACTS[i][+world.places[i].on] || "" : F("look"), run:() => { const p = world.places[i]; p.on = !p.on; sound.clunk(); you.squeeze(1.4); }})), ...world.finds.spots];
let reach = -1, asked = ""; const act = () => { if (reach < 0 || menu || shown()) return; spots[reach].run(); };
$("act").addEventListener("click", () => { act(); view.focus({preventScroll:true}); });
/* the menu: controls, achievements, who you are, where to go */
const places = on => { menu = on; $("menu").classList.toggle("on", on); $("menu").inert = !on; $("go").setAttribute("aria-expanded", on); if (on) { $("won").classList.remove("on"); keys.clear(); hold = null; shut(); $("menu").querySelector("[aria-selected=true]").focus(); } else view.focus({preventScroll:true}); };
$("go").addEventListener("click", () => places(!menu)); $("shutmenu").addEventListener("click", () => places(false));
const tabs = [...$("tabs").children], tab = b => tabs.forEach(t => { const me2 = t === b; t.setAttribute("aria-selected", me2); t.tabIndex = me2 ? 0 : -1; $(t.getAttribute("aria-controls")).hidden = !me2; });
$("tabs").addEventListener("click", e => { const b = e.target.closest("button"); if (b) tab(b); }); $("tabs").addEventListener("keydown", e => { const d = {ArrowRight:1, ArrowLeft:-1}[e.key]; if (!d) return; e.preventDefault(); const b = tabs[(tabs.indexOf(document.activeElement) + d + tabs.length) % tabs.length]; tab(b); b.focus(); });
/* paper that opens over the field: the card table, and a thank-you */
const shown = () => document.querySelector(".sheet.on"), shut = () => { const s = shown(); if (s) { s.classList.remove("on"); s.inert = true; view.focus({preventScroll:true}); } }, sheet = id => { shut(); keys.clear(); hold = null; $(id).classList.add("on"); $(id).inert = false; $(id).querySelector("button,a").focus(); };
document.querySelectorAll(".sheet .shut").forEach(b => b.addEventListener("click", shut));

/* ---------- what you've done and what you're wearing, kept in this browser ---------- */
const KEEP = "walk-the-field", saved = (() => { try { return JSON.parse(localStorage.getItem(KEEP)) || {}; } catch (e) { return {}; } })(), found = new Set((saved.found || []).filter(id => ART[id]));
const SLOT = {fedora:"head", tophat:"head", strawhat:"head", headphones:"head", mask:"face", sweater:"body", jacket:"body", cape:"back", saber:"hand", claws:"hand", shoes:"feet", bike:"ride", board:"ride", aura:"glow"}, KEYS = Object.keys(SLOT), known = a => (a || []).filter(k => SLOT[k]);
/* saves from before there was an outfit menu: what you had found, you still have */
const OLD = {cape:"cape", indy:"fedora", saber:"saber", bike:"bike", prestige:"tophat"}, owned = new Set(saved.owned ? known(saved.owned) : [...found].map(id => OLD[id]).filter(Boolean)), wearing = new Set(known(saved.wearing).filter(k => owned.has(k))); let both = !!saved.both;
const save = () => { try { localStorage.setItem(KEEP, JSON.stringify({found:[...found], who, both, owned:[...owned], wearing:[...wearing]})); } catch (e) { /* private window: they last until you leave */ } };
const on = k => wearing.has(k), dress = () => { for (const c of Object.values(cast)) c.dress(wearing); closet(); };
const wear = (k, v = true) => { k = k === "hat" ? "fedora" : k; if (!SLOT[k]) return; if (v) { owned.add(k); for (const o of [...wearing]) if (SLOT[o] === SLOT[k]) wearing.delete(o); wearing.add(k); } else wearing.delete(k); you.squeeze(-2); dress(); save(); };
const closet = () => { const seen = document.activeElement?.dataset?.wear; $("closet").replaceChildren(...KEYS.map(k => { const has = owned.has(k), b = document.createElement(has ? "button" : "span"); b.className = "item"; if (has) { b.type = "button"; b.dataset.wear = k; b.setAttribute("aria-pressed", on(k)); b.textContent = copy.t(`field outfit/${k}`, {}, k); b.addEventListener("click", () => wear(k, !on(k))); } else b.textContent = copy.t("field menu/not found", {}, "Not found yet"); return b; })); $("bare").hidden = owned.size > 0; if (seen) $("closet").querySelector(`[data-wear=${seen}]`)?.focus({preventScroll:true}); };
const drawing = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`, ids = GROUPS.flatMap(g => g[1]), M = (id, k) => copy.t(`achievements/${id} ${k}`, {}, k === "name" ? id : "");
const wall = () => { $("medals").replaceChildren(...GROUPS.flatMap(([group, list]) => { const h = document.createElement("li"); h.className = "group"; h.textContent = copy.t(`achievements/group ${group}`); return [h, ...list.map(id => { const li = document.createElement("li"), has = found.has(id); li.className = has ? "has" : ""; li.innerHTML = `<span class="coin">${drawing(ART[id])}</span><span><b></b><small></small></span>`; li.querySelector("b").textContent = M(id, "name"); li.querySelector("small").textContent = M(id, has ? "got" : "how"); return li; })]; })); $("tally").textContent = $("tally2").textContent = `${found.size} / ${ids.length}`; };
const line = []; let showing = false; const next = () => { if (menu || shown()) { showing = true; setTimeout(next, 600); return; } const id = line.shift(); showing = !!id; if (!id) return; $("won").querySelector(".coin").innerHTML = drawing(ART[id]); $("won").querySelector("b").textContent = M(id, "name"); $("won").querySelector("small").textContent = M(id, "got"); $("won").classList.add("on"); sound.chord(); setTimeout(() => { $("won").classList.remove("on"); setTimeout(next, 450); }, 4600); };
const medal = id => { if (!ART[id] || found.has(id)) return; found.add(id); save(); wall(); line.push(id); if (!showing) next(); world.puff(me.x, me.y + me.air + 1.6, me.z, coarse ? 24 : 60, {speed:2.8, up:1.6, life:1.4}); if (found.size === ids.length - 1 && !found.has("all")) medal("all"); };
$("forget").addEventListener("click", () => { found.clear(); save(); wall(); }); $("back").addEventListener("click", () => { places(false); back(); }); $("cup").addEventListener("click", () => { tab(tabs[2]); places(true); }); $("push").addEventListener("click", () => { shut(); world.finds.api.push(); }); $("tidy").addEventListener("click", () => { world.tidy(); places(false); });

/* ---------- sunflower, bear, or both ---------- */
const picks = [...document.querySelectorAll("[data-who]")], some = () => both ? ["flower", "bear", "both"] : ["flower", "bear"], turn = () => { const a = some(); be(a[(a.indexOf(who) + 1) % a.length]); };
const be = (name, quiet) => { if (!some().includes(name)) name = "flower"; who = name; you = cast[name]; for (const c of Object.values(cast)) c.root.visible = c === you; picks.forEach(b => { b.setAttribute("aria-pressed", b.dataset.who === name); if (b.dataset.who === "both") b.hidden = !both; }); if (!quiet) { save(); you.squeeze(-3); you.wave(); sound.hop(); world.puff(me.x, me.y + .9, me.z, 30, {speed:2.2}); } };
const join = () => { both = true; be("both"); world.puff(me.x, me.y + 1, me.z, coarse ? 60 : 160, {speed:4.6, up:2, life:1.6}); U.uFlash.value = reduce ? .12 : .9; sound.chord(); };
picks.forEach(b => b.addEventListener("click", () => be(b.dataset.who)));

/* ---------- words over things ---------- */
let talk = null; const say = (x, y, z, text, long = 3) => { talk = {x, y, z, until:U.uTime.value + long}; if (!text) { talk = null; $("say").classList.remove("on"); return; } $("say").firstElementChild.textContent = text.replace(/-/g, "\u2011"); $("say").classList.add("on"); };
/* places you can be held: up on a beam, or on something that turns under you */
let roost = null, pin = null, wish = null, dropped = false;
Object.assign(world.finds.api, {medal, say, touch:coarse, calm:reduce, loud:() => sound.on(), play:(name, v) => sound.play(name, v), cue:sound.cue, there:sound.there, clip:sound.clip, loop:sound.loop, table:() => sheet("table"), note:() => sheet("thanks"), sheet, wear, on, have:k => owned.has(k), who:() => who, be, join, swap:turn, visit:i => visit(i),
  speed:() => me.speed, lunge:() => you.lunge(), dance:() => you.dance(), open:() => you.open(), kyber:KYBER, hop:() => { me.hops = 0; jump(); }, shove:(x, z) => { me.vx = x; me.vz = z; you.squeeze(9); }, bounce:v => { roost = null; me.vy = v; me.hops = 1; me.air = Math.max(me.air, .9); you.squeeze(-3); },
  go:(x, z, words) => { if (then) return; fadeTo = 1; then = () => { stand(x, z); safe = {x, z}; if (words) say(x, 2.9, z, words, 4); }; },
  look:(zoom = 1, lift = 0) => { wish = [zoom, lift]; }, perch:(y, x = me.x, z = me.z) => { pin = null; roost = {x, z, y}; me.x = x; me.z = z; me.air = y; me.vx = me.vz = me.vy = me.hops = 0; me.swim = false; }, perched:() => !!roost, pin:p => { if (p) roost = null; pin = p; }}); dealer($, () => medal("deal"));

/* ---------- the last lantern you passed is where R takes you ---------- */
let safe = {x:0, z:8}; const lamplit = [...world.lanterns, [0, 8], ...world.places.map(p => [p.x - .4, p.z + 2])];
const stand = (x, z) => { me.x = x; me.z = z; me.y = me.air = me.vx = me.vz = me.vy = me.hops = 0; me.swim = me.surf = false; roost = pin = null; cam.focus.set(x, 0, z); fadeTo = 0; };
const back = () => { if (then) return; fadeTo = 1; then = () => stand(safe.x, safe.z); };
items.forEach((li, i) => { const b = document.createElement("button"); b.type = "button"; b.textContent = li.querySelector("h2").textContent; b.addEventListener("click", () => { places(false); visit(i); }); const l = document.createElement("li"); l.append(b); $("placelist").append(l); });
/* the short way: fade out, stand you beside the flower, fade in */
let fade = 0, fadeTo = 0, then = null; const visit = i => { shut(); fadeTo = 1; then = () => { const p = world.places[i]; if (p.z < -17) world.pay(); me.x = p.x - .4; me.z = p.z + 2; me.y = me.air = me.vx = me.vz = me.vy = me.hops = 0; me.swim = me.surf = false; roost = pin = null; me.face = cam.yaw; cam.focus.set(p.x, 0, p.z); fadeTo = 0; count(); }; };
const count = () => { $("got").textContent = world.got(); $("drops").setAttribute("aria-label", `${world.got()} of ${world.total}`); }; count(); $("all").textContent = world.total;
$("sound").addEventListener("click", () => { const on = $("sound").getAttribute("aria-pressed") !== "true"; sound.set(on); $("sound").setAttribute("aria-pressed", on); $("sound").querySelector("span").textContent = on ? F("sound on") : F("sound off"); });
$("read").addEventListener("click", () => { const on = !doc.classList.contains("plain"); doc.classList.toggle("plain", on); $("read").querySelector(".long").textContent = F(on ? "back to the field" : "read as a list"); $("read").querySelector(".short").textContent = F(on ? "back" : "read"); $("read").setAttribute("aria-pressed", on); keys.clear(); hold = null; if (!on) { last = 0; requestAnimationFrame(loop); } });
$("start").addEventListener("click", () => { going = true; doc.classList.add("going"); view.focus({preventScroll:true}); you.wave(); sound.chord(); });
$("stay").addEventListener("click", () => { $("end").classList.remove("on"); $("end").inert = true; view.focus({preventScroll:true}); });
const finish = () => { ended = true; medal("morning"); const n = world.got(); $("carried").textContent = n ? copy.t(n === world.total ? "field ending/rain all" : "field ending/rain some", {n}) + " " : ""; $("end").classList.add("on"); $("end").inert = false; };
const event = {get live() { return going; }, drop:n => { count(); $("drops").classList.remove("pop"); void $("drops").offsetWidth; $("drops").classList.add("pop"); sound.bell((n - 1) % 10, .09); if (n === TOLL) sound.chord(); if (n === world.total) medal("drops"); }, hush:() => sound.hush(), splash:() => sound.splash()};
const tags = items.map((li, i) => { const d = document.createElement("div"); d.className = "tag"; d.innerHTML = "<i></i><b></b>"; d.lastChild.textContent = li.querySelector("h2").textContent; $("tags").append(d); return d; }), v3 = V();
const spot = (x, y, z) => { v3.set(x, y, z).project(camera); return [(v3.x + 1) / 2 * innerWidth, (1 - v3.y) / 2 * innerHeight]; };

/* ---------- moving ---------- */
const crossing = (x, z) => Math.abs(x) < BRIDGE.wide + .12 && Math.abs(z - BRIDGE.z) < BRIDGE.half + .3, inside = (x, z) => Math.hypot(x / 58, z / 56) < 1;
const deep = (x, z) => world.plan(x, z, 2) > .42 && (me.swim || me.surf || !crossing(x, z)), railing = (x, z) => Math.abs(z - BRIDGE.z) < BRIDGE.half && Math.abs(x) > BRIDGE.wide && Math.abs(x) < BRIDGE.wide + .6; let up0 = null, idle0 = 0, dash = 0, southbound = false;
/* the fence stands just past this edge, all the way round */
const canStand = (x, z) => inside(x, z) && (me.swim || me.surf || me.air > 1.6 || on("board") && deep(x, z) || !railing(x, z)), flies = () => on("cape") && !roost && !pin && me.air > .3;
const step = dt => {
  let sx = (keys.has("r") ? 1 : 0) - (keys.has("l") ? 1 : 0), sy = (keys.has("f") ? 1 : 0) - (keys.has("b") ? 1 : 0), pull = Math.hypot(sx, sy) ? (keys.has("run") ? 1 : .6) : 0;
  if (hold && !pull && !menu) { if (hold.touch) { if (!hold.still) { sx = hold.x - hold.x0; sy = hold.y0 - hold.y; pull = clamp(Math.hypot(sx, sy) / 60, .3, 1); } } else { const [px, py] = spot(me.x, me.y + .7, me.z); sx = hold.x - px; sy = (py - hold.y) / Math.sin(cam.tilt); const d = Math.hypot(sx, sy); pull = d < 26 ? 0 : d > Math.min(innerWidth, innerHeight) * .36 || keys.has("run") ? 1 : .6; } }
  const l = Math.hypot(sx, sy) || 1, flying = flies(), riding = on("bike") || on("board"), top = pull * (me.swim ? 5.4 : flying ? 12 : riding ? 13 : who === "flower" ? 8.8 : 9.6), wx = (RIGHT.x * sx + AHEAD.x * sy) / l * top, wz = (RIGHT.z * sx + AHEAD.z * sy) / l * top, k = ease(dt, me.air > .05 ? 2.5 : pull ? 8 : 10);
  me.vx += (wx - me.vx) * k; me.vz += (wz - me.vz) * k;
  /* held in place: the walking goes to whatever is holding you */
  if (pin) { const p = pin; me.x = p.x; me.z = p.z; me.speed = Math.hypot(me.vx, me.vz); me.swim = false; idle0 = dash = 0; p.move?.(dt, me.air ? me.vx * .4 : me.vx, me.air ? me.vz * .4 : me.vz); me.y += (p.y - me.y) * ease(dt, 9); const old = me.phase; me.phase += me.speed * dt * (2.5 - clamp(me.speed / 9) * .85); if (me.hops) { me.vy -= 17 * dt; me.air = Math.max(0, me.air + me.vy * dt); if (!me.air) { you.squeeze(clamp(-me.vy * .34, 0, 2.8)); sound.step(); me.vy = me.hops = 0; } } else if (Math.floor(old / Math.PI) !== Math.floor(me.phase / Math.PI)) sound.step(); return; }
  if (roost && Math.hypot(me.x - roost.x, me.z - roost.z) > .9) { roost = null; me.hops = 1; me.vy = 1.5; } dropped = me.air > 2.5 && !roost && !flying || dropped && me.air > 0; let x = me.x + me.vx * dt, z = me.z + me.vz * dt;
  /* things you can't walk through push you round them */
  if (me.swim || me.surf && !me.air) x += 1.25 * dt; if (me.air < 3.4) for (const w of world.walls) { const dx = x - w.x, dz = z - w.z, r = w.r + .36, d = dx * dx + dz * dz; if (d < r * r) { const s = Math.sqrt(d) || .01, n = (me.vx * dx + me.vz * dz) / s; x = w.x + dx / s * r; z = w.z + dz / s * r; if (n < 0) { me.vx -= dx / s * n; me.vz -= dz / s * n; } } }
  if (!world.open() && me.air < 1.4 && !me.swim && z < -9.9 && me.z >= -9.9 - .5 && Math.abs(x) < 1.5 && z > -13) { if (me.vz < -2) { sound.thump(4); $("toll").classList.remove("no"); void $("toll").offsetWidth; $("toll").classList.add("no"); } z = Math.max(z, -9.9); me.vz = Math.max(0, me.vz); }
  if (!inside(x, z) && me.speed > .4) medal("edge");
  if (!canStand(x, z)) { if (canStand(x, me.z)) { z = me.z; me.vz = 0; } else if (canStand(me.x, z)) { x = me.x; me.vx = 0; } else { x = me.x; z = me.z; me.vx = me.vz = 0; } }
  const gone = Math.hypot(x - me.x, z - me.z); me.x = x; me.z = z; me.speed = Math.hypot(me.vx, me.vz); moved += gone; if (moved > 9) doc.classList.add("knows");
  /* petals float, and so does fur; a board stays on top */
  const over = me.air < .1 && deep(x, z), wet = over && !on("board"); me.surf = over && !wet || me.surf && me.air > 0 && deep(x, z); if (me.surf && me.speed > 2) medal("herald");
  if (wet !== me.swim) { me.swim = wet; if (wet) { sound.splash(); world.puff(x, -.2, z, 24, {what:.2, speed:2, up:2, life:.7}); } up0 = x; } if (me.swim) { up0 = Math.max(up0, x); if (up0 - x > 12) medal("current"); }
  if (crossing(x, z) && !me.swim && !me.surf && me.air < 1) { if (z > -13.5) southbound = true; if (southbound && z < -21) { southbound = false; medal("bridge"); } } else if (z > -9) southbound = false;
  dash = me.speed > 8 && !me.air && !me.swim && !riding ? dash + dt : me.air ? dash : 0; if (dash > 5) medal("dash");
  idle0 = me.speed < .15 && !menu && !shown() ? idle0 + dt : 0; if (idle0 > 30) medal("grass");
  for (const [a, b] of lamplit) if (Math.hypot(a - x, b - z) < 2.4 && me.air < 1 && Math.hypot(a - safe.x, b - safe.z) > 3.2) { safe = {x, z}; world.puff(a, 1.7, b, 16, {speed:1.5, up:.9, life:1}); sound.bell(2, .05); break; }
  const floor = me.swim ? who === "flower" ? -.80 : -.92 : me.surf ? -.40 + .03 * Math.sin(U.uTime.value * 3) : crossing(x, z) ? BRIDGE.y(z) : -1.35 * world.plan(x, z, 2) + world.finds.floor(x, z);
  /* a cape turns the second half of a jump into something else */
  me.climb = lift && flies(); if (me.climb) { me.vy += ((me.air > 10.5 ? 0 : 6.2) - me.vy) * ease(dt, 4) + 17 * dt; if (me.air > 9.6) medal("astra"); } else if (flying && me.vy < 0) me.vy += 12.5 * dt; if (me.hops) { me.vy -= 17 * dt; me.air += me.vy * dt; if (me.air <= 0) { you.squeeze(clamp(-me.vy * .34, 0, 2.8)); sound.step(); world.puff(x, floor + .1, z, 8, {what:floor < -.2 ? .2 : .4, speed:1.4, up:.6, life:.5}); if (who !== "flower") sound.thump(1); me.air = me.vy = me.hops = 0; } }
  me.y += (floor - me.y) * ease(dt, 18); const old = me.phase; me.phase += gone * (2.5 - clamp(me.speed / 9) * .85);
  if (over && !wet && me.speed > 2 && Math.random() < dt * 30) world.puff(x - me.vx * .08, -.3, z - me.vz * .08, 3, {what:.2, speed:1.1, up:1.2, life:.5});
  if (!me.air && !me.swim && !on("board") && Math.floor(old / Math.PI) !== Math.floor(me.phase / Math.PI)) { if (floor < -.1) { sound.splash(); world.puff(x, -.25, z, 8, {what:.2, speed:1.3, up:1.4, life:.5}); } else { sound.step(); if (me.speed > 6) world.puff(x - me.vx * .04, floor + .06, z - me.vz * .04, 2, {what:.4, speed:.6, up:.4, life:.5}); } }
};
const place = dt => {
  const [zoomed, lifted] = wish || [1, 0]; wish = null; cam.back += (zoomed - cam.back) * (reduce ? 1 : ease(dt, 2.2)); cam.lift += (lifted - cam.lift) * (reduce ? 1 : ease(dt, 2.6));
  const p = near >= 0 ? world.places[near] : reach >= 0 && reach < 5 ? world.places[reach] : null, still = me.speed < 1.4, t = U.uTime.value;
  cam.near += ((p && still ? 1 : 0) - cam.near) * (reduce ? 1 : ease(dt, 2.4)); if (p) cam.at = p; const n = cam.near, q = cam.at || world.places[0]; cam.side += ((near >= 0 ? 1 : 0) - cam.side) * (reduce ? 1 : ease(dt, 2.4));
  /* a little ahead of you as you run; settling on the whole scene when you stop at a question */
  const lead = reduce ? 0 : .28, gx = me.x + me.vx * lead, gz = me.z + me.vz * lead, off = tall() ? 0 : 4.1 * cam.side, down = tall() ? 5.2 * cam.side : 0;
  const px = (q.x * .5 + q.at[0] * .5) + RIGHT.x * off - AHEAD.x * down, pz = (q.z * .5 + q.at[1] * .5) + RIGHT.z * off - AHEAD.z * down;
  const hx = going ? 0 : tall() ? 0 : -2.9, hy = going ? 0 : tall() ? -2.7 : -.2, k = going ? (reduce ? 1 : ease(dt, 4.2)) : 1;
  cam.focus.x += (gx + (px - gx) * n + RIGHT.x * hx + AHEAD.x * hy - cam.focus.x) * k; cam.focus.z += (gz + (pz - gz) * n + RIGHT.z * hx + AHEAD.z * hy - cam.focus.z) * k; cam.focus.y += (.8 + n * 1.1 + me.air * (flies() ? .72 : roost || dropped ? .92 : .15) + (pin ? me.y : 0) + cam.lift - cam.focus.y) * ease(dt, 4);
  const z = going ? unzoom() * (1 + clamp(me.speed / 9) * .10 * (1 - n) + (flies() ? clamp(me.air / 10) * .42 : 0)) * (1 + (q.zoom - 1) * n) : tall() ? .92 : .68; cam.zoom += (z - cam.zoom) * (going ? (reduce ? 1 : ease(dt, 1.9)) : 1);
  const D = 29 * cam.zoom * cam.back, c = Math.cos(cam.tilt) * D; camera.position.set(cam.focus.x + Math.sin(cam.yaw) * c, cam.focus.y + Math.sin(cam.tilt) * D, cam.focus.z + Math.cos(cam.yaw) * c); camera.lookAt(cam.focus); camera.updateMatrixWorld();
  U.uEye.value.copy(camera.position); U.uFocus.value.set(cam.focus.x, 0, cam.focus.z); world.uPx.value = innerHeight * ratio / (2 * Math.tan(14 * Math.PI / 180));
  /* you: facing where you walk, and turning to look back at whoever holds the mouse once you stop */
  me.rest = me.speed < .5 && (!me.air || roost) ? me.rest + dt : 0; const back = me.rest > .8 && !me.swim, want = back ? cam.yaw - (who === "flower" ? .1 : .75) : me.speed > .5 ? Math.atan2(me.vx, me.vz) : me.face, d = angle(want, me.face); me.face += d * (reduce ? 1 : ease(dt, back ? 5 : 12)); me.turn += (clamp(d * 4, -4, 4) - me.turn) * ease(dt, 8); me.flip = Math.max(0, me.flip - dt * 1.9);
  const [hxp, hyp] = spot(me.x, me.y + 1.4, me.z), eyes = back && !coarse ? [clamp((mouse.x - hxp) / 420, -1, 1), clamp((mouse.y - hyp) / 380, -1, 1)] : [0, back ? -.35 : 0];
  const bob = you.pose(dt, {phase:me.phase, speed:me.speed, air:roost ? 0 : me.air, vy:me.vy, look:eyes, idle:back, t, turn:me.turn, swim:me.swim, flying:flies() && (me.climb || me.speed > 3)}); you.head.scale.setScalar((who === "flower" ? 1 : 1.18) * (you.grow = (you.grow || 1) + ((big ? 1.9 : 1) - (you.grow || 1)) * ease(dt, 7))); you.root.position.set(me.x, me.y + me.air + bob, me.z); you.root.rotation.set(back ? -.16 : 0, me.face + (1 - (1 - me.flip) ** 2) * TAU, 0); U.uYou.value.set(me.x, me.y + me.air, me.z);
  /* every flower you open brings the sun up */
  const sky = world.finds.sky; day += ((sky.dawn > 0 ? 1 : seen.size / 5) - day) * ease(dt, sky.dawn > 0 ? 1.3 : .55); U.uDay.value = day; const a = -.95 + day * .45, h = .52 + day * .36; U.uSun.value.set(Math.sin(a) * Math.cos(h), Math.sin(h), Math.cos(a) * Math.cos(h)).normalize();
  if (going && U.uReveal.value < 110) U.uReveal.value = reduce ? 110 : U.uReveal.value + dt * (5 + U.uReveal.value * .85);
  fade += clamp(fadeTo - fade, -dt * 3, dt * 3); look.last.uniforms.uFade.value = fade; look.last.uniforms.uSoft.value = going ? 1 : 0; if (fade >= 1 && then) { then(); then = null; }
};
let actY = 118; const paper = () => {
  let best = -1, bd = near >= 0 ? 4.3 : 3.3; world.places.forEach((p, i) => { const d = Math.hypot(me.x - p.x, me.z - p.z); if (d < bd) { bd = d; best = i; } }); if (going && best !== near && !then) { showCard(best); if (best < 0 && seen.size === 5 && !ended) finish(); }
  let r = -1, rd = 9; if (!menu && !shown() && me.air < 2) spots.forEach((l, i) => { const d = Math.hypot(me.x - l.x, me.z - l.z) - l.r; if (d < 0 && d < rd && l.label()) { rd = d; r = i; } }); if (r !== reach) { reach = r; $("act").classList.toggle("on", r >= 0); $("act").inert = r < 0; }
  if (r >= 0) { const l = spots[r], text = l.label(), [x, y] = spot(l.x, l.y, l.z); if (text !== asked) $("act").lastChild.textContent = asked = text; actY = Math.max(talk ? 176 : 118, y); $("act").style.transform = `translate(-50%,-100%) translate(${clamp(x, 90, innerWidth - 90).toFixed(1)}px,${actY.toFixed(1)}px)`; }
  if (talk) { if (U.uTime.value > talk.until) { talk = null; $("say").classList.remove("on"); } else { const [x, y] = spot(talk.x, talk.y, talk.z); $("say").style.transform = `translate(-50%,-100%) translate(${clamp(x, 130, innerWidth - 130).toFixed(1)}px,${clamp(r >= 0 && Math.hypot(talk.x - spots[r].x, talk.z - spots[r].z) < 4 ? Math.min(y, actY - 58) : y, 118, innerHeight - 90).toFixed(1)}px)`; } }
  const toll = going && !world.open() && Math.hypot(me.x, me.z + 10) < 9; $("toll").classList.toggle("on", toll); if (toll) { const [x, y] = spot(.2, 2.1, -10.3); $("toll").style.transform = `translate(-50%,-100%) translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; }
  /* where the unopened ones are: their names when you can see them, an arrow at the edge when you can't */
  const W = innerWidth, H = innerHeight, m = coarse ? 34 : 44, top = playing.on ? 146 : 96; tags.forEach((el, i) => { const p = world.places[i], [x, y] = spot(p.x, 4.7, p.z), out = x < m || x > W - m || y < top || y > H - 110, show = going && near < 0 && !menu && !seen.has(i) && U.uReveal.value > 40; el.classList.toggle("on", show); el.classList.toggle("far", out); if (!show) return; const cx = clamp(x, m, W - m), cy = clamp(y, top, H - 110); el.style.transform = `translate(${cx.toFixed(1)}px,${cy.toFixed(1)}px)`; if (out) el.firstChild.style.transform = `rotate(${Math.atan2(y - cy, x - cx).toFixed(2)}rad)`; });
};

/* ---------- what's playing, when it's a file of yours ---------- */
const playing = makePlaying({box:$("playing"), label:() => F("now playing", {}, "Now playing"), now:sound.now, loud:sound.on, leave:() => view.focus({preventScroll:true}), calm:reduce});

/* ---------- each frame ---------- */
const size = () => { renderer.setPixelRatio(ratio); renderer.setSize(innerWidth, innerHeight, false); look.size(Math.round(innerWidth * ratio), Math.round(innerHeight * ratio)); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }; addEventListener("resize", size); size();
let last = 0, slow = 0, frames = 0, level = 0, trial = null, capped = false; const LEVELS = [[1, 1], [.75, .6], [.58, .35]], base = {ratio, blades:world.lawn.geometry.instanceCount}, query = new URLSearchParams(location.search), stillness = query.has("still"), fixed = query.has("fixed") || stillness;
const set = l => { level = l; ratio = Math.max(.75, base.ratio * LEVELS[l][0]); world.lawn.geometry.instanceCount = Math.round(base.blades * LEVELS[l][1]); size(); };
/* slow frames: draw a lighter picture. If that is no faster, the browser is holding the frame rate and the computer is fine, so put it back. */
const pace = avg => { if (avg <= 22 || capped) { trial = null; return; } if (trial && avg < 36 && avg > trial.avg * .92) { capped = true; set(trial.level); return; } if (level === 2) return; trial = trial || {avg, level}; set(level + 1); };
/* time runs fast beside the black hole, and not at all once you stop the sundial */
const clock = (sky, dt) => { const still = sky.stop > 0; sky.stop = Math.max(0, sky.stop - dt); view.classList.toggle("still", still); U.uTime.value += still ? 0 : dt * (reduce ? .3 : sky.fast); return still ? 0 : 1; };
const loop = now => {
  if (stillness || doc.classList.contains("plain")) return; const raw = last ? now - last : 16; last = now; const dt = Math.min(.05, raw / 1000); const sky = world.finds.sky, flow = clock(sky, dt); renderer.info.reset();
  if (going && !then) step(dt); place(dt); world.step(dt * flow, {...me, y:me.y + me.air}, event); world.sow(dt * flow, me, cam, camera.aspect); paper(); playing.step(raw / 1000); look.draw();
  if (raw < 400 && !fixed && going) { slow += raw; if (++frames === 60) { pace(slow / frames); slow = frames = 0; } } requestAnimationFrame(loop);
};
/* for checking the page by hand from the console */
window.field = {found, medal, be, back, stand, sheet, places, api:world.finds.api, wear, wearing, owned, tab:i => tab(tabs[i]), press:(...k) => { keys.clear(); k.forEach(q => keys.add(KEY[q] || (/^Shift/.test(q) ? "run" : q))); }, play:() => { going = true; doc.classList.add("ready", "going"); U.uReveal.value = 110; fade = fadeTo = 0; }, draw:(day0) => { if (day0 !== undefined) day = day0; place(1 / 30); paper(); renderer.info.reset(); look.draw(); }, lift:v => { lift = v; }, spots, me, cam, world, seen, visit, jump, act, U, run:s => { for (let i = 0; i < s * 30; i++) { const flow = clock(world.finds.sky, 1 / 30); if (!then) step(1 / 30); place(1 / 30); world.step(flow / 30, {...me, y:me.y + me.air}, event); world.sow(flow / 30, me, cam, camera.aspect); paper(); } }, state:() => ({x:+me.x.toFixed(2), z:+me.z.toFixed(2), near, reach, seen:[...seen], day:+day.toFixed(2), got:world.got(), level, ratio, crops:world.counts(), triangles:renderer.info.render.triangles, calls:renderer.info.render.calls})};
wall(); dress(); be(saved.who || "flower", true); place(0); world.step(0, {...me, y:0}, event); seeds.to(1); requestAnimationFrame(loop); await seeds.all; doc.classList.add("ready"); $("start").disabled = false;
