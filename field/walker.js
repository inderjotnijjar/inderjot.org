/* You: a sunflower who got up. Roots for legs, leaves for arms, seeds for a face. Built from triangles, faces -z, feet at 0. */
import * as T from "../lib/three.min.js";

const GREEN = [.36, .56, .18], DEEP = [.20, .36, .11], ROOT = [.50, .32, .18], GOLD = [1, .76, .14], AMBER = [.98, .50, .06];
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

export const makeWalker = (COMMON, U) => {
  const own = {uWind:{value:0}, uLook:{value:new T.Vector2()}, uBlink:{value:1}};
  /* kind: 0 plain, 1 seeds, 2 petal (mid.x is how far along it), 3 eye, 4 pupil */
  const mat = new T.ShaderMaterial({uniforms:{...U, ...own}, side:T.DoubleSide,
    vertexShader:COMMON + `attribute vec3 tint, mid; attribute float kind; uniform float uWind, uBlink; uniform vec2 uLook; varying vec3 vN, vC, vW, vL; varying float vK;
      void main(){ vec3 p=position; vL=p; vK=kind; vC=tint;
        if(kind>1.5&&kind<2.5){ float t=mid.x; p.z+=t*t*(uWind*.20+.018*sin(uTime*3.+mid.y*2.)); p.xy*=1.-t*t*abs(uWind)*.10; }
        if(kind>3.5) p.xy+=uLook*vec2(.030,.036);
        if(kind>2.5) p.y=mid.y+(p.y-mid.y)*uBlink;
        vec4 w=modelMatrix*vec4(p,1.); vW=w.xyz; vN=mat3(modelMatrix)*normal; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader:COMMON + `varying vec3 vN, vC, vW, vL; varying float vK;
      void main(){ vec3 n=normalize(vN), v=normalize(uCam-vW), c=vC; if(dot(n,v)<0.) n=-n;
        if(vK>.5&&vK<1.5){ vec2 q=vL.xy*30.; q.x+=mod(floor(q.y),2.)*.5; float s=length(fract(q)-.5); c*=mix(1.25,.72,smoothstep(.2,.5,s)); }
        vec3 o=light(c,n,vK>1.5&&vK<2.5?.8:.25)+c*.16;
        o+=c*pow(1.-max(dot(n,v),0.),3.)*.35;
        if(vK>2.5) o=c*mix(.92,1.,uDay)+vec3(1.)*pow(max(dot(n,normalize(v+vec3(-.25,.7,0.))),0.),70.)*step(3.5,vK);
        gl_FragColor=vec4(o,1.); }`});
  const part = build => {
    const pos = [], nor = [], col = [], kind = [], mid = [];
    const put = (p, n, c, k = 0, m = [0, 0, 0]) => { pos.push(...p); nor.push(...n); col.push(...c); kind.push(k); mid.push(...m); };
    const sheet = (nx, ny, f) => { for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) for (const [x, y] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) put(...f((i + x) / nx, (j + y) / ny)); };
    const ball = (c, r, paint, k = 0, nx = 18, ny = 12) => sheet(nx, ny, (u, v) => { const a = u * 6.28318, b = v * Math.PI, n = [Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a)], q = [n[0] / r[0], n[1] / r[1], n[2] / r[2]], l = Math.hypot(...q); return [n.map((e, i) => c[i] + e * r[i]), q.map(e => e / l), paint, k, c]; });
    /* a tube through a curve, thick(t) wide */
    const tube = (curve, thick, paint, nx = 9, ny = 8, k = 0) => sheet(nx, ny, (u, v) => { const a = u * 6.28318, p = curve(v), q = curve(Math.min(1, v + .02)), o = curve(Math.max(0, v - .02)), d = q.map((e, i) => e - o[i]), L = Math.hypot(...d) || 1, t = d.map(e => e / L), up = Math.abs(t[2]) > .8 ? [0, 1, 0] : [0, 0, 1];
      const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; let s = cross(t, up); const l = Math.hypot(...s); s = s.map(e => e / l); const w = cross(t, s), n = s.map((e, i) => e * Math.cos(a) + w[i] * Math.sin(a)), r = thick(v); return [p.map((e, i) => e + n[i] * r), n, paint(v), k]; });
    build({sheet, ball, tube});
    const g = new T.BufferGeometry(); for (const [n, a, s] of [["position", pos, 3], ["normal", nor, 3], ["tint", col, 3], ["kind", kind, 1], ["mid", mid, 3]]) g.setAttribute(n, new T.BufferAttribute(new Float32Array(a), s));
    const m = new T.Mesh(g, mat); m.frustumCulled = false; return m;
  };
  const body = part(({tube, ball}) => {
    tube(t => [0, .42 + t * .72, -.05 * Math.sin(t * 3.1)], t => .125 - .055 * t + .02 * Math.sin(t * 3.1), t => mix(DEEP, GREEN, t), 12, 10);
    ball([0, .42, 0], [.135, .10, .125], DEEP);
  });
  const leg = s => { const m = part(({tube, ball}) => {
    tube(t => [s * .02 * t, -.37 * t, 0], t => .058 - .012 * Math.sin(t * 3.1), t => mix(DEEP, ROOT, clampT(t * 2.2)), 9, 6);
    ball([s * .02, -.365, -.05], [.095, .062, .15], ROOT); for (const x of [-.055, 0, .055]) ball([s * .02 + x, -.38, -.185], [.032, .034, .06], mix(ROOT, [.7, .5, .32], .4), 0, 8, 6);
  }); m.position.set(s * .085, .42, 0); return m; };
  const arm = s => { const m = part(({sheet, tube}) => {
    tube(t => [s * .16 * t, .02 * t, 0], () => .025, () => GREEN, 7, 2);
    sheet(6, 9, (u, v) => { const w = u * 2 - 1, W = .135 * Math.sin(Math.PI * Math.pow(v * .97 + .015, .8)); return [[s * (.13 + v * .46), .02 + .10 * Math.sin(v * 2.6) - w * w * W * -.35, w * W], [-s * .2, .95, w * -.4], mix(Math.abs(w) < .2 ? [.55, .72, .30] : GREEN, DEEP, Math.abs(w) * .5)]; });
  }); m.position.set(s * .07, .86, 0); m.rotation.order = "ZYX"; return m; };
  const head = part(({sheet, ball, tube}) => {
    const R = .37;
    [[15, .37, .07, 0], [15, .33, .02, .5]].forEach(([n, len, z, off], l) => { for (let i = 0; i < n; i++) {
      const th = (i + off + .12 * Math.sin(i * 5.1 + l)) / n * 6.28318, L = len * (1 + .07 * Math.sin(i * 3.7 + l)), c = Math.cos(th), s = Math.sin(th);
      sheet(4, 6, (u, v) => { const w = u * 2 - 1, W = .098 * Math.pow(Math.sin(Math.PI * Math.pow(Math.min(1, v * .93 + .07), .85)), .7), r = R * .88 + v * L, q = w * W; return [[c * r - s * q, s * r + c * q, z - .05 * Math.sin(v * 2.4) + w * w * W * .3], [-s * w * .4 + c * .25, c * w * .4 + s * .25, -.85], mix(AMBER, GOLD, clampT(.15 + v * 1.5)), 2, [v, th, 0]]; });
    } });
    /* green cup behind, seed face in front */
    ball([0, 0, .07], [R * .93, R * .93, .15], DEEP, 0, 24, 14); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28318; sheet(2, 3, (u, v) => { const w = (u * 2 - 1) * .09 * (1 - v), r = .2 + v * .33; return [[Math.cos(a) * r - Math.sin(a) * w, Math.sin(a) * r + Math.cos(a) * w, .205 - v * v * .08], [0, 0, 1], mix(GREEN, DEEP, v)]; }); }
    ball([0, 0, -.005], [R, R, .125], [.40, .22, .10], 1, 30, 18);
    for (const s of [-1, 1]) { ball([s * .135, .055, -.112], [.078, .098, .035], [1, .97, .90], 3); ball([s * .128, .05, -.142], [.040, .054, .016], [.10, .06, .05], 4); ball([s * .225, -.075, -.092], [.05, .032, .02], [.93, .42, .22], 0, 10, 8); }
    tube(t => { const x = (t - .5) * .22; return [x, -.095 - .055 * Math.sin(t * 3.14159), -.118 + x * x * .5]; }, t => .013 * Math.sin(Math.PI * (t * .8 + .1)) + .004, () => [1, .93, .80], 7, 12);
  });
  head.position.set(0, 1.44, -.02); head.rotation.order = "YXZ";
  const legs = [leg(-1), leg(1)], arms = [arm(-1), arm(1)]; body.add(head, ...legs, ...arms); body.rotation.order = "YXZ";

  let blink = 2, squash = 0, sv = 0, wave = 0;
  /* phase counts strides, speed is metres a second, air is height off the ground, look is where the face points */
  const pose = (dt, {phase, speed, air, vy, look, idle, t}) => {
    const go = clampT(speed / 5), sw = Math.sin(phase) * (.35 + .6 * go) * clampT(speed / 1.2), up = air > .03;
    legs[0].rotation.x = up ? .7 : sw; legs[1].rotation.x = up ? -.5 : -sw;
    wave = Math.max(0, wave - dt); const hi = clampT(wave * 3) * clampT((2.6 - wave) * 4), flap = up ? .9 + .25 * Math.sin(t * 26) : 0;
    arms.forEach((a, i) => { const s = i ? 1 : -1; a.rotation.z = s * (-.75 + .08 * Math.sin(t * 1.7 + i) + go * .35 + flap + (i ? hi * (1.55 + .3 * Math.sin(t * 11)) : 0)); a.rotation.y = up ? 0 : s * -.2 + (i ? 1 : -1) * sw * .9; });
    sv += (-190 * squash - 15 * sv) * dt; squash += sv * dt;
    const s = 1 + squash + (up ? clampT(Math.abs(vy) / 9) * .08 : 0); body.scale.set(.95 / Math.sqrt(s), .95 * s, .95 / Math.sqrt(s));
    head.rotation.y = -look[0] * .55; head.rotation.x = -look[1] * .30 + go * .12 + .03 * Math.sin(t * 1.9); head.rotation.z = Math.sin(phase) * .07 * go + (idle ? .05 * Math.sin(t * 1.3) : 0);
    own.uLook.value.set(-look[0], look[1]); own.uWind.value += (Math.min(1.3, speed * .13 + (up ? .3 : 0)) - own.uWind.value) * Math.min(1, dt * 6);
    blink -= dt; if (blink < -.14) blink = 1.6 + Math.random() * 3; own.uBlink.value = blink < 0 ? .1 : 1;
    return go ? Math.abs(Math.cos(phase)) * .055 * go : Math.sin(t * 2) * .004;
  };
  return {body, pose, squeeze:v => { sv -= v; }, wave:() => { if (wave <= 0) wave = 2.6; }};
};
const clampT = x => Math.max(0, Math.min(1, x));
