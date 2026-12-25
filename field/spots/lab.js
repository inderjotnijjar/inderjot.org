/* Three machines and an old radio, two stones for two halves, a painting, a puppet, and a boat. The words are in ../../copy.txt. */
import { restyle, follow } from "../style.js";

/* The three robots' colours. Change a hex and reload; nothing needs rebuilding. */
export const ROBOT_PALETTES = {
  helper:{shell:"#D8CDB4", trim:"#B8AB90", powerLight:"#8CFFC8", wheelsAndArms:"#6D6A8C", screenFrame:"#2A2545", screen:"#4D4673", face:"#8CFFC8", flagpole:"#D8955E", flag:"#F2A93B"},
  digger:{body:"#B0623A", legsAndHead:"#8A4A2E", joints:"#6D6A8C", visor:"#05030A", eyes:"#FFD98A", antennaTip:"#F2A93B", pot:"#C9503A", soil:"#8F5B3F", stem:"#5E9A3C", leaf:"#74AE45", petals:"#FFB81F", flowerCentre:"#5A2E1B", flowerBack:"#3F7A35"},
  decider:{cabinet:"#8E8BA8", trim:"#6D6A8C", baseAndScreenFrame:"#2A2545", screen:"#4D4673", tick:"#8CFFC8", slot:"#05030A", paper:"#FFF6E8", buttons:"#D6CCD6"},
};
/* How big each part is: [width, height, depth], where 1 is the size it was made. A part grows from the middle of its underside, and the face, eyes and tick move with whatever they're on. */
export const ROBOT_SIZES = {
  helper:{whole:[1, 1, 1], base:[1, 1, 1], monitor:[1, 1, 1], arms:[1, 1, 1]},
  digger:{whole:[1, 1, 1], legs:[1, 1, 1], body:[1, 1, 1], head:[1, 1, 1], flowerpot:[1, 1, 1]},
  decider:{whole:[1, 1, 1], base:[1, 1, 1], cabinet:[1, 1, 1]},
};
/* which pieces of each model are which: leave these alone, they're how each part is found */
const PAINTED = {
  helper:{shell:[0, 4], trim:[1, 6], powerLight:[2], wheelsAndArms:[3, 7, 10], screenFrame:[5], flagpole:[8], flag:[9]}, helperface:{screen:[0], face:[1]},
  digger:{body:[1, 4, 6, 9, 11, 15], legsAndHead:[0, 3, 7, 13], joints:[2, 5, 8, 10, 12, 16], visor:[14], antennaTip:[17], pot:[18], soil:[19], stem:[20], leaf:[21], petals:[22], flowerCentre:[23], flowerBack:[24]}, diggereyes:{eyes:[0]},
  decider:{cabinet:[1], trim:[2, 6], baseAndScreenFrame:[0, 3], slot:[4], paper:[5], buttons:[7]}, verdict:{screen:[0], tick:[1]},
};
const BLOCKS = {
  helper:{base:[0, 1, 2, 3], monitor:[4, 5, 6], arms:[7, 8, 9, 10]},
  digger:{legs:[0, 1, 2, 3, 4, 5], body:[6, 7, 8, 9, 10, 11, 12], head:[13, 14, 15, 16, 17], flowerpot:[18, 19, 20, 21, 22, 23, 24]},
  decider:{base:[0], cabinet:[1, 2, 3, 4, 5, 6, 7]},
};

const LAB = [42.5, -31.5, .35], STONES = [-9, 45], EASEL = [14.5, 18.5, .3], STAGE = [26.5, -45.5, .2], BOAT = [27.5, -9.5, 1.15];
export const CLEAR = [[LAB[0], LAB[1], 6.4], [39.4, -26.6, 4.2], [STONES[0], STONES[1], 3.4], [-6, 49, 2.6], [EASEL[0], EASEL[1], 2.6], [STAGE[0], STAGE[1], 2.8], [26.4, -49.3, 2.6], [46.2, -27.6, 3.0], [31, -5.4, 2], [BOAT[0], BOAT[1], 2.8]];
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ease = (dt, k) => 1 - Math.exp(-dt * k), turn = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b)), TAU = Math.PI * 2;

export default ({T, U, V, paint, put, mesh, scene, puff, api, spot, beats, wall, walls}) => {
  const group = ([x, z, r = 0], y = 0) => { const g = new T.Group(); g.position.set(x, y, z); g.rotation.y = r; scene.add(g); return g; };
  /* a place inside a turned group, in field coordinates */
  const inside = ([x, z, r = 0], a, b) => [x + a * Math.cos(r) + b * Math.sin(r), z - a * Math.sin(r) + b * Math.cos(r)];
  /* the camera leans in at a spot, as long as you aren't running past */
  const lean = ([x, z], far, zoom, lift = 0) => beats.push((dt, me) => { if (Math.hypot(me.x - x, me.z - z) < far && me.speed < 5 && (me.air || 0) < 2) api.look(zoom, lift); });
  const flash = v => { U.uFlash.value = api.calm ? .12 : v; };

  /* ---------- three machines ---------- */
  {
    /* a robot in its colours and sizes, and its face on the part that carries it */
    const robot = (seat, name, face, on) => { const o = mesh(name), made = o.geometry, sizes = ROBOT_SIZES[name], colours = ROBOT_PALETTES[name], carry = follow(made, BLOCKS[name][on], sizes[on]); o.geometry = restyle(made, {parts:PAINTED[name], colours, blocks:BLOCKS[name], sizes}); face.geometry = restyle(face.geometry, {parts:PAINTED[face.userData.model], colours}); carry.add(face); seat.add(o, carry); seat.scale.set(...sizes.whole); };
    const front = (name, glow) => { const o = mesh(name, paint("", {uGlow:glow}), false); o.userData.model = name; return o; };
    const at = (a, b) => inside(LAB, a, b), met = new Set(); let ready = false;
    lean(LAB, 3.8, .74, .5); put("labfloor", LAB[0], LAB[1], {r:LAB[2]});
    const seat = (a, b, r = 0) => group([...at(a, b), LAB[2] + r], .08), met1 = id => { met.add(id); if (met.size === 3 && !ready) { ready = true; ask.r = 1.7; tell.r = 0; api.medal("asked"); api.play("chord"); } };

    const h = seat(-1.95, -.2, .25), glow = {value:.9}, face = front("helperface", glow); face.position.set(0, .83, .315); robot(h, "helper", face, "monitor"); const hx = h.position.x, hz = h.position.z, hr = h.rotation.y; wall([hx, hz, .62]); let hop = 0, blink = 2, keen = 0;
    { const [x, z] = at(-1.75, .8); api.talk(x, z, "field helper", {r:1.6, y:2, up:2.3, each:() => { hop = 1; keen = 2.4; api.play("bell", 3 + Math.floor(Math.random() * 4)); }, done:() => met1("helper")}); }

    const d = seat(.15, -.95, .02), eyelight = {value:.15}, eyes = front("diggereyes", eyelight); robot(d, "digger", eyes, "head"); wall([...at(.15, -1.0), .85], [...at(-.45, .1), .35], [...at(.75, .1), .35]); let nod = 0, near = 0;
    { const [x, z] = at(.15, .95); api.talk(x, z, "field digger", {r:1.5, y:2.7, up:3, each:() => { nod = 1; api.play("thump", 3); const [a, b] = at(.15, .05); puff(a, 1.7, b, 14, {speed:.9, up:.9, life:1.1}); }, done:() => met1("digger")}); }

    const c = seat(2.05, -.85, -.18), verdict = front("verdict", {value:1}); robot(c, "decider", verdict, "cabinet"); verdict.position.set(0, 1.98, .412); verdict.visible = false; wall([c.position.x, c.position.z, .72]); let rattle = 0, printed = 0;
    const [cx, cz] = at(1.95, .5), tell = api.talk(cx, cz, "field decider", {r:1.6, y:3, up:3.3, each:() => { rattle = 1; printed = 1.1; api.play("clunk"); }, done:() => met1("decider")}), ask = spot(cx, cz, () => ready ? api.t("field lab/ask") : "", () => { ready = false; ask.r = 0; tell.r = 1.6; api.play("bell", 6); api.visit(4); }, {r:0, y:3});

    beats.push((dt, me) => {
      const t = U.uTime.value, dh = Math.hypot(me.x - hx, me.z - hz), want = dh < 7 ? clamp(turn(Math.atan2(me.x - hx, me.z - hz), hr), -.6, .6) : 0;
      h.rotation.y += (hr + want - h.rotation.y) * ease(dt, 4); hop = Math.max(0, hop - dt * 2.2); keen = Math.max(0, keen - dt); h.position.y = .08 + Math.abs(Math.sin(hop * Math.PI)) * .16; h.rotation.z = keen > 0 ? Math.sin(t * 9) * .035 : 0;
      blink -= dt; if (blink < -.12) blink = 1.6 + Math.random() * 3; glow.value = blink < 0 ? .1 : .9;
      const dd = Math.hypot(me.x - d.position.x, me.z - d.position.z); near += ((dd < 4.5 ? 1 : 0) - near) * ease(dt, 3); nod = Math.max(0, nod - dt * 1.1); eyelight.value = .12 + near * .88 * (Math.sin(t * .9) > -.985 ? 1 : .1); const a = clamp(turn(Math.atan2(me.x - d.position.x, me.z - d.position.z), d.rotation.y), -1, 1); eyes.position.set(near * a * .11, 1.975 + near * .035 - Math.sin(nod * Math.PI) * .05, .312); d.rotation.x = Math.sin(nod * Math.PI) * .05;
      rattle = Math.max(0, rattle - dt * 2.4); c.rotation.z = Math.sin(t * 60) * .012 * rattle; if (printed > 0) { printed -= dt; verdict.visible = printed < .7; }
    });

    const [rx, rz] = at(-3.5, 1.5); const box = put("oldradio", rx, rz, {r:LAB[2] + .5}); let waves = 0, off = null;
    const dial = spot(rx, rz, () => off ? "" : api.t("field porch/old radio"), () => { api.play("hum"); waves = 3; api.say(rx, 2.2, rz, api.t("field porch/old radio says"), 7); }, {r:1.6, y:2});
    wall([rx, rz, .5]); const solid = walls && walls[walls.length - 1];
    beats.push(dt => { if (off === null) { const s = api.t("field porch/show"); if (s) { off = /^off/i.test(s); box.visible = !off; if (off) { dial.r = 0; if (solid) solid.x = 999; } } } if (waves > 0) { waves -= dt; if (Math.random() < dt * 7) puff(rx, 1.6, rz, 1, {what:.4, speed:.4, up:.7, life:1}); } });
      /* ---------- robot gallery (10 visitors around the lab, big ones behind, the path left open) ---------- */
    const BOTS = [
      ["irongiant",   -.9, -4.8,  .15, 1.0, .85, 3.6, "Iron Giant",    "You are who you choose to be.",                             "giant"],
      ["optimus",    -2.5, -2.4,  .55, 1.0, .75, 3.3, "Optimus Prime", "Freedom is the right of all sentient beings.",              "optimus"],
      ["ultron",       .5, -3.2, -.15, 1.0, .58, 2.7, "Ultron",        "There are no strings on me.",                               "ultron"],
      ["baymax",     -6.3,  1.8,  .65, 1.0, .75, 2.7, "Baymax",        "Hello. I am Baymax, your personal healthcare companion.",   "baymax"],
      ["hal9000",    -5.1,  3.6,  .65, 1.0, .52, 2.6, "HAL 9000",      "I'm sorry, Dave. I'm afraid I can't do that.",              "hal"],
      ["walle",      -4.0,  5.2,  .50, 1.0, .55, 2.0, "WALL-E",        "WALL-E! ... Directive?",                                    "walle"],
      ["bmo",          .9,  6.0, -.10, 1.0, .42, 1.8, "BMO",           "Who wants to play video games?!",                           "bmo"],
      ["r2d2",        1.1,  4.2, -.25, 1.0, .52, 1.9, "R2-D2",         "Beep boop bweep!",                                          "r2d2"],
      ["irobot",      2.5,  2.9, -.45, 1.0, .50, 2.4, "Sonny (NS-5)",  "I had a dream.",                                            "sonny"],
      ["tinwoodman",  3.5,  4.8, -.25, 1.0, .50, 2.8, "Tin Woodman",   "Brains do not make one happy, and happiness is the best thing in the world.", "oil"],
    ].map(([id, a, b, rot, s, rad, sayY, label, line, sfx], i) => {
      const [bx, bz] = at(a, b), o = put(id, bx, bz, {r:LAB[2] + rot, s});
      wall([bx, bz, rad]);
      const bot = {id, o, x:bx, z:bz, r:LAB[2] + rot, phase:i * 1.1, pop:0};
      spot(bx, bz, () => label, () => {
        bot.pop = 1;
        api.play(sfx);
        api.say(bx, sayY, bz, line, 3.6);
        puff(bx, sayY * .55, bz, id === "ultron" || id === "hal9000" ? 8 : 14, {speed:1.1, up:.9, life:.7});
      }, {r:rad + 1.05, y:sayY - .2});
      return bot;
    });

    beats.push((dt, me) => {
      const t = U.uTime.value;
      for (const b of BOTS) {
        b.pop = Math.max(0, b.pop - dt * 2.2);
        const hop = Math.sin(b.pop * Math.PI);
        if (b.id === "baymax") {
          const br = 1 + .022 * Math.sin(t * 2.1) + hop * .05;
          b.o.scale.set(br, 1 - .015 * Math.sin(t * 2.1) + hop * .04, br);
        } else if (b.id === "bmo" || b.id === "walle" || b.id === "r2d2") {
          b.o.position.y = hop * .18;
          b.o.rotation.y = b.r + (b.id === "r2d2" ? Math.sin(t * 1.6 + b.phase) * .28 + hop * 1.2 : Math.sin(t * 2.2 + b.phase) * .08);
          b.o.rotation.z = hop * Math.sin(t * 18) * .08;
        } else if (b.id === "hal9000") {
          b.o.scale.setScalar(1 + hop * .025);
        } else {
          const d = Math.hypot(me.x - b.x, me.z - b.z);
          const want = d < 6.5 ? clamp(turn(Math.atan2(me.x - b.x, me.z - b.z), b.r), -.45, .45) : 0;
          b.o.rotation.y += (b.r + want - b.o.rotation.y) * ease(dt, 3.5);
          b.o.rotation.x = hop * .06;
        }
      }
    });
}

  /* ---------- two stones ---------- */
  {
    const [x, z] = STONES; lean(STONES, 3, .62, .4); put("pads", x, z); let step = 0, going = -1;
    const mist = c => new T.ShaderMaterial({uniforms:{c:{value:V(...c)}, a:{value:0}}, transparent:true, depthWrite:false, vertexShader:"varying vec3 n,v; void main(){ vec4 w=modelViewMatrix*vec4(position,1.); n=normalize(normalMatrix*normal); v=normalize(-w.xyz); gl_Position=projectionMatrix*w; }", fragmentShader:"uniform vec3 c; uniform float a; varying vec3 n,v; void main(){ float e=1.-abs(dot(normalize(n),normalize(v))); gl_FragColor=vec4(c,a*(.34+.66*e*e)); }"});
    const ghost = (side, colour, parts) => { const g = group([x + side * 1.15, z], .1), m = mist(colour); for (const [name, a, b, c, s = 1, flip = 1] of parts) { const o = mesh(name, m, false); o.position.set(a, b, c); o.scale.set(s * flip, s, s); o.renderOrder = 6; g.add(o); } g.scale.setScalar(1.14); g.visible = false; return {g, m, a:0, side}; };
    const halves = {flower:ghost(-1, [1, .80, .30], [["you_body", 0, 0, 0], ["you_head", 0, 1.42, .02], ["flower_eye_l", -.118, 1.472, .156], ["flower_eye_r", .118, 1.472, .156], ["you_leg", -.095, .42, 0], ["you_leg", .095, .42, 0], ["you_arm", .09, .86, 0], ["you_arm", -.09, .86, 0, 1, -1]]), bear:ghost(1, [.50, .26, .13], [["bear_body", 0, .62, 0], ["bear_head", 0, .90, .64, 1.18], ["bear_leg", -.2, .47, .34], ["bear_leg", .2, .47, .34], ["bear_leg", -.2, .47, -.38], ["bear_leg", .2, .47, -.38]])};
    spot(x, z, () => going >= 0 ? "" : api.w(`pose ${step + 1}`), () => {
      if (going >= 0) return; api.play("bell", 2 + step * 2);
      if (step === 0) { api.dance(); puff(x, .3, z, 12, {what:.4, speed:1.2, life:.6}); } else if (step === 1) api.open(); else { api.lunge(); going = 0; }
      api.say(x, 3.4, z, api.w(`pose says ${step + 1}`), step === 2 ? 4 : 2.6); step = (step + 1) % 3;
    }, {r:2.5, y:3});
    beats.push((dt, me) => {
      const d = Math.hypot(me.x - x, me.z - z), who = api.who();
      for (const [name, h] of Object.entries(halves)) { const want = going >= 0 || (d < 4.5 && (who === "both" || who !== name)) ? .80 + .12 * Math.sin(U.uTime.value * 3) : 0; h.a += (want - h.a) * ease(dt, 4); h.m.uniforms.a.value = h.a; h.g.visible = h.a > .02; const k = going >= 0 ? clamp(going / 1.5) : 0; h.g.position.set(x + h.side * 1.15 * (1 - k), .1 + (me.air || 0) + k * .4, z); h.g.rotation.y = -(me.face || 0) + k * k * 14 * h.side; }
      if (d > 6 && going < 0) step = 0; if (going < 0) return; const was = going; going += dt;
      for (const s of [0, 1]) { const a = going * 8 + s * Math.PI, r = 1.9 * (1 - clamp(going / 1.5)) + .1, y = .3 + going * 1.4; puff(x + Math.cos(a) * r, y, z + Math.sin(a) * r, api.touch ? 2 : 4, {what:s ? .4 : 0, speed:.35, up:.5, life:1}); }
      if (was < 1.5 && going >= 1.5) { flash(.8); api.play("chord"); api.play("thump", 6); puff(me.x, 1.2, me.z, api.touch ? 50 : 140, {speed:4.4, up:1.6, life:1.7}); puff(me.x, 1.2, me.z, api.touch ? 25 : 70, {what:.4, speed:3.4, up:1, life:1.4}); api.join(); api.medal("both"); }
      if (going > 2.2) going = -1;
    });
  }

  /* ---------- a painting to finish, and a hat left on the chair ---------- */
  {
    const [x, z] = EASEL, K = 1.25, side = (a, b) => inside(EASEL, a * K, b * K), g = group(EASEL), cloth = new T.Group(); g.add(mesh("easel"), cloth); cloth.position.set(0, 1.42, .02); cloth.rotation.x = -.10; g.scale.setScalar(K); lean(EASEL, 3, .52, .5); wall([x, z, .6], [...side(-1.05, -.1), .45], [...side(.95, .25), .28]);
    /* fifteen, from the back of the vase to the front */
    const spray = [[-.10, .50, .62], [.13, .52, .60], [-.31, .41, .66], [.33, .42, .64], [.01, .36, .74], [-.42, .22, .58], [.43, .23, .60], [-.20, .24, .78], [.21, .25, .76], [-.33, .06, .66], [.35, .07, .64], [.02, .13, .82], [-.17, -.03, .70], [.18, -.02, .68], [.01, -.10, .60]].map(([a, b, s], i) => { const o = mesh("bloomlet"); o.position.set(a, b, .075 + i * .006); o.rotation.z = i * 1.9; o.userData.s = s; o.visible = false; cloth.add(o); return o; });
    let shown = 0, grow = [], [hx, hz] = side(-1.05, -.05); const hat = put("strawhat", hx, hz, {y:.60 * K, r:.5}); hat.visible = false;
    spot(...side(.1, .9), () => shown < 15 ? api.w("paint") : "", () => { for (let k = 0; k < 3; k++) { const o = spray[shown++]; o.visible = true; o.scale.setScalar(.01); grow.push({o, t:-k * .16}); } api.lunge(); api.play("bell", shown / 3); const [a, b] = side(0, .3); puff(a, 1.9, b, 14, {speed:1.1, life:.7}); if (shown === 15) { api.say(x, 3.2, z, api.w("paint says"), 3.6); api.play("chord"); api.medal("vase"); } }, {r:1.9, y:2.7});
    spot(hx, hz, () => shown < 15 && !api.have("strawhat") ? "" : api.on("strawhat") ? api.w("cape back") : api.w("cape"), () => { api.wear("strawhat", !api.on("strawhat")); api.play("bell", 4); }, {r:1.45, y:1.5});
    beats.push(dt => { hat.visible = (shown === 15 || api.have("strawhat")) && !api.on("strawhat"); grow = grow.filter(q => { q.t += dt * 2.6; const k = clamp(q.t); q.o.scale.setScalar(q.o.userData.s * (k < 1 ? k * (1 + .5 * Math.sin(k * Math.PI)) : 1) || .01); return q.t < 1; }); });
  }

  /* ---------- a puppet and its strings ---------- */
  {
    const [x, z, r] = STAGE, g = group(STAGE); lean(STAGE, 3.6, .64, 1); g.add(mesh("puppetstand")); const hang = new T.Group(); hang.position.y = .23; g.add(hang); const doll = mesh("puppet"); hang.add(doll); wall([...inside(STAGE, -1.5, -.3), .3], [...inside(STAGE, 1.5, -.3), .3], [x, z, .45]);
    const lines = [[-.28, .60], [.28, .60], [-.10, .38], [.10, .38], [0, 1.52]].map(([a, h]) => { const o = mesh("onethread", undefined, false); o.position.set(a, h + .22, .02); o.userData.long = (3.05 - h - .22) / 1.55; o.scale.set(1.6, o.userData.long, 1.6); g.add(o); return {o, cut:-1}; });
    const isle = put("islet", 26.4, -49.3, {y:.06, r:.5}); isle.frustumCulled = false; let cut = 0, alive = -1, slump = 0, fallen = 0;
    spot(...inside(STAGE, 0, 1.5), () => cut > 4 ? "" : cut === 4 ? api.w("string last") : api.w("string"), () => { lines[cut++].cut = 0; api.play("tick"); api.play("bell", 6 - cut); const [a, b] = inside(STAGE, lines[cut - 1].o.position.x, .1); puff(a, 1.6, b, 6, {what:.4, speed:.7, life:.5}); if (cut === 5) { alive = 0; api.play("clunk"); } }, {r:2.1, y:3.9});
    beats.push((dt, me) => {
      lines.forEach(l => { if (l.cut < 0 || !l.o.visible) return; l.cut += dt * 3; l.o.position.y -= dt * 2.4 * l.cut; l.o.rotation.z += dt * 2; l.o.scale.y = l.o.userData.long * Math.max(.02, 1 - l.cut); if (l.cut >= 1) l.o.visible = false; });
      const t = U.uTime.value; if (alive < 0) { slump += (cut * .14 - slump) * ease(dt, 5); const a = slump * 1.05 + Math.sin(t * .9) * .04; doll.rotation.set(-.12 * slump, Math.sin(t * .7) * .12, a); doll.position.set(Math.sin(a) * 1.5, .04, 0); lines[4].o.position.y = 1.74 - (1 - Math.cos(a)) * 1.5; if (lines[4].cut < 0) lines[4].o.scale.y = (3.05 - lines[4].o.position.y) / 1.55; fallen = a; return; }
      const was = alive; alive += dt; const up = clamp((alive - .9) / .8), k = up * up * (3 - 2 * up), toYou = clamp(turn(Math.atan2(me.x - x, me.z - z), r), -1.3, 1.3), gaze = alive < 2 ? 0 : alive < 2.9 ? -.9 : alive < 3.9 ? .9 : toYou;
      const a = (fallen + (1.35 - fallen) * clamp(alive / .35) ** 2) * (1 - k); doll.rotation.x = 0; doll.rotation.z = a; doll.position.set(Math.sin(a) * .9, .04 + Math.sin(a) * .10, 0); doll.rotation.y += (gaze - doll.rotation.y) * ease(dt, 7);
      if (was < 4.4 && alive >= 4.4) { api.say(x, 3.0, z, api.w("string says"), 3.2); api.medal("strings"); api.play("rumble", 1); }
      const lift = clamp((alive - 4.2) / 5), e = 1 - (1 - lift) ** 3; isle.position.y = .06 + e * 3.7 + e * Math.sin(t * .8) * .14; isle.rotation.y = .5 + e * .3 + Math.sin(t * .25) * .06 * e;
      if (alive > 4.2 && alive < 9.4) { api.look(1.3, 1.2); if (alive < 7 && Math.random() < dt * 30) { const a = Math.random() * TAU; puff(26.4 + Math.cos(a) * 1.6, .2 + Math.random() * e * 2, -49.3 + Math.sin(a) * 1.6, 2, {what:.4, speed:1.2, up:.1, life:.9}); } if (Math.random() < dt * 6) api.play("rumble", .1); }
    });
  }

  /* ---------- a boat, one plank at a time ---------- */
  {
    const [x, z] = BOAT, g = group(BOAT, .02), OLD = V(.52, .33, .22), NEW = V(1.0, .98, .95); lean(BOAT, 3.4, .7); g.add(mesh("hull")); g.rotation.z = .05; wall([x, z, .7], [...inside(BOAT, 0, 1.0), .5], [...inside(BOAT, 0, -1.0), .5]);
    const planks = Array.from({length:8}, (_, i) => { const tint = OLD.clone().multiplyScalar(.88 + .06 * (i * 5 % 4)), o = mesh(`plank${i}`, paint("", {uTint:{value:tint}})); g.add(o); return {o, tint, k:-1}; }), light = {value:0}, lamp = mesh("lamp", paint("", {uGlow:light})), cage = mesh("lantern"); for (const o of [lamp, cage]) { o.scale.setScalar(.62); o.position.set(0, -.12, 1.62); g.add(o); } cage.visible = lamp.visible = false; let done = 0, lit = 0;
    const ORDER = [0, 1, 2, 3, 4, 5, 6, 7];
    spot(x, z, () => done > 7 ? "" : done === 7 ? api.w("plank last") : api.w("plank"), () => { const p = planks[ORDER[done++]]; p.k = 0; api.play("knock"); api.lunge(); puff(x, .8, z, 10, {what:.4, speed:1.3, life:.6}); if (done === 8) { lit = .01; cage.visible = lamp.visible = true; api.play("chord"); api.medal("planks"); } }, {r:2.7, y:2.1});
    beats.push(dt => { for (const p of planks) { if (p.k < 0 || p.k >= 1) continue; p.k = Math.min(1, p.k + dt * 1.8); if (p.k > .5) p.tint.copy(NEW); p.o.position.y = Math.sin(p.k * Math.PI) * .7; } if (lit) { lit = Math.min(1, lit + dt * .8); light.value = lit * (.9 + .1 * Math.sin(U.uTime.value * 7)); } });
  }
};
