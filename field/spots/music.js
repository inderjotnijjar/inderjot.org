/* A small waltz for a small planet. Left hand on the keys, right hand on the bells, three beats to a bar. */
const HOLD = -1, BEAT = .44;
/* chord notes for the keys: 0 is C, 7 is the C above */
const C = [0, 4, 2], A = [5, 2, 0], F = [3, 5, 0], G = [4, 6, 1], E = [2, 6, 4];
const BARS = [
  [C, 5, HOLD, 3], [A, 4, HOLD, 2], [F, 3, 4, HOLD], [G, 1, HOLD, HOLD],
  [C, 2, 3, 5], [E, 7, HOLD, 5], [F, 4, 5, 4], [G, 3, HOLD, HOLD],
  [A, 4, HOLD, 7], [E, 5, HOLD, 3], [F, 4, 3, 2], [C, 2, HOLD, 0],
  [F, 4, HOLD, 5], [G, 6, 5, 3], [C, 5, HOLD, HOLD], [C, HOLD, HOLD, HOLD],
];
export const waltz = play => {
  let at = 0, wait = 0; return {
    stop:() => { at = 0; wait = 0; },
    step:dt => { if ((wait -= dt) > 0) return; wait = Math.max(wait + BEAT, BEAT * .5); const [left, ...right] = BARS[Math.floor(at / 3) % BARS.length], k = at % 3; play("key", left[k]); if (right[k] !== HOLD) play("bell", right[k]); at++; },
  };
};
