// A small version of Horror Hospital. Manny only moves while your light is off her.
import * as THREE from 'three';
import { tick, knock } from './feel.js';
import { pace, sharp, breath } from './pace.js';

const FAR = -15, NEAR = -1.7, START = 15, ADD = 6, HOLD = 1.5, CONE = 0.3;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Everything that never moves is joined into a few big shapes, so the graphics card gets a short list instead of a long one.
function bake(root, skip) {
  const sets = new Map(); root.updateMatrixWorld(true);
  root.traverse(o => { if (!o.isMesh || skip.has(o)) return; const k = o.material.uuid + o.castShadow; (sets.get(k) || sets.set(k, []).get(k)).push(o); });
  for (const list of sets.values()) {
    if (list.length < 2) continue; const pos = [], nor = [], uv = [], idx = []; let base = 0;
    for (const o of list) {
      const g = o.geometry.clone().applyMatrix4(o.matrixWorld), n = g.attributes.position.count, i = g.index.array;
      pos.push(g.attributes.position.array); nor.push(g.attributes.normal.array); uv.push(g.attributes.uv.array); idx.push(i, base); base += n; o.removeFromParent();
    }
    const join = (parts, T) => { const out = new T(parts.reduce((s, a) => s + a.length, 0)); let at = 0; for (const a of parts) { out.set(a, at); at += a.length; } return out; };
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(join(pos, Float32Array), 3)); g.setAttribute('normal', new THREE.BufferAttribute(join(nor, Float32Array), 3)); g.setAttribute('uv', new THREE.BufferAttribute(join(uv, Float32Array), 2));
    const all = []; for (let k = 0; k < idx.length; k += 2) all.push(Uint32Array.from(idx[k], v => v + idx[k + 1])); g.setIndex(new THREE.BufferAttribute(join(all, Uint32Array), 1));
    const m = new THREE.Mesh(g, list[0].material); m.castShadow = list[0].castShadow; m.receiveShadow = true; root.add(m);
  }
}

export async function hospital(canvas, ui) {
  const R = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.shadowMap.autoUpdate = false;
  R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.25;
  const S = new THREE.Scene(); S.background = new THREE.Color('#070505'); S.fog = new THREE.FogExp2('#0a0706', 0.062);
  const cam = new THREE.PerspectiveCamera(60, 1, 0.1, 60); cam.position.set(0, 1.58, 0.6);

  /* textures drawn on the spot */
  const rnd = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(41);
  const tex = (w, h, draw, rx, ry) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
  };
  const grime = (c, w, h, n, dark) => {
    for (let i = 0; i < n; i++) {
      const x = rnd() * w, y = rnd() * h, r = 4 + rnd() * rnd() * 90, g = c.createRadialGradient(x, y, 0, x, y, r), a = rnd() * 0.16;
      g.addColorStop(0, rnd() < dark ? `rgba(14,8,5,${a})` : `rgba(236,224,204,${a * 0.6})`); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
    }
  };
  const wallT = tex(1024, 1024, (c, w, h) => {
    c.fillStyle = '#a9a196'; c.fillRect(0, 0, w, h); c.fillStyle = '#4f6e73'; c.fillRect(0, h * 0.6, w, h * 0.4);
    c.fillStyle = '#33201a'; c.fillRect(0, h * 0.545, w, h * 0.062); c.fillStyle = '#241612'; c.fillRect(0, h * 0.965, w, h * 0.035);
    grime(c, w, h, 520, 0.72);
    c.strokeStyle = 'rgba(20,12,8,.55)'; for (let i = 0; i < 9; i++) { let x = rnd() * w, y = rnd() * h * 0.5; c.lineWidth = 0.6 + rnd() * 1.6; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 9; k++) c.lineTo(x += (rnd() - 0.5) * 46, y += rnd() * 34); c.stroke(); }
    for (let i = 0; i < 12; i++) { const x = rnd() * w, l = 60 + rnd() * 300, g = c.createLinearGradient(0, 0, 0, l); g.addColorStop(0, 'rgba(40,20,8,.34)'); g.addColorStop(1, 'rgba(40,20,8,0)'); c.fillStyle = g; c.fillRect(x, 0, 3 + rnd() * 22, l); }
  }, 6, 1);
  await breath();
  const floorT = tex(512, 512, (c, w, h) => {
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const v = 96 + rnd() * 26; c.fillStyle = `rgb(${v},${v * 0.95},${v * 0.88})`; c.fillRect(x * 128, y * 128, 128, 128); }
    c.strokeStyle = '#2a2320'; c.lineWidth = 4; for (let i = 0; i <= 4; i++) { c.strokeRect(i * 128, -4, 0, h + 8); c.strokeRect(-4, i * 128, w + 8, 0); }
    grime(c, w, h, 260, 0.85);
  }, 2, 12);
  await breath();
  const st = (o) => new THREE.MeshStandardMaterial(o);
  const put = (g, m, x, y, z, rx = 0, ry = 0, rz = 0, par = S) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = o.receiveShadow = true; par.add(o); return o; };
  const L = 26, Wd = 4.4, Ht = 3.1, wm = st({ map: wallT, roughness: 0.82 });
  put(new THREE.PlaneGeometry(Wd, L), st({ map: floorT, roughness: 0.46 }), 0, 0, -L / 2 + 2, -Math.PI / 2);
  put(new THREE.PlaneGeometry(Wd, L), st({ color: '#4d4742', roughness: 0.95 }), 0, Ht, -L / 2 + 2, Math.PI / 2);
  put(new THREE.PlaneGeometry(L, Ht), wm, -Wd / 2, Ht / 2, -L / 2 + 2, 0, Math.PI / 2); put(new THREE.PlaneGeometry(L, Ht), wm, Wd / 2, Ht / 2, -L / 2 + 2, 0, -Math.PI / 2);
  const steel = st({ color: '#767b7c', roughness: 0.38, metalness: 0.6 }), dark = st({ color: '#241d1a', roughness: 0.7 }), door = st({ color: '#6e5a48', roughness: 0.6 }), sheet = st({ color: '#b9b2a4', roughness: 0.9 }), teal = st({ color: '#3f6d78', roughness: 0.55 });
  const B = (w, h, d) => new THREE.BoxGeometry(w, h, d), C = (a, b, h, s = 14) => new THREE.CylinderGeometry(a, b, h, s);
  // end wall with the exit doors
  put(B(Wd, Ht, 0.2), st({ color: '#5b554d', roughness: 0.9 }), 0, Ht / 2, -22);
  for (const x of [-0.62, 0.62]) { put(B(1.16, 2.2, 0.12), dark, x, 1.1, -21.86); put(B(0.96, 1.9, 0.14), st({ color: '#11161a', roughness: 0.15 }), x, 1.12, -21.85); }
  const exit = tex(256, 96, (c, w, h) => { c.fillStyle = '#2a0406'; c.fillRect(0, 0, w, h); c.fillStyle = '#ff3340'; c.font = '800 72px "Mona Sans",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('EXIT', w / 2, h / 2 + 5); }, 1, 1);
  put(new THREE.PlaneGeometry(1.0, 0.38), new THREE.MeshBasicMaterial({ map: exit, fog: false }), 0, 2.56, -21.7).castShadow = false;
  const redL = new THREE.PointLight('#ff2a35', 9, 9, 1.6); redL.position.set(0, 2.3, -20.6); S.add(redL);
  // doors, pipes, ceiling lights
  for (const [x, z] of [[-1, -4.4], [1, -7.2], [-1, -11.4], [1, -14.2], [-1, -17.6]]) { put(B(0.1, 2.3, 1.24), dark, x * (Wd / 2 - 0.02), 1.15, z); put(B(0.1, 2.14, 1.04), door, x * (Wd / 2 - 0.05), 1.07, z); put(B(0.12, 0.5, 0.36), st({ color: '#1a2226', roughness: 0.2 }), x * (Wd / 2 - 0.05), 1.55, z); put(new THREE.SphereGeometry(0.05), steel, x * (Wd / 2 - 0.13), 1.0, z + 0.4); }
  for (const x of [-1.9, -1.72]) put(C(0.05, 0.05, L), steel, x, Ht - 0.16, -L / 2 + 2, Math.PI / 2);
  const tube = [];
  for (const z of [-3, -8, -13, -18]) { put(B(1.3, 0.08, 0.26), steel, 0.3, Ht - 0.2, z); const t = put(B(1.18, 0.05, 0.12), new THREE.MeshBasicMaterial({ color: '#0f1113' }), 0.3, Ht - 0.26, z); t.castShadow = false; tube.push(t); }
  const cold = new THREE.PointLight('#a9cfe0', 0, 9, 1.7); cold.position.set(0.3, 2.6, -13); S.add(cold);
  // trolley, chairs, bin, papers
  const gur = new THREE.Group(); gur.position.set(1.42, 0, -9.6); gur.rotation.y = 0.1; S.add(gur);
  put(B(0.72, 0.12, 1.9), sheet, 0, 0.78, 0, 0, 0, 0, gur); put(B(0.76, 0.05, 1.96), steel, 0, 0.68, 0, 0, 0, 0, gur); put(B(0.6, 0.12, 0.4), sheet, 0, 0.88, -0.7, 0.12, 0, 0, gur); put(B(0.78, 0.5, 0.9), sheet, 0.02, 0.56, 0.35, 0, 0, 0, gur);
  for (const x of [-0.32, 0.32]) for (const z of [-0.85, 0.85]) { put(C(0.022, 0.022, 0.62), steel, x, 0.36, z, 0, 0, 0, gur); put(C(0.07, 0.07, 0.04), dark, x, 0.07, z, 0, 0, Math.PI / 2, gur); }
  for (let i = 0; i < 3; i++) { const g = new THREE.Group(); g.position.set(-1.78, 0, -6.6 - i * 0.62); g.rotation.y = Math.PI / 2; S.add(g); put(B(0.54, 0.05, 0.48), teal, 0, 0.46, 0, 0, 0, 0, g); put(B(0.54, 0.56, 0.05), teal, 0, 0.78, -0.25, -0.16, 0, 0, g); put(C(0.02, 0.02, 0.46), steel, -0.22, 0.23, 0.16, 0, 0, 0, g); put(C(0.02, 0.02, 0.46), steel, 0.22, 0.23, 0.16, 0, 0, 0, g); }
  put(C(0.24, 0.2, 0.62, 20), dark, 1.85, 0.31, -4.9); put(B(0.9, 0.62, 0.03), st({ color: '#8f877a', roughness: 0.9 }), -2.17, 1.95, -8.2, 0, Math.PI / 2);
  for (let i = 0; i < 16; i++) put(new THREE.PlaneGeometry(0.21, 0.29), sheet, (rnd() - 0.5) * 3.4, 0.006 + i * 0.0006, -2.6 - rnd() * 16, -Math.PI / 2, 0, rnd() * 6).castShadow = false;

  bake(S, new Set(tube)); await breath();

  /* Manny: an old wooden mannequin */
  const wood = st({ map: tex(256, 256, (c, w, h) => { c.fillStyle = '#80583a'; c.fillRect(0, 0, w, h); for (let i = 0; i < 90; i++) { c.strokeStyle = `rgba(${rnd() < 0.5 ? '58,32,14' : '214,170,118'},${0.05 + rnd() * 0.2})`; c.lineWidth = 0.5 + rnd() * 2.5; const x = rnd() * w; c.beginPath(); c.moveTo(x, 0); c.bezierCurveTo(x + 14, 90, x - 14, 170, x + 5, h); c.stroke(); } grime(c, w, h, 260, 0.94); }, 1, 1), roughness: 0.62 });
  const seam = st({ color: '#3d2716', roughness: 0.7 }), eye = new THREE.MeshBasicMaterial({ color: '#ffdf9a' }), wig = st({ color: '#1a0f0b', roughness: 1 });
  const manny = new THREE.Group(); S.add(manny);
  const lathe = p => new THREE.LatheGeometry(p.map(a => new THREE.Vector2(a[0], a[1])), 22);
  const J = (par, x, y, z, r) => { const g = new THREE.Group(); g.position.set(x, y, z); par.add(g); if (r) put(new THREE.SphereGeometry(r, 16, 12), seam, 0, 0, 0, 0, 0, 0, g); return g; };
  const limb = (par, a, b, len) => put(lathe([[0, 0], [a * 0.7, -0.02], [a, -len * 0.25], [b, -len * 0.85], [b * 0.72, -len + 0.01], [0, -len]]), wood, 0, 0, 0, 0, 0, 0, par);
  const hips = J(manny, 0, 0.93, 0), ph = put(new THREE.SphereGeometry(0.155, 20, 14), wood, 0, 0, 0, 0, 0, 0, hips); ph.scale.set(1.08, 0.72, 0.8);
  const chest = J(hips, 0, 0.12, 0, 0.08), ct = put(lathe([[0, 0], [0.1, 0.02], [0.13, 0.12], [0.185, 0.3], [0.19, 0.4], [0.13, 0.48], [0.05, 0.5], [0, 0.5]]), wood, 0, 0, 0, 0, 0, 0, chest); ct.scale.z = 0.66;
  const neck = J(chest, 0, 0.5, 0, 0.045); put(C(0.04, 0.05, 0.12), wood, 0, 0.05, 0, 0, 0, 0, neck);
  const head = J(neck, 0, 0.2, 0.01), hh = put(new THREE.SphereGeometry(0.115, 28, 20), wood, 0, 0, 0, 0, 0, 0, head); hh.scale.set(0.86, 1.2, 0.98);
  const wg = put(new THREE.SphereGeometry(0.128, 24, 16, 0, 6.3, 0, 1.75), wig, 0, 0.018, -0.022, -0.35, 0, 0, head); wg.scale.set(0.95, 1.15, 1.05);
  for (let i = 0; i < 13; i++) { const a = Math.PI * (0.02 + i / 12 * 0.96); put(C(0.017, 0.004, 0.24 + rnd() * 0.16, 6), wig, Math.cos(a) * 0.108, -0.1, -Math.sin(a) * 0.095 - 0.015, (rnd() - 0.5) * 0.3, 0, (rnd() - 0.5) * 0.3, head); }
  put(new THREE.ConeGeometry(0.017, 0.06, 8), wood, 0, -0.012, 0.112, -0.3, 0, 0, head); put(B(0.055, 0.007, 0.01), seam, 0, -0.068, 0.099, 0, 0, 0, head);
  const haloT = tex(64, 64, c => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(0.25, 'rgba(255,255,255,.28)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); }, 1, 1);
  const eyes = [-0.038, 0.038].map(x => { put(new THREE.SphereGeometry(0.029, 14, 12), wig, x, 0.02, 0.083, 0, 0, 0, head); const e = put(new THREE.SphereGeometry(0.011, 10, 8), eye, x, 0.02, 0.11, 0, 0, 0, head); e.castShadow = false; const g = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloT, color: '#ffb84a', blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); g.scale.set(0.16, 0.16, 1); g.position.z = 0.02; e.add(g); return e; });
  const arm = s => { const sh = J(chest, s * 0.215, 0.41, 0, 0.056); limb(sh, 0.052, 0.038, 0.29); const el = J(sh, 0, -0.3, 0, 0.041); limb(el, 0.04, 0.027, 0.26); const ha = J(el, 0, -0.27, 0, 0.028); put(B(0.055, 0.09, 0.024), wood, 0, -0.055, 0, 0, 0, 0, ha); for (let i = 0; i < 4; i++) put(C(0.0075, 0.006, 0.1, 6), wood, -0.021 + i * 0.014, -0.145, 0.006, -0.18, 0, 0, ha); return { sh, el, ha }; };
  const leg = s => { const hi = J(hips, s * 0.095, -0.05, 0, 0.068); limb(hi, 0.077, 0.052, 0.42); const kn = J(hi, 0, -0.43, 0, 0.054); limb(kn, 0.056, 0.034, 0.38); const an = J(kn, 0, -0.39, 0, 0.034); put(B(0.075, 0.05, 0.21), wood, 0, -0.03, 0.055, 0, 0, 0, an); return { hi, kn }; };
  const aL = arm(-1), aR = arm(1), lL = leg(-1), lR = leg(1);
  // each pose: hips turn, chest x/z, head x/z, arms (shoulder x, shoulder z, elbow x) ×2, legs (hip x, knee x) ×2
  const P = [
    [0, 0.02, 0, 0, 0.32, 0, 0.08, -0.1, 0, -0.08, -0.1, 0, 0, 0, 0],
    [0.12, 0.18, 0.06, -0.1, -0.35, -1.35, 0.1, -0.35, -0.2, -0.15, -0.5, -0.4, 0.35, 0.18, 0.1],
    [-0.15, 0.1, -0.1, 0.1, 0.5, -0.3, 0.55, -1.7, -1.5, -0.25, -0.2, 0.2, 0.1, -0.45, 0.5],
    [0.05, 0.34, 0, -0.3, 0.1, -1.55, 0.12, -0.2, -1.4, -0.12, -0.25, -0.5, 0.6, 0.25, 0.15],
    [-0.08, -0.05, 0.14, 0.05, -0.9, 0.35, 0.2, -0.5, -2.5, -0.4, -0.6, 0.15, 0.05, -0.3, 0.45],
  ];
  const last = [0, 0.34, 0.05, -0.12, 0.62, -1.75, 0.18, -0.25, -1.7, -0.18, -0.25, -0.35, 0.35, 0.2, 0.2];
  function pose(p) { hips.rotation.y = p[0]; chest.rotation.set(p[1], 0, p[2]); head.rotation.set(p[3], 0, p[4]); aL.sh.rotation.set(p[5], 0, -p[6]); aL.el.rotation.x = p[7]; aR.sh.rotation.set(p[8], 0, -p[9]); aR.el.rotation.x = p[10]; lL.hi.rotation.x = p[11]; lL.kn.rotation.x = p[12]; lR.hi.rotation.x = p[13]; lR.kn.rotation.x = p[14]; hips.position.y = 0.93 - Math.max(0, Math.abs(p[11]) + Math.abs(p[13]) - 0.3) * 0.06; }

  /* fuses */
  const brass = st({ color: '#d99b36', metalness: 0.8, roughness: 0.3 }), spots = [[-1.95, 1.3, -5.6], [1.42, 1.02, -9.2], [-1.25, 0.12, -12.4]];
  const fuses = spots.map(([x, y, z]) => { const g = new THREE.Group(); g.position.set(x, y, z); S.add(g); for (const s of [-0.13, 0.13]) put(C(0.062, 0.062, 0.09, 20), brass, 0, s, 0, 0, 0, 0, g); const core = put(C(0.05, 0.05, 0.2, 20), new THREE.MeshBasicMaterial({ color: '#ffd27a' }), 0, 0, 0, 0, 0, 0, g); core.castShadow = false; const l = new THREE.PointLight('#ffb23e', 0.9, 2.2, 1.8); l.position.z = 0.25; g.add(l); return { g, core, l, held: 0, got: false }; });
  const ringG = new THREE.RingGeometry(0.2, 0.235, 48, 1, 0, 0.001), ring = new THREE.Mesh(ringG, new THREE.MeshBasicMaterial({ color: '#ffe9b8', side: THREE.DoubleSide, fog: false, depthTest: false })); ring.visible = false; S.add(ring);

  await breath();

  /* the lantern light */
  const lamp = new THREE.SpotLight('#ffd49a', 95, 26, 0.4, 0.62, 1.35); lamp.position.set(0.32, 1.28, 0.7); lamp.castShadow = true; lamp.shadow.mapSize.set(1024, 1024); lamp.shadow.bias = -0.0008; lamp.shadow.camera.near = 0.4; S.add(lamp, lamp.target);
  const spill = new THREE.PointLight('#ffb765', 1.5, 5, 1.6); spill.position.set(0.3, 1.2, 0); S.add(spill, new THREE.HemisphereLight('#5b6b7a', '#1a0d08', 0.34));

  /* state */
  let W = 0, H = 0, live = false, playing = false, over = false, fuel = START, t0 = 0, z = -8.5, poseI = 0, hop = 0, saw = 0, jolt = 0, prev = 0, clock = 0;
  const aim = new THREE.Vector2(0.12, 0.02), soft = aim.clone(), ray = new THREE.Raycaster(), v = new THREE.Vector3(), dir = new THREE.Vector3(), to = new THREE.Vector3();
  let fine = 1; const crisp = () => { R.setPixelRatio(Math.max(.6, sharp(W, H, 1.5, 2.1e6) * fine)); R.setSize(W, H, false); R.shadowMap.needsUpdate = true; }, smooth = pace(k => { fine = k; crisp(); });
  let fits = true; new ResizeObserver(() => { fits = false; }).observe(canvas);
  function size() { if (fits) return; fits = true; const r = canvas.getBoundingClientRect(); if (!r.width || (r.width === W && r.height === H)) return; W = r.width; H = r.height; crisp(); cam.aspect = W / H; cam.fov = W < H ? 74 : 58; if (W < H) cam.setViewOffset(W, H, 0, H * 0.13, W, H); else cam.clearViewOffset(); cam.updateProjectionMatrix(); }
  const point = e => { const r = canvas.getBoundingClientRect(); aim.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); };
  canvas.addEventListener('pointermove', point); canvas.addEventListener('pointerdown', point);
  const lit = p => { to.copy(p).sub(lamp.position); return to.normalize().angleTo(dir) < CONE; };
  function reset() { z = FAR; poseI = 0; pose(P[0]); hop = 1.2; fuel = START; saw = 0; clock = 0; for (const f of fuses) { f.got = false; f.held = 0; f.g.visible = true; } ui.fuses(0); ui.fuel(fuel); }
  function begin() { over = false; playing = true; reset(); ui.say('Find the three fuses. She moves when the light is off her.'); t0 = 0; }
  function end(how) { playing = false; over = true; jolt = how === 'caught' ? 0.6 : 0; ui.end(how, clock); if (how === 'caught') tick([30, 40, 80]); }

  function update(dt, now) {
    soft.lerp(aim, 1 - Math.exp(-dt * 11)); ray.setFromCamera(soft, cam); v.copy(ray.ray.origin).addScaledVector(ray.ray.direction, 9); lamp.target.position.copy(v); dir.copy(v).sub(lamp.position).normalize();
    const low = playing && fuel < 5, f = 1 + Math.sin(now / 61) * 0.03 + Math.sin(now / 143) * 0.05 - (low && Math.sin(now / 47) > 0.55 ? 0.5 : 0);
    const power = over && !playing && jolt > 0 ? 1 : f; lamp.intensity = 95 * power * (playing && fuel <= 0 ? 0 : 1); spill.intensity = 1.5 * power;
    const buzz = Math.sin(now / 53) + Math.sin(now / 1370) > 1.55 ? 1 : 0; cold.intensity = buzz * 5; tube[2].material.color.set(buzz ? '#cfe9f2' : '#0f1113');
    cam.rotation.set((soft.y) * 0.05, -soft.x * 0.09, 0); cam.position.y = 1.58 + (calm ? 0 : Math.sin(now / 900) * 0.012);

    v.set(manny.position.x, 1.25, z); const seen = lit(v) || (v.y = 0.7, lit(v));
    if (!over || playing) {
      if (!seen) {
        hop -= dt; saw = 0;
        if (hop <= 0) {
          const limit = playing ? NEAR : -6.2, stride = playing ? 0.95 + (3 - fuses.filter(f => !f.got).length) * 0.2 : 0.7;
          if (z < limit - 0.01) { z = Math.min(limit, z + stride); let n; do n = 1 + Math.floor(Math.random() * 4); while (n === poseI); poseI = n; pose(z > -3.6 ? last : P[n]); manny.position.x = Math.sin(z * 1.7) * 0.55 * Math.min(1, -z / 8); knock(3, 9); }
          hop = playing ? 0.34 + Math.random() * 0.12 : 1.1;
        }
      } else { saw += dt; hop = Math.max(hop, 0.22); }
      if (playing && seen && saw > 0.02 && z > -9 && z < -8) ui.say('Did that thing just move? It stops when the light is on it.');
    }
    manny.position.z = z; manny.rotation.y = Math.atan2(cam.position.x - manny.position.x, cam.position.z - z);
    for (const e of eyes) e.scale.setScalar(seen ? 1 : 1.5);

    ring.visible = false;
    if (playing) {
      if (!t0) t0 = now; clock += dt; fuel -= dt; ui.fuel(fuel);
      for (const f of fuses) {
        if (f.got) continue; const on = lit(f.g.getWorldPosition(v)) && to.angleTo(dir) < 0.17; f.held = Math.max(0, f.held + (on ? dt : -dt * 2)); f.l.intensity = 0.9 + Math.sin(now / 210) * 0.35 + f.held * 3;
        if (f.held > 0.02) { ring.visible = true; ring.position.copy(f.g.position); ring.position.z += 0.3; ring.lookAt(cam.position); ring.geometry.dispose(); ring.geometry = new THREE.RingGeometry(0.21, 0.25, 48, 1, Math.PI / 2, -Math.min(1, f.held / HOLD) * Math.PI * 2); }
        if (f.held >= HOLD) { f.got = true; f.g.visible = false; fuel = Math.min(27, fuel + ADD); const n = fuses.filter(x => x.got).length; ui.fuses(n); tick(18); knock(8, 1); if (n === 3) return end('escaped'); ui.say(n === 1 ? 'A fuse. That should keep the light going.' : 'One more. She’s getting faster.'); }
      }
      if (z >= NEAR) return end('caught'); if (fuel <= 0) return end('dark');
    }
    if (jolt > 0) { jolt -= dt; if (!calm) { cam.position.x = Math.sin(now / 17) * jolt * 0.06; cam.rotation.z = Math.sin(now / 23) * jolt * 0.05; } } else cam.position.x = 0;
  }
  const cast = { x: 9, y: 9, z: 0, p: -1, on: new THREE.Vector3() };
  function frame(now) {
    requestAnimationFrame(frame); if (!live || document.hidden) { prev = 0; return; }
    smooth(now); if (!playing && prev && now - prev < 30 && aim.distanceToSquared(soft) < 1e-5) return; // half speed is enough while nobody is playing
    const dt = Math.min(0.05, prev ? (now - prev) / 1000 : 0.016); prev = now; size(); update(dt, now);
    // shadows are only redrawn when the light or Manny has moved
    if (cast.z !== z || cast.p !== poseI || cast.on.distanceToSquared(lamp.target.position) > .0009 || fuses.some(f => f.g.visible !== f.was)) { cast.z = z; cast.p = poseI; cast.on.copy(lamp.target.position); for (const f of fuses) f.was = f.g.visible; R.shadowMap.needsUpdate = true; }
    R.render(S, cam);
  }
  pose(P[0]); fits = false; size(); await breath(); try { await R.compileAsync(S, cam); } catch { /* it compiles on the first frame instead */ }
  new IntersectionObserver(([e]) => { live = e.isIntersecting; if (!live && playing) { playing = false; ui.end('left'); } }, { threshold: 0.05 }).observe(canvas); requestAnimationFrame(frame);
  return { begin, stop() { playing = false; over = false; z = -8.5; ui.end('left'); }, aim: (x, y) => { aim.set(x, y); soft.copy(aim); }, debug: o => { if ('z' in o) { z = o.z; pose(z > -3.6 ? last : P[o.p ?? 1]); } } };
}
