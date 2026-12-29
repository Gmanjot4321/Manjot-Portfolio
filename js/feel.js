// Sound and touch. Everything is made here with the Web Audio API, so there are no sound files to load.
// Browsers only allow sound after the first tap, click or key press, so that is when it wakes up.
let ctx = null, out = null, last = 0;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
function wake() {
  const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
  if (!ctx) { ctx = new A(); const c = ctx.createDynamicsCompressor(); out = ctx.createGain(); out.gain.value = .8; out.connect(c).connect(ctx.destination); }
  if (ctx.state !== 'running') ctx.resume();
}
for (const t of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) addEventListener(t, wake, { capture: true, passive: true });
const ok = () => ctx && ctx.state === 'running' && !document.hidden;

function tone(type, f0, f1, dur, vol, at = 0, lp = 0) {
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain(); o.type = type;
  o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(.008, dur / 4)); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  if (lp) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; o.connect(f).connect(g); } else o.connect(g);
  g.connect(out); o.start(t); o.stop(t + dur + .02);
}
let hiss;
function noise(kind, f0, f1, dur, vol, at = 0, q = 1) {
  if (!hiss) { hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const t = ctx.currentTime + at, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = hiss; f.type = kind; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  s.connect(f).connect(g).connect(out); s.start(t, Math.random() * .5); s.stop(t + dur + .02);
}

export const tick = ms => { if (!calm && navigator.vibrate) try { navigator.vibrate(ms); } catch { /* not allowed here */ } };
export function knock(force, mass = 2) {
  if (!ok()) return; const t = ctx.currentTime; if (t - last < .03) return; last = t;
  const f = 420 / Math.sqrt(mass) * (.92 + Math.random() * .16); tone('triangle', f * 1.7, f * .55, .13, Math.min(.36, force * .03));
}
const S = {
  click() { noise('bandpass', 2600, 1500, .025, .16, 0, 2); tone('triangle', 620, 300, .05, .14); },
  notch() { tone('triangle', 1500, 1100, .018, .07); },
  honk() { for (const at of [0, .17]) { tone('sawtooth', 392, 388, .12, .06, at, 1500); tone('sawtooth', 494, 490, .12, .05, at, 1500); } tone('sawtooth', 48, 74, 1.1, .16, 0, 170); },
  ding() { tone('sine', 1318, 1316, .7, .1); tone('sine', 2637, 2633, .35, .035); },
  fall() { tone('sine', 1500, 420, .34, .035); },
  land() { tone('sine', 190, 52, .24, .42); noise('lowpass', 900, 200, .07, .2); },
  lights() { noise('lowpass', 1400, 300, .06, .4); tone('square', 120, 58, .09, .12, 0, 700); tone('sawtooth', 100, 40, .7, .03, .03, 420); },
  flicker() { for (const at of [0, .07, .19]) noise('highpass', 4200, 6000, .02, .07, at); tone('sawtooth', 120, 119, .4, .012, .06, 900); },
  found() { tone('triangle', 660, 660, .12, .14); tone('triangle', 990, 990, .24, .13, .1); },
  whoosh() { noise('bandpass', 300, 1700, .32, .13, 0, .8); },
  pop() { tone('sine', 300, 760, .08, .16); },
};
export const sound = (name, ...a) => { if (ok()) S[name](...a); };

// every button and link clicks, every slider has notches
addEventListener('pointerdown', e => { if (e.target.closest?.('button,a,label,.toytag')) setTimeout(sound, 0, 'click'); }, { passive: true });
addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.closest?.('button,a')) sound('click'); });
let n0 = 0; addEventListener('input', e => { if (e.target.type === 'range' && !e.target.closest('.player')) { const t = performance.now(); if (t - n0 > 28) { n0 = t; sound('notch'); } } });
