// Keeps the 3D smooth on any device. If frames arrive slowly it draws with fewer pixels; if that doesn't help, it puts them back.
export function pace(apply, steps = [1, .8, .64, .5]) {
  let prev = 0, list = [], at = 0, was = 0, before = 0, done = false, skip = 6;
  return now => {
    const d = now - prev; prev = now; if (done || d <= 0 || d > 500) return; if (skip > 0) { skip--; return; }
    list.push(d); if (list.length < 28 && (list.length < 10 || list.reduce((s, v) => s + v, 0) < 700)) return; // a really slow device gets help within a second
    list.sort((a, b) => a - b); const cut = Math.floor(list.length * .22), mid = list.slice(cut, list.length - cut), avg = mid.reduce((s, v) => s + v, 0) / mid.length; list = [];
    if (before && avg > before * .94) { at = was; apply(steps[at]); done = true; return; }
    before = 0; if (avg > 21 && at < steps.length - 1) { before = avg; was = at; at = Math.min(steps.length - 1, at + (avg > 45 ? 2 : 1)); apply(steps[at]); skip = 6; }
  };
}
// no canvas needs more pixels than this, however big or sharp the screen is
export const sharp = (w, h, most, budget) => Math.min(devicePixelRatio || 1, most, Math.sqrt(budget / Math.max(1, w * h)));
export const breath = () => new Promise(r => setTimeout(r));
