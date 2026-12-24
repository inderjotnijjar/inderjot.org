/* What you can touch besides the flowers: rain, dandelion clocks, pumpkins, and the bits that fly off. */
import * as T from "../lib/three.min.js";

const points = (n, frag, COMMON, U, px, extra = "") => {
  const g = new T.BufferGeometry(), p = new Float32Array(n * 3), d = new Float32Array(n * 2);
  for (const [k, a, s] of [["position", p, 3], ["dot", d, 2]]) { const b = new T.BufferAttribute(a, s); b.setUsage(T.DynamicDrawUsage); g.setAttribute(k, b); }
  const m = new T.Points(g, new T.ShaderMaterial({uniforms:{...U, uPx:px}, transparent:true, depthWrite:false,
    vertexShader:COMMON + `attribute vec2 dot; uniform float uPx; varying float vA, vK; void main(){ vec3 p=position; ${extra} vec4 m=viewMatrix*vec4(p,1.); vA=min(1.,dot.x*4.); vK=dot.y; gl_PointSize=dot.x<=0.?0.:uPx*(vK>.5?150.:vK>.1?165.:105.)*(vK>.5?1.:min(1.,dot.x+.3))/max(.6,-m.z); gl_Position=dot.x<=0.?vec4(2.,2.,2.,1.):projectionMatrix*m; }`,
    fragmentShader:COMMON + `varying float vA, vK; void main(){ vec2 q=gl_PointCoord-.5; float r=length(q)*2.; ${frag} }`}));
  m.frustumCulled = false; m.renderOrder = 4;
  return {m, p, d, send:() => { g.attributes.position.needsUpdate = g.attributes.dot.needsUpdate = true; }};
};
/* dot is (how solid, what it is): 0 pollen, .25 rain, 1 dandelion seed. A seed is a small tuft: thin rays around a dot */
const TUFT = `float a=atan(q.y,q.x), ray=smoothstep(.55,1.,cos(a*9.))*smoothstep(1.,.75,r)*smoothstep(.05,.3,r)+smoothstep(.22,.05,r); gl_FragColor=vec4(mix(vec3(1.,.84,.74),vec3(1.),uDay),ray*vA*.75);`;
const GRAIN = `bool wet=vK>.1; vec3 hot=wet?vec3(.95,1.,1.):vec3(1.,.93,.6), rim=wet?vec3(.35,.72,1.):vec3(1.,.66,.12); float shine=wet?smoothstep(.16,.05,length(q-vec2(-.07,-.09))):0.;
  gl_FragColor=vec4(mix(hot,rim,wet?smoothstep(.0,.42,r)*(1.-shine):smoothstep(0.,.5,r)),(smoothstep(.42,.3,r)+smoothstep(1.,.2,r)*.38)*vA);`;

export const makeLife = ({COMMON, U, px, pathX, ground, spots, end, scene, few}) => {
  /* loose bits: pollen puffs and seeds on the wind */
  const N = few ? 350 : 900, bits = points(N, `if(vK>.5){ ${TUFT} } else { r*=2.2; if(r>1.) discard; ${GRAIN} }`, COMMON, U, px), vel = new Float32Array(N * 3), left = new Float32Array(N); let at = 0;
  const puff = (x, y, z, n, {seed = 0, wet = 0, speed = 1.6, up = .6, vx = 0, vz = 0, life = 1.2} = {}) => {
    for (let i = 0; i < n; i++) {
      const k = at++ % N, a = Math.random() * 6.283, u = Math.random() * 2 - 1, s = Math.sqrt(1 - u * u), v = speed * (.35 + Math.random() * .65);
      const dx = s * Math.cos(a), dz = s * Math.sin(a), o = seed ? .3 : .08;
      bits.p.set([x + dx * o, y + u * o, z + dz * o], k * 3); vel.set([dx * v + vx, u * v + up, dz * v + vz], k * 3);
      left[k] = life * (.6 + Math.random() * .8); bits.d[k * 2] = 1; bits.d[k * 2 + 1] = seed || wet * .25;
    }
  };
  /* drops hang in arcs along the path, some a jump up, so following them takes you flower to flower */
  const drops = []; for (let z = 1; z > end + 4; z -= 2) if (spots.every(s => Math.abs(z - s.z) > 3.4)) { const x = pathX(z) + Math.sin(z * .35) * 1.5; drops.push({x, z, y:ground(x, z) + 1.35 + Math.max(0, Math.sin(z * .45)) * 1.25, on:1}); }
  const dots = points(drops.length, `r*=1.05; ${GRAIN}`, COMMON, U, px, "p.y+=sin(uTime*2.+p.z)*.09;");
  drops.forEach((g, i) => { dots.p.set([g.x, g.y, g.z], i * 3); dots.d.set([1, .25], i * 2); });
  /* dandelions stand at the edge of the path */
  const PER = few ? 70 : 130, clocks = [-8, -13, -29, -35, -53, -60, -64, -78, -86, -103, -109, -114, -129, -134].map((z, i) => { const x = pathX(z) + (i % 2 ? -1 : 1) * 1.35; return {x, z, y:ground(x, z) + 1.25 + (i % 3) * .2, full:1, wait:0}; });
  const fluff = points(clocks.length * PER, TUFT, COMMON, U, px);
  clocks.forEach((c, i) => { for (let j = 0; j < PER; j++) { const u = 1 - 2 * (j + .5) / PER, s = Math.sqrt(1 - u * u), a = j * 2.39996, k = i * PER + j; fluff.p.set([c.x + s * Math.cos(a) * .33, c.y + u * .33, c.z + s * Math.sin(a) * .33], k * 3); fluff.d.set([1, 1], k * 2); } });
  const sp = [], sn = []; clocks.forEach(c => { const b = ground(c.x, c.z); for (const [y0, y1, w] of [[b, c.y, .022], [c.y - .05, c.y + .05, .055]]) for (let i = 0; i < 5; i++) { const p = i / 5 * 6.283, q = (i + 1) / 5 * 6.283; for (const [y, a] of [[y0, p], [y1, p], [y1, q], [y0, p], [y1, q], [y0, q]]) { sp.push(c.x + Math.cos(a) * w, y, c.z + Math.sin(a) * w); sn.push(Math.cos(a), 0, Math.sin(a)); } } });
  const sg = new T.BufferGeometry(); sg.setAttribute("position", new T.BufferAttribute(new Float32Array(sp), 3)); sg.setAttribute("normal", new T.BufferAttribute(new Float32Array(sn), 3));
  const stems = new T.Mesh(sg, new T.ShaderMaterial({uniforms:U, side:T.DoubleSide, vertexShader:COMMON + `varying vec3 vN, vW; void main(){ vN=normal; vW=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`, fragmentShader:COMMON + `varying vec3 vN, vW; void main(){ gl_FragColor=vec4(haze(light(vec3(.42,.52,.24),normalize(vN),.3),vW),1.); }`})); stems.frustumCulled = false;
  scene.add(stems, fluff.m, dots.m, bits.m);

  let got = 0;
  /* b is you: x y z at chest height, and speed. Calls back with what it touched. */
  const tick = (dt, b, on) => {
    let any = false;
    drops.forEach((g, i) => {
      if (g.on <= 0) return; const dx = b.x - g.x, dy = b.y - g.y, dz = b.z - g.z, d = Math.hypot(dx, dy, dz);
      if (d < 1.9 && on.live) { const k = Math.min(1, dt * (4 + 14 * (1.9 - d))); g.x += dx * k; g.y += dy * k; g.z += dz * k; any = true; dots.p.set([g.x, g.y, g.z], i * 3); }
      if (d < .5 && on.live) { g.on = 0; dots.d[i * 2] = 0; got++; any = true; puff(g.x, g.y, g.z, 9, {wet:1, speed:1.7, life:.7}); on.drop(got); }
    });
    if (any) dots.send();
    let blown = false;
    clocks.forEach((c, i) => {
      const was = c.full;
      if (c.full > .9 && on.live && Math.hypot(b.x - c.x, b.y - c.y, b.z - c.z) < .95) { c.full = 0; c.wait = 22; puff(c.x, c.y, c.z, few ? 40 : 90, {seed:1, speed:1.5, up:.5, vx:b.vx * .35, vz:b.vz * .35, life:6}); on.clock(); }
      else if (c.wait > 0) c.wait -= dt; else if (c.full < 1) c.full = Math.min(1, c.full + dt * .5);
      if (c.full !== was) { blown = true; for (let j = 0; j < PER; j++) fluff.d[(i * PER + j) * 2] = c.full; }
    });
    if (blown) fluff.send();
    let live = false;
    for (let k = 0; k < N; k++) {
      if (left[k] <= 0) continue; live = true; left[k] -= dt; const s = bits.d[k * 2 + 1] > .5, i = k * 3, drag = Math.exp(-dt * (s ? 1.1 : 2.6));
      vel[i] = vel[i] * drag + (s ? .45 * dt : 0); vel[i + 1] = vel[i + 1] * drag - (s ? -.02 : 1.1) * dt; vel[i + 2] *= drag;
      bits.p[i] += vel[i] * dt; bits.p[i + 1] += vel[i + 1] * dt; bits.p[i + 2] += vel[i + 2] * dt; bits.d[k * 2] = Math.max(0, Math.min(1, left[k] * (s ? .6 : 1.4)));
    }
    if (live) bits.send();
    roll(dt, b, on);
  };
  /* pumpkins: stacks of balls that only wake when something hits them */
  const PUMP = []; for (const [z, s, off] of [[-4, 1, .9], [-33, -1, .2], [-57, 1, 0], [-83, -1, -.3], [-107, 1, .2]]) { const x = pathX(z) + off; [[-.37, 0, .34], [.37, 0, .36], [0, -.62, .35], [0, -.2, .29]].forEach(([dx, dz, r], i) => PUMP.push({x:x + dx * s, z:z + dz, y:ground(x + dx * s, z + dz) + (i === 3 ? .82 : r * .82), r, vx:0, vy:0, vz:0, q:[0, Math.sin(i), 0, Math.cos(i)], still:true, quiet:0})); }
  const pg = new T.InstancedBufferGeometry(), pp = [], pn = [], pk = [];
  { const nx = 40, ny = 14, at = (i, j) => { const a = i / nx * 6.28318, b = j / ny * Math.PI, rib = 1 - .09 * Math.pow(Math.abs(Math.cos(a * 5)), 6), r = Math.sin(b) * rib, y = Math.cos(b) * .82 - .16 * Math.pow(Math.abs(Math.cos(b)), 8) * Math.sign(Math.cos(b)); return [Math.cos(a) * r, y, Math.sin(a) * r, rib]; };
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) for (const [x, y] of [[0, 0], [1, 1], [1, 0], [0, 0], [0, 1], [1, 1]]) { const v = at(i + x, j + y); pp.push(v[0], v[1], v[2]); pn.push(v[0], v[1] * 1.3, v[2]); pk.push(v[3]); }
    for (let i = 0; i < 6; i++) for (const [e, y] of [[0, .6], [1, 1.02], [1, .6], [0, .6], [0, 1.02], [1, 1.02]]) { const a = (i + e) / 6 * 6.283, w = y > 1 ? .07 : .13; pp.push(Math.cos(a) * w + (y > 1 ? .08 : 0), y, Math.sin(a) * w); pn.push(Math.cos(a), .2, Math.sin(a)); pk.push(-1); } }
  pg.setAttribute("position", new T.BufferAttribute(new Float32Array(pp), 3)); pg.setAttribute("normal", new T.BufferAttribute(new Float32Array(pn), 3)); pg.setAttribute("rib", new T.BufferAttribute(new Float32Array(pk), 1));
  const pa = new T.InstancedBufferAttribute(new Float32Array(PUMP.length * 4), 4), qa = new T.InstancedBufferAttribute(new Float32Array(PUMP.length * 4), 4); pa.setUsage(T.DynamicDrawUsage); qa.setUsage(T.DynamicDrawUsage); pg.setAttribute("iPos", pa); pg.setAttribute("iTurn", qa); pg.instanceCount = PUMP.length;
  const pm = new T.Mesh(pg, new T.ShaderMaterial({uniforms:U,
    vertexShader:COMMON + `attribute vec4 iPos, iTurn; attribute float rib; varying vec3 vN, vW, vC; vec3 turn(vec3 v){ return v+2.*cross(iTurn.xyz,cross(iTurn.xyz,v)+iTurn.w*v); }
      void main(){ vC=rib<0.?vec3(.34,.40,.16):mix(vec3(.62,.22,.03),vec3(.98,.46,.08),smoothstep(.90,.99,rib)); vN=turn(normal); vW=iPos.xyz+turn(position)*iPos.w; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`,
    fragmentShader:COMMON + `varying vec3 vN, vW, vC; void main(){ gl_FragColor=vec4(haze(light(vC,normalize(vN),.1),vW),1.); }`})); pm.frustumCulled = false; scene.add(pm);
  const show = () => { PUMP.forEach((o, i) => { pa.array.set([o.x, o.y, o.z, o.r], i * 4); qa.array.set(o.q, i * 4); }); pa.needsUpdate = qa.needsUpdate = true; }; show();
  const roll = (dt, b, on) => {
    if (!dt) return; let moved = false;
    PUMP.forEach((o, i) => {
      const dx = o.x - b.x, dz = o.z - b.z, d = Math.hypot(dx, dz) || .01, feet = b.y - .9;
      if (on.live && d < o.r + .34 && feet < o.y + o.r * .7 && b.y + .8 > o.y - o.r) { const hit = Math.max(1.2, b.speed) * 1.15, nx = dx / d, nz = dz / d, along = o.vx * nx + o.vz * nz; if (along < hit) { if (hit - along > 2) on.thump(hit); o.vx += nx * (hit - along); o.vz += nz * (hit - along); if (hit > 3) o.vy += hit * .32; } o.x = b.x + nx * (o.r + .345); o.z = b.z + nz * (o.r + .345); o.still = false; }
      if (o.still) return; moved = true;
      const floor = ground(o.x, o.z) + o.r * .82; o.vy -= 14 * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt;
      if (o.y < floor) { o.y = floor; if (o.vy < 0) o.vy = o.vy < -1.6 ? -o.vy * .38 : 0; const e = .5, sx = (ground(o.x + e, o.z) - ground(o.x - e, o.z)) / (2 * e), sz = (ground(o.x, o.z + e) - ground(o.x, o.z - e)) / (2 * e), f = Math.exp(-dt * 1.3); o.vx = (o.vx - sx * 4 * dt) * f; o.vz = (o.vz - sz * 4 * dt) * f; }
      for (let j = 0; j < PUMP.length; j++) if (j !== i) { const p = PUMP[j], ax = p.x - o.x, ay = p.y - o.y, az = p.z - o.z, l = Math.hypot(ax, ay, az) || .01, gap = (o.r + p.r) * .92 - l; if (gap > 0) { const nx = ax / l, ny = ay / l, nz = az / l, rel = (o.vx - p.vx) * nx + (o.vy - p.vy) * ny + (o.vz - p.vz) * nz; o.x -= nx * gap / 2; o.y -= ny * gap / 2; o.z -= nz * gap / 2; p.x += nx * gap / 2; p.y += ny * gap / 2; p.z += nz * gap / 2; if (rel > 0) { const k = rel * .75; o.vx -= nx * k; o.vy -= ny * k; o.vz -= nz * k; p.vx += nx * k; p.vy += ny * k; p.vz += nz * k; } p.still = false; p.quiet = 0; } }
      /* roll without slipping */
      const v = Math.hypot(o.vx, o.vz); if (v > .02) { const a = v * dt / o.r / 2, s = Math.sin(a), X = o.vz / v * s, Z = -o.vx / v * s, W = Math.cos(a), [x, y, z, w] = o.q, q = [W * x + X * w - Z * y, W * y + Z * x - X * z, W * z + X * y + Z * w, W * w - X * x - Z * z], L = Math.hypot(...q); o.q = q.map(e => e / L); }
      o.quiet = v < .12 && Math.abs(o.vy) < .3 ? o.quiet + dt : 0; if (o.quiet > .6) { o.still = true; o.vx = o.vy = o.vz = o.quiet = 0; }
    });
    if (moved) show();
  };
  return {puff, tick, total:drops.length, got:() => got, drops, clocks, pumpkins:PUMP};
};

/* sound is made here rather than loaded: soft steps, bells for rain, a breath for dandelions */
export const makeSound = () => {
  let ac, out, on = false; const SCALE = [0, 2, 4, 7, 9];
  const bell = (n, vol = .12, long = .7) => { if (!on) return; const t = ac.currentTime, f = 523.25 * 2 ** ((SCALE[n % 5] + 12 * Math.floor(n / 5)) / 12); for (const [m, v] of [[1, 1], [2.76, .22]]) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f * m; g.gain.setValueAtTime(vol * v, t); g.gain.exponentialRampToValueAtTime(.0001, t + long / m); o.connect(g).connect(out); o.start(t); o.stop(t + long); } };
  const air = (hz, vol, long) => { if (!on) return; const b = ac.createBuffer(1, Math.ceil(ac.sampleRate * long), ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2; const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = b; f.type = "bandpass"; f.frequency.value = hz; g.gain.value = vol; s.connect(f).connect(g).connect(out); s.start(); };
  const slide = (a, b, vol, long) => { if (!on) return; const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(a, t); o.frequency.exponentialRampToValueAtTime(b, t + long); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + long); o.connect(g).connect(out); o.start(t); o.stop(t + long); };
  return {bell, step:() => air(420, .10, .09), hush:() => air(2400, .16, .5), hop:() => slide(260, 520, .07, .18), thump:v => slide(150, 55, Math.min(.35, .08 + v * .03), .2),
    chord:() => [0, 2, 4, 6].forEach((n, i) => setTimeout(() => bell(n, .1, 1.6), i * 90)),
    set:v => { on = v; if (v && !ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); out = ac.createGain(); out.gain.value = .8; out.connect(ac.destination); } if (ac) v ? ac.resume() : ac.suspend(); }};
};
