/* Reads copy.txt, the one file that holds the site's words, and puts them on the page.
   A line it can't read is skipped and the rest still works. Add ?check to an address to see which lines those are. */
{
const here = document.currentScript.src, words = new Map(), lists = new Map(), trouble = [];
const read = text => {
  let part = "", last = null; const seen = new Set();
  text.replace(/^\uFEFF/, "").split(/\r?\n/).forEach((raw, i) => {
    const line = raw.trim(), at = `Line ${i + 1}`; let m;
    if (!line || line.startsWith("#")) { last = null; return; }
    if ((m = line.match(/^\[(.+?)\]?$/))) { part = m[1].trim().toLowerCase(); last = null; if (!line.endsWith("]")) trouble.push(`${at}: this heading is missing its closing ]`); return; }
    if (/^\s/.test(raw) && last) { last(line); return; }
    if ((m = line.match(/^[-•]\s*(.+)$/))) { const all = lists.get(part) || lists.set(part, []).get(part), k = all.push(m[1]) - 1; last = more => { all[k] += " " + more; }; return; }
    if ((m = line.match(/^([^:]{1,60}):\s*(.*)$/))) { const id = `${part}/${m[1].trim().toLowerCase()}`; if (seen.has(id)) trouble.push(`${at}: “${m[1]}” is in [${part}] twice, and the later one wins`); seen.add(id); words.set(id, m[2]); last = more => { words.set(id, `${words.get(id)} ${more}`.trim()); }; return; }
    trouble.push(`${at}: skipped, because it has no “name:” in front: ${line.slice(0, 60)}`);
  });
};
const safe = s => s.replace(/[&<>"]/g, c => ({"&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;"}[c]));
/* **bold**, *italic*, [words](address), and " // " for a new line */
const html = s => safe(s).replace(/\[([^\]]+)\]\(((?:https?:|mailto:|\.{0,2}\/|#|[a-z0-9-]+\/)[^\s)]*)\)/gi, (_, w, to) => `<a href="${to}">${w}</a>`).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/\*(.+?)\*/g, "<i>$1</i>").replace(/ \/\/ /g, "<br>");
const missing = new Set(), t = (id, fills = {}, other = "") => { let s = words.get(id.toLowerCase()); if (s === undefined) { if (words.size) missing.add(id); s = other; } return s.replace(/\{(\w+)\}/g, (all, k) => k in fills ? fills[k] : all); };
/* [data-t="part/name"]: replace what an element says, but leave any child that has a name of its own */
const fill = (root = document) => root.querySelectorAll("[data-t]").forEach(el => {
  const s = t(el.dataset.t); if (!s) return;
  if (!el.querySelector("[data-t],svg,img,kbd")) { const h = html(s); if (el.innerHTML !== h) el.innerHTML = h; return; }
  const own = [...el.childNodes].filter(n => n.nodeType === 3 && n.data.trim()); if (own.length && own[0].data.trim() !== s) own[0].data = own[0].data.replace(/\S[\s\S]*\S|\S/, () => s);
});
const ready = fetch(new URL("copy.txt", here), {cache:"no-cache"}).then(r => { if (!r.ok) throw Error(r.status); return r.text(); }).then(read).catch(e => { trouble.push(`copy.txt didn’t load (${e.message}), so the page is showing its built-in words`); });
/* what ?check shows */
if (new URLSearchParams(location.search).has("check")) ready.then(() => setTimeout(() => { const all = [...trouble, ...[...missing].map(id => { const [a, b] = id.split("/"); return `Nothing found for “${b}:” under [${a}]`; })], d = document.createElement("div"); d.style.cssText = "position:fixed;z-index:99;left:12px;bottom:12px;max-width:min(560px,calc(100vw - 24px));max-height:60vh;overflow:auto;padding:14px 18px;border-radius:10px;background:#fff;color:#111;font:15px/1.45 system-ui,sans-serif;box-shadow:0 4px 30px #0006;white-space:pre-wrap"; d.textContent = all.length ? `copy.txt: ${all.length} to look at\n\n${all.join("\n")}` : "copy.txt: every line reads fine."; document.body.append(d); }, 4000));
window.copy = {ready, t, html, fill, has:id => words.has(id.toLowerCase()), list:part => (lists.get(part.toLowerCase()) || []).map(s => s.split(/\s*\|\s*/)), trouble, missing};
}
