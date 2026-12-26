/* The line at the top that names your song while it's sounding, with a sunflower turning like a record at the speed the song is going. The words come from title, artist and link in clips.js and only ever go in as text, so any character is fine. */
const tidy = v => String(v ?? "").replace(/\s+/g, " ").trim();
const safe = link => { try { const u = new URL(tidy(link)); return u.protocol === "https:" ? u.href : ""; } catch (e) { return ""; } };
export const words = c => [c.title, c.artist].map(tidy).filter(Boolean).join(", ");

/* box is on the page from the start with nothing in it, so a screen reader says the song when it goes in and nothing takes the focus. now() is {clip, secs, rate} while a file sounds, and nothing otherwise */
export const makePlaying = ({box, label, now, loud, leave, calm}) => {
  const line = box.lastElementChild, disc = box.firstElementChild; let shown = null, wait = 0, held = 0, spin = 0, turn = 0;
  const empty = () => { if (line.contains(document.activeElement)) leave(); line.replaceChildren(); };
  const fill = clip => { const href = safe(clip.link), text = document.createElement(href ? "a" : "span"), hint = document.createElement("small"), name = document.createElement("bdi"), by = document.createElement("bdi"), title = tidy(clip.title), artist = tidy(clip.artist); if (href) { text.href = href; text.target = "_blank"; text.rel = "noopener noreferrer"; } hint.textContent = label() + " "; name.textContent = title || artist; by.textContent = title && artist ? artist : ""; by.className = "by"; text.append(hint, name, " ", by); empty(); line.append(text); };
  return {get on() { return !!shown; }, step:dt => {
    const n = now(); let clip = n && words(n.clip) ? n.clip : null;
    /* the record eases up to the song's speed and winds down when it stops */
    spin += ((clip ? n.rate : 0) - spin) * (1 - Math.exp(-dt * 2.5)); if (shown && !calm) { turn = (turn + spin * dt * 100) % 360; disc.style.transform = `rotate(${turn}deg)`; }
    /* a song that follows your feet keeps its name up for a moment when you pause, so it doesn't blink with every step */
    if (clip) held = clip.pace ? 2 : 0; else if (shown && loud() && (held -= dt) > 0) clip = shown; if (!shown && wait > 0 && (wait -= dt) <= 0) empty(); if (clip === shown) return;
    /* it comes and goes as fast as the song does, or at once with the sound button */
    const secs = clip ? Math.min(.8, n.secs) : loud() ? Math.max(.05, shown.fadeOut) : .15; if (clip) fill(clip); wait = clip ? 0 : secs; box.style.transitionDuration = `${secs}s`; shown = clip; box.classList.toggle("on", !!clip);
  }};
};
