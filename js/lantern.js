// The corridor is 32 screenshots from the game. Scrolling walks her down it, and the light follows your pointer.
import { sharp } from './pace.js';
const N = 32, FX = 0.47, KEEP = 7;
export function lantern(el, calm, progress, awake) {
  const cv = el.querySelector('canvas'), gl = cv.getContext('webgl', { antialias: false, alpha: false }); if (!gl) return false;
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; }, pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, 'attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}'));
  gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, `precision highp float;varying vec2 v;uniform sampler2D t;uniform vec2 box,off,at;uniform float asp,power,time;
    float r(vec2 p){return fract(sin(dot(p,vec2(12.99,78.23)))*43758.55);}
    void main(){vec2 q=vec2(v.x,1.-v.y),u=q*box+off;vec3 c=texture2D(t,u).rgb;vec2 d=(q-at)*vec2(asp,1.);float l=length(d);
      float near=exp(-l*l*9.)*power,far=exp(-l*l*2.2)*power;
      vec3 lit=pow(c,vec3(.66))*vec3(1.42,1.24,.98);
      vec3 o=mix(c*vec3(.5,.56,.62),lit,clamp(near*.95+far*.28,0.,1.));
      o+=vec3(.055,.038,.016)*near;o+=(r(gl_FragCoord.xy+time)-.5)*.028;gl_FragColor=vec4(o,1.);}`));
  gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return false; gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const a = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  const U = Object.fromEntries(['box', 'off', 'at', 'asp', 'power', 'time'].map(n => [n, gl.getUniformLocation(pr, n)]));
  let bx = 1, by = 1, ox = 0, oy = 0, shown = -1, want = 0, x = .4, y = .3, tx = .4, ty = .3, held = false, seen = true, raf = 0, drawn = 0, stepped = 0, sized = false;

  // Pictures are unpacked away from the page and sent to the graphics card one per frame, a few ahead of where you are.
  const files = [], pics = [], tex = []; let going = 0;
  const file = i => files[i] ||= fetch(`walk/${String(i).padStart(2, '0')}.webp`).then(r => r.blob());
  const open = b => self.createImageBitmap ? createImageBitmap(b) : new Promise((ok, no) => { const m = new Image(); m.src = URL.createObjectURL(b); m.decode().then(() => ok(m), no); });
  function fetchOne(i) {
    if (i < 0 || i >= N || pics[i] || tex[i] || going > 3) return; going++; pics[i] = 'coming';
    file(i).then(open).then(m => { pics[i] = m; going--; start(); }, () => { pics[i] = null; files[i] = null; going--; });
  }
  function stock() {
    const way = Math.sign(want - shown) || 1; fetchOne(want); for (let k = 1; k < KEEP; k++) { fetchOne(want + way * k); if (k < 4) fetchOne(want - way * k); }
    for (let i = 0; i < N; i++) if (Math.abs(i - want) > KEEP + 1 && i !== shown) { if (tex[i]) { gl.deleteTexture(tex[i]); tex[i] = null; } if (pics[i] && pics[i] !== 'coming') { pics[i].close?.(); pics[i] = null; } }
    let best = -1; for (let i = 0; i < N; i++) if (pics[i] && pics[i] !== 'coming' && (best < 0 || Math.abs(i - want) < Math.abs(best - want))) best = i;
    if (best < 0) return false;
    tex[best] = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex[best]); for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, pics[best]); pics[best].close?.(); pics[best] = null; return true;
  }
  const next = () => { if (shown < 0) return tex[want] ? want : tex.findIndex(Boolean); const s = Math.sign(want - shown); for (let i = shown + s; s && i !== want + s; i += s) if (tex[i]) return i; return shown; }; // one picture at a time, like a flip book

  function fit() {
    const W = el.clientWidth, H = el.clientHeight, d = sharp(W, H, 2, 1.5e6); cv.width = Math.round(W * d); cv.height = Math.round(H * d); gl.viewport(0, 0, cv.width, cv.height);
    const ra = W / H, ri = 1910 / 925; bx = ra < ri ? ra / ri : 1; by = ra < ri ? 1 : ri / ra; ox = (1 - bx) * FX; oy = (1 - by) * .5; gl.uniform2f(U.box, bx, by); gl.uniform2f(U.off, ox, oy); gl.uniform1f(U.asp, ra); sized = true; drawn = 0;
  }
  const scroll = () => { const w = calm ? 0 : Math.round(progress() * (N - 1)); if (w !== want) { want = w; start(); } };
  function frame(t) {
    raf = 0; if (!seen) return; if (!awake()) { setTimeout(start, 200); return; } // still hidden under the first screen
    if (!sized) fit(); const more = stock(); let moved = false;
    if (t - stepped > 24) { const i = next(); if (i >= 0 && i !== shown) { shown = i; stepped = t; moved = true; } }
    if (!held) { tx = (.375 - ox) / bx + Math.sin(t / 1900) * .012; ty = (.31 - oy) / by + Math.sin(t / 1300) * .01; } // resting place: the lantern in her hand
    const quick = moved || held && Math.abs(tx - x) + Math.abs(ty - y) > .002;
    if (shown >= 0 && (quick || t - drawn > 30)) { // the flicker alone doesn't need every frame
      const k = 1 - Math.exp(-Math.min(80, t - drawn) / 115); drawn = t; x += (tx - x) * k; y += (ty - y) * k;
      const f = calm ? 1 : .93 + .05 * Math.sin(t / 97) * Math.sin(t / 61) + .02 * Math.sin(t / 23);
      gl.bindTexture(gl.TEXTURE_2D, tex[shown]); gl.uniform2f(U.at, x, y); gl.uniform1f(U.power, f); gl.uniform1f(U.time, calm ? 0 : (t % 1000) / 1000); gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (!el.classList.contains('on')) el.classList.add('on');
    }
    if (!calm || held || more || shown !== want) start();
  }
  function start() { if (!raf && seen) raf = requestAnimationFrame(frame); }
  const move = e => { tx = e.offsetX / cv.clientWidth; ty = e.offsetY / cv.clientHeight; held = true; start(); };
  cv.addEventListener('pointermove', move); cv.addEventListener('pointerdown', move); cv.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') held = false; });
  addEventListener('scroll', scroll, { passive: true }); new ResizeObserver(() => { sized = false; start(); }).observe(el);
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; start(); }).observe(el);
  cv.addEventListener('webglcontextlost', () => { seen = false; el.classList.remove('on'); });
  const early = () => { if (!calm) for (let i = 0; i < N; i++) file(i).catch(() => { files[i] = null; }); }; // small files, fetched while the first screen is up
  setTimeout(() => (self.requestIdleCallback || setTimeout)(early), 2500); scroll(); start(); return true;
}
