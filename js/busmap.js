// One real day of buses. Each trip is a list of places along its road, one every 10 minutes, and the drawing slides between them.
const bytes = (s, T) => new T(Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer);
const VIEW = [-123.292, -122.545, 48.997, 49.402];            // west, east, south, north
const RATIO = (VIEW[1] - VIEW[0]) * Math.cos(49.2 * Math.PI / 180) / (VIEW[3] - VIEW[2]);
const SPEED = 7;                                               // minutes of the day per second
const COLOUR = ['#ffc91f', '#ffffff', '#ff7657'];

export function busMap({ box, canvas, tip, calm, onTime }) {
  const g = canvas.getContext('2d'), base = document.createElement('canvas');
  let roads, day, W = 0, H = 0, dpr = 1, t = 420, playing = false, seen = false, raf = 0, prev = 0, picked = -1, hover = -1, live = [], lastPoll = -1;
  const cache = {};

  function readRoads(d) {
    const size = bytes(d.size, Uint16Array), p = bytes(d.pts, Uint16Array), [w, e, s, n] = d.box, lines = [];
    let at = 0;
    for (let i = 0; i < size.length; i++) {
      const k = size[i], x = new Float32Array(k), y = new Float32Array(k), f = new Float32Array(k);
      for (let j = 0; j < k; j++, at += 3) {
        x[j] = (w + p[at] / 65535 * (e - w) - VIEW[0]) / (VIEW[1] - VIEW[0]);
        y[j] = 1 - (s + p[at + 1] / 65535 * (n - s) - VIEW[2]) / (VIEW[3] - VIEW[2]);
        f[j] = p[at + 2] / 65535;
      }
      lines.push({ x, y, f, route: d.routes[d.lineRoute[i]] });
    }
    return { lines, days: Object.fromEntries(d.days.map(q => [q.key, q])) };
  }
  function readDay(d, info) {
    const line = bytes(d.line, Uint16Array), start = bytes(d.start, Uint8Array), count = bytes(d.count, Uint8Array), dist = bytes(d.dist, Uint16Array), delay = bytes(d.delay, Int8Array);
    const first = new Uint32Array(line.length), out = info.min.map(() => []);
    for (let i = 0, a = 0; i < line.length; i++) { first[i] = a; for (let k = 0; k < count[i]; k++) out[start[i] + k]?.push(i); a += count[i]; }
    return { ...info, line, start, count, dist, delay, first, out };
  }
  const get = url => fetch(url).then(r => { if (!r.ok) throw new Error(url); return r.json(); });
  async function show(key) {
    roads ||= get('data/roads.json').then(readRoads);
    const r = await roads; day = cache[key] ||= readDay(await get(`data/day-${key}.json`), r.days[key]);
    roads = r; picked = hover = -1; lastPoll = -1; size(); set(t);
  }

  const poll = () => { const m = day.min; let a = 0, b = m.length - 1; while (a < b) { const c = (a + b + 1) >> 1; if (m[c] <= t) a = c; else b = c - 1; } return a; };
  function place(line, f) {
    const F = line.f; let a = 0, b = F.length - 1;
    while (a < b - 1) { const c = (a + b) >> 1; if (F[c] <= f) a = c; else b = c; }
    const k = F[b] > F[a] ? Math.max(0, Math.min(1, (f - F[a]) / (F[b] - F[a]))) : 0;
    return [(line.x[a] + (line.x[b] - line.x[a]) * k) * W, (line.y[a] + (line.y[b] - line.y[a]) * k) * H];
  }
  function draw() {
    if (!day || !W) return;
    const k = poll(), u = day.min[k + 1] ? Math.min(1, Math.max(0, (t - day.min[k]) / (day.min[k + 1] - day.min[k]))) : 0, r = Math.max(1.9, Math.min(3.4, W / 270));
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, canvas.width, canvas.height); g.drawImage(base, 0, 0); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    live = []; const heap = [[], [], []];
    for (const i of day.out[k]) {
      const j = k - day.start[i], a = day.first[i] + j, b = j + 1 < day.count[i] ? a + 1 : a;
      const f = (day.dist[a] + (day.dist[b] - day.dist[a]) * u) / 4095, late = day.delay[a] / 6 + (day.delay[b] - day.delay[a]) / 6 * u, p = place(roads.lines[day.line[i]], f);
      p.push(i, late); live.push(p); heap[late <= -1 ? 0 : late >= 1 ? 2 : 1].push(p);
    }
    for (const c of [1, 0, 2]) { g.fillStyle = COLOUR[c]; g.beginPath(); for (const [x, y] of heap[c]) { g.moveTo(x + r, y); g.arc(x, y, r, 0, 7); } g.fill(); }
    const id = picked >= 0 ? picked : hover, one = id >= 0 && live.find(p => p[2] === id);
    if (one) {
      const [x, y, i, late] = one, m = Math.round(Math.abs(late)), right = x > W * .62;
      g.fillStyle = COLOUR[late <= -1 ? 0 : late >= 1 ? 2 : 1]; g.beginPath(); g.arc(x, y, r * 2.4, 0, 7); g.fill(); g.lineWidth = 2.5; g.strokeStyle = '#1b0f0c'; g.stroke();
      tip.hidden = false; tip.innerHTML = ''; const b = document.createElement('b'); b.textContent = roads.lines[day.line[i]].route; tip.append(b, Math.abs(late) < 1 ? 'on time' : `${m} min ${late < 0 ? 'early' : 'late'}`);
      tip.style.transform = `translate(${right ? x - 14 : x + 14}px,${y}px) translate(${right ? '-100%' : '0'},-50%)`;
    } else { tip.hidden = true; if (picked >= 0) picked = -1; }
    if (k !== lastPoll) { lastPoll = k; const n = day.n[k] || 1; onTime({ t, out: day.n[k], early: Math.round(day.early[k] / n * 100), late: Math.round(day.late[k] / n * 100) }); } else onTime({ t });
  }
  function size() {
    W = box.clientWidth; H = Math.round(W / RATIO); if (!W) return; canvas.style.height = H + 'px'; dpr = Math.min(2, devicePixelRatio || 1);
    for (const c of [canvas, base]) { c.width = W * dpr; c.height = H * dpr; }
    if (!roads?.lines) return;
    const b = base.getContext('2d'); b.scale(dpr, dpr); b.lineWidth = Math.max(1, W / 620); b.lineJoin = 'round'; b.strokeStyle = '#4766dc'; b.beginPath();
    for (const { x, y } of roads.lines) { b.moveTo(x[0] * W, y[0] * H); for (let i = 1; i < x.length; i++) b.lineTo(x[i] * W, y[i] * H); }
    b.stroke();
  }
  const set = v => { t = Math.max(day.min[0], Math.min(day.min.at(-1), v)); draw(); };
  function loop(now) {
    raf = 0; if (!playing || !seen || document.hidden) return;
    const dt = Math.min(.1, prev ? (now - prev) / 1000 : 0); prev = now;
    if (day) { const end = day.min.at(-1); set(t >= end ? day.min[0] : t + dt * SPEED); }
    raf = requestAnimationFrame(loop);
  }
  const go = () => { if (!raf) { prev = 0; raf = requestAnimationFrame(loop); } };
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) go(); }, { threshold: .15 }).observe(box);
  document.addEventListener('visibilitychange', go);
  new ResizeObserver(() => { if (box.clientWidth !== W) { size(); draw(); } }).observe(box);

  const near = e => { const r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; let best = e.pointerType === 'mouse' ? 14 : 26, id = -1; for (const p of live) { const d = Math.hypot(p[0] - x, p[1] - y); if (d < best) { best = d; id = p[2]; } } return id; };
  canvas.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; hover = near(e); canvas.style.cursor = hover >= 0 ? 'pointer' : ''; if (!playing) draw(); });
  canvas.addEventListener('pointerleave', () => { hover = -1; if (!playing) draw(); });
  return {
    show, get time() { return t; }, set: v => day && set(v), get playing() { return playing; },
    play(v) { playing = v && !calm; if (playing) go(); },
    pick(e) { picked = near(e); draw(); return picked >= 0; },
  };
}
