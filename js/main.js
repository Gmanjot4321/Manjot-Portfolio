import { tick, sound } from './feel.js';
import { gates, visit, current, along as through } from './gates.js';
import { busMap } from './busmap.js';
import { lantern } from './lantern.js';
import { picture, clues } from './scene.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
addEventListener('click', e => { const a = e.target.closest?.('a[data-cut]'); if (!a || e.metaKey || e.ctrlKey) return; e.preventDefault(); visit(a.hash.slice(1)); });

/* ---------- toy box ---------- */
const hasGL = (() => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } })();
const poster = () => { $('.poster').hidden = false; $('#toys').hidden = true; $('#tags').hidden = true; };
if (hasGL) import('./toys.js').then(m => m.toyBox($('#toys'), { onOpen: id => visit(id), tip: $('#tip'), tags: $('#tags'), intro: $('.intro h1') })).then(box => { window.box = box; }).catch(e => { console.warn(e); poster(); });
else poster();

/* ---------- which section are we in: dock highlight and browser bar colour ---------- */
const theme = $('meta[name=theme-color]'), dock = $('#dock'); let here = '', was = '';
gates(() => {
  const a = current(), go = through(a).toFixed(2); if (go !== was) dock.style.setProperty('--go', was = go); window.box?.hold(!calm && scrollY > innerHeight * .34); if (a.id === here) return; here = a.id;
  theme.content = document.documentElement.style.background = a.sec.dataset.tint; for (const l of $$('a', dock)) l.toggleAttribute('aria-current', l.hash === '#' + here);
});
if (location.hash.length > 1) requestAnimationFrame(() => visit(location.hash.slice(1)));
dock.addEventListener('click', () => tick(6));

/* ---------- lantern game ---------- */
{
  const hall = $('.hall'), card = $('#hallcard'), hud = $('.hud', hall), say = $('#say'), fuel = $('.fuel', hall), play = $('#play'), text = $('#halltext'), help = $('#hallhelp');
  fuel.innerHTML = '<i></i>'.repeat(9);
  let game, best = 0, hush; try { best = +localStorage.getItem('hh-best') || 0; } catch { /* private mode */ }
  const ui = {
    say(t) { if (say.textContent === t) return; say.textContent = t; clearTimeout(hush); hush = setTimeout(() => { say.textContent = ''; }, 4200); },
    fuses(n) { $('#got').textContent = n + '/3'; },
    fuel(s) { const n = Math.max(0, Math.ceil(s / 3)); $$('i', fuel).forEach((b, i) => b.classList.toggle('on', i < n)); },
    end(how, secs) {
      hall.classList.remove('playing'); hud.hidden = true; dock.classList.remove('away'); say.textContent = '';
      if (how === 'left') return;
      const s = secs?.toFixed(1);
      if (how === 'escaped') { const top = !best || secs < best; if (top) { best = secs; try { localStorage.setItem('hh-best', secs); } catch { /* fine */ } } text.textContent = `You got all three in ${s} seconds. ${top ? 'That’s your best time so far.' : `Your best is ${best.toFixed(1)}.`}`; }
      else text.textContent = how === 'caught' ? 'Manny got you. Keep the light on her more often.' : 'Your lantern ran out before you found all three fuses.';
      play.textContent = 'Play again'; help.hidden = false; help.textContent = 'The full game has a second monster, Whisper. It’s blind, but it hears you if you sprint.';
    },
  };
  const start = () => import('./hall.js').then(m => m.hospital($('#hall'), ui)).then(g => { game = window.hall = g; }).catch(e => { console.warn(e); play.hidden = true; });
  // built in small pieces while nothing else is happening, or as soon as someone gets close to it
  if (hasGL) { let made = false; const once = () => { if (made) return; made = true; io.disconnect(); start(); }, io = new IntersectionObserver(([e]) => { if (e.isIntersecting) once(); }, { rootMargin: '1600px' }); io.observe(hall); const calmly = () => { if (made) return; if (scrollY < 40 && window.box && !window.box.settled()) return setTimeout(calmly, 1200); (self.requestIdleCallback || setTimeout)(once); }; setTimeout(calmly, 6000); } else play.hidden = true;
  play.onclick = () => { if (!game) return; tick(12); hall.scrollIntoView({ behavior: calm ? 'auto' : 'smooth' }); hall.classList.add('playing'); hud.hidden = false; dock.classList.add('away'); game.begin(); sound('lights'); };
  $('#quit').onclick = () => game.stop();
  addEventListener('keydown', e => { if (e.key === 'Escape' && hall.classList.contains('playing')) game.stop(); });
}

/* ---------- a day of buses ---------- */
{
  const bus = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 104 64"><path d="M4 14Q4 6 12 6H86q8 0 10 8l4 20v16H4z" fill="#ffc91f"/><path d="M4 40h96v10H4z" fill="#fff"/><path d="M10 13h14v15H10zM28 13h14v15H28zM46 13h14v15H46z" fill="#1b0f0c"/><path d="M64 13h12v33H64z" fill="#1b0f0c"/><path d="M80 13h7q3 0 4 4l3 13H80z" fill="#1b0f0c"/><circle cx="26" cy="51" r="10" fill="#1b0f0c"/><circle cx="26" cy="51" r="4" fill="#fff"/><circle cx="80" cy="51" r="10" fill="#1b0f0c"/><circle cx="80" cy="51" r="4" fill="#fff"/></svg>`;
  document.documentElement.style.setProperty('--bus', `url("data:image/svg+xml,${encodeURIComponent(bus)}")`);
  const hour = $('#hour'), run = $('#run'), city = $('#city'), say = (id, v) => { $(id).textContent = v.toLocaleString('en-CA'); };
  const clock = t => { const m = Math.floor(t) % 1440, h = Math.floor(m / 60); return `${h % 12 || 12}:${String(m % 60).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
  let minute = -1; const about = { normal: 'Thursday, November 19, 2026', worst: 'Wednesday, October 14, 2026', christmas: 'Friday, December 25, 2026' };
  const map = busMap({ box: city, canvas: $('canvas[role]', city), tip: $('#bustip'), calm, onTime({ t, out, early, late }) {
    const m = Math.floor(t); if (m !== minute) { minute = m; $('#clock').textContent = clock(t); if (document.activeElement !== hour || map.playing) hour.value = m; }
    if (out !== undefined) { say('#out', out); say('#ne', early); say('#nl', late); hour.setAttribute('aria-valuetext', `${clock(t)}: ${out} buses, ${early} of every 100 early, ${late} late`); }
  } });
  const face = () => { $('path', run).setAttribute('d', map.playing ? 'M7 5h4v14H7zM13 5h4v14h-4z' : 'M8 5l11 7-11 7z'); run.setAttribute('aria-label', map.playing ? 'Pause' : 'Play the day'); };
  const pick = key => { $('#about-day').textContent = about[key]; return map.show(key).catch(e => { console.warn(e); $('#about-day').textContent = 'The map didn’t load. Refresh the page to try again.'; }); };
  let held = false; const hold = () => { if (map.playing) { held = true; map.play(false); } }, let_go = () => { if (held) { held = false; map.play(true); } };
  hour.addEventListener('pointerdown', hold); for (const e of ['pointerup', 'pointercancel', 'blur']) hour.addEventListener(e, let_go);
  let last = 0; hour.addEventListener('input', () => { if (!held && map.playing) { map.play(false); face(); } map.set(+hour.value); const h = Math.floor(hour.value / 30); if (h !== last) { last = h; tick(5); } });
  run.addEventListener('click', () => { tick(12); sound('pop'); if (calm) { map.set(map.time + 60); return; } map.play(!map.playing); face(); });
  $('.routes').addEventListener('change', e => { tick(8); sound('ding'); pick(e.target.value); });
  $('canvas[role]', city).addEventListener('click', e => { if (map.pick(e)) { tick(10); sound('pop'); } });
  if (calm) run.hidden = true;
  const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { io.disconnect(); pick('normal').then(() => { map.play(true); face(); }); } }, { rootMargin: '900px' }); io.observe(city); face();
}
{
  const out = $('#count'); let raf;
  $('#datekey').addEventListener('change', e => {
    tick(14); sound(e.target.checked ? 'ding' : 'pop'); const from = +out.textContent.replace(/\D/g, ''), to = e.target.checked ? 645147 : 68000, t0 = performance.now(); cancelAnimationFrame(raf);
    const run = now => { const p = calm ? 1 : Math.min(1, (now - t0) / 900), k = 1 - (1 - p) ** 4; out.textContent = Math.round(from + (to - from) * k).toLocaleString('en-CA'); if (p < 1) raf = requestAnimationFrame(run); };
    raf = requestAnimationFrame(run);
  });
}

/* ---------- magnifier ---------- */
{
  const svg = $('#scene'), small = () => svg.clientWidth < 620, Z = 2.1;
  svg.innerHTML = picture + `<g id="rings">${clues.map(c => `<circle class="ring" cx="${c.x}" cy="${c.y}" r="${c.r}"/>`).join('')}</g>
    <g id="loupe" tabindex="0" role="button" aria-label="Magnifier. Use the arrow keys to move it."><path id="grip" stroke="#1b0f0c" stroke-width="34" stroke-linecap="round" d="M82 82L172 172"/><path stroke="#f2431f" stroke-width="16" stroke-linecap="round" d="M108 108L168 168"/><g clip-path="url(#lens)"><rect x="-110" y="-110" width="220" height="220" fill="#8cc3cf"/><use id="big" href="#art"/></g><circle r="106" fill="none" stroke="#1b0f0c" stroke-width="15"/><circle r="97" fill="none" stroke="#fff" stroke-width="4" opacity=".75"/><path d="M-66-46A82 82 0 01-18-78" fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round" opacity=".7"/><circle r="150" fill="transparent"/></g>`;
  const loupe = $('#loupe'), big = $('#big'), rings = $$('.ring', svg), list = $('#clues'), sass = $('#sass'), found = new Set();
  list.innerHTML = clues.map((_, i) => `<li>Clue ${i + 1}</li>`).join('');
  let x = 600, y = 610, drag = null, near = null, since = 0;
  const place = () => { x = Math.max(60, Math.min(1140, x)); y = Math.max(60, Math.min(740, y)); const s = small() ? 1.5 : 1; loupe.setAttribute('transform', `translate(${x} ${y}) scale(${s})`); big.setAttribute('transform', `scale(${Z / s}) translate(${-x} ${-y})`); };
  const at = e => { const r = svg.getBoundingClientRect(), m = svg.getScreenCTM().inverse(); return new DOMPoint(e.clientX, e.clientY).matrixTransform(m); };
  function find(c) {
    const i = clues.indexOf(c); if (found.has(c.id)) { sass.textContent = c.say; return; }
    found.add(c.id); rings[i].classList.add('on'); tick([12, 40, 18]); sound('found'); const li = list.children[i]; li.textContent = c.name; li.className = 'on'; sass.textContent = c.say;
    const pct = [12, 38, 61, 84, 98][found.size]; $('#sure').textContent = pct + '%'; $('.sure em').style.transform = `scaleX(${pct / 100})`;
    if (found.size === clues.length) { $('#tell').hidden = true; setTimeout(() => { sass.textContent = 'It’s Vancouver.'; }, 3600); }
  }
  function check() { const c = clues.find(c => Math.hypot(c.x - x, c.y - y) < c.r * 0.72); if (c !== near) { near = c; clearTimeout(since); if (c) since = setTimeout(() => find(c), 240); } }
  svg.addEventListener('pointerdown', e => { const p = at(e), on = e.target.closest('#loupe'); if (!on && e.pointerType !== 'mouse') return; if (!on) { x = p.x; y = p.y; } drag = { dx: x - p.x, dy: y - p.y }; try { svg.setPointerCapture(e.pointerId); } catch { /* fine */ } tick(6); place(); check(); });
  svg.addEventListener('pointermove', e => { if (!drag) return; const p = at(e); x = p.x + drag.dx; y = p.y + drag.dy; place(); check(); });
  for (const t of ['pointerup', 'pointercancel']) svg.addEventListener(t, () => { drag = null; });
  svg.addEventListener('click', e => { if (e.target.closest('#loupe')) return; const p = at(e); x = p.x; y = p.y; place(); check(); });
  loupe.addEventListener('keydown', e => { const d = { ArrowLeft: [-30, 0], ArrowRight: [30, 0], ArrowUp: [0, -30], ArrowDown: [0, 30] }[e.key]; if (!d) return; e.preventDefault(); x += d[0]; y += d[1]; place(); check(); });
  $('#tell').onclick = () => { const c = clues.find(c => !found.has(c.id)); if (!c) return; const x0 = x, y0 = y, t0 = performance.now(); const fly = now => { const p = calm ? 1 : Math.min(1, (now - t0) / 650), k = 1 - (1 - p) ** 3; x = x0 + (c.x - x0) * k; y = y0 + (c.y - y0) * k; place(); p < 1 ? requestAnimationFrame(fly) : find(c); }; requestAnimationFrame(fly); };
  const ro = new ResizeObserver(place); ro.observe(svg); place();
}

/* ---------- risk dial ---------- */
{
  const names = [['Safety', 35], ['Surveillance', 55], ['Data rights', 45], ['Infrastructure', 30], ['Cyber reputation', 50], ['Corruption', 40]], tone = ['#6f8bff', '#ffc91f', '#ff8a33', '#f2513a'];
  const arc = (a, b, r) => { const p = t => [200 - Math.cos(t) * r, 208 - Math.sin(t) * r].map(n => n.toFixed(1)); return `M${p(a)}A${r} ${r} 0 0 1 ${p(b)}`; };
  for (let i = 0; i < 4; i++) $('#z' + i).setAttribute('d', arc(Math.PI * i / 4 + (i ? 0.02 : 0), Math.PI * (i + 1) / 4 - (i < 3 ? 0.02 : 0), 150));
  $('#faders').innerHTML = names.map(([n, v], i) => `<div class="fader"><i></i><span>${n}</span><b></b><input type="range" id="risk${i}" min="0" max="100" value="${v}" aria-label="${n} risk"></div>`).join('');
  const all = $$('.fader'); let was = '';
  function sum(first) {
    let total = 0, worst = 0;
    for (const f of all) { const v = +$('input', f).value; f.style.setProperty('--v', v / 100); f.style.setProperty('--c', tone[Math.min(3, Math.floor(v / 25.01))]); $('b', f).textContent = v; total += v; worst = Math.max(worst, v); }
    const s = Math.min(100, total / 6 * 0.7 + worst * 0.3), r = ['Low', 'Moderate', 'Severe', 'Critical'][Math.min(3, Math.floor(s / 25.01))];
    $('#needle').style.transform = `rotate(${(s / 100 * 180 - 90).toFixed(1)}deg)`; if (r !== was) { $('#rating').textContent = r; if (!first) tick(16); was = r; }
  }
  $('#faders').addEventListener('input', () => sum()); sum(true);
}

/* ---------- pictures ---------- */
const sets = {
  shots: [
    ['horror-1-menu', 'The main menu'], ['horror-2-opening', 'The start, before anything goes wrong'], ['horror-panel', 'The panel by the exit, with no fuses in it'],
    ['horror-4-manny', 'Manny stays still while the light is on her'], ['horror-3-fuse', 'Picking up the first fuse'], ['horror-locker', 'Hiding from Whisper in a locker'],
    ['horror-5-whisper', 'Whisper’s attack'], ['horror-exit', 'All three fuses in, with both of them at the door'], ['horror-8-escaped', 'The escape screen'],
    ['horror-9-died', 'The death screen'], ['horror-7-pause', 'The pause menu'], ['horror-6-settings', 'The settings menu'],
  ],
  geoshots: [['geosass-1-result', 'What it noticed in the photo, next to the map']],
};
{
  const view = $('#viewer'), reel = $('.reel'), cap = $('#cap'); let set = [], thumb = null;
  const now = () => Math.round(reel.scrollLeft / reel.clientWidth);
  const fig = ([f, t]) => `<figure><img src="images/${f}.webp" alt="${t}"></figure>`;
  const note = () => { const i = Math.max(0, Math.min(set.length - 1, now())); cap.textContent = set[i]?.[1] || ''; $('#prev').style.visibility = i ? '' : 'hidden'; $('#next').style.visibility = i < set.length - 1 ? '' : 'hidden'; };
  const morph = (a, b, fn) => { if (!document.startViewTransition || calm) return fn(); if (a) a.style.viewTransitionName = 'shot'; const t = document.startViewTransition(() => { if (a) a.style.viewTransitionName = ''; fn(); const el = b?.(); if (el) el.style.viewTransitionName = 'shot'; }); t.finished.finally(() => { const el = b?.(); if (el) el.style.viewTransitionName = ''; }); };
  function open(id, i, img) { set = sets[id]; thumb = id; tick(8); sound('whoosh'); morph(img, () => reel.children[i]?.firstChild, () => { reel.innerHTML = set.map(fig).join(''); view.showModal(); reel.scrollTo({ left: i * reel.clientWidth, behavior: 'instant' }); note(); }); }
  function shut() { const i = now(), back = $(`#${thumb}`).children[i]?.querySelector('img'); morph(reel.children[i]?.firstChild, () => back, () => { view.close(); back?.closest('button').scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' }); }); }
  const step = d => reel.scrollTo({ left: (now() + d) * reel.clientWidth, behavior: calm ? 'instant' : 'smooth' });
  reel.addEventListener('scroll', note, { passive: true });
  $('#shut').onclick = shut; $('#prev').onclick = () => step(-1); $('#next').onclick = () => step(1);
  view.addEventListener('cancel', e => { e.preventDefault(); shut(); });
  view.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); } if (e.key === 'ArrowRight') { e.preventDefault(); step(1); } });
  // pull a picture down to put it away
  let y0 = null; reel.addEventListener('touchstart', e => { y0 = e.touches.length === 1 ? e.touches[0].clientY : null; }, { passive: true });
  reel.addEventListener('touchend', e => { if (y0 !== null && e.changedTouches[0].clientY - y0 > 90) shut(); y0 = null; }, { passive: true });
  for (const id in sets) {
    const el = $('#' + id); el.innerHTML = sets[id].map(([f, t]) => `<button type="button"><img src="images/${f}.webp" alt="${t}" loading="lazy" ><span>${id === 'shots' ? t : ''}</span></button>`).join('');
    // a click after a drag is not a click
    let sx = 0, down = null; el.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') { down = e.clientX; sx = el.scrollLeft; } });
    addEventListener('pointermove', e => { if (down !== null && Math.abs(e.clientX - down) > 6) { el.style.scrollSnapType = 'none'; el.scrollLeft = sx - (e.clientX - down); el.dragged = true; } });
    addEventListener('pointerup', () => { if (down !== null) { down = null; el.style.scrollSnapType = ''; setTimeout(() => { el.dragged = false; }, 0); } });
    el.addEventListener('dragstart', e => e.preventDefault());
    el.addEventListener('click', e => { const b = e.target.closest('button'); if (!b || el.dragged) return; open(id, [...el.children].indexOf(b), $('img', b)); });
  }
}

/* ---------- walk in, then watch ---------- */
{
  const hall = $('#corridor'), hold = $('#walk'), title = $('.title', hold), watch = $('#watch'), pl = $('#player'), v = $('video', pl), bar = $('.controls input', pl), time = $('.time', pl);
  const pp = $('.pp', pl), vol = $('.vol', pl), fs = $('.fs', pl); let open = false, quiet = 0;
  const along = () => { const r = hall.getBoundingClientRect(); return Math.max(0, Math.min(1, -r.top / Math.max(1, r.height - innerHeight))); };
  lantern(hold, calm, () => Math.min(1, along() / .72), () => !$('#horror').style.clipPath.startsWith('inset'));
  const walk = () => { const p = along(); title.style.opacity = calm ? 1 : Math.max(0, Math.min(1, (.66 - p) / .14)); const on = calm || p > .7; if (on && !watch.classList.contains('on')) sound('pop'); watch.classList.toggle('on', on); };
  addEventListener('scroll', walk, { passive: true }); walk();

  const D = { play: 'M8 5l11 7-11 7z', pause: 'M7 5h4v14H7zM13 5h4v14h-4z', loud: 'M4 9.500v5h3.500L12 19V5L7.500 9.500zM14.500 8.200v7.600a4.300 4.300 0 000-7.600zM14.500 4.600v2.100a5.800 5.800 0 010 10.600v2.100a7.800 7.800 0 000-14.800z', mute: 'M4 9.500v5h3.500L12 19V5L7.500 9.500zM14.600 9.900l1.300-1.300 2.100 2.100 2.100-2.100 1.300 1.300-2.100 2.100 2.100 2.100-1.300 1.300-2.100-2.100-2.100 2.100-1.300-1.300 2.100-2.100z', full: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5' };
  const icon = (b, d, t) => { $('path', b).setAttribute('d', d); b.setAttribute('aria-label', t); };
  const mm = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const face = () => { icon(pp, v.paused ? D.play : D.pause, v.paused ? 'Play' : 'Pause'); icon(vol, v.muted ? D.mute : D.loud, v.muted ? 'Turn the sound back on' : 'Mute'); };
  const now = () => { const d = v.duration || 35.5; time.textContent = `${mm(v.currentTime)} / ${mm(d)}`; bar.value = v.currentTime / d * 1000; bar.style.setProperty('--at', v.currentTime / d * 100); };
  const stir = () => { pl.classList.remove('quiet'); clearTimeout(quiet); if (!v.paused) quiet = setTimeout(() => pl.classList.add('quiet'), 2400); };
  const flip = () => { v.paused ? v.play().catch(() => {}) : v.pause(); stir(); };
  icon(fs, D.full, 'Full screen'); face();
  const src = () => { if (!v.src) v.src = `video/horror-hospital${matchMedia('(max-width:760px)').matches ? '-small' : ''}.mp4`; };
  watch.onclick = () => { src(); v.muted = false; v.currentTime = 0; pl.hidden = false; void pl.offsetWidth; pl.classList.add('open'); open = true; dock.classList.add('away'); sound('lights'); tick(14); v.play().catch(() => face()); pp.focus({ preventScroll: true }); stir(); const top = hall.getBoundingClientRect(); if (top.bottom < innerHeight || top.top > 0) hold.scrollIntoView({ block: 'nearest' }); };
  const close = () => { if (!open) return; open = false; v.pause(); if (document.fullscreenElement) document.exitFullscreen(); pl.classList.remove('open'); dock.classList.remove('away'); $('span', watch).textContent = 'Watch it again'; setTimeout(() => { if (!open) pl.hidden = true; }, 620); };
  $('.shut', pl).onclick = () => { close(); watch.focus({ preventScroll: true }); }; pp.onclick = flip; v.onclick = e => { if (matchMedia('(hover:none)').matches && pl.classList.contains('quiet')) return stir(); flip(); };
  vol.onclick = () => { v.muted = !v.muted; stir(); };
  fs.onclick = () => { if (document.fullscreenElement) document.exitFullscreen(); else if (pl.requestFullscreen) pl.requestFullscreen(); else v.webkitEnterFullscreen?.(); };
  bar.addEventListener('input', () => { v.currentTime = bar.value / 1000 * (v.duration || 35.5); now(); stir(); });
  for (const n of ['play', 'pause', 'volumechange']) v.addEventListener(n, () => { face(); stir(); }); for (const n of ['timeupdate', 'loadedmetadata', 'seeked']) v.addEventListener(n, now); v.addEventListener('ended', () => setTimeout(close, 500));
  pl.addEventListener('pointermove', stir);
  pl.addEventListener('keydown', e => { const k = e.key.toLowerCase(); if (k === 'escape') return $('.shut', pl).click(); if (k === 'k' || (k === ' ' && e.target.tagName !== 'BUTTON')) { e.preventDefault(); flip(); } if (k === 'm') vol.click(); if (k === 'f') fs.click(); if (e.target !== bar && (k === 'arrowleft' || k === 'arrowright')) { e.preventDefault(); v.currentTime += k === 'arrowleft' ? -5 : 5; } });
  new IntersectionObserver(([e]) => { if (!e.isIntersecting) close(); else src(), v.preload = 'metadata'; }, { threshold: .45 }).observe(hold);
}

/* ---------- each smaller view arrives in its section's own way ---------- */
{
  const said = { flicker: 'flicker', ding: 'ding', land: 'land', notch: 'notch' };
  $$('.wins div').forEach((d, i) => d.style.setProperty('--n', i));
  const io = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); if (!calm) sound(said[e.target.dataset.in]); } }, { rootMargin: '0px 0px -7% 0px' });
  $$('.view').forEach(v => io.observe(v));
  new IntersectionObserver(([e], o) => { if (e.isIntersecting) { e.target.classList.add('on'); o.disconnect(); } }, { threshold: .55 }).observe($('#lines'));
}

/* ---------- say hello ---------- */
{
  const h = $('#hello'); h.innerHTML = [...h.textContent].map(c => `<span aria-hidden="true">${c === ' ' ? '&nbsp;' : c}</span>`).join(''); const s = $$('span', h);
  const pull = e => { if (calm) return; for (const c of s) { const r = c.getBoundingClientRect(), d = Math.abs(e.clientX - (r.left + r.width / 2)) / innerWidth; c.style.setProperty('--w', (125 - Math.min(1, d * 2.6) * 50).toFixed(0) + '%'); } };
  const rest = () => s.forEach(c => c.style.removeProperty('--w'));
  h.addEventListener('pointermove', pull); h.addEventListener('pointerdown', e => { tick(6); sound('pop'); pull(e); }); h.addEventListener('pointerleave', rest); h.addEventListener('pointercancel', rest);
  $('#copy').onclick = async e => { const b = e.currentTarget; try { await navigator.clipboard.writeText('manjotg722@gmail.com'); b.textContent = 'Copied'; } catch { getSelection().selectAllChildren($('.mail a')); b.textContent = 'Selected, now copy it'; } tick(12); setTimeout(() => { b.textContent = 'Copy my email'; }, 2200); };
}
