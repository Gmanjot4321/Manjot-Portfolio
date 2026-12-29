import { sharp } from './pace.js';
// One real day of buses. Each trip is a list of places along its road, one every 10 minutes, and the drawing slides between them.
const bytes = (s, T) => new T(Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer);
const VIEW = [-123.292, -122.545, 48.997, 49.402];            // west, east, south, north
const SPEED = 7;                                               // minutes of the day per second
const COLOUR = ['#ffc91f', '#ffffff', '#ff7657'];

export function busMap({ box, canvas, tip, calm, onTime }) {
  // the roads sit on their own canvas underneath and are drawn once; all the dots go to the graphics card in one go
  const base = document.createElement('canvas'); base.setAttribute('aria-hidden', 'true'); canvas.before(base);
  const gl = canvas.getContext('webgl', { antialias: false }), g = gl ? null : canvas.getContext('2d'); let U, spots = new Float32Array(4 * 1400);
  function ready() {
    const p = gl.createProgram(), add = (t, src) => { const o = gl.createShader(t); gl.shaderSource(o, src); gl.compileShader(o); gl.attachShader(p, o); };
    add(gl.VERTEX_SHADER, 'attribute vec4 a;uniform vec3 box;varying vec3 v;void main(){v=vec3(a.zw,box.z);gl_Position=vec4(a.x/box.x*2.-1.,1.-a.y/box.y*2.,0.,1.);gl_PointSize=a.w*2.*box.z+2.;}');
    add(gl.FRAGMENT_SHADER, 'precision mediump float;uniform vec3 c[4];varying vec3 v;void main(){float r=v.y*v.z,d=length(gl_PointCoord-.5)*(r*2.+2.),k=clamp(r-d+.5,0.,1.);vec3 o=v.x<.5?c[0]:v.x<1.5?c[1]:v.x<2.5?c[2]:c[3];gl_FragColor=vec4(o*k,k);}');
    gl.linkProgram(p); gl.useProgram(p); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); const at = gl.getAttribLocation(p, 'a'); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 4, gl.FLOAT, false, 0, 0);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); U = gl.getUniformLocation(p, 'box');
    gl.uniform3fv(gl.getUniformLocation(p, 'c'), [...COLOUR, '#1b0f0c'].flatMap(h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255)));
  }
  if (gl) { ready(); canvas.addEventListener('webglcontextlost', e => e.preventDefault()); canvas.addEventListener('webglcontextrestored', () => { ready(); size(); draw(); }); }
  function paint(m) { // spots holds x, y, colour and radius for every dot
    if (gl) { gl.viewport(0, 0, canvas.width, canvas.height); gl.uniform3f(U, W, H, dpr); gl.clear(gl.COLOR_BUFFER_BIT); gl.bufferData(gl.ARRAY_BUFFER, spots.subarray(0, m * 4), gl.DYNAMIC_DRAW); gl.drawArrays(gl.POINTS, 0, m); return; }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H); for (let q = 0; q < m; q++) { const o = q * 4; g.fillStyle = COLOUR[spots[o + 2]] || '#1b0f0c'; g.beginPath(); g.arc(spots[o], spots[o + 1], spots[o + 3], 0, 7); g.fill(); }
  }
  let roads, day, W = 0, H = 0, dpr = 1, t = 420, playing = false, seen = false, raf = 0, prev = 0, picked = -1, hover = -1, live = [], n = 0, lastPoll = -1, R = 2, later = 0;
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
  let PX = 0, PY = 0;
  function place(line, f) {
    const F = line.f; let a = 0, b = F.length - 1;
    while (a < b - 1) { const c = (a + b) >> 1; if (F[c] <= f) a = c; else b = c; }
    const k = F[b] > F[a] ? Math.max(0, Math.min(1, (f - F[a]) / (F[b] - F[a]))) : 0;
    PX = (line.x[a] + (line.x[b] - line.x[a]) * k) * W; PY = (line.y[a] + (line.y[b] - line.y[a]) * k) * H;
  }
  const kind = late => late <= -1 ? 0 : late >= 1 ? 2 : 1;
  function draw() {
    later = 0; if (!day || !W) return;
    const k = poll(), u = day.min[k + 1] ? Math.min(1, Math.max(0, (t - day.min[k]) / (day.min[k + 1] - day.min[k]))) : 0;
    n = 0;
    for (const i of day.out[k]) {
      const j = k - day.start[i], a = day.first[i] + j, b = j + 1 < day.count[i] ? a + 1 : a, p = live[n] ||= { x: 0, y: 0, i: 0, late: 0 };
      place(roads.lines[day.line[i]], (day.dist[a] + (day.dist[b] - day.dist[a]) * u) / 4095); p.x = PX; p.y = PY; p.i = i; p.late = (day.delay[a] + (day.delay[b] - day.delay[a]) * u) / 6; n++;
    }
    if (spots.length < (n + 2) * 4) spots = new Float32Array((n + 200) * 4); let o = 0; const put = (x, y, c, r) => { spots[o++] = x; spots[o++] = y; spots[o++] = c; spots[o++] = r; };
    for (const c of [1, 0, 2]) for (let q = 0; q < n; q++) { const p = live[q]; if (kind(p.late) === c) put(p.x, p.y, c, R); }
    const id = picked >= 0 ? picked : hover; let one = null; if (id >= 0) for (let q = 0; q < n; q++) if (live[q].i === id) one = live[q];
    if (one) {
      const { x, y, i, late } = one, m = Math.round(Math.abs(late)), right = x > W * .62, name = roads.lines[day.line[i]].route, how = Math.abs(late) < 1 ? 'on time' : `${m} min ${late < 0 ? 'early' : 'late'}`;
      put(x, y, 3, R * 2.4 + 1.3); put(x, y, kind(late), R * 2.4 - 1.2);
      if (tip.dataset.says !== name + how) { tip.dataset.says = name + how; const b = document.createElement('b'); b.textContent = name; tip.replaceChildren(b, how); } tip.hidden = false;
      tip.style.transform = `translate(${right ? x - 14 : x + 14}px,${y}px) translate(${right ? '-100%' : '0'},-50%)`;
    } else { if (!tip.hidden) tip.hidden = true; if (picked >= 0) picked = -1; }
    paint(o / 4);
    if (k !== lastPoll) { lastPoll = k; const all = day.n[k] || 1; onTime({ t, out: day.n[k], early: Math.round(day.early[k] / all * 100), late: Math.round(day.late[k] / all * 100) }); } else onTime({ t });
  }
  const soon = () => { later ||= requestAnimationFrame(draw); };
  function size() {
    W = box.clientWidth; H = box.clientHeight; if (!W) return; dpr = sharp(W, H, 2, 2.4e6);
    for (const c of [canvas, base]) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
    R = Math.max(1.9, Math.min(3.4, W / 270));
    if (!roads?.lines) return;
    const b = base.getContext('2d'); b.scale(dpr, dpr); b.lineWidth = Math.max(1, W / 620); b.lineJoin = 'round'; b.strokeStyle = '#4766dc'; b.beginPath();
    for (const { x, y } of roads.lines) { b.moveTo(x[0] * W, y[0] * H); for (let i = 1; i < x.length; i++) b.lineTo(x[i] * W, y[i] * H); }
    b.stroke();
  }
  const set = (v, now) => { t = Math.max(day.min[0], Math.min(day.min.at(-1), v)); now ? draw() : soon(); };
  function loop(now) {
    raf = 0; if (!playing || !seen || document.hidden) return;
    raf = requestAnimationFrame(loop); if (prev && now - prev < 30) return; // buses move less than a pixel per frame, so 30 a second looks the same
    const dt = Math.min(.1, prev ? (now - prev) / 1000 : 0); prev = now;
    if (day) { const end = day.min.at(-1); set(t >= end ? day.min[0] : t + dt * SPEED, true); }
  }
  const go = () => { if (!raf) { prev = 0; raf = requestAnimationFrame(loop); } };
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) go(); }, { threshold: .15 }).observe(box);
  document.addEventListener('visibilitychange', go);
  new ResizeObserver(() => { if (box.clientWidth !== W) { size(); draw(); } }).observe(box);

  const near = e => { const r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; let best = e.pointerType === 'mouse' ? 14 : 26, id = -1; for (let q = 0; q < n; q++) { const p = live[q], d = Math.hypot(p.x - x, p.y - y); if (d < best) { best = d; id = p.i; } } return id; };
  canvas.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; hover = near(e); canvas.style.cursor = hover >= 0 ? 'pointer' : ''; if (!playing) soon(); });
  canvas.addEventListener('pointerleave', () => { hover = -1; if (!playing) soon(); });
  return {
    show, get time() { return t; }, set: v => day && set(v), get playing() { return playing; },
    play(v) { playing = v && !calm; if (playing) go(); },
    pick(e) { picked = near(e); draw(); return picked >= 0; },
  };
}
