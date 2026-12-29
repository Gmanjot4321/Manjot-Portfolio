// The toy from the first screen opens each section: the lantern goes out, the bus drives through, the pin lands, the needle sweeps.
import { sound, tick } from './feel.js';
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), part = (p, a, b) => clamp((p - a) / (b - a)), soft = t => t * t * (3 - 2 * t);
const img = n => `<img class="t-${n}" src="toys/${n}.webp" alt="" draggable="false">`;
const HTML = {
  lantern: `<div class="warm"></div><div class="to"></div>${img('lantern')}`,
  bus: `<div class="to"></div><div class="road"></div><div class="beam"></div>${img('bus-right')}`,
  pin: `<div class="to"></div><i></i><i></i>${img('pin')}`,
  needle: `<div class="w" style="background:#d81f0c"></div><div class="w" style="background:#ff7a1a"></div><div class="w" style="background:#1238c8"></div><div class="to w"></div><b></b><u></u>`,
  home: `<div class="to"></div>${img('lantern')}${img('pin')}${img('dial')}${img('bus-left')}`,
};
const px = n => n.toFixed(1) + 'px';
const DRAW = {
  lantern(s, p, W, H) {
    const h = Math.min(H * .44, W * .8), w = h * 517 / 976, down = soft(part(p, 0, .3)), y = H * (-.5 + .5 * down) + H * .02, a = Math.sin(p * 22) * 9 * (1 - part(p, .25, .75)), D = Math.hypot(W, H);
    const cy = y + h * .62 + H * .24, out = part(p, .84, .87); let R = D * (1 - soft(part(p, .22, .74))) + h * .62; if (p > .56 && p < .59 || p > .66 && p < .675) R *= .8; if (p > .8) R *= 1 - part(p, .8, .86);
    const c = W / 2, far = H * 3; s.to.style.clipPath = R < 2 ? 'none' : `path(evenodd,"M0 0H${W}V${far}H0Z M${(c + R).toFixed(1)} ${cy.toFixed(1)}A${R.toFixed(1)} ${R.toFixed(1)} 0 1 0 ${(c - R).toFixed(1)} ${cy.toFixed(1)}A${R.toFixed(1)} ${R.toFixed(1)} 0 1 0 ${(c + R).toFixed(1)} ${cy.toFixed(1)}Z")`;
    s.warm.style.transform = `translate(${px(W / 2 - 500)},${px(cy - 500)}) scale(${(Math.max(1, R * .92) / 500).toFixed(4)})`; s.warm.style.opacity = part(p, .15, .6) * (1 - out);
    const i = s.img[0]; i.style.width = px(w); i.style.transform = `translate(${px(W / 2 - w / 2)},${px(y + H * .24)}) rotate(${a.toFixed(2)}deg)`; i.style.filter = `brightness(${(1 - out * .86).toFixed(2)})`; i.style.opacity = 1 - part(p, .9, 1);
  },
  bus(s, p, W, H) {
    const w = clamp(W * .56, 300, 900), h = w * .475, x = -w * 1.06 + (W + w * 1.2) * p, y = H * .72 - h + Math.sin(x / 26) * 2.2, tail = clamp(x + w * .1, 0, W + 1);
    s.to.style.clipPath = `inset(0 ${px(W - tail)} 0 0)`; s.road.style.cssText = `top:${px(H * .72 - 3)};width:${px(tail)}`; s.beam.style.cssText = `left:${px(x + w * .975)};top:${px(y)};height:${px(h * 1.3)};width:${px(W * .7)}`;
    s.img[0].style.width = px(w); s.img[0].style.transform = `translate(${px(x)},${px(y)}) rotate(${(Math.sin(x / 45) * .5).toFixed(2)}deg)`;
  },
  pin(s, p, W, H) {
    const h = Math.min(H * .4, 380, W * .8), w = h * .634, f = part(p, 0, .34), gy = H * .66, y = gy - h - (1 - f * f) * (gy + h * .4), k = part(p, .34, .5), sq = 1 - Math.sin(k * Math.PI * 2) * .2 * (1 - k), D = Math.hypot(W, H), R = Math.pow(part(p, .34, .86), 1.7) * D;
    s.to.style.clipPath = `circle(${px(R)} at ${px(W / 2)} ${px(gy)})`;
    s.i.forEach((r, n) => { const t = part(p, .34 + n * .07, .74 + n * .1), q = Math.pow(t, 1.3) * D * .9 + 1; r.style.cssText = `left:${px(W / 2 - q)};top:${px(gy - q)};width:${px(q * 2)};height:${px(q * 2)};opacity:${t ? (1 - t).toFixed(2) : 0}`; });
    s.img[0].style.width = px(w); s.img[0].style.transform = `translate(${px(W / 2 - w / 2)},${px(y)}) scale(${(2 - sq).toFixed(3)},${sq.toFixed(3)})`;
  },
  needle(s, p, W, H) {
    const D = Math.hypot(W, H) * 1.2, A = p * 220, ox = W / 2, sweep = (from, to) => { if (to - from <= 0) return 'polygon(0 0,0 0,0 0)'; const q = [`${px(ox)} ${px(H)}`]; for (let i = 0; i <= 8; i++) { const r = (from + (to - from) * i / 8) * Math.PI / 180; q.push(`${px(ox - Math.cos(r) * D)} ${px(H - Math.sin(r) * D)}`); } return `polygon(${q.join(',')})`; }, at = n => clamp(A - n * 11, 0, 180);
    s.w.forEach((d, n) => { d.style.clipPath = n < 3 ? sweep(at(n + 1) - .3, at(n)) : sweep(0, at(3)); }); // three stripes, then the section itself
    s.b.style.cssText = `height:${px(Math.min(H * .9, W * 1.1))};transform:translate(-50%,0) rotate(${(clamp(A - 2, -4, 190) - 90).toFixed(2)}deg)`; s.u.style.transform = `translate(-50%,50%) scale(${(1 - part(p, .9, 1)).toFixed(2)})`;
  },
  home(s, p, W, H) {
    const w = clamp(W * .56, 300, 900), h = w * .475, x = W + w * .06 - (W + w * 1.2) * p, y = H * .76 - h + Math.sin(x / 26) * 2.2, tail = clamp(x + w * .9, -1, W);
    s.to.style.clipPath = `inset(0 0 0 ${px(tail)})`; const [l, n, d, b] = s.img; b.style.width = px(w); b.style.transform = `translate(${px(x)},${px(y)})`;
    [[l, .58, .24, .53], [n, .54, .5, .634], [d, .5, .7, .945]].forEach(([i, k, at, r], j) => { const hh = h * k, ww = hh * r; i.style.width = px(ww); i.style.transform = `translate(${px(x + w * at)},${px(y + h * .06 - hh - Math.abs(Math.sin(x / 50 + j)) * h * .035)}) rotate(${(Math.sin(x / 60 + j * 2) * 5).toFixed(1)}deg)`; });
  },
};
const CUES = { lantern: [[.2, 'flicker'], [.57, 'flicker'], [.82, 'lights', 14]], bus: [[.16, 'honk', 12]], pin: [[.04, 'fall'], [.33, 'land', 22]], needle: [.1, .2, .3, .4, .5, .6, .7, .8].map(p => [p, 'notch', 4]), home: [[.16, 'honk', 12]] };

function stage(el, kind, under) {
  el.className = `stage ${kind}`; el.innerHTML = HTML[kind]; const q = c => [...el.querySelectorAll(c)];
  if (under) q('.to')[0].remove(); // the real next section is uncovered instead of a block of colour
  return { el, kind, at: -1, to: under || q('.to')[0], warm: q('.warm')[0], road: q('.road')[0], beam: q('.beam')[0], img: q('img'), i: q('i'), w: q('.w').concat(under && kind === 'needle' ? { style: under.style } : []), b: q('b')[0], u: q('u')[0] };
}
function set(s, p) {
  if (p === s.at) return; for (const [c, n, buzz] of CUES[s.kind]) if (s.at >= 0 && s.at < c && p >= c) { sound(n); if (buzz) tick(buzz); }
  DRAW[s.kind](s, p, VW, VH); s.at = p;
}

/* ---------- sections ---------- */
export const all = []; // { id, sec, slot, tail, T, p, y }
let VW = innerWidth, VH = innerHeight, DH = 0; // sizes are measured when the page changes shape, never while scrolling
let raf = 0, dir = 1, lastY = scrollY, touching = false, idle = 0, ride = 0, busy = false;
const raw = (a, y = scrollY) => a.T ? clamp((y - a.y) / a.T) : 1;
export const landing = a => a.s ? a.y + a.T + 1 : 0;
const start = a => a.y;

function show(a, p) {
  const st = a.s.el.style;
  if (p <= 0) { a.sec.style.clipPath = 'inset(0 0 100% 0)'; st.display = 'none'; a.s.at = 0; }
  else if (p >= 1) { if (a.s.at > 0 && a.s.at < 1) set(a.s, 1); a.sec.style.clipPath = 'none'; st.display = 'none'; a.s.at = 1; }
  else { st.display = 'block'; set(a.s, p); }
}
let was = 0, moved = null;
function run(now) {
  const y = scrollY; moved?.();
  raf = 0; let more = false; const k = 1 - Math.exp(-Math.min(120, was ? now - was : 16) / 38); was = now; // same speed on slow and fast screens
  for (const a of all) { if (!a.s) continue; const goal = raw(a, y), past = y - a.y > a.T + 40; if (goal === a.p) continue; a.p = past || Math.abs(goal - a.p) < .003 || (goal <= 0 && a.p < .02) ? goal : a.p + (goal - a.p) * k; show(a, a.p); if (a.p !== goal) more = true; }
  if (more) raf = requestAnimationFrame(run); else was = 0;
}
const snap = () => { for (const a of all) if (a.s) { a.p = raw(a); show(a, a.p); } };

// a smooth ride to a point on the page; any wheel, touch or key takes over again
export function glide(y, ms) { cancelAnimationFrame(ride); const from = scrollY, t0 = performance.now(); const go = now => { const t = clamp((now - t0) / ms), e = t < .5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2; scrollTo({ top: from + (y - from) * e, behavior: 'instant' }); ride = t < 1 ? requestAnimationFrame(go) : 0; }; ride = requestAnimationFrame(go); }
const stop = () => { cancelAnimationFrame(ride); ride = 0; };
function settle() { // never leave the page stuck halfway between two sections
  if (touching || ride || busy) return; const a = all.find(a => { const p = a.s && raw(a); return p > .004 && p < .997; }); if (!a) return;
  const p = raw(a), on = dir > 0 ? p > .08 : p > .92; glide(on ? landing(a) : start(a) - 1, 240 + 720 * (on ? 1 - p : p));
}

export function gates(onMove) {
  moved = onMove;
  for (const slot of document.querySelectorAll('.slot')) {
    const sec = slot.querySelector('section'), kind = slot.dataset.kind, a = { id: sec.id === 'hero' ? 'top' : sec.id, sec, slot, tail: slot.firstElementChild, T: 0, p: -1 };
    if (kind && !calm) { a.s = stage(document.body.appendChild(document.createElement('div')), kind, sec); a.s.el.classList.add('fx'); } all.push(a);
  }
  if (calm) { const go = () => { const y = scrollY; for (const a of all) a.y = a.slot.getBoundingClientRect().top + y; onMove(); }; addEventListener('scroll', go, { passive: true }); go(); return; }
  const fit = () => { for (const a of all) { const H = a.tail.offsetHeight; a.tail.style.top = `calc(100svh - ${H}px)`; a.T = a.s ? H - a.sec.offsetHeight : 0; if (a.s) a.s.at = a.s.at < 0 ? -1 : a.s.at; } VW = document.documentElement.clientWidth; VH = innerHeight; DH = document.documentElement.scrollHeight; const y = scrollY; for (const a of all) a.y = a.slot.getBoundingClientRect().top + y; snap(); onMove(); };
  const ro = new ResizeObserver(fit); for (const a of all) ro.observe(a.sec); addEventListener('resize', () => { if (document.documentElement.clientWidth === VW) { VH = innerHeight; return; } fit(); }); addEventListener('load', fit); fit(); // a phone's address bar sliding away only changes the height
  addEventListener('scroll', () => { const y = scrollY; if (y !== lastY) dir = y > lastY ? 1 : -1; lastY = y; raf ||= requestAnimationFrame(run); clearTimeout(idle); idle = setTimeout(settle, 140); }, { passive: true });
  addEventListener('touchstart', () => { touching = true; stop(); }, { passive: true }); for (const t of ['touchend', 'touchcancel']) addEventListener(t, e => { touching = e.touches.length > 0; clearTimeout(idle); idle = setTimeout(settle, 160); }, { passive: true });
  addEventListener('wheel', stop, { passive: true }); addEventListener('keydown', e => { if (/^(Arrow|Page|Home|End| )/.test(e.key)) stop(); });
}
export const current = () => all.findLast(a => !a.s ? (a.T === 0 && (!calm || a.slot.getBoundingClientRect().top <= innerHeight * .45)) : raw(a) >= .5) || all[0];
// how far through the current section we are, from 0 to 1
export function along(a) { const n = all[all.indexOf(a) + 1], from = landing(a), to = n ? start(n) : (DH || document.documentElement.scrollHeight) - VH; return clamp((scrollY - from) / Math.max(1, to - from)); }

// going to a section: if it is the next one, ride there, otherwise the same toy sweeps over the screen and lands on it
export function visit(id, done) {
  const a = all.find(a => a.id === id); if (!a || busy) return; stop(); const land = () => { scrollTo({ top: landing(a), behavior: 'instant' }); snap(); done?.(); };
  if (calm) return a.slot.scrollIntoView(); if (Math.abs(scrollY - landing(a)) < 4) return;
  if (a.s) { const gap = start(a) - scrollY; if (gap > -a.T && gap < innerHeight * .9) return glide(landing(a), 900 + Math.max(0, gap) * .5); }
  busy = true; const el = document.body.appendChild(document.createElement('div')), s = stage(el, a.s?.kind || 'home'), t0 = performance.now(), ms = a.s?.kind === 'lantern' ? 1100 : 850; el.classList.add('cut'); set(s, 0);
  const step = now => { const p = clamp((now - t0) / ms); set(s, p); if (p < 1) return requestAnimationFrame(step); land(); setTimeout(() => { el.style.opacity = 0; busy = false; setTimeout(() => el.remove(), 220); }, 90); }; requestAnimationFrame(step);
}
