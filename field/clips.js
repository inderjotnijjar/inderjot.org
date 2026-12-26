/* Your own sound files, for the spots that have a slot for one. Put them in assets/audio/ under these names. With no file there, the field makes its own sound as before. */
/* volume is 0 to 1. fadeIn, fadeOut and max are seconds, and max:0 plays the whole file. near is metres: how close you are when the file is fetched. The song has no near: it's fetched once the headphones and the sound are both on. file:"" turns a slot off. */
/* title, artist and link are for the line at the top of the field while that file is sounding. Leave them blank and it shows nothing. link has to start https:// */
export const CLIPS = {
  /* your song, round and round for as long as the headphones are on. volume is how loud: .09 sits behind everything else, .3 is up front. resume picks it up where it left off.
     seam is where it goes round: from and to are seconds into the file, both on a beat, and blend is how long the end rings on under the start. These fit this recording (90 beats a minute, eight bars), so take seam out if you change the file */
  headphones:{file:"headphones.mp3", volume:.09, fadeIn:2.5, fadeOut:1.2, max:0, seam:{from:.44, to:21.7733, blend:1.6}, resume:true, title:"Sunflower", artist:"Post Malone, Swae Lee", link:"https://www.youtube.com/watch?v=ApXoWvfEYVU"},
  /* taking the headphones off the sunflower, when there's no headphones.mp3 */
  city:{file:"spot_city.mp3", volume:.7, fadeIn:.02, fadeOut:.6, max:2, near:12, title:"", artist:"", link:""},
  /* on the tiny planet, in place of the waltz, and only while it's rolling under you. Stand still and it waits, then carries on from the same place. grace is how many seconds of standing still it lets by first.
     pace is how fast it plays: the first number when the planet barely turns, the second at a full run, and in between it follows your feet. 1 is the speed of the file, and lower is slower and a little deeper. For one steady speed, put the same number twice */
  planet:{file:"spot_planet.mp3", volume:.15, fadeIn:1.4, fadeOut:1.2, max:0, resume:true, grace:.25, pace:[.75, .95], near:8, title:"Super Mario Galaxy", artist:"Mahito Yokota", link:"https://music.nintendo.com/en-US/"},
};
const FOLDER = new URL("../assets/audio/", import.meta.url), clamp = x => Math.max(0, Math.min(1, x));

/* audio() gives {ac, out} while the sound is on, and nothing while it's off, so a file is never fetched before it could be heard */
export const makeClips = audio => {
  const all = {}, slot = name => all[name] ??= {asked:false, buffer:null, live:null};
  const decode = (ac, bytes) => new Promise((ok, no) => { const p = ac.decodeAudioData(bytes, ok, no); if (p) p.catch(no); });
  /* a file with a seam goes round without a gap: its end fades out underneath its start, in time, so the beat never trips. It opens clean the first time, then circles between a and b */
  const sew = (ac, buf, {from, to, blend}) => {
    const r = buf.sampleRate, i0 = Math.round(from * r), n = Math.round((to - from) * r), x = Math.min(Math.round(blend * r), buf.length - i0 - n); if (n <= 0 || x <= 0 || x >= n) return {buffer:buf, round:null};
    const b = ac.createBuffer(buf.numberOfChannels, n + x, r);
    for (let c = 0; c < buf.numberOfChannels; c++) { const src = buf.getChannelData(c), d = b.getChannelData(c); d.set(src.subarray(i0, i0 + n + x)); for (let i = 0; i < x; i++) { const k = i / x; d[n + i] = src[i0 + n + i] * Math.cos(k * Math.PI / 2) ** 2 + src[i0 + i]; } }
    return {buffer:b, round:[x / r, (n + x) / r]};
  };
  const cue = name => { const a = audio(), s = slot(name), c = CLIPS[name]; if (!a || s.asked || !c.file) return; s.asked = true; fetch(new URL(c.file, FOLDER), {cache:"no-cache"}).then(r => r.ok ? r.arrayBuffer() : null).then(b => b && b.byteLength ? decode(a.ac, b) : null).then(b => { if (b && c.seam) Object.assign(s, sew(a.ac, b, c.seam)); else s.buffer = b; s.there = Promise.resolve(!!b); }).catch(() => { s.there = Promise.resolve(false); }); };
  const start = ({ac, out}, s, {max}) => { const src = ac.createBufferSource(), g = ac.createGain(), {gain} = g, long = max > 0 ? Math.min(max, s.buffer.duration) : s.buffer.duration; src.buffer = s.buffer; gain.setValueAtTime(0, ac.currentTime); src.connect(g).connect(out); return {src, gain, long, ac, began:ac.currentTime}; };
  /* how far into the file it has got, whatever speed it has been going */
  const along = l => { const t = l.ac.currentTime; l.skip += (t - l.began) * l.rate; const [a, b] = l.round; if (l.skip >= b) l.skip = a + (l.skip - a) % (b - a); l.began = t; return l.skip; };
  const end = s => { const l = s.live; s.live = null; if (!l) return; if (l.keep) s.pos = along(l); clearInterval(l.timer); try { l.src.stop(); } catch (e) { /* it had already finished */ } };
  /* from wherever the volume is now to somewhere else */
  const ramp = (l, to, secs) => { const t = l.ac.currentTime, v = l.from + (l.to - l.from) * clamp((t - l.at) / l.secs); l.gain.cancelScheduledValues(t); l.gain.setValueAtTime(v, t); l.gain.linearRampToValueAtTime(to, t + secs); Object.assign(l, {from:v, to, at:t, secs}); };
  return {cue,
    /* a promise of whether there's a file there, without fetching it. No, while the sound is off */
    there:name => { const s = slot(name), c = CLIPS[name]; if (!audio() || !c.file) return Promise.resolve(false); return s.there ??= fetch(new URL(c.file, FOLDER), {method:"HEAD", cache:"no-cache"}).then(r => { if (!r.ok) s.asked = true; return r.ok; }).catch(() => false); },
    /* once through. True if it played, so whoever asked knows whether to make a sound instead */
    clip:name => { const a = audio(), s = slot(name), c = CLIPS[name]; cue(name); if (!a || !c.file || !s.buffer) return false; if (s.live) return true;
      const l = s.live = start(a, s, c), t = a.ac.currentTime, up = Math.min(c.fadeIn, l.long / 2), down = Math.min(c.fadeOut, l.long - up); l.gain.linearRampToValueAtTime(c.volume, t + up); l.gain.setValueAtTime(c.volume, t + l.long - down); l.gain.linearRampToValueAtTime(0, t + l.long);
      Object.assign(l, {to:c.volume, until:t + l.long - down}); l.src.onended = () => { if (s.live === l) s.live = null; }; l.src.start(t, 0, l.long); return true; },
    /* round and round, for as long as this is called every frame. It fades out by itself when the calls stop: you walked off, or left the page. Call it with false and it fades at once. True if the file is there and ready, sounding or not. go, 0 to 1, is how fast you're going, for a file with a pace */
    loop:(name, play = true, go = 1) => { const a = audio(), s = slot(name), c = CLIPS[name], pace = c.pace ? c.pace[0] + (c.pace[1] - c.pace[0]) * clamp(go) : 1;
      /* it eases from one speed to the next, on the way out as well, so it never lurches */
      if (a && s.live && c.pace) { const l = s.live, dt = a.ac.currentTime - l.began; along(l); l.rate += (pace - l.rate) * (1 - Math.exp(-dt * 2.5)); l.src.playbackRate.setValueAtTime(l.rate, a.ac.currentTime); }
      if (!play) { s.heard = -1e9; if (a && s.live?.to) ramp(s.live, 0, Math.max(.05, c.fadeOut)); return !!(a && c.file && s.buffer); } cue(name); if (!a || !c.file || !s.buffer) return false; s.heard = performance.now();
      if (!s.live) { const fresh = start(a, s, c), l = s.live = Object.assign(fresh, {from:0, to:0, at:0, secs:1, keep:c.resume, skip:c.resume && s.pos || 0, rate:pace, round:s.round || [0, fresh.long]}); if (c.pace) l.src.playbackRate.value = pace; l.src.loop = true; [l.src.loopStart, l.src.loopEnd] = l.round; l.src.start(0, l.skip); l.timer = setInterval(() => { if (performance.now() - s.heard < 400) return; if (l.to) ramp(l, 0, Math.max(.05, c.fadeOut)); else if (a.ac.currentTime >= l.at + l.secs) end(s); }, 150); }
      if (!s.live.to) ramp(s.live, c.volume, Math.max(.05, c.fadeIn)); return true; },
    /* the file you can hear now, if there is one, how long it takes to come up, and how fast it's going. Not while it's on its way out */
    now:() => { const a = audio(); if (!a) return null; for (const [name, {live:l}] of Object.entries(all)) if (l && l.to && !(a.ac.currentTime >= l.until)) return {clip:CLIPS[name], secs:Math.max(.05, CLIPS[name].fadeIn), rate:l.rate || 1}; return null; },
    quiet:() => Object.values(all).forEach(end)};
};
