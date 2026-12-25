/* You: a sunflower who got up, a bear, or the two of them at once. The parts are modelled in make/, the way they move is here. Everyone faces +z, feet at 0. */
import * as T from "../lib/three.min.js";
import { paint } from "./gl.js";
import { shoeStyle } from "./spots/brown.js";

export const KYBER = new T.Vector3(.35, 1, .45);
const unit = x => Math.max(0, Math.min(1, x)), TAU = Math.PI * 2;
const kit = models => {
  const mat = paint(), part = (name, m = mat) => { const o = new T.Mesh(models[name], m); o.frustumCulled = false; o.layers.enable(1); return o; }, fly = {value:0};
  /* names are the left and right models, reach is how far they look around, and hug keeps them on a face that curves away */
  const eyes = (head, x, y, z, s = 1, {names = ["you_eye", "you_eye"], reach = 1, hug = () => z} = {}) => { const list = [-1, 1].map((k, i) => { const e = part(names[i]); e.position.set(k * x, y, z); e.scale.setScalar(s); head.add(e); return e; }); let blink = 2; return (dt, look) => { blink -= dt; if (blink < -.13) blink = 1.4 + Math.random() * 3.2; list.forEach((e, i) => { e.position.x = (i ? 1 : -1) * x + look[0] * .032 * s * reach; e.position.y = y - look[1] * .034 * s * reach; e.position.z = z + hug(e.position.x, e.position.y) - hug(x, y); e.scale.y = blink < 0 ? .12 : s; }); }; };
  /* a spring for landing on, and one for a heavy head */
  const soft = (k, c) => { const s = {x:0, v:0, step:(dt, to = 0) => { s.v += (-k * (s.x - to) - c * s.v) * dt; s.x += s.v * dt; return s.x; }}; return s; };
  /* everything there is to wear, and where it goes on this body. spots holds a list of [parent, model, set up] for each one that differs */
  const closet = (places, fit) => {
    const all = {}, put = (key, parent, ...parts) => { const g = new T.Group(); g.add(...parts); g.visible = false; parent.add(g); (all[key] ??= []).push(g); return g; }, {back, top, head, chest, hands, paws, root, feet} = places;
    put("cape", back, part("cape", paint("CAPE", {uFly:fly}))); for (const k of ["fedora", "tophat", "strawhat"]) { const g = put(k, top, part(k)); if (k === "fedora") fit.fedora?.(g); } put("headphones", head, part("headphones")).scale.setScalar(fit.phones);
    put("mask", head, part("mask" + fit.kind)); put("sweater", chest, part("sweater" + fit.kind)); put("jacket", chest, part("jacket" + fit.kind)); put("saber", hands, part("hilt"), part("beamblade", paint("", {uTint:{value:KYBER}})));
    const shoe = shoeStyle(models["shoe" + fit.kind], "shoe" + fit.kind); feet.forEach(l => { const o = part("shoe" + fit.kind); o.geometry = shoe; put("shoes", l, o).scale.set(1.14, 1.02, 1.36); }); paws.forEach((a, i) => { const g = put("claws", a, part("claws")); fit.claw(g, i); if (fit.sleeves) { put("sweater", a, part("sleeve_s")); put("jacket", a, part("sleeve_j")); } });
    put("bike", root, part("bike")); const plank = put("board", root, part("board", paint("", {uTint:{value:new T.Vector3(1.06, 1.14, 1.16)}}))), flame = () => paint("", {uTint:{value:new T.Vector3(1.05, .92, .62)}}), low = part("aura", flame()), tall = part("aura", flame()), fire = put("aura", root, tall, low); low.scale.set(1.08, .26, 1.08); tall.material.side = 1; for (const o of [low, tall]) o.layers.disable(1); plank.position.y = .09; plank.scale.setScalar(fit.plank); let now = new Set();
    return {has:k => now.has(k), dress:set => { now = set; for (const [k, list] of Object.entries(all)) for (const g of list) g.visible = set.has(k); },
      /* a flame never holds still, and a board leans into its turns */
      step:(t, turn, go) => { if (fire.visible) { fire.rotation.y = Math.floor(t * 9) * 1.3; fire.scale.set(fit.fire[0], fit.fire[1] * (.9 + .16 * Math.sin(t * 23) + .08 * Math.sin(t * 41)), fit.fire[2]); } if (plank.visible) { plank.rotation.set(-.10 * go + .03 * Math.sin(t * 2.3), 0, turn * .10); plank.position.y = .09 + .02 * Math.sin(t * 2.6); } }};
  };
  /* what you do with your arms when a drum starts, or the music swells */
  const mood = {dance:0, open:0, step:dt => { mood.dance = Math.max(0, mood.dance - dt); mood.open = Math.max(0, mood.open - dt); }};
  return {part, eyes, soft, closet, fly, mood};
};

/* the front of the sunflower's face, as modelled in you_head */
const FACE = (x, y) => .092 + .062 * Math.sqrt(Math.max(0, 1 - (x / .285) ** 2 - ((y + .005) / .265) ** 2));
export const makeYou = models => {
  const {part, eyes, soft, closet, fly, mood} = kit(models);
  const root = new T.Group(), hips = new T.Group(), body = part("you_body"), head = new T.Group(), legs = [-1, 1].map(s => { const l = part("you_leg"); l.position.set(s * .095, .42, 0); return l; });
  const arms = [-1, 1].map(s => { const a = part("you_arm"); a.position.set(s * .09, .86, 0); a.scale.x = s; a.rotation.order = "ZYX"; return a; });
  head.add(part("you_head")); const look2 = eyes(head, .118, .052, .136, 1, {names:["flower_eye_l", "flower_eye_r"], reach:.6, hug:FACE}); head.position.set(0, 1.42, .02); head.rotation.order = "YXZ"; hips.add(body, head, ...arms, ...legs); root.add(hips); root.rotation.order = "YXZ";
  const back = new T.Group(), top = new T.Group(); back.position.set(0, 1.06, -.10); top.position.set(0, .30, .02); top.rotation.x = -.12; top.scale.setScalar(1.25); hips.add(back); head.add(top); const hand = new T.Group(); hand.position.set(.40, -.04, 0); hand.rotation.set(.5, 0, .9); arms[1].add(hand); const {has, dress, step} = closet({back, top, head, chest:hips, hands:hand, paws:arms, root, feet:legs}, {kind:"_f", phones:1, fedora:g => { /* up and back, so the brim clears the eyes and the petals stay under it */ g.position.set(0, .240, -.116); g.rotation.x = -.23; }, plank:1, fire:[1, 1, 1], sleeves:true, claw:g => { g.position.set(.34, 0, .02); g.rotation.set(0, 0, -Math.PI / 2 + .25); g.scale.setScalar(.8); }}), bolt = part("pendant"); bolt.position.set(0, .80, .155); hips.add(bolt);
  const squash = soft(190, 13), sway = soft(70, 7); let wave = 0, hit = 0, wet = 0, side = 0;
  /* phase counts strides, speed is metres a second, look is where the eyes go */
  const pose = (dt, {phase, speed, air, vy, look, idle, t, turn, swim, flying}) => {
    const go = unit(speed / 6), bike = has("bike"), board = has("board") && !swim, swing = board ? 0 : Math.sin(phase) * (.35 + .75 * go) * unit(speed / 1.2), up = air > .04; wet += ((swim ? 1 : 0) - wet) * unit(dt * 7); side += ((board ? 1 : 0) - side) * unit(dt * 8); step(t, turn, go); hit = Math.max(0, hit - dt * 4);
    legs[0].rotation.x = flying ? .5 : up ? -.8 : swing; legs[1].rotation.x = flying ? .3 : up ? .55 : -swing; legs.forEach((l, i) => { l.position.y = .42 + Math.max(0, Math.cos(phase + (i ? Math.PI : 0))) * .10 * go * (up || board ? 0 : 1); l.rotation.z = (i ? 1 : -1) * .42 * side; });
    wave = Math.max(0, wave - dt); const hi = unit(wave * 3) * unit((2.6 - wave) * 4), flap = flying ? .5 : up ? .85 + .3 * Math.sin(t * 24) : 0;
    arms.forEach((a, i) => { const s = i ? 1 : -1; a.rotation.z = s * (-.85 + .07 * Math.sin(t * 1.7 + i) + go * .35 + flap + (i ? hi * (1.6 + .3 * Math.sin(t * 11)) + hit * .9 : 0)); a.rotation.y = up ? 0 : -swing * .95 - (i ? hit * 1.5 : 0); });
    /* arms trail behind you once you're flat out */
    mood.step(dt); const fast = bike || board || up ? 0 : unit((speed - 7.4) / 1), dance = unit(mood.dance * 2), open = unit(mood.open * 2); if (fast) arms.forEach((a, i) => { const s = i ? 1 : -1; a.rotation.y += (s * 1.35 - a.rotation.y) * fast; a.rotation.z += (s * .12 - a.rotation.z) * fast; });
    if (dance || open || bike) arms.forEach((a, i) => { const s = i ? 1 : -1, z = open ? .12 : dance ? .95 + .4 * Math.sin(t * 10 + i * Math.PI) : -.1, k = bike && !dance && !open ? 1 : Math.max(dance, open); a.rotation.z += (s * z - a.rotation.z) * k; a.rotation.y += ((k === 1 && !dance && !open ? -s * 1.1 : 0) - a.rotation.y) * k; });
    if (dance) legs.forEach((l, i) => { l.rotation.x = Math.max(0, Math.sin(t * 10 + i * Math.PI)) * -.9 * dance; }); hips.position.y = bike ? .55 : board ? .10 : dance * Math.abs(Math.sin(t * 10)) * .16;
    squash.step(dt); const s = 1 + squash.x + (up ? unit(Math.abs(vy) / 9) * .09 : 0); hips.scale.set(1 / Math.sqrt(s), s, 1 / Math.sqrt(s));
    head.rotation.set(look[1] * .28 + go * .10 + .03 * Math.sin(t * 1.9) - (up ? .15 : 0) - (flying ? .6 : 0), look[0] * .6, sway.step(dt, -turn * .11) + Math.sin(phase) * .08 * go + (idle ? .05 * Math.sin(t * 1.3) : 0));
    hips.rotation.x = go * (board ? .05 : .22) + hit * .3 + (flying ? .75 * go : 0); hips.rotation.z = board ? -turn * .06 : -Math.sin(phase) * .05 * go; hips.rotation.y = -1.05 * side; head.rotation.y += .95 * side; hips.position.z = 0;
    /* standing sideways on a board, arms out for balance; face down in the water, paddling, chin up */
    if (side > .02) arms.forEach((a, i) => { const s = i ? 1 : -1; a.rotation.z += (s * (.10 + .10 * Math.sin(t * 2.2 + i * 2)) - a.rotation.z) * side * (up ? .4 : 1); a.rotation.y *= 1 - side; });
    if (wet > .02) { const to = (o, k, v) => { o[k] += (v - o[k]) * wet; }, pull = .6 + go; to(hips.rotation, "x", 1.22 + .05 * Math.sin(t * 3)); to(hips.position, "y", .33); to(hips.position, "z", -.75); to(hips.rotation, "z", Math.sin(t * 4.5) * .13); to(head.rotation, "x", -1.12 + look[1] * .2);
      arms.forEach((a, i) => { const s = i ? 1 : -1, k = t * 4.5 + (i ? Math.PI : 0); to(a.rotation, "z", s * (.45 + .75 * Math.sin(k))); to(a.rotation, "y", -s * (.35 + .55 * Math.cos(k)) * pull); }); legs.forEach((l, i) => to(l.rotation, "x", Math.sin(t * 9 + i * Math.PI) * .42)); } look2(dt, look);
    fly.value += ((up ? 1 : go) - fly.value) * unit(dt * 5); bolt.rotation.x = -.1 + go * .2 * Math.sin(phase * 2); back.rotation.x = .10 + fly.value * .95 + .05 * Math.sin(t * 3);
    return up || swim || board ? 0 : go ? Math.abs(Math.cos(phase)) * .07 * go : Math.sin(t * 2) * .004;
  };
  return {root, head, dress, pose, squeeze:v => { squash.v -= v; }, wave:() => { if (wave <= 0) wave = 2.6; }, lunge:() => { hit = 1; }, dance:() => { mood.dance = 3.2; }, open:() => { mood.open = 3; }};
};

/* gold: the bear with everything the sunflower has */
export const makeBoth = models => makeBear(models, true);
export const makeBear = (models, gold = false) => {
  const {part, eyes, soft, closet, fly, mood} = kit(models);
  const root = new T.Group(), hips = new T.Group(), fur = gold ? paint("", {uTint:{value:new T.Vector3(1.66, 1.82, .92)}}) : undefined, body = part("bear_body", fur), head = new T.Group(), HOME = [[-.2, .34], [.2, .34], [-.2, -.38], [.2, -.38]];
  const legs = HOME.map(([x, z]) => { const l = part("bear_leg", fur); l.position.set(x, .47, z); return l; }); body.position.y = .62; head.add(part("bear_head", fur)); if (gold) { head.add(part("mane")); body.add(part("ruff")); } head.scale.setScalar(1.18); head.position.set(0, .90, .64); head.rotation.order = "YXZ";
  const look2 = eyes(head, .118, .085, .292, .86); hips.add(body, head, ...legs); root.add(hips); root.rotation.order = "YXZ";
  const back = new T.Group(), top = new T.Group(); back.position.set(0, 1.07, .36); top.position.set(0, .235, .0); top.rotation.x = -.1; top.scale.setScalar(.98); hips.add(back); head.add(top); const jaw = new T.Group(); jaw.position.set(-.34, -.10, .42); jaw.rotation.z = -Math.PI / 2; head.add(jaw); const {has, dress, step} = closet({back, top, head, chest:body, hands:jaw, paws:legs.slice(0, 2), root, feet:legs}, {kind:"_b", phones:.78, plank:1.3, fire:[1.15, 1.05, 1.7], claw:g => { g.position.set(0, -.36, .16); g.rotation.set(1.45, 0, 0); g.scale.setScalar(.85); }}), bolt = part("pendant"); bolt.position.set(0, .50, .60); hips.add(bolt);
  const squash = soft(190, 13), sway = soft(80, 8); let wave = 0, hit = 0, rear = 0;
  const pose = (dt, {phase, speed, air, vy, look, idle, t, turn, swim, flying}) => {
    const go = unit(speed / 6), run = unit((speed - 4.6) / 2.4), up = air > .04, p = phase * (1 - .14 * run), amp = (.42 + .62 * go) * unit(speed / 1.2); wave = Math.max(0, wave - dt); hit = Math.max(0, hit - dt * 4); mood.step(dt); const ride = has("bike"), board = has("board") && !swim; step(t, turn, go);
    /* at a walk the corners take turns; at a run the front pair reaches while the back pair pushes */
    legs.forEach((l, i) => { const front = i < 2, right = i % 2, walk = p + (front === !!right ? 0 : Math.PI), gallop = p + (front ? 0 : 2.5) + right * .45, a = walk * (1 - run) + gallop * run; let r = board ? (front ? -.10 : .10) - go * .06 : Math.sin(a) * amp, h = board ? 0 : Math.max(0, Math.cos(a)) * .13 * go;
      if (swim) { r = Math.sin(t * 7 + i * 1.6) * .7; h = 0; } if (flying) { r = front ? -1.35 : 1.15; h = .06; } else if (up) { r = front ? -.85 : .75; h = .05; }
      l.position.set(HOME[i][0], .47 + h, HOME[i][1]); l.rotation.x = r - (front ? hit * 1.4 * (right ? 1 : .2) : 0); });
    /* saying hello: up on the back legs */
    const hi = unit(wave * 2.4) * unit((2.8 - wave) * 3); rear += (hi - rear) * unit(dt * 9); hips.position.set(0, rear * .30 + (ride ? .62 : board ? .13 : unit(mood.dance * 2) * Math.abs(Math.sin(t * 10)) * .14), -rear * .34); squash.step(dt); const s = 1 + squash.x; hips.scale.set(1 / Math.sqrt(s), s, 1 / Math.sqrt(s));
    hips.rotation.x = -rear * 1.02 + Math.sin(p + .7) * .13 * run * (up || board ? 0 : 1) - (up && !flying ? clampPitch(vy) : 0) - hit * .22 + (swim ? -.12 : 0); hips.rotation.z = board ? turn * .05 : -Math.sin(p) * .035 * go * (1 - run);
    if (rear > .02) { legs[2].rotation.x += rear * 1.02; legs[3].rotation.x += rear * 1.02; legs[0].rotation.x -= rear * .5; legs[1].rotation.x -= rear * (1.15 + .4 * Math.sin(t * 11)); }
    head.position.y = .90 + Math.sin(p + 1.2) * .035 * go - run * .05; head.position.z = .64 + run * .05; head.rotation.set(look[1] * .24 - Math.sin(p + .7) * .10 * run + rear * .85 + .03 * Math.sin(t * 1.7) - (flying ? .1 : 0), look[0] * .55, sway.step(dt, -turn * .10) + (idle ? .05 * Math.sin(t * 1.2) : 0)); look2(dt, look);
    fly.value += ((up ? 1 : go) - fly.value) * unit(dt * 5); back.rotation.x = 1.47 + fly.value * .12 + .03 * Math.sin(t * 3) - rear * .6;
    return up || swim || board ? 0 : go ? Math.abs(Math.sin(p * (1 - run * .5) + .4)) * (.035 + .10 * run) * go : Math.sin(t * 2) * .004;
  };
  const clampPitch = v => Math.max(-.4, Math.min(.4, v * .07));
  return {root, head, dress, pose, squeeze:v => { squash.v -= v; }, wave:() => { if (wave <= 0) wave = 2.8; }, lunge:() => { hit = 1; }, dance:() => { mood.dance = 3.2; wave = 3.2; }, open:() => { wave = 2.8; }};
};
