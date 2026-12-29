// The corridor is 32 screenshots from the game. Scrolling walks her down it, and the light follows your pointer.
const N = 32, FX = 0.47;
export function lantern(el, calm, progress, awake) {
  const cv = el.querySelector('canvas'), gl = cv.getContext('webgl', { antialias: false, alpha: false }); if (!gl) return false;
  const imgs = [];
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
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); for (const [k, x] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, x);
  const U = Object.fromEntries(['box', 'off', 'at', 'asp', 'power', 'time'].map(n => [n, gl.getUniformLocation(pr, n)]));
  let bx = 1, by = 1, ox = 0, oy = 0, shown = -1, want = 0, x = .4, y = .3, tx = .4, ty = .3, held = false, seen = true, raf = 0;
  const load = i => imgs[i] ||= (() => { const m = new Image(); m.src = `walk/${String(i).padStart(2, '0')}.webp`; m.decode().then(() => { m.ok = true; if (i === 0) { fit(); start(); } }).catch(() => {}); return m; })();
  function fit() {
    const d = Math.min(devicePixelRatio, 2), W = el.clientWidth, H = el.clientHeight; cv.width = Math.min(W * d, 1900); cv.height = cv.width * H / W; gl.viewport(0, 0, cv.width, cv.height);
    const ra = W / H, ri = 1910 / 925; bx = ra < ri ? ra / ri : 1; by = ra < ri ? 1 : ri / ra; ox = (1 - bx) * FX; oy = (1 - by) * .5; gl.uniform2f(U.box, bx, by); gl.uniform2f(U.off, ox, oy); gl.uniform1f(U.asp, ra); shown = -1;
  }
  const scroll = () => { want = calm ? 0 : Math.round(progress() * (N - 1)); start(); };
  function frame(t) {
    raf = 0; if (!seen) return; if (!awake()) { setTimeout(start, 200); return; } // still hidden under the first screen
    let i = shown < 0 ? want : shown + Math.sign(want - shown); while (i > 0 && !imgs[i]?.ok) i--; // step one picture at a time, like a flip book
    if (imgs[i]?.ok && i !== shown && (frame.at === undefined || t - frame.at > 24 || shown < 0)) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, imgs[i]); shown = i; frame.at = t; if (!el.classList.contains('on')) { el.classList.add('on'); for (let k = 1; k < N; k++) load(k); } }
    if (!held) { tx = (.375 - ox) / bx + Math.sin(t / 1900) * .012; ty = (.31 - oy) / by + Math.sin(t / 1300) * .01; } // resting place: the lantern in her hand
    x += (tx - x) * .13; y += (ty - y) * .13;
    const f = calm ? 1 : .93 + .05 * Math.sin(t / 97) * Math.sin(t / 61) + .02 * Math.sin(t / 23);
    gl.uniform2f(U.at, x, y); gl.uniform1f(U.power, f); gl.uniform1f(U.time, calm ? 0 : (t % 1000) / 1000); gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (!calm || held || shown !== want) start();
  }
  function start() { if (!raf && seen) raf = requestAnimationFrame(frame); }
  const move = e => { const r = cv.getBoundingClientRect(); tx = (e.clientX - r.left) / r.width; ty = (e.clientY - r.top) / r.height; held = true; start(); };
  cv.addEventListener('pointermove', move); cv.addEventListener('pointerdown', move); cv.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') held = false; });
  addEventListener('scroll', scroll, { passive: true }); new ResizeObserver(() => { if (imgs[0]?.ok) { fit(); start(); } }).observe(el);
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; start(); }).observe(el);
  cv.addEventListener('webglcontextlost', () => el.classList.remove('on'));
  load(0); scroll(); return true;
}
