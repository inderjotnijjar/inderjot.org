/* You: a sunflower who got up. The parts come from Blender, the way they move is here. Faces +z, feet at 0. */
import * as T from "../lib/three.min.js";
import { paint } from "./gl.js";

const unit = x => Math.max(0, Math.min(1, x));
export const makeYou = models => {
  const mat = paint(), part = (name, m = mat) => { const o = new T.Mesh(models[name], m); o.frustumCulled = false; o.layers.enable(1); return o; };
  const root = new T.Group(), hips = new T.Group(), body = part("you_body"), head = new T.Group(), legs = [-1, 1].map(s => { const l = part("you_leg"); l.position.set(s * .095, .42, 0); return l; });
  const arms = [-1, 1].map(s => { const a = part("you_arm"); a.position.set(s * .09, .86, 0); a.scale.x = s; a.rotation.order = "ZYX"; return a; });
  const face = part("you_head"), eyes = [-1, 1].map(s => { const e = part("you_eye"); e.position.set(s * .13, .05, .142); return e; });
  head.add(face, ...eyes); head.position.set(0, 1.42, .02); head.rotation.order = "YXZ"; hips.add(body, head, ...arms, ...legs); root.add(hips); root.rotation.order = "YXZ";
  let blink = 2, squash = 0, sv = 0, wave = 0, sway = 0, sw = 0;
  /* phase counts strides, speed is metres a second, look is where the eyes go */
  const pose = (dt, {phase, speed, air, vy, look, idle, t, turn}) => {
    const go = unit(speed / 6), swing = Math.sin(phase) * (.35 + .75 * go) * unit(speed / 1.2), up = air > .04;
    legs[0].rotation.x = up ? -.8 : swing; legs[1].rotation.x = up ? .55 : -swing; legs.forEach((l, i) => { l.position.y = .42 + Math.max(0, Math.cos(phase + (i ? Math.PI : 0))) * .10 * go * (up ? 0 : 1); });
    wave = Math.max(0, wave - dt); const hi = unit(wave * 3) * unit((2.6 - wave) * 4), flap = up ? .85 + .3 * Math.sin(t * 24) : 0;
    arms.forEach((a, i) => { const s = i ? 1 : -1; a.rotation.z = s * (-.85 + .07 * Math.sin(t * 1.7 + i) + go * .35 + flap + (i ? hi * (1.6 + .3 * Math.sin(t * 11)) : 0)); a.rotation.y = up ? 0 : s * swing * .95 * (i ? 1 : 1) * (i ? -1 : 1) * -s; });
    sv += (-190 * squash - 13 * sv) * dt; squash += sv * dt; const s = 1 + squash + (up ? unit(Math.abs(vy) / 9) * .09 : 0); hips.scale.set(1 / Math.sqrt(s), s, 1 / Math.sqrt(s));
    /* the head is heavy, so it lags behind a turn and settles */
    sw += (-70 * (sway + turn * .11) - 7 * sw) * dt; sway += sw * dt;
    head.rotation.y = look[0] * .6; head.rotation.x = look[1] * .28 + go * .10 + .03 * Math.sin(t * 1.9) - (up ? .15 : 0); head.rotation.z = sway + Math.sin(phase) * .08 * go + (idle ? .05 * Math.sin(t * 1.3) : 0);
    hips.rotation.x = go * .22; hips.rotation.z = -Math.sin(phase) * .05 * go;
    blink -= dt; if (blink < -.13) blink = 1.4 + Math.random() * 3.2; eyes.forEach((e, i) => { e.position.x = (i ? 1 : -1) * .13 + look[0] * .032; e.position.y = .05 - look[1] * .034; e.scale.y = blink < 0 ? .12 : 1; });
    return up ? 0 : go ? Math.abs(Math.cos(phase)) * .07 * go : Math.sin(t * 2) * .004;
  };
  return {root, pose, squeeze:v => { sv -= v; }, wave:() => { if (wave <= 0) wave = 2.6; }};
};
