/* How everything is drawn: one light, one palette, violet shadows, and a last pass for glow and soft edges. */
import * as T from "../lib/three.min.js";

export const V = (x, y, z) => new T.Vector3(x, y, z);
export const LAMPS = 8;
export const U = {
  uTime:{value:0}, uDay:{value:0}, uFocus:{value:V(0, 0, 8)}, uYou:{value:V(0, 0, 8)}, uReveal:{value:4.1}, uSun:{value:V(-.6, .5, .5).normalize()}, uEye:{value:V()}, uPass:{value:0},
  uWet:{value:0}, uGrow:{value:0}, uFlash:{value:0}, uGloom:{value:0},
  uShadow:{value:null}, uShadowMat:{value:new T.Matrix4()}, uTexel:{value:1 / 2048}, uMap:{value:null},
  uLamps:{value:Array.from({length:LAMPS}, () => new T.Vector4(0, -99, 0, 0))},
};
export const COMMON = `
precision highp float; precision highp sampler2DShadow;
uniform float uWet, uGrow, uFlash, uGloom, uTime, uDay, uReveal, uPass, uTexel; uniform vec3 uFocus, uYou, uSun, uEye; uniform sampler2DShadow uShadow; uniform mat4 uShadowMat; uniform vec4 uLamps[${LAMPS}]; uniform sampler2D uMap;
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
vec3 plan(vec2 p){ return texture2D(uMap,p/128.+.5).rgb; }
const vec2 START=vec2(0.,8.);
/* the world grows outward from where you stand at the start */
float grown(vec2 p){ return smoothstep(uReveal,uReveal-2.6,distance(p,START)+noise(p*.9)*.7); }
vec2 wind(vec2 p){ float g=noise(p*.09+vec2(-uTime*.55,uTime*.18)); return vec2(.8,-.35)*(g*g*1.5+.12*sin(uTime*3.+p.x*1.7+p.y)); }
float shadeAt(vec3 w){
  vec4 s=uShadowMat*vec4(w,1.); vec3 q=s.xyz/s.w; if(q.x<.01||q.x>.99||q.y<.01||q.y>.99||q.z>1.) return 1.;
  float a=hash(floor(w.xz*90.)+w.y)*6.28, t=0.; vec2 r=vec2(cos(a),sin(a))*uTexel*1.5;
  t+=texture(uShadow,vec3(q.xy+r,q.z)); t+=texture(uShadow,vec3(q.xy-r,q.z)); t+=texture(uShadow,vec3(q.xy+vec2(-r.y,r.x),q.z)); t+=texture(uShadow,vec3(q.xy+vec2(r.y,-r.x),q.z)); return t*.25;
}
vec3 sunTint(){ return mix(vec3(1.17,.86,.64),vec3(1.11,1.05,.91),uDay)*(1.-.45*uWet)*(1.-.86*uGloom)+vec3(.9,.95,1.2)*uFlash; }
vec3 dimTint(){ return mix(vec3(.35,.31,.60),vec3(.47,.55,.80),uDay)*(1.-.5*uGloom)*(1.+.12*uWet)+vec3(.5,.55,.7)*uFlash; }
vec3 haze(){ return mix(vec3(.88,.58,.56),vec3(.82,.88,.84),uDay)*(1.-.8*uGloom)*(1.-.35*uWet); }
vec3 lit(vec3 c, vec3 n, vec3 w, float ao, float sun, float wrap){
  float k=smoothstep(-.08-wrap,.42,dot(n,uSun))*sun;
  vec3 o=c*mix(dimTint()*(.86+.22*n.y),sunTint(),k);
  o*=mix(mix(vec3(.42,.24,.58),vec3(.55,.5,.75),uDay),vec3(1.),ao);
  for(int i=0;i<${LAMPS};i++){ vec4 L=uLamps[i]; vec3 d=L.xyz-w; float r2=dot(d,d); if(r2<30.) o+=c*vec3(1.,.56,.20)*L.w*max(0.,.35+.65*dot(n,d*inversesqrt(r2+.01)))*pow(max(0.,1.-r2/30.),2.)*1.5/(1.+r2*.35); }
  return o;
}
vec3 finish(vec3 c, vec3 w){
  c=mix(c,haze(),smoothstep(22.,62.,distance(w.xz,uFocus.xz))*.95);
  float d=distance(w.xz,START)+noise(w.xz*.9)*.7, e=smoothstep(uReveal,uReveal-.9,d);
  c=mix(vec3(.085,.050,.135),c,e); c+=vec3(1.,.55,.18)*exp(-pow((d-uReveal+.45)*2.6,2.))*(1.-smoothstep(50.,80.,uReveal))*1.3; return c;
}`;

/* one material for every model. kinds: "" plain, CROP for the planted field, FLAG for cloth, LEAF for trees */
export const paint = (kind = "", extra = {}) => new T.ShaderMaterial({side:T.DoubleSide, defines:kind ? {[kind]:1} : {}, uniforms:{...U, uGlow:{value:1}, uTint:{value:V(1, 1, 1)}, ...extra},
  vertexShader:COMMON + `attribute vec4 tint; attribute float glow; varying vec3 vN, vW, vC; varying float vA, vG, vWrap;
  #ifdef CAPE
  uniform float uFly;
  #endif
  #ifdef CROP
  attribute vec4 iPos, iBend; /* x z turn size, bend x bend z random */
  #endif
  void main(){
    vec3 p=position, n=normal; vC=tint.rgb; vA=tint.a; vG=glow; vWrap=0.;
    #ifdef CROP
      float c=cos(iPos.z), s=sin(iPos.z), S=iPos.w*grown(iPos.xy)*(1.+.16*uGrow); mat2 m=mat2(c,-s,s,c); p.xz=m*p.xz; n.xz=m*n.xz; float h=position.y; p*=S;
      vec2 b=iBend.xy+wind(iPos.xy)*.13; p.xz+=b*h*h; p.y-=dot(b,b)*.45*h*h; vec4 w=vec4(p.x+iPos.x,p.y,p.z+iPos.y,1.);
      vC*=.90+.2*iBend.z; vC=mix(vC,vC*vec3(1.05,.84,.72),step(.72,fract(iBend.z*7.))); vWrap=.25;
    #else
      #ifdef FLAG
        float k=p.x; p.z+=sin(k*4.-uTime*6.)*.13*k; p.y+=sin(k*3.-uTime*5.)*.05*k; n=normalize(vec3(-cos(k*4.-uTime*6.)*.5,0.,1.)); vWrap=.3;
      #endif
      #ifdef CAPE
        float k=-p.y; p.z+=sin(k*6.-uTime*(4.+7.*uFly))*(.03+.06*uFly)*k; p.x+=sin(k*4.-uTime*5.)*.03*k; vWrap=.35;
      #endif
      vec4 w=vec4(p,1.);
      #ifdef USE_INSTANCING
        w=instanceMatrix*w; n=mat3(instanceMatrix)*n;
        #ifdef USE_INSTANCING_COLOR
          vC*=instanceColor;
        #endif
      #endif
      w=modelMatrix*w; n=mat3(modelMatrix)*n;
      #ifdef LEAF
        w.xz+=wind(w.xz)*.10*w.y*.6+vec2(sin(uTime*4.+w.x*9.),cos(uTime*3.6+w.z*9.))*.025; vWrap=.55;
      #endif
      w.y=mix(-.4,w.y,grown(w.xz));
    #endif
    vW=w.xyz; vN=normalize(n); gl_Position=projectionMatrix*viewMatrix*w; }`,
  fragmentShader:COMMON + `varying vec3 vN, vW, vC; varying float vA, vG, vWrap; uniform float uGlow; uniform vec3 uTint;
  void main(){ if(uPass>.5){ gl_FragColor=vec4(1.); return; }
    vec3 n=normalize(vN), v=normalize(uEye-vW); if(dot(n,v)<-.12) n=-n; vec3 c=vC*uTint;
    vec3 o=lit(c,n,vW,vA,shadeAt(vW+n*.07),vWrap); float rim=pow(1.-max(dot(n,v),0.),3.)*max(0.,.4+dot(n,uSun)); o+=c*sunTint()*rim*.32;
    o=mix(o,mix(c*.35,c*1.9+.12,uGlow),vG); gl_FragColor=vec4(finish(o,vW),1.); }`});

export const ground = () => new T.ShaderMaterial({uniforms:U,
  vertexShader:COMMON + `varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); float b=plan(w.xz).b; w.y-=b*1.35; vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
  fragmentShader:COMMON + `varying vec3 vW;
  vec3 turf(vec2 p){ float a=noise(p*.16), b=noise(p*.55+9.); return mix(mix(vec3(.42,.56,.22),vec3(.68,.66,.26),a),vec3(.30,.52,.30),b*.55); }
  void main(){ if(uPass>.5){ gl_FragColor=vec4(1.); return; }
    vec2 p=vW.xz; vec3 m=plan(p); float n=noise(p*3.), f=noise(p*11.);
    /* packed earth with flat stones set into it */
    vec2 g=p*1.05+vec2(noise(p*.7),noise(p*.7+5.))*.5; vec2 id=floor(g), q=fract(g); float near=9., second=9.; vec2 cell;
    for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 o=vec2(x,y), r=o+.5+.36*(vec2(hash(id+o),hash(id+o+37.))-.5)*2.-q; float d=dot(r,r); if(d<near){ second=near; near=d; cell=id+o; } else if(d<second) second=d; }
    float gap=sqrt(second)-sqrt(near), here=step(.38,hash(cell+3.))*smoothstep(.55,.9,m.r), stone=smoothstep(.10,.17,gap)*here;
    vec3 dirt=mix(vec3(.80,.60,.46),vec3(.88,.69,.53),n)*(.95+.08*f), slab=mix(vec3(.95,.82,.70),vec3(.78,.70,.74),hash(cell));
    vec3 c=mix(dirt,slab*(.97+.06*f),stone); c*=1.-.16*smoothstep(.03,.10,gap)*(1.-smoothstep(.10,.16,gap))*here;
    float sand=smoothstep(.02,.35,m.b); vec3 grass=turf(p)*(.80+.14*n); 
    c=mix(c,grass,smoothstep(.12,.5,m.g+(f-.5)*.25)); c=mix(c,vec3(.90,.74,.56)*(.95+.08*f),smoothstep(0.,.25,(1.-m.r-m.g)*1.2)*(1.-sand*.4)); c=mix(c,vec3(.36,.44,.52),smoothstep(.35,.9,m.b));
    vec3 o=lit(c,vec3(0.,1.,0.),vW,1.-.25*m.g,shadeAt(vW+vec3(0.,.05,0.)),0.); gl_FragColor=vec4(finish(o,vW),1.); }`});

export const water = () => new T.ShaderMaterial({uniforms:U, transparent:true, depthWrite:false,
  vertexShader:COMMON + `varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
  fragmentShader:COMMON + `varying vec3 vW;
  void main(){ vec2 p=vW.xz; float b=plan(p).b; if(b<.10) discard;
    vec2 fl=p+vec2(-uTime*.55,uTime*.06); float r=noise(fl*vec2(.9,2.6))+.5*noise(fl*vec2(2.1,5.2)+3.), deep=smoothstep(.25,.95,b);
    vec3 c=mix(mix(vec3(.60,.42,.62),vec3(.34,.24,.52),deep),mix(vec3(.46,.78,.76),vec3(.20,.50,.62),deep),uDay);
    float s=shadeAt(vec3(p.x,-.35,p.y)); c*=mix(.72,1.,s); c+=sunTint()*smoothstep(1.13,1.24,r)*.5*s;
    float edge=b+.035*sin(uTime*1.1+noise(p*.8)*9.); float foam=smoothstep(.055,.0,abs(edge-.30))*step(.38,noise(p*1.4+uTime*.12))+smoothstep(.03,.0,abs(edge-.46))*step(.56,noise(p*1.1-uTime*.1)); 
    float you=distance(p,uYou.xz), ring=smoothstep(.05,0.,abs(fract(you*.9-uTime*.8)-.5)-.02)*smoothstep(2.6,.6,you)*step(uYou.y,-.05);
    c=mix(c,mix(vec3(1.,.84,.74),vec3(1.),uDay),clamp(foam*.85+ring*.6,0.,1.));
    gl_FragColor=vec4(finish(c,vW),smoothstep(.10,.24,b)*mix(.72,.94,deep)); }`});

/* grass: single blades that wrap around wherever you are, coloured from the ground they stand on */
export const grass = (count, span) => {
  const g = new T.InstancedBufferGeometry(), at = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) at.set([Math.random() * span, Math.random() * span, Math.random(), Math.random()], i * 4);
  g.setAttribute("position", new T.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 0, 1, 0]), 3)); g.setAttribute("iPos", new T.InstancedBufferAttribute(at, 4)); g.instanceCount = count;
  const m = new T.Mesh(g, new T.ShaderMaterial({side:T.DoubleSide, uniforms:{...U, uSpan:{value:span}},
    vertexShader:COMMON + `attribute vec4 iPos; uniform float uSpan; varying vec3 vC, vW; varying float vH;
    void main(){ vec2 b=mod(iPos.xy-uFocus.xz,uSpan)-uSpan*.5+uFocus.xz; vec3 m=plan(b); float keep=step(iPos.z*.85+.08,m.g)*grown(b), tuft=noise(b*.42);
      float h=(.24+.36*iPos.w)*(.65+.8*tuft)*keep, w=.078*(.7+.6*iPos.z)*keep; vec3 v=normalize(uEye-vec3(b.x,0.,b.y)), side=normalize(vec3(v.z,0.,-v.x));
      vec2 lean=(vec2(hash(iPos.xy),hash(iPos.yx))-.5)*.35+wind(b)*.55, away=b-uYou.xz; float d=length(away); lean+=away/max(d,.05)*smoothstep(1.,.1,d)*1.1*step(uYou.y,.5);
      vec3 p=vec3(b.x,0.,b.y)+side*position.x*w; p.xz+=lean*h*position.y; p.y=position.y*h*(1.-.35*dot(lean,lean)); vH=position.y; vW=vec3(b.x,0.,b.y);
      float a=noise(b*.16), c=noise(b*.55+9.); vC=mix(mix(vec3(.42,.56,.22),vec3(.68,.66,.26),a),vec3(.30,.52,.30),c*.55); vC=mix(vC*.80,vC*vec3(1.42,1.36,1.18)+.03,vH)*(.92+.16*iPos.w);
      gl_Position=keep<.01?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(p,1.); }`,
    fragmentShader:COMMON + `varying vec3 vC, vW; varying float vH; void main(){ gl_FragColor=vec4(finish(lit(vC,vec3(0.,1.,0.),vW,.72+.28*vH,shadeAt(vW+vec3(0.,.12+vH*.25,0.)),0.),vW),1.); }`}));
  m.frustumCulled = false; return m;
};

/* ---------- shadow map, glow, and the last pass ---------- */
export const stage = (renderer, scene, camera, coarse) => {
  const N = coarse ? 1024 : 2048, blank = {depthBuffer:false, type:T.HalfFloatType, minFilter:T.LinearFilter, magFilter:T.LinearFilter}; U.uTexel.value = 1 / N;
  const depth = new T.DepthTexture(N, N, T.UnsignedIntType); depth.compareFunction = T.LessEqualCompare; depth.minFilter = depth.magFilter = T.LinearFilter;
  const sun = new T.WebGLRenderTarget(N, N, {depthTexture:depth}), eye = new T.OrthographicCamera(-23, 23, 23, -23, 1, 90); U.uShadow.value = null;
  const dummy = new T.DepthTexture(4, 4, T.UnsignedIntType); dummy.compareFunction = T.LessEqualCompare; const spare = new T.WebGLRenderTarget(4, 4, {depthTexture:dummy});
  const full = new T.WebGLRenderTarget(4, 4, {type:T.HalfFloatType, samples:coarse ? 2 : 4}), half = [0, 1, 2].map(() => [0, 1].map(() => new T.WebGLRenderTarget(4, 4, blank)));
  const flat = new T.Mesh(new T.PlaneGeometry(2, 2), null), cam2 = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), vs = `varying vec2 vU; void main(){ vU=uv; gl_Position=vec4(position.xy,0.,1.); }`; flat.frustumCulled = false; const solo = new T.Scene(); solo.add(flat);
  const mk = (fs, uniforms) => new T.ShaderMaterial({vertexShader:vs, fragmentShader:"varying vec2 vU;" + fs, uniforms, depthTest:false, depthWrite:false, blending:T.NoBlending});
  const down = mk(`uniform sampler2D a; uniform vec2 px; void main(){ vec3 c=(texture2D(a,vU+px*vec2(.5,.5)).rgb+texture2D(a,vU+px*vec2(-.5,.5)).rgb+texture2D(a,vU+px*vec2(.5,-.5)).rgb+texture2D(a,vU+px*vec2(-.5,-.5)).rgb)*.25; gl_FragColor=vec4(min(c,vec3(4.)),1.); }`, {a:{value:null}, px:{value:new T.Vector2()}});
  const blur = mk(`uniform sampler2D a; uniform vec2 px; void main(){ vec3 c=texture2D(a,vU).rgb*.227; c+=(texture2D(a,vU+px*1.385).rgb+texture2D(a,vU-px*1.385).rgb)*.316; c+=(texture2D(a,vU+px*3.231).rgb+texture2D(a,vU-px*3.231).rgb)*.0702; gl_FragColor=vec4(c,1.); }`, {a:{value:null}, px:{value:new T.Vector2()}});
  const last = mk(`uniform sampler2D a, b1, b2, b3; uniform float uDay, uSoft, uTime, uFade; uniform vec2 size;
    void main(){ vec3 c=texture2D(a,vU).rgb, s=texture2D(b1,vU).rgb, t=texture2D(b2,vU).rgb, w=texture2D(b3,vU).rgb;
      /* soft at the top and bottom, like a photograph of something small */
      float y=vU.y-.47, k=smoothstep(.27,.56,abs(y))*uSoft; c=mix(c,mix(s,t,k*.7),clamp(k*1.5,0.,1.));
      vec3 g=max(t-vec3(.88),0.)*.55+max(w-vec3(.70),0.)*.65; c+=g*vec3(1.,.82,.66);
      c=clamp(c,0.,1.); c=mix(c,c*c*(3.-2.*c),.22); vec2 q=(vU-.5)*vec2(size.x/size.y>1.?1.:.7,1.); c=mix(c,c*vec3(.55,.40,.66),smoothstep(.36,.86,length(q))*.7);
      c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.; gl_FragColor=vec4(mix(c,vec3(.085,.050,.135),uFade),1.); }`,
    {a:{value:full.texture}, b1:{value:half[0][0].texture}, b2:{value:half[1][0].texture}, b3:{value:half[2][0].texture}, uDay:U.uDay, uTime:U.uTime, uSoft:{value:1}, uFade:{value:0}, size:{value:new T.Vector2(1, 1)}});
  const pass = (m, to) => { flat.material = m; renderer.setRenderTarget(to); renderer.render(solo, cam2); };
  const size = (w, h) => { full.setSize(w, h); half.forEach((p, i) => p.forEach(t => t.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1))))); last.uniforms.size.value.set(w, h); };
  const bias = new T.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5 - .0012, 0, 0, 0, 1), keep = V();
  eye.layers.set(1);
  const draw = () => {
    /* move the sun's camera in whole texels so shadows don't shimmer as you walk */
    const f = U.uFocus.value, L = U.uSun.value, step = 46 / N; eye.position.copy(L).multiplyScalar(45); eye.lookAt(0, 0, 0); eye.updateMatrixWorld(); keep.copy(f).applyMatrix4(eye.matrixWorldInverse.copy(eye.matrixWorld).invert());
    keep.x = Math.round(keep.x / step) * step; keep.y = Math.round(keep.y / step) * step; keep.z = -45; keep.applyMatrix4(eye.matrixWorld); eye.position.copy(L).multiplyScalar(45).add(keep); eye.updateMatrixWorld(); eye.matrixWorldInverse.copy(eye.matrixWorld).invert();
    U.uShadowMat.value.copy(bias).multiply(eye.projectionMatrix).multiply(eye.matrixWorldInverse);
    U.uPass.value = 1; U.uShadow.value = dummy; renderer.setRenderTarget(sun); renderer.clear(); renderer.render(scene, eye); U.uPass.value = 0; U.uShadow.value = depth;
    renderer.setRenderTarget(full); renderer.clear(); renderer.render(scene, camera);
    let from = full; half.forEach(([x, y]) => { down.uniforms.a.value = from.texture; down.uniforms.px.value.set(1 / from.width, 1 / from.height); pass(down, x); for (let i = 0; i < 2; i++) { blur.uniforms.a.value = x.texture; blur.uniforms.px.value.set((1 + i) / x.width, 0); pass(blur, y); blur.uniforms.a.value = y.texture; blur.uniforms.px.value.set(0, (1 + i) / x.height); pass(blur, x); } from = x; });
    pass(last, null);
  };
  renderer.setRenderTarget(spare); renderer.clear(); renderer.setRenderTarget(null);
  return {size, draw, last};
};
