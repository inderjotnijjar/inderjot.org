/* Sound is made here rather than loaded: soft steps, bells for rain, a breath for dandelions. The spots that can play a file of yours instead are in clips.js. */
import { makeClips } from "./clips.js";
let ac, out, on = false; const SCALE = [0, 2, 4, 7, 9];
const tone = (type, a, b, vol, long, wait = 0) => {
  if (!on) return;
  const t = ac.currentTime + wait, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(a, t); o.frequency.exponentialRampToValueAtTime(b, t + long);
  g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(.035, long * .25));
  g.gain.exponentialRampToValueAtTime(.0001, t + long);
  o.connect(g).connect(out); o.start(t); o.stop(t + long + .02);
};
const air = (hz, vol, long, wait = 0) => {
  if (!on) return;
  const b = ac.createBuffer(1, Math.ceil(ac.sampleRate * long), ac.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2;
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = b; f.type = "bandpass"; f.frequency.value = hz; g.gain.value = vol;
  s.connect(f).connect(g).connect(out); s.start(ac.currentTime + wait);
};
const hz = m => 440 * 2 ** ((m - 69) / 12);
const bell = (n, vol = .12, long = .7) => { const f = 523.25 * 2 ** ((SCALE[n % 5] + 12 * Math.floor(n / 5)) / 12); tone("sine", f, f, vol, long); tone("sine", f * 2.76, f * 2.76, vol * .22, long * .4); };
const wood = () => { tone("triangle", 330, 180, .2, .07); air(1100, .12, .05); };

/* sounds for the things you find */
const MORE = {
  bell:n => bell(n, .1), chord:() => sound.chord(), clunk:() => sound.clunk(), thump:v => sound.thump(v),
  key:i => { const f = 261.63 * 2 ** ([0, 2, 4, 5, 7, 9, 11, 12][i] / 12); tone("triangle", f, f, .2, 1.1); tone("sine", f * 2, f * 2, .07, .6); tone("sine", f * 3, f * 3, .03, .3); },
  rain:() => air(3200, .10, 3), thunder:() => { air(120, .8, 1.8); tone("sine", 70, 32, .3, 1.4); },
  steel:() => [1, 2.76, 5.4, 8.9].forEach((k, i) => tone("sine", 196 * k, 196 * k * .995, .2 / (i + 1), 3.2 / (i + 1))),
  off:() => { tone("sawtooth", 220, 30, .1, .7); air(300, .2, .3); },
  knock:() => [0, 160, 320].forEach(t => setTimeout(wood, t)),
  dhol:() => { const beat = [1, 0, 2, 1, 0, 2, 1, 2]; for (let r = 0; r < 3; r++) beat.forEach((b, i) => setTimeout(() => b === 1 ? (tone("sine", 120, 52, .34, .26), air(200, .12, .08)) : b && (tone("triangle", 430, 300, .15, .09), air(2100, .07, .05)), (r * 8 + i + (i % 2 ? .28 : 0)) * 125)); },
  zap:() => { for (let i = 0; i < 6; i++) setTimeout(() => air(2600 + i * 500, .3, .09), i * 55); tone("sawtooth", 90, 60, .12, .5); },
  tick:() => [0, 250, 500, 1250].forEach(t => setTimeout(() => air(3800, .25, .03), t)),
  hum:() => { tone("sawtooth", 70, 130, .11, .35); tone("sine", 95, 98, .16, 1.3); },
  ring:() => [0, 110, 380, 490].forEach(t => setTimeout(() => { tone("sine", 2100, 2090, .10, .4); tone("sine", 3260, 3250, .05, .3); }, t)),
  pour:() => air(900, .13, 1.4),
  rumble:dt => { if (Math.random() < dt * 9) air(90, .5, .22); },

  /* Super Mario Galaxy Overture opening (~5s, Eb major): cosmic celesta sweep -> soaring horn fanfare */
  overture:() => {
    const harp = [63, 67, 70, 74, 75, 79, 82, 87];
    harp.forEach((m, i) => { const f = hz(m); tone("sine", f, f, .07, .85, i * .085); tone("triangle", f * 2, f * 2, .025, .45, i * .085); });
    const brass = (m, t, d, v = .11) => { const f = hz(m); tone("sawtooth", f, f * 1.002, v * .55, d, t); tone("triangle", f, f, v, d, t); tone("sine", f / 2, f / 2, v * .7, d, t); };
    // Warm Eb -> Cm -> Ab -> Bb -> Eb swell
    [[51, 58, 63, .55, 1.35], [48, 55, 63, 1.9, 1.05], [44, 56, 63, 2.95, .95], [46, 58, 62, 3.9, .75], [51, 58, 63, 4.65, 1.25]]
      .forEach(([a, b, c, t, d]) => [a, b, c].forEach(n => tone("triangle", hz(n), hz(n), .055, d, t)));
    // Soaring opening horn melody
    [[70, .75, .45], [75, 1.2, .7], [79, 1.9, .95], [77, 2.85, .32], [75, 3.17, .32], [74, 3.49, .41], [75, 3.9, .72], [82, 4.65, 1.2]]
      .forEach(([m, t, d]) => brass(m, t, d, .105));
  },

  /* "Sunflower" (D major, 90 BPM) ~1.8s dreamy synth-keys + hook riff */
  sunflower:() => {
    [[50, 57, 61, 66, 0, .95], [55, 59, 62, 66, .92, .95]].forEach(([a, b, c, d, t, l]) =>
      [a, b, c, d].forEach(n => tone("triangle", hz(n), hz(n) * .997, .055, l, t)));
    [[78, 0, .24], [81, .26, .28], [78, .58, .22], [74, .88, .22], [76, 1.12, .24], [78, 1.38, .42]]
      .forEach(([m, t, d]) => { const f = hz(m); tone("sine", f, f * 1.003, .11, d, t); tone("triangle", f, f, .045, d, t); });
  },

  /* Snorlax + Robot Gallery SFX */
  snore:() => { tone("sawtooth", 78, 52, .12, .65); air(240, .14, .55, .05); tone("sine", 62, 92, .10, .45, .7); },
  walle:() => { tone("sine", 540, 740, .11, .22); tone("sine", 740, 480, .11, .28, .24); tone("triangle", 620, 880, .09, .26, .54); },
  baymax:() => { tone("sine", 392, 440, .11, .25); tone("sine", 523.25, 523.25, .10, .42, .22); },
  r2d2:() => [[1250, 1800, .09, 0], [920, 620, .11, .11], [1600, 2400, .08, .24], [1100, 1450, .12, .34]].forEach(([a, b, d, t]) => tone("sine", a, b, .11, d, t)),
  giant:() => { tone("sine", 110, 82, .22, .85); tone("triangle", 220, 196, .12, .75, .06); },
  bmo:() => [[523, .08, 0], [659, .08, .09], [784, .08, .18], [1046, .22, .27]].forEach(([f, d, t]) => tone("square", f, f, .06, d, t)),
  optimus:() => [[220, 150, .09, 0], [340, 180, .09, .10], [160, 290, .11, .20], [130, 98, .28, .32]].forEach(([a, b, d, t]) => tone("sawtooth", a, b, .09, d, t)),
  sonny:() => { tone("sine", 440, 442, .08, .5); tone("sine", 660, 658, .06, .55, .08); },
  ultron:() => { tone("sawtooth", 145, 72, .14, .55); tone("square", 98, 65, .07, .55, .04); air(700, .12, .4); },
  oil:() => { tone("triangle", 820, 1240, .07, .16); tone("triangle", 1180, 760, .06, .18, .22); air(5200, .05, .10, .46); tone("sine", 1560, 1540, .06, .5, .5); },
  roar:() => { tone("sawtooth", 96, 168, .12, .30); tone("sawtooth", 168, 58, .16, 1.0, .26); tone("sine", 84, 44, .22, 1.1, .2); air(360, .55, 1.1, .16); },
  hal:() => { tone("sine", 196, 194, .11, .9); tone("sine", 293.66, 292, .06, .85, .05); },
};

const clips = makeClips(() => on && ac ? {ac, out} : null);
export const sound = {
  cue:clips.cue, there:clips.there, now:clips.now, clip:clips.clip, loop:clips.loop,
  play:(name, v) => MORE[name](v), on:() => on, bell,
  step:() => air(420, .10, .09), hush:() => air(2400, .16, .5), hop:() => tone("sine", 260, 520, .07, .18),
  thump:v => tone("sine", 150, 55, Math.min(.35, .08 + v * .03), .2),
  clunk:() => { tone("triangle", 210, 90, .22, .14); air(900, .12, .08); },
  splash:() => air(1300, .14, .3),
  chord:() => [0, 2, 4, 6].forEach((n, i) => setTimeout(() => bell(n, .1, 1.6), i * 90)),
  set:v => { on = v; if (!v) clips.quiet(); if (v && !ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); out = ac.createGain(); out.gain.value = .8; out.connect(ac.destination); } if (ac) v ? ac.resume() : ac.suspend(); }
};
