/* The line at the top that names your song while it's sounding. The words come from title, artist and link in clips.js and only ever go in as text, so any character is fine. */
const tidy = v => String(v ?? "").replace(/\s+/g, " ").trim();
const safe = link => { try { const u = new URL(tidy(link)); return u.protocol === "https:" ? u.href : ""; } catch (e) { return ""; } };
export const words = c => [c.title, c.artist].map(tidy).filter(Boolean).join(", ");

/* box is on the page from the start with nothing in it, so a screen reader says the song when it goes in and nothing takes the focus. now() is {clip, secs} while a file sounds, and nothing otherwise */
export const makePlaying = ({box, label, now, loud, leave}) => {
  const line = box.lastElementChild; let shown = null, wait = 0;
  const empty = () => { if (line.contains(document.activeElement)) leave(); line.replaceChildren(); };
  const fill = clip => { const href = safe(clip.link), text = document.createElement(href ? "a" : "span"), hint = document.createElement("span"), name = document.createElement("bdi"); if (href) { text.href = href; text.target = "_blank"; text.rel = "noopener noreferrer"; } hint.className = "sr"; hint.textContent = label() + ": "; name.textContent = words(clip); text.append(hint, name); empty(); line.append(text); };
  return {get on() { return !!shown; }, step:dt => {
    const n = now(), clip = n && words(n.clip) ? n.clip : null; if (!shown && wait > 0 && (wait -= dt) <= 0) empty(); if (clip === shown) return;
    /* it comes and goes as fast as the song does, or at once with the sound button */
    const secs = clip ? n.secs : loud() ? Math.max(.05, shown.fadeOut) : .15; if (clip) fill(clip); wait = clip ? 0 : secs; box.style.transitionDuration = `${secs}s`; shown = clip; box.classList.toggle("on", !!clip);
  }};
};
