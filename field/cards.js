/* The hand by the river. Stacked, they always hold the royal flush. Reshuffled, it's a fair deal. */
const SUIT = ["♠", "♥", "♦", "♣"], RANK = {11:"J", 12:"Q", 13:"K", 14:"A"}, HANDS = ["a high card", "a pair", "two pair", "three of a kind", "a straight", "a flush", "a full house", "four of a kind", "a straight flush"];
const card = (r, s) => ({r, s}), run = rs => { const u = new Set(rs); if (u.has(14)) u.add(1); for (let h = 14; h >= 5; h--) if ([0, 1, 2, 3, 4].every(k => u.has(h - k))) return h; return 0; };
/* best five of seven, as a list that compares left to right */
const score = cs => {
  const by = {}; cs.forEach(c => { by[c.r] = (by[c.r] || 0) + 1; }); const g = Object.entries(by).map(([r, n]) => [n, +r]).sort((a, b) => b[0] - a[0] || b[1] - a[1]), rs = Object.keys(by).map(Number).sort((a, b) => b - a), rest = (...x) => rs.filter(r => !x.includes(r)), f = [0, 1, 2, 3].map(s => cs.filter(c => c.s === s).map(c => c.r)).find(x => x.length >= 5);
  if (f && run(f)) return [8, run(f)]; if (g[0][0] === 4) return [7, g[0][1], rest(g[0][1])[0]]; if (g[0][0] === 3 && g[1][0] >= 2) return [6, g[0][1], g[1][1]]; if (f) return [5, ...f.sort((a, b) => b - a).slice(0, 5)]; if (run(rs)) return [4, run(rs)];
  if (g[0][0] === 3) return [3, g[0][1], ...rest(g[0][1]).slice(0, 2)]; if (g[0][0] === 2 && g[1][0] === 2) return [2, g[0][1], g[1][1], rest(g[0][1], g[1][1])[0]]; if (g[0][0] === 2) return [1, g[0][1], ...rest(g[0][1]).slice(0, 3)]; return [0, ...rs.slice(0, 5)];
};
const versus = (a, b) => { for (let i = 0; i < Math.max(a.length, b.length); i++) if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) - (b[i] || 0); return 0; };
export const dealer = ($, won) => {
  let fair = false, them, you, board, deck, river; const pick = () => deck.splice(Math.floor(Math.random() * deck.length), 1)[0], face = c => c ? `<span class="pc${c.s % 3 ? " red" : ""}">${RANK[c.r] || c.r}<br>${SUIT[c.s]}</span>` : `<span class="pc down"></span>`;
  const show = msg => { $("them").innerHTML = them.map(face).join(""); $("board").innerHTML = board.map(face).join("") + face(river); $("yours").innerHTML = you.map(face).join(""); $("dealt").textContent = msg; $("river").textContent = river ? "Deal again" : "Turn the river"; $("shuffle").hidden = fair; };
  const deal = () => { deck = []; for (let s = 0; s < 4; s++) for (let r = 2; r < 15; r++) deck.push(card(r, s)); river = null; if (fair) { them = [pick(), pick()]; you = [pick(), pick()]; board = [0, 1, 2, 3].map(pick); } else { them = [card(14, 1), card(13, 1)]; board = [card(12, 1), card(11, 1), card(10, 1)]; const used = [...them, ...board]; deck = deck.filter(c => !used.some(u => u.r === c.r && u.s === c.s)); board.push(pick()); you = [pick(), pick()]; }
    show(fair ? "Same game, and nobody touched the deck. One card left to come." : "They were dealt a royal flush. You weren’t. There’s one card left to come."); };
  $("river").addEventListener("click", () => { if (river) return deal(); river = pick(); const a = score([...you, ...board, river]), b = score([...them, ...board, river]), d = versus(a, b); show(!fair ? `You have ${HANDS[a[0]]}. No river could have saved you.` : d > 0 ? `You have ${HANDS[a[0]]}. You win this one.` : d ? `They have ${HANDS[b[0]]}. They win this one.` : "You split it."); if (d > 0) won(); });
  $("shuffle").addEventListener("click", () => { fair = true; deal(); }); deal(); return {score, versus};
};
