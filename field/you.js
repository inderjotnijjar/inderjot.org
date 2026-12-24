/* You: a sunflower who got up, or a bear. The parts come from Blender, the way they move is here. Both face +z, feet at 0. */
import * as T from "../lib/three.min.js";
import { paint } from "./gl.js";

export const KYBER = new T.Vector3(.35, 1, .45);
const unit = x => Math.max(0, Math.min(1, x)), TAU = Math.PI * 2;
const kit = models => {
  const mat = paint(), part = (name, m = mat) => { const o = new T.Mesh(models[name], m); o.frustumCulled = false; o.layers.enable(1); return o; }, fly = {value:0};
  const eyes = (head, x, y, z, s = 1) => { const list = [-1, 1].map(k => { const e = part("you_eye"); e.position.set(k * x, y, z); e.scale.setScalar(s); head.add(e); return e; }); let blink = 2; return (dt, look) => { blink -= dt; if (blink < -.13) blink = 1.4 + Math.random() * 3.2; list.forEach((e, i) => { e.position.x = (i ? 1 : -1) * x + look[0] * .032 * s; e.position.y = y - look[1] * .034 * s; e.scale.y = blink < 0 ? .12 : s; }); }; };
  /* a spring for landing on, and one for a heavy head */
  const soft = (k, c) => { const s = {x:0, v:0, step:(dt, to = 0) => { s.v += (-k * (s.x - to) - c * s.v) * dt; s.x += s.v * dt; return s.x; }}; return s; };
  const wear = (cape, hat, hand, root) => { const c = part("cape", paint("CAPE", {uFly:fly})), h = part("fedora"), saber = new T.Group(), bike = part("bike"); saber.add(part("hilt"), part("beamblade", paint("", {uTint:{value:KYBER}}))); cape.add(c); hat.add(h); hand.add(saber); root.add(bike); const all = {cape:c, hat:h, saber, bike}; for (const o of Object.values(all)) o.visible = false; return all; };
  /* what you do with your arms when a drum starts, or the music swells */
  const mood = {dance:0, open:0, step:dt => { mood.dance = Math.max(0, mood.dance - dt); mood.open = Math.max(0, mood.open - dt); }};
  return {part, eyes, soft, wear, fly, mood};
};

export const makeYou = models => {
  const {part, eyes, soft, wear, fly, mood} = kit(models);
  const root = new T.Group(), hips = new T.Group(), body = part("you_body"), head = new T.Group(), legs = [-1, 1].map(s => { const l = part("you_leg"); l.position.set(s * .095, .42, 0); return l; });
  const arms = [-1, 1].map(s => { const a = part("you_arm"); a.position.set(s * .09, .86, 0); a.scale.x = s; a.rotation.order = "ZYX"; return a; });
  head.add(part("you_head")); const look2 = eyes(head, .13, .05, .142); head.position.set(0, 1.42, .02); head.rotation.order = "YXZ"; hips.add(body, head, ...arms, ...legs); root.add(hips); root.rotation.order = "YXZ";
  const back = new T.Group(), top = new T.Group(); back.position.set(0, 1.06, -.10); top.position.set(0, .30, .02); top.rotation.x = -.12; top.scale.setScalar(1.25); hips.add(back); head.add(top); const hand = new T.Group(); hand.position.set(.40, -.04, 0); hand.rotation.set(.5, 0, .9); arms[1].add(hand); const worn = wear(back, top, hand, root), bolt = part("pendant"); bolt.position.set(0, .80, .155); hips.add(bolt);
  const squash = soft(190, 13), sway = soft(70, 7); let wave = 0, hit = 0;
  /* phase counts strides, speed is metres a second, look is where the eyes go */
  const pose = (dt, {phase, speed, air, vy, look, idle, t, turn, flying}) => {
    const go = unit(speed / 6), swing = Math.sin(phase) * (.35 + .75 * go) * unit(speed / 1.2), up = air > .04; hit = Math.max(0, hit - dt * 4);
    legs[0].rotation.x = flying ? .5 : up ? -.8 : swing; legs[1].rotation.x = flying ? .3 : up ? .55 : -swing; legs.forEach((l, i) => { l.position.y = .42 + Math.max(0, Math.cos(phase + (i ? Math.PI : 0))) * .10 * go * (up ? 0 : 1); });
    wave = Math.max(0, wave - dt); const hi = unit(wave * 3) * unit((2.6 - wave) * 4), flap = flying ? .5 : up ? .85 + .3 * Math.sin(t * 24) : 0;
    arms.forEach((a, i) => { const s = i ? 1 : -1; a.rotation.z = s * (-.85 + .07 * Math.sin(t * 1.7 + i) + go * .35 + flap + (i ? hi * (1.6 + .3 * Math.sin(t * 11)) + hit * .9 : 0)); a.rotation.y = up ? 0 : -swing * .95 - (i ? hit * 1.5 : 0); });
    /* arms trail behind you once you're flat out */
    mood.step(dt); const fast = worn.bike.visible || up ? 0 : unit((speed - 7.4) / 1), dance = unit(mood.dance * 2), open = unit(mood.open * 2); if (fast) arms.forEach((a, i) => { const s = i ? 1 : -1; a.rotation.y += (s * 1.35 - a.rotation.y) * fast; a.rotation.z += (s * .12 - a.rotation.z) * fast; });
    if (dance || open || worn.bike.visible) arms.forEach((a, i) => { const s = i ? 1 : -1, z = open ? .12 : dance ? .95 + .4 * Math.sin(t * 10 + i * Math.PI) : -.1, k = worn.bike.visible && !dance && !open ? 1 : Math.max(dance, open); a.rotation.z += (s * z - a.rotation.z) * k; a.rotation.y += ((k === 1 && !dance && !open ? -s * 1.1 : 0) - a.rotation.y) * k; });
    if (dance) legs.forEach((l, i) => { l.rotation.x = Math.max(0, Math.sin(t * 10 + i * Math.PI)) * -.9 * dance; }); hips.position.y = worn.bike.visible ? .55 : dance * Math.abs(Math.sin(t * 10)) * .16;
    squash.step(dt); const s = 1 + squash.x + (up ? unit(Math.abs(vy) / 9) * .09 : 0); hips.scale.set(1 / Math.sqrt(s), s, 1 / Math.sqrt(s));
    head.rotation.set(look[1] * .28 + go * .10 + .03 * Math.sin(t * 1.9) - (up ? .15 : 0) - (flying ? .6 : 0), look[0] * .6, sway.step(dt, -turn * .11) + Math.sin(phase) * .08 * go + (idle ? .05 * Math.sin(t * 1.3) : 0));
    hips.rotation.x = go * .22 + hit * .3 + (flying ? .75 * go : 0); hips.rotation.z = -Math.sin(phase) * .05 * go; look2(dt, look);
    fly.value += ((up ? 1 : go) - fly.value) * unit(dt * 5); bolt.rotation.x = -.1 + go * .2 * Math.sin(phase * 2); back.rotation.x = .10 + fly.value * .95 + .05 * Math.sin(t * 3);
    return up ? 0 : go ? Math.abs(Math.cos(phase)) * .07 * go : Math.sin(t * 2) * .004;
  };
  return {root, head, worn, pose, squeeze:v => { squash.v -= v; }, wave:() => { if (wave <= 0) wave = 2.6; }, lunge:() => { hit = 1; }, dance:() => { mood.dance = 3.2; }, open:() => { mood.open = 3; }};
};

export const makeBear = models => {
  const {part, eyes, soft, wear, fly, mood} = kit(models);
  const root = new T.Group(), hips = new T.Group(), body = part("bear_body"), head = new T.Group(), HOME = [[-.2, .34], [.2, .34], [-.2, -.38], [.2, -.38]];
  const legs = HOME.map(([x, z]) => { const l = part("bear_leg"); l.position.set(x, .47, z); return l; }); body.position.y = .62; head.add(part("bear_head")); head.scale.setScalar(1.18); head.position.set(0, .90, .64); head.rotation.order = "YXZ";
  const look2 = eyes(head, .118, .085, .292, .86); hips.add(body, head, ...legs); root.add(hips); root.rotation.order = "YXZ";
  const back = new T.Group(), top = new T.Group(); back.position.set(0, .99, .44); top.position.set(0, .235, .0); top.rotation.x = -.1; top.scale.setScalar(.98); hips.add(back); head.add(top); const jaw = new T.Group(); jaw.position.set(-.34, -.10, .42); jaw.rotation.z = -Math.PI / 2; head.add(jaw); const worn = wear(back, top, jaw, root), bolt = part("pendant"); bolt.position.set(0, .50, .60); hips.add(bolt);
  const squash = soft(190, 13), sway = soft(80, 8); let wave = 0, hit = 0, rear = 0;
  const pose = (dt, {phase, speed, air, vy, look, idle, t, turn, swim, flying}) => {
    const go = unit(speed / 6), run = unit((speed - 4.6) / 2.4), up = air > .04, p = phase * (1 - .14 * run), amp = (.42 + .62 * go) * unit(speed / 1.2); wave = Math.max(0, wave - dt); hit = Math.max(0, hit - dt * 4); mood.step(dt); const ride = worn.bike.visible;
    /* at a walk the corners take turns; at a run the front pair reaches while the back pair pushes */
    legs.forEach((l, i) => { const front = i < 2, right = i % 2, walk = p + (front === !!right ? 0 : Math.PI), gallop = p + (front ? 0 : 2.5) + right * .45, a = walk * (1 - run) + gallop * run; let r = Math.sin(a) * amp, h = Math.max(0, Math.cos(a)) * .13 * go;
      if (swim) { r = Math.sin(t * 7 + i * 1.6) * .7; h = 0; } if (flying) { r = front ? -1.35 : 1.15; h = .06; } else if (up) { r = front ? -.85 : .75; h = .05; }
      l.position.set(HOME[i][0], .47 + h, HOME[i][1]); l.rotation.x = r - (front ? hit * 1.4 * (right ? 1 : .2) : 0); });
    /* saying hello: up on the back legs */
    const hi = unit(wave * 2.4) * unit((2.8 - wave) * 3); rear += (hi - rear) * unit(dt * 9); hips.position.set(0, rear * .30 + (ride ? .62 : unit(mood.dance * 2) * Math.abs(Math.sin(t * 10)) * .14), -rear * .34); squash.step(dt); const s = 1 + squash.x; hips.scale.set(1 / Math.sqrt(s), s, 1 / Math.sqrt(s));
    hips.rotation.x = -rear * 1.02 + Math.sin(p + .7) * .13 * run * (up ? 0 : 1) - (up && !flying ? clampPitch(vy) : 0) - hit * .22 + (swim ? -.12 : 0); hips.rotation.z = -Math.sin(p) * .035 * go * (1 - run);
    if (rear > .02) { legs[2].rotation.x += rear * 1.02; legs[3].rotation.x += rear * 1.02; legs[0].rotation.x -= rear * .5; legs[1].rotation.x -= rear * (1.15 + .4 * Math.sin(t * 11)); }
    head.position.y = .90 + Math.sin(p + 1.2) * .035 * go - run * .05; head.position.z = .64 + run * .05; head.rotation.set(look[1] * .24 - Math.sin(p + .7) * .10 * run + rear * .85 + .03 * Math.sin(t * 1.7) - (flying ? .1 : 0), look[0] * .55, sway.step(dt, -turn * .10) + (idle ? .05 * Math.sin(t * 1.2) : 0)); look2(dt, look);
    fly.value += ((up ? 1 : go) - fly.value) * unit(dt * 5); back.rotation.x = 1.12 + fly.value * .42 + .05 * Math.sin(t * 3) - rear * .7;
    return up || swim ? 0 : go ? Math.abs(Math.sin(p * (1 - run * .5) + .4)) * (.035 + .10 * run) * go : Math.sin(t * 2) * .004;
  };
  const clampPitch = v => Math.max(-.4, Math.min(.4, v * .07));
  return {root, head, worn, pose, squeeze:v => { squash.v -= v; }, wave:() => { if (wave <= 0) wave = 2.8; }, lunge:() => { hit = 1; }, dance:() => { mood.dance = 3.2; wave = 3.2; }, open:() => { wave = 2.8; }};
};
