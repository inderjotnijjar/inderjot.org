/* Walk the field: five questions, planted, and one sunflower who got up to visit them. Plain Three.js, no build step. */
import * as T from "../lib/three.min.js";
import { makeWalker } from "./walker.js";
import { makeLife, makeSound } from "./life.js";

const $ = id => document.getElementById(id);
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const coarse = matchMedia("(pointer: coarse)").matches;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const items = [...document.querySelectorAll("#list li")];
document.body.classList.toggle("touch", coarse);

/* ---------- the lay of the land (the same two functions live in the shader below) ---------- */
const pathX = z => 7 * Math.sin(z * .045) + 2.5 * Math.sin(z * .11 + 1);
const ground = (x, z) => .9 * Math.sin(x * .06) * Math.cos(z * .05) + .5 * Math.sin(x * .13 + z * .09);
const END = -138;
const SPOTS = [-20, -45, -70, -95, -120].map((z, i) => { const side = i % 2 ? -1 : 1; return {x: pathX(z) + side * 3.4, z, side}; });

/* ---------- shared shader code ---------- */
const COMMON = `
uniform float uTime, uDay; uniform vec3 uSun, uCam, uMe;
float pathX(float z){ return 7.*sin(z*.045)+2.5*sin(z*.11+1.); }
float ground(vec2 p){ return .9*sin(p.x*.06)*cos(p.y*.05)+.5*sin(p.x*.13+p.y*.09); }
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*noise(p); p=p*2.03+7.1; a*=.5; } return s; }
vec3 skyBase(vec3 d){
  float h=max(d.y,0.), toward=pow(max(dot(normalize(vec3(d.x,0.,d.z)),normalize(vec3(uSun.x,0.,uSun.z))),0.),2.);
  vec3 top=mix(vec3(.075,.11,.27),vec3(.27,.50,.82),uDay);
  vec3 mid=mix(vec3(.36,.22,.42),vec3(.62,.76,.90),uDay);
  vec3 low=mix(mix(vec3(.50,.27,.38),vec3(.98,.46,.16),toward),mix(vec3(.93,.80,.66),vec3(1.,.83,.52),toward),uDay);
  vec3 c=mix(low,mid,smoothstep(0.,.24,h)); c=mix(c,top,smoothstep(.12,.62,h));
  float s=max(dot(d,uSun),0.);
  return c+vec3(1.,.55,.18)*pow(s,10.)*.32+vec3(1.,.72,.34)*pow(s,90.)*.5;
}
vec3 haze(vec3 c, vec3 wp){
  vec3 v=wp-uCam; float d=length(v); vec3 dir=v/max(d,.001); dir.y=abs(dir.y)*.3+.015;
  return mix(c,skyBase(normalize(dir)),1.-exp(-pow(d*mix(.0105,.0075,uDay),1.5)));
}
vec3 light(vec3 col, vec3 n, float thin){
  vec3 sunC=mix(vec3(1.25,.58,.24),vec3(1.25,1.02,.74),uDay);
  float k=smoothstep(-.06,.06,uSun.y)*.75+.25, nl=dot(n,uSun);
  vec3 amb=mix(mix(vec3(.30,.21,.20),vec3(.36,.33,.24),uDay),mix(vec3(.60,.50,.60),vec3(.66,.74,.86),uDay),n.y*.5+.5);
  return col*(amb+sunC*k*(max(nl,0.)+max(-nl,0.)*thin));
}`;
const U = {uTime:{value:0}, uDay:{value:0}, uSun:{value:new T.Vector3(0, 0, -1)}, uCam:{value:new T.Vector3()}, uMe:{value:new T.Vector3()}, uSpots:{value:SPOTS.map(s => new T.Vector2(s.x, s.z))}};

/* ---------- renderer ---------- */
let renderer;
try { renderer = new T.WebGLRenderer({canvas:$("view"), antialias:true, powerPreference:"high-performance"}); }
catch (e) { document.body.classList.add("plain"); $("noview").hidden = false; throw e; }
renderer.outputColorSpace = T.LinearSRGBColorSpace; /* the shaders already work in screen colours */
let ratio = Math.min(devicePixelRatio, coarse ? 1.25 : 1.5);
const scene = new T.Scene(), camera = new T.PerspectiveCamera(62, 1, .1, 900);
const add = m => { m.frustumCulled = false; scene.add(m); return m; };

/* ---------- sky ---------- */
const sky = add(new T.Mesh(new T.SphereGeometry(700, 32, 20), new T.ShaderMaterial({uniforms:U, side:T.BackSide, depthWrite:false,
  vertexShader:`varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader:COMMON + `varying vec3 vD; void main(){
    vec3 d=normalize(vD), c=skyBase(d);
    if(d.y>.01){
      vec2 q=d.xz/(d.y+.16); float n=fbm(q*vec2(.55,1.5)+vec2(uTime*.004,0.)), m=smoothstep(.50,.78,n)*smoothstep(.01,.16,d.y);
      float s=max(dot(d,uSun),0.);
      vec3 cl=mix(vec3(.34,.20,.34),vec3(1.,.96,.92),uDay)+vec3(1.,.42,.16)*pow(s,3.)*mix(1.,.25,uDay);
      c=mix(c,cl,m*.62);
      vec2 sg=d.xz/(d.y+.35)*62.; vec2 si=floor(sg); float sh=hash(si); float st=step(.975,sh)*smoothstep(.11,.03,length(fract(sg)-.5-.3*(vec2(hash(si+3.),hash(si+9.))-.5))); c+=st*(1.-smoothstep(0.,.35,uDay))*smoothstep(.25,.6,d.y)*.7*(1.-m);
    }
    float a=dot(d,uSun); c=mix(c,max(c,mix(vec3(1.,.93,.70),vec3(1.),uDay)),smoothstep(.99885,.99915,a)*smoothstep(-.012,.004,d.y));
    gl_FragColor=vec4(c,1.); }`})));
sky.renderOrder = -1;

/* ---------- ground: past the planted flowers it rises to flower height and takes their colour, so the field looks endless ---------- */
const R = coarse ? 30 : 46;
const land = add(new T.Mesh(new T.PlaneGeometry(700, 700, 220, 220).rotateX(-Math.PI / 2), new T.ShaderMaterial({uniforms:{...U, uR:{value:R}},
  vertexShader:COMMON + `uniform float uR; varying vec3 vW; varying float vFar;
    void main(){ vec3 p=position; p.xz=sign(p.xz)*pow(abs(p.xz)/350.,vec2(1.7))*350.; p.xz+=uCam.xz;
      float d=distance(p.xz,uCam.xz), off=abs(p.x-pathX(p.z)); vFar=smoothstep(uR-10.,uR,d);
      p.y=ground(p.xz)+vFar*1.25*smoothstep(1.5,3.,off)+smoothstep(110.,330.,off)*(9.+7.*sin(p.z*.021+p.x*.008));
      vW=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
  fragmentShader:COMMON + `varying vec3 vW; varying float vFar;
    void main(){ float off=abs(vW.x-pathX(vW.z)), n=fbm(vW.xz*1.3), g=noise(vW.xz*7.);
      vec3 soil=mix(vec3(.30,.19,.12),vec3(.46,.31,.20),n), grass=mix(vec3(.13,.20,.08),vec3(.27,.35,.13),g);
      vec3 far=mix(vec3(.20,.29,.10),vec3(.90,.62,.13),smoothstep(.36,.66,noise(vW.xz*vec2(1.7,.8))*.6+n*.5));
      vec3 c=mix(soil,mix(grass,far,vFar),smoothstep(1.,1.9,off+(n-.5)*1.1));
      gl_FragColor=vec4(haze(light(c,vec3(0.,1.,0.),0.)+c*vFar*.18,vW),1.); }`})));

/* ---------- a sunflower, as triangles. Petals carry (angle, distance along, side, layer) and fold in the shader ---------- */
const flowerGeometry = (big, far) => {
  const pos = [], nor = [], col = [], kind = [];
  const tri = (vs, ns, c, k) => vs.forEach((v, i) => { pos.push(...v); nor.push(...ns[i]); col.push(...(Array.isArray(c[0]) ? c[i] : c)); kind.push(k); });
  const quad = (a, b, c, d, n, col, k) => { tri([a, b, c], [n[0], n[1], n[2]], [col[0], col[1], col[2]], k); tri([a, c, d], [n[0], n[2], n[3]], [col[0], col[2], col[3]], k); };
  /* stem: y runs 0 to 1 */
  const sides = big ? 9 : far ? 3 : 5, green = [.30, .44, .15], dark = [.17, .28, .09], rad = big ? .05 : .04;
  for (let i = 0; i < sides; i++) {
    const a = i / sides * 6.2832, b = (i + 1) / sides * 6.2832, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), t = rad * .65;
    quad([ca * rad, 0, sa * rad], [cb * rad, 0, sb * rad], [cb * t, 1, sb * t], [ca * t, 1, sa * t], [[ca, 0, sa], [cb, 0, sb], [cb, 0, sb], [ca, 0, sa]], [dark, dark, green, green], 0);
  }
  /* leaves: cupped, three segments when large */
  const leaves = big ? 9 : far ? 2 : 4, seg = big ? 5 : far ? 1 : 3;
  for (let i = 0; i < leaves; i++) {
    const a = i * 2.39996 + 1, y = .2 + .55 * i / leaves, L = (big ? .95 : .62) * (1 - .35 * i / leaves), W = L * .33, c = Math.cos(a), s = Math.sin(a);
    const at = (t, w) => { const l = t * L, ww = w * W * Math.sin(Math.PI * Math.pow(t, .75)); return [c * l - s * ww, y + (.24 * t - .30 * t * t + Math.abs(w) * .035) * (big ? .5 : .8), s * l + c * ww]; };
    for (let j = 0; j < seg; j++) for (const w of [-1, 1]) { const t0 = j / seg, t1 = (j + 1) / seg, n = [-c * .2 - s * w * .3, .9, -s * .2 + c * w * .3], g = [green, dark, dark, green]; quad([...at(t0, 0)], [...at(t0, w)], [...at(t1, w)], [...at(t1, 0)], [n, n, n, n], g, 0); }
  }
  /* back of the head */
  const rim = big ? 28 : far ? 6 : 14, D = .30;
  for (let i = 0; i < rim; i++) { const a = i / rim * 6.2832, b = (i + 1) / rim * 6.2832; tri([[0, 0, -.13], [Math.cos(b) * D * 1.1, Math.sin(b) * D * 1.1, -.01], [Math.cos(a) * D * 1.1, Math.sin(a) * D * 1.1, -.01]], [[0, 0, -1], [0, 0, -1], [0, 0, -1]], green, 1); }
  /* face: a dome, and on the big ones real seeds on the golden angle */
  const brown = [.20, .11, .05], edge = [.52, .29, .08];
  for (let i = 0; i < rim; i++) { const a = i / rim * 6.2832, b = (i + 1) / rim * 6.2832; tri([[0, 0, .06], [Math.cos(a) * D, Math.sin(a) * D, 0], [Math.cos(b) * D, Math.sin(b) * D, 0]], [[0, 0, 1], [Math.cos(a) * .5, Math.sin(a) * .5, .8], [Math.cos(b) * .5, Math.sin(b) * .5, .8]], [brown, edge, edge], 1); }
  if (big) for (let i = 0; i < 420; i++) {
    const r = D * .97 * Math.sqrt((i + .5) / 420), a = i * 2.399963, x = r * Math.cos(a), y = r * Math.sin(a), z = .062 * (1 - (r / D) ** 2) + .004, q = .0085 + .004 * r / D, u = r / D;
    const c = u < .35 ? [.42, .46, .15] : u < .72 ? [.30, .16, .06] : [.86, .52, .10], t = [x * 1.02, y * 1.02, z + .022];
    for (let k = 0; k < 4; k++) { const p = a + k * 1.5708, o = p + 1.5708, n = [Math.cos(p + .785) * .6, Math.sin(p + .785) * .6, .55]; tri([[x + Math.cos(p) * q, y + Math.sin(p) * q, z], [x + Math.cos(o) * q, y + Math.sin(o) * q, z], t], [n, n, n], [c.map(v => v * .55), c.map(v => v * .55), c], 1); }
  }
  /* petals */
  const ps = big ? 8 : far ? 2 : 6, layers = big ? [21, 21, 13] : far ? [13] : [13, 13], gold = [1., .74, .12], deep = [.95, .47, .05];
  layers.forEach((n, l) => { for (let i = 0; i < n; i++) {
    const th = (i + l * .5 + .22 * Math.sin(i * 7.3 + l)) / n * 6.2832, v = (t, w) => [th, t, w];
    const c = t => gold.map((g, q) => deep[q] + (g - deep[q]) * Math.min(1, .25 + t * 1.1));
    for (let j = 0; j < ps; j++) for (const w of [-1, 1]) { const a = j / ps, b = (j + 1) / ps, lay = [l, 0, 0]; quad(v(a, 0), v(a, w), v(b, w), v(b, 0), [lay, lay, lay, lay], [c(a), c(a), c(b), c(b)], 2); }
  } });
  const g = new T.InstancedBufferGeometry(), A = (name, a, n) => g.setAttribute(name, new T.BufferAttribute(new Float32Array(a), n));
  A("position", pos, 3); A("normal", nor, 3); A("tint", col, 3); A("kind", kind, 1);
  return g;
};

const FLOWER_VS = COMMON + `
attribute vec3 tint; attribute float kind; attribute vec4 iPos; attribute vec4 iVar; /* iPos: x z height size, iVar: random, open, bend x, bend z */
uniform float uWrap, uR; uniform vec2 uSpots[5];
varying vec3 vN, vC, vW; varying float vThin;
void main(){
  vec2 b=iPos.xy; float S=iPos.w, H=iPos.z;
  float d=distance(b,uCam.xz);
  if(uWrap>.5){
    float off=abs(b.x-pathX(b.y)); S*=step(1.5+iVar.x*.6,off)*smoothstep(uR,uR-7.,d)*smoothstep(.5,1.3,d);
    for(int i=0;i<5;i++) S*=step(2.7,distance(b,uSpots[i]));
    H*=min(1.,S/iPos.w*1.2);
    /* whatever stands between the camera and you ducks */
    vec2 ab=uMe.xz-uCam.xz; float t=dot(b-uCam.xz,ab)/dot(ab,ab); H*=mix(.42,1.,max(smoothstep(.45,1.25,distance(b,uCam.xz+ab*clamp(t,0.,1.))),smoothstep(1.,1.12,t)));
  }
  float open=iVar.y, awake=uWrap>.5?max(smoothstep(.15,.8,uDay+iVar.x*.2),smoothstep(24.,8.,d)):open;
  /* heads turn toward whoever is visiting */
  vec2 to=normalize(uCam.xz-b+vec2(.0001)); float turn=(iVar.x-.5)*(uWrap>.5?1.5:.12); to=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*to;
  float pitch=mix(uWrap>.5?-.95:-.40,uWrap>.5?.16:-.10,awake);
  vec3 f=normalize(vec3(to.x*cos(pitch),sin(pitch),to.y*cos(pitch))), r=normalize(cross(vec3(0,1,0),f)), u=cross(f,r);
  float y0=ground(b); vec3 p,n; vThin=.35;
  vec2 sway=vec2(sin(uTime*1.1+b.x*.35+b.y*.2),cos(uTime*.9+b.y*.33))*.045*H+iVar.zw;
  vec3 neck=vec3(to.x,0.,to.y)*.10*S;
  if(kind<.5){ float ca=cos(iVar.x*6.28),sa=sin(iVar.x*6.28); vec3 q=position; q.xz=mat2(ca,sa,-sa,ca)*q.xz; n=normal; n.xz=mat2(ca,sa,-sa,ca)*n.xz;
    p=vec3(q.x*S,q.y*H,q.z*S)+neck*pow(max(q.y,0.),4.); p.xz+=sway*q.y*q.y; p.y-=dot(iVar.zw,iVar.zw)*.4*q.y*q.y; }
  else {
    vec3 q; vec3 m;
    if(kind<1.5){ q=position; m=normal; }
    else { float th=position.x,t=position.y,w=position.z,l=normal.x;
      float fold=mix(1.45-.12*l,.10+.24*l,open)-t*mix(.1,.42,open)+.10*sin(th*5.+iVar.x*9.);
      float L=(.40-.05*l)*(1.+.12*sin(th*9.+l*2.)), W=.09*pow(max(sin(3.14159*pow(clamp(t*.94+.06,0.,1.),.85)),0.),.75);
      vec3 ra=vec3(cos(th),sin(th),0.), ta=vec3(-sin(th),cos(th),0.);
      q=ra*(.275+t*L*cos(fold))+vec3(0,0,1)*(t*L*sin(fold)-abs(w)*W*.22+.004*l)+ta*w*W;
      m=normalize(-ra*sin(fold)+vec3(0,0,1)*cos(fold)+ta*w*.35); vThin=.85; }
    p=vec3(0.,H,0.)+neck+(r*q.x+u*q.y+f*(q.z+.10))*S; p.xz+=sway; p.y-=dot(iVar.zw,iVar.zw)*.4; n=r*m.x+u*m.y+f*m.z;
  }
  p+=vec3(b.x,y0,b.y); vW=p; vN=n; vC=tint*(.86+.28*iVar.x)*(kind<.5?mix(.55,1.,smoothstep(0.,.8,position.y)):1.);
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`;
const FLOWER_FS = COMMON + `varying vec3 vN, vC, vW; varying float vThin;
void main(){ vec3 n=normalize(vN); if(dot(n,uCam-vW)<0.&&vThin>.5) n=-n; gl_FragColor=vec4(haze(light(vC,n,vThin),vW),1.); }`;
const plant = (big, list, far) => {
  const g = flowerGeometry(big, far), n = list.length, a = new Float32Array(n * 4), b = new Float32Array(n * 4);
  list.forEach((f, i) => { a.set([f.x, f.z, f.h, f.s], i * 4); b.set([f.r, f.open, 0, 0], i * 4); });
  for (const [name, arr] of [["iPos", a], ["iVar", b]]) { const v = new T.InstancedBufferAttribute(arr, 4); v.setUsage(T.DynamicDrawUsage); g.setAttribute(name, v); } g.instanceCount = n;
  return add(new T.Mesh(g, new T.ShaderMaterial({uniforms:{...U, uWrap:{value:big ? 0 : 1}, uR:{value:R}}, vertexShader:FLOWER_VS, fragmentShader:FLOWER_FS, side:T.DoubleSide})));
};
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const fixed = new URLSearchParams(location.search).has("n");
const COUNT = +new URLSearchParams(location.search).get("n") || (coarse ? 2600 : 9000);
/* a jittered grid keeps them from clumping */
const side = Math.ceil(Math.sqrt(COUNT)), cell = 2 * R / side;
/* the same flowers are replanted around you as you walk, so the field has no edge */
const crowd = Array.from({length:side * side}, (_, i) => ({x:(i % side + .15 + rnd() * .7) * cell, z:(Math.floor(i / side) + .15 + rnd() * .7) * cell, h:1.0 + rnd() * .55, s:.62 + rnd() * .3, r:rnd(), open:1, bx:0, bz:0, vx:0, vz:0, still:true})).sort(() => rnd() - .5);
/* close flowers are drawn in detail, distant ones simply, and the ones behind you not at all */
const close = plant(false, crowd), distant = plant(false, crowd, true); let planted = crowd.length;
/* a stem is a spring: you push it, it swings back */
const spring = (f, dt, x, z, top) => {
  const dx = x - at.x, dz = z - at.z, d = Math.hypot(dx, dz), hit = going && d < .95 ? (1 - d / .95) * clamp((top + .3 - me.air) / .5) : 0;
  if (hit > .02) { const k = hit * (40 + at.speed * 10) * dt / (d || 1); f.vx += dx * k + at.vx * hit * dt * 3; f.vz += dz * k + at.vz * hit * dt * 3; if (f.still && hit > .3 && at.speed > 1.5) life.puff(x, ground(x, z) + top + .1, z, 5, {speed:1, life:.8}); f.still = false; }
  if (f.still) return;
  f.vx += (-85 * f.bx - 4.2 * f.vx) * dt; f.vz += (-85 * f.bz - 4.2 * f.vz) * dt; f.bx = clamp(f.bx + f.vx * dt, -.7, .7); f.bz = clamp(f.bz + f.vz * dt, -.7, .7);
  if (hit <= .02 && Math.abs(f.bx) + Math.abs(f.bz) < .002 && Math.abs(f.vx) + Math.abs(f.vz) < .02) { f.bx = f.bz = f.vx = f.vz = 0; f.still = true; }
};
const sow = dt => {
  const cx = camera.position.x, cz = camera.position.z, fx = -Math.sin(cam.yaw), fz = -Math.cos(cam.yaw), half = Math.min(1.45, Math.atan(Math.tan(camera.fov * Math.PI / 360) * camera.aspect) + .14), lim = Math.cos(half);
  const put = [close, distant].map(m => ({g:m.geometry, p:m.geometry.attributes.iPos, v:m.geometry.attributes.iVar, n:0}));
  for (let i = 0; i < planted; i++) {
    const f = crowd[i], w = 2 * R, dx = (((f.x - cx + R) % w) + w) % w - R, dz = (((f.z - cz + R) % w) + w) % w - R, d = Math.hypot(dx, dz);
    if (d < 13 && dt) spring(f, dt, cx + dx, cz + dz, f.h);
    if (d > R || (d > 2.5 && (dx * fx + dz * fz) / d < lim)) continue;
    const t = put[d < 13 ? 0 : 1], k = t.n++ * 4, P = t.p.array, V = t.v.array;
    P[k] = cx + dx; P[k + 1] = cz + dz; P[k + 2] = f.h; P[k + 3] = f.s; V[k] = f.r; V[k + 1] = 1; V[k + 2] = f.bx; V[k + 3] = f.bz;
  }
  for (const t of put) { t.g.instanceCount = t.n; for (const a of [t.p, t.v]) { a.clearUpdateRanges(); a.addUpdateRange(0, t.n * 4); a.needsUpdate = true; } }
};
const five = plant(true, SPOTS.map((s, i) => ({x:s.x, z:s.z, h:2.75, s:1.75, r:.3 + .1 * i, open:0})));

/* ---------- drifting pollen ---------- */
{
  const n = coarse ? 120 : 320, g = new T.BufferGeometry(), a = new Float32Array(n * 3); for (let i = 0; i < a.length; i++) a[i] = rnd();
  g.setAttribute("position", new T.BufferAttribute(a, 3));
  add(new T.Points(g, new T.ShaderMaterial({uniforms:{...U, uPx:{value:ratio}}, transparent:true, depthWrite:false, blending:T.AdditiveBlending,
    vertexShader:COMMON + `uniform float uPx; varying float vA; void main(){ vec3 p=position*vec3(28.,3.6,28.); p.x+=uTime*.25+sin(uTime*.4+position.z*40.)*.5; p.y+=sin(uTime*.5+position.x*50.)*.3; p.xz=mod(p.xz-uCam.xz,28.)-14.+uCam.xz; p.y+=ground(p.xz)+.5; vec4 m=viewMatrix*vec4(p,1.); vA=smoothstep(14.,7.,-m.z)*smoothstep(.4,1.5,-m.z); gl_PointSize=uPx*26./max(.5,-m.z); gl_Position=projectionMatrix*m; }`,
    fragmentShader:`varying float vA; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(1.,.78,.42,smoothstep(.5,0.,d)*vA*.55); }`}))).renderOrder = 3;
}

/* ---------- walking ---------- */
/* me is where you stand and where you're headed, at is your chest (what things bump into), cam follows behind */
const me = {x:pathX(4), z:4, yaw:0, v:0, turn:0, air:0, vy:0, hops:0, phase:0, body:0, rest:9, flip:0}, at = {x:me.x, y:3, z:me.z, vx:0, vz:0, speed:0}, cam = {yaw:0, pitch:-.10, focus:0, fov:0, y:null};
const heading = (x, z, from = me) => Math.atan2(-(x - from.x), -(z - from.z));
me.yaw = cam.yaw = heading(pathX(-16), -16); me.body = me.yaw + Math.PI;
const you = makeWalker(COMMON, U); scene.add(you.body);
const life = makeLife({COMMON, U, px:{value:ratio * innerHeight / 900}, pathX, ground, spots:SPOTS, end:END, scene, few:coarse}), sound = makeSound();
const keys = new Set(); let auto = null, held = 0, push = 0, going = false, near = -1;
const seen = new Set(), openness = SPOTS.map(() => 0), tall = SPOTS.map(() => ({bx:0, bz:0, vx:0, vz:0, still:true}));
const aim = {x:coarse ? 0 : .4, y:0}, soft = {...aim}; /* -1 to 1 across the window, and the same thing eased */
const KEY = {ArrowUp:"f", KeyW:"f", ArrowDown:"b", KeyS:"b", ArrowLeft:"l", ArrowRight:"r", KeyA:"l", KeyD:"r"};
/* once from the ground, and once more in the air with a turn */
const jump = () => { if (me.hops > 1) return; me.vy = me.hops ? 5.2 : 6; if (me.hops && !reduce) me.flip = 1; me.hops++; you.squeeze(-2.4); sound.hop(); };
addEventListener("keydown", e => {
  if (!going || e.metaKey || e.ctrlKey || e.altKey || document.body.classList.contains("plain")) return;
  const k = KEY[e.code]; if (k) { keys.add(k); auto = null; e.preventDefault(); }
  if (e.key === "Shift") keys.add("run");
  if (e.code === "Space" && !e.repeat && !e.target.closest("a,button")) { jump(); e.preventDefault(); }
});
addEventListener("keyup", e => { keys.delete(KEY[e.code]); if (e.key === "Shift") keys.delete("run"); });
addEventListener("blur", () => { keys.clear(); held = 0; });
/* a mouse steers just by moving. On a phone, wherever your thumb lands becomes the stick, and a tap jumps. */
const view = $("view"); let thumb = null;
addEventListener("pointermove", e => {
  if (e.pointerType !== "touch") { aim.x = clamp(e.clientX / innerWidth * 2 - 1, -1, 1); aim.y = clamp(e.clientY / innerHeight * 2 - 1, -1, 1); return; }
  if (!thumb || thumb.id !== e.pointerId) return;
  const dx = e.clientX - thumb.x, dy = e.clientY - thumb.y; aim.x = clamp(dx / 90, -1, 1); aim.y = clamp(dy / 110, -1, 1); if (Math.hypot(dx, dy) > 8) { held = 1; auto = null; thumb.moved = true; }
});
view.addEventListener("pointerdown", e => { if (!going) return; view.setPointerCapture(e.pointerId); if (e.pointerType === "touch") thumb = {x:e.clientX, y:e.clientY, id:e.pointerId, t:e.timeStamp, moved:false}; else if (e.button === 0) { held = 1; auto = null; } });
["pointerup", "pointercancel", "lostpointercapture"].forEach(t => view.addEventListener(t, e => { held = 0; if (thumb && thumb.id === e.pointerId) { if (t === "pointerup" && !thumb.moved && e.timeStamp - thumb.t < 300) jump(); thumb = null; aim.x = aim.y = 0; } }));
view.addEventListener("contextmenu", e => e.preventDefault());
view.addEventListener("wheel", e => { if (!going) return; e.preventDefault(); auto = null; push = clamp(push - e.deltaY * .02, -5, 9); }, {passive:false});

/* you stop to the left of the flower, so the words have the right */
const stand = i => { const s = SPOTS[i]; return {x:s.x - (wide() ? 1.35 : .5), z:s.z + 2.3}; };
const nextUp = () => SPOTS.findIndex((_, i) => !seen.has(i));
/* look a little past the flower so the words don't cover it */
const wide = () => innerWidth > 720, face = i => heading(SPOTS[i].x, SPOTS[i].z, camera.position) - (wide() ? .24 : 0);
const goTo = i => { const t = i < 0 ? {x:pathX(END), z:END + 2} : stand(i); auto = {i, t}; if (reduce) { me.x = t.x; me.z = t.z; me.v = 0; me.yaw = cam.yaw = i < 0 ? 0 : heading(SPOTS[i].x, SPOTS[i].z); auto = null; } };
$("next").addEventListener("click", () => goTo(nextUp()));
$("start").addEventListener("click", () => { going = true; document.body.classList.add("going"); view.focus({preventScroll:true}); you.wave(); });
$("sound").addEventListener("click", () => { const on = $("sound").getAttribute("aria-pressed") !== "true"; sound.set(on); $("sound").setAttribute("aria-pressed", on); $("sound").textContent = on ? "Sound on" : "Sound off"; });

/* the plain list, for anyone who would rather read */
const plain = on => { document.body.classList.toggle("plain", on); $("read").textContent = on ? "Back to the field" : "Read it as a list"; $("read").setAttribute("aria-pressed", on); keys.clear(); if (!on) requestAnimationFrame(loop); };
$("read").addEventListener("click", () => plain(!document.body.classList.contains("plain")));

const card = $("card"), body = $("cardbody"), dots = $("dots");
dots.innerHTML = SPOTS.map(() => "<i></i>").join("");
const showCard = i => {
  near = i; card.classList.toggle("on", i >= 0); card.inert = i < 0; if (i < 0) return;
  body.replaceChildren(...[...items[i].childNodes].map(n => n.cloneNode(true)));
  if (!seen.has(i)) { const s = SPOTS[i]; seen.add(i); dots.children[i].className = "on"; tall[i].vx += .8; tall[i].still = false; life.puff(s.x, ground(s.x, s.z) + 2.9, s.z + .3, coarse ? 40 : 90, {speed:3.4, up:1, life:1.6}); sound.chord(); you.wave(); }
  $("next").textContent = seen.size === 5 ? "Walk to the end" : "Take me to the next flower";
};
const labels = items.map((li, i) => { const d = document.createElement("div"); d.className = "tag"; d.textContent = li.querySelector("h2").textContent; d.setAttribute("aria-hidden", "true"); $("tags").append(d); return d; });
const v3 = new T.Vector3();

/* ---------- each frame ---------- */
const size = () => { renderer.setPixelRatio(ratio); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.fov = (camera.aspect < .8 ? 74 : 60) + cam.fov; camera.updateProjectionMatrix(); };
addEventListener("resize", size); size();
let last = 0, day = 0, slow = 0, count = 0, ended = false;
/* slow frames: try a lighter field. If a much lighter one is no faster, the browser is holding
   the frame rate (30 a second, say) and the computer is fine, so put every flower back. */
let trial = null, capped = false;
const pace = avg => {
  if (avg <= 24 || capped) { trial = null; return; }
  if (trial && avg < 36 && avg > trial.avg * .92) { capped = true; ratio = trial.ratio; planted = trial.planted; size(); return; }
  if (planted <= 1500 && ratio <= 1) return;
  trial = trial || {avg, ratio, planted};
  if (ratio > 1) { ratio = 1; size(); }
  planted = Math.max(1000, Math.round(planted * .5));
};
const angle = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const ease = (dt, k) => 1 - Math.exp(-dt * k);
const step = dt => {
  const fast = keys.has("run"), turning = (keys.has("l") ? 1 : 0) - (keys.has("r") ? 1 : 0), ox = me.x, oz = me.z;
  const want = clamp((keys.has("f") ? 1 : 0) + held, 0, 1) * (fast ? 9.5 : 5.4) - (keys.has("b") ? 2.6 : 0);
  if (auto) {
    const dx = auto.t.x - me.x, dz = auto.t.z - me.z, d = Math.hypot(dx, dz);
    /* follow the path while the flower is far, then walk straight to it */
    const far = Math.abs(dz) > 6, z = far ? me.z + Math.sign(dz) * 4 : auto.t.z, x = far ? pathX(z) : auto.t.x, l = Math.hypot(x - me.x, z - me.z) || 1;
    me.v += (Math.min(7.2, .8 + d * 1.3) - me.v) * ease(dt, 3); me.turn = angle(heading(x, z), me.yaw) * 1.2;
    if (d < .25) { auto = null; me.v = 0; } else { me.x += (x - me.x) / l * me.v * dt; me.z += (z - me.z) / l * me.v * dt; if (d > 1.2) me.yaw += angle(heading(x, z), me.yaw) * ease(dt, 3); }
  } else {
    push *= Math.exp(-dt * 2); me.v += (want + push - me.v) * ease(dt, want > me.v ? 5 : 6);
    /* a small dead spot in the middle keeps straight lines straight */
    const lean = Math.sign(soft.x) * Math.max(0, Math.abs(soft.x) - .06) ** 1.35, go = clamp(Math.abs(me.v) / 3);
    me.turn += (turning * 1.9 - lean * 2 * go - me.turn) * ease(dt, 8); me.yaw += me.turn * dt;
    me.x -= Math.sin(me.yaw) * me.v * dt; me.z -= Math.cos(me.yaw) * me.v * dt;
  }
  /* the air */
  if (me.hops || me.air > 0) {
    me.vy -= 16 * dt; me.air += me.vy * dt;
    if (me.air <= 0) { if (me.vy < -2) { you.squeeze(clamp(-me.vy * .32, 0, 2.6)); sound.step(); life.puff(me.x, ground(me.x, me.z) + .1, me.z, 6, {speed:1.1, up:.5, life:.5}); } me.air = me.vy = me.hops = 0; }
  }
  me.z = clamp(me.z, END, 14); me.x = clamp(me.x, pathX(me.z) - 34, pathX(me.z) + 34);
  /* the big ones don't move for you: run into one and you both feel it */
  SPOTS.forEach((s, i) => { const dx = me.x - s.x, dz = me.z - s.z, d = Math.hypot(dx, dz) || 1; if (d >= .6) return;
    me.x = s.x + dx / d * .6; me.z = s.z + dz / d * .6;
    if (Math.abs(me.v) > 2) { tall[i].vx -= dx / d * me.v * .4; tall[i].vz -= dz / d * me.v * .4; tall[i].still = false; life.puff(s.x, ground(s.x, s.z) + 2.7, s.z, 24, {speed:2}); you.squeeze(1.2); sound.thump(me.v); me.v *= -.5; push = 0; } });
  if (me.phase > 40) document.body.classList.add("knows"); /* walked a little, so the hint can go */
  const old = me.phase; me.phase += Math.hypot(me.x - ox, me.z - oz) * (2.6 - clamp(Math.abs(me.v) / 9.5) * .8); if (!me.air && Math.floor(old / Math.PI) !== Math.floor(me.phase / Math.PI)) sound.step();
};
const place = dt => {
  soft.x += (aim.x - soft.x) * ease(dt, 7); soft.y += (aim.y - soft.y) * ease(dt, 7);
  const idle = !auto && !held && !["f", "b", "l", "r"].some(k => keys.has(k)) && Math.abs(me.v) < 1.2;
  const focus = near >= 0 && (idle || (auto && auto.i === near)); cam.focus += ((focus ? 1 : 0) - cam.focus) * (reduce ? 1 : ease(dt, 2.6));
  const quick = clamp(Math.abs(me.v) / 9.5), tallView = camera.aspect < .8, F = cam.focus, dist = (tallView ? 5 : 4.3) + quick * .8 - (going ? 0 : .7);
  /* the camera: behind you while you walk, turned to the flower once you stop at one */
  const free = me.yaw - (idle ? soft.x * .5 : 0); let to = free, up = -.13 - (going ? soft.y * .16 : 0);
  if (near >= 0 && F > .02) { to = free + angle(face(near) - soft.x * .06, free) * F; up += ((tallView ? -.20 : -.03) - soft.y * .03 - up) * F; if (focus && F > .6) me.yaw += angle(cam.yaw, me.yaw) * ease(dt, 2); }
  if (!going) to += tallView ? 0 : .30;
  if (ended && tallView) up -= .16;
  cam.yaw += angle(to, cam.yaw) * (reduce ? 1 : ease(dt, 4.5)); cam.pitch += (up - cam.pitch) * (reduce ? 1 : ease(dt, 4.5));
  const s = Math.sin(cam.yaw), c = Math.cos(cam.yaw), base = ground(me.x, me.z), cy = base + 2.65 + me.air * .35 - (going ? 0 : .5);
  cam.y = cam.y === null || reduce ? cy : cam.y + (cy - cam.y) * ease(dt, 6);
  const aside = tallView ? 0 : .7 * F, px = me.x + s * dist + c * aside, pz = me.z + c * dist - s * aside;
  camera.position.set(px, Math.max(cam.y, ground(px, pz) + 1.9), pz); camera.rotation.set(cam.pitch, cam.yaw, reduce ? 0 : me.turn * .02, "YXZ");
  const fov = quick * (reduce ? 0 : 8); if (Math.abs(fov - cam.fov) > .05) { cam.fov += (fov - cam.fov) * ease(dt, 4); camera.fov = (tallView ? 74 : 60) + cam.fov; camera.updateProjectionMatrix(); }
  /* you: facing the way you walk, and turning round to look back at whoever is holding the mouse once you stop */
  const ox = at.x, oz = at.z; at.x = me.x; at.z = me.z; if (dt) { const q = ease(dt, 14); at.vx += ((at.x - ox) / dt - at.vx) * q; at.vz += ((at.z - oz) / dt - at.vz) * q; } at.speed = Math.hypot(at.vx, at.vz);
  me.rest = idle && !me.air ? me.rest + dt : 0; const back = me.rest > .7;
  me.body += angle(back ? cam.yaw + Math.PI + (near >= 0 ? .35 : 0) : at.speed > .6 && me.v > 0 ? heading(me.x + at.vx, me.z + at.vz) : me.yaw, me.body) * (reduce ? 1 : ease(dt, back ? 5 : 11));
  me.flip = Math.max(0, me.flip - dt * 1.9);
  const bob = you.pose(dt, {phase:me.phase, speed:at.speed, air:me.air, vy:me.vy, look:back ? [clamp(soft.x - (going ? 0 : .3), -1, 1), -soft.y * .8] : [-soft.x * .4, 0], idle:back, t:U.uTime.value});
  you.body.position.set(me.x, base + me.air + bob, me.z); you.body.rotation.set(-quick * .20, me.body + (1 - (1 - me.flip) ** 2) * 6.2832, clamp(me.turn * .10, -.25, .25));
  at.y = base + me.air + .95; U.uMe.value.set(me.x, base + me.air, me.z);
  U.uCam.value.copy(camera.position); sky.position.copy(camera.position);
  /* every flower you visit brings the sun up a little */
  const goal = seen.size / 5; day += (goal - day) * (reduce ? 1 : 1 - Math.exp(-dt * .55));
  const el = -.012 + day * .25; U.uDay.value = day; U.uSun.value.set(.16 * Math.cos(el), Math.sin(el), -.987 * Math.cos(el)).normalize();
  let best = -1, bd = 6.2; const v = five.geometry.attributes.iVar;
  SPOTS.forEach((s, i) => {
    const d = Math.hypot(me.x - s.x, me.z - s.z), f = tall[i]; if (dt) spring(f, dt, s.x, s.z, 2.75); v.array[i * 4 + 2] = f.bx; v.array[i * 4 + 3] = f.bz; if (d < bd) { bd = d; best = i; }
    const o = seen.has(i) ? 1 : .25 + clamp((13 - d) / 8) * .4; openness[i] += (o - openness[i]) * (reduce ? 1 : 1 - Math.exp(-dt * 2)); v.array[i * 4 + 1] = openness[i];
    v3.set(s.x, ground(s.x, s.z) + 4.15, s.z).project(camera);
    const show = going && v3.z < 1 && d < 34 && i !== near; labels[i].style.opacity = show ? clamp((34 - d) / 8) * (1 - cam.focus) : 0;
    if (show) labels[i].style.transform = `translate(-50%,-100%) translate(${((v3.x + 1) / 2 * innerWidth).toFixed(1)}px,${((1 - v3.y) / 2 * innerHeight).toFixed(1)}px)`;
  });
  v.needsUpdate = true;
  if (going && best !== near) showCard(best);
  const fin = seen.size === 5 && me.z < END + 9; if (fin !== ended) { ended = fin; $("end").classList.toggle("on", fin); if (fin) tell(); $("end").inert = !fin; $("next").hidden = fin; }
};
const tell = () => { const n = life.got(); $("carried").textContent = n ? `You gathered ${n === life.total ? "every drop of rain" : n + (n === 1 ? " drop" : " drops") + " of rain on the way"}. ` : ""; };
/* what happens when you touch something */
const touched = {get live() { return going; }, drop:n => { $("got").textContent = `${n} of ${life.total} raindrops`; if (ended) tell(); sound.bell((n - 1) % 10, .09); }, clock:() => sound.hush(), thump:v => sound.thump(v)};
$("got").textContent = `0 of ${life.total} raindrops`;
const loop = t => {
  if (document.body.classList.contains("plain")) { last = 0; return; }
  const raw = last ? t - last : 16; last = t; const dt = Math.min(.05, raw / 1000);
  if (!reduce) U.uTime.value += dt;
  if (going) step(dt); place(dt); life.tick(dt, at, touched); sow(dt); renderer.render(scene, camera);
  /* if the machine is struggling, draw fewer pixels, then fewer flowers */
  if (raw < 400 && !fixed) { slow += raw; if (++count === 50) { pace(slow / count); slow = count = 0; } }
  requestAnimationFrame(loop);
};
document.body.classList.add("ready");
requestAnimationFrame(loop);
/* for checking the page by hand from the console */
window.field = {me, at, cam, aim, life, seen, goTo, state:() => ({x:me.x, z:me.z, near, seen:[...seen], day, flowers:planted, drawn:[close.geometry.instanceCount, distant.geometry.instanceCount], triangles:renderer.info.render.triangles, ratio, auto:!!auto, got:life.got(), focus:cam.focus})};
