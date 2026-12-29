// The toy box on the first screen: six letters on springs and seven toys with real physics.
import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { RoundedBoxGeometry } from '../vendor/RoundedBoxGeometry.js';
import { RoomEnvironment } from '../vendor/RoomEnvironment.js';
import { tick, knock } from './feel.js';
import { pace, sharp } from './pace.js';

const EM = 3;                       // world units per em for the letters
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const V = (x, y, z) => new THREE.Vector3(x, y, z), hit3 = V(0, 0, 0);

export async function toyBox(canvas, { onOpen, tip, intro, tags }) {
  const letters = await (await fetch('data/letters.json')).json();
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.08;

  const scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.42;
  const cam = new THREE.PerspectiveCamera(24, 1, 1, 120);

  const sun = new THREE.DirectionalLight('#fff3e2', 3.1);
  sun.position.set(-7, 13, 9);
  sun.castShadow = true;
  const fineShadow = innerWidth < 700 ? 1024 : 2048; sun.shadow.mapSize.set(fineShadow, fineShadow);
  sun.shadow.radius = 7; sun.shadow.blurSamples = 16; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
  Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 9, bottom: -5, near: 1, far: 40 });
  scene.add(sun, new THREE.HemisphereLight('#ffffff', '#ff8a6a', 0.95));

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(120, 60), new THREE.ShadowMaterial({ color: '#6b0c00', opacity: 0.42 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
  scene.add(floor);

  /* ---------- physics ---------- */
  const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -22, 0) });
  world.allowSleep = true;
  world.broadphase = new CANNON.SAPBroadphase(world);
  world.defaultContactMaterial.friction = 0.42;
  world.defaultContactMaterial.restitution = 0.34;
  world.solver.iterations = 12;
  const plane = (px, py, pz, rx, ry) => {
    const b = new CANNON.Body({ mass: 0, shape: new CANNON.Plane() });
    b.position.set(px, py, pz); b.quaternion.setFromEuler(rx, ry, 0); world.addBody(b); return b;
  };
  plane(0, 0, 0, -Math.PI / 2, 0);
  const wallL = plane(-9, 0, 0, 0, Math.PI / 2), wallR = plane(9, 0, 0, 0, -Math.PI / 2);
  plane(0, 0, -1.7, 0, 0);
  const front = plane(0, 0, 2.7, 0, Math.PI);

  const mat = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.3, ...o });
  const M = {
    chalk: mat('#fff8f1', { roughness: 0.5, clearcoat: 0.15 }),
    yellow: mat('#ffc600'), blue: mat('#1640d6'), ink: mat('#1b1210', { roughness: 0.32 }),
    glassy: mat('#0f1420', { roughness: 0.12, clearcoat: 1 }), white: mat('#ffffff'),
    iron: mat('#2a2320', { metalness: 0.55, roughness: 0.38 }), brass: mat('#e0a33c', { metalness: 0.85, roughness: 0.28 }),
    rubber: mat('#17120f', { roughness: 0.85, clearcoat: 0 }), red: mat('#e02a12'),
    glass: new THREE.MeshPhysicalMaterial({ color: '#fff4dc', roughness: 0.05, transparent: true, opacity: 0.26, clearcoat: 1, depthWrite: false }),
    flame: new THREE.MeshBasicMaterial({ color: '#fff0b8' }),
    lamp: new THREE.MeshBasicMaterial({ color: '#fffbe6' }),
  };
  const mesh = (geo, m, x = 0, y = 0, z = 0, shadow = true) => {
    const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = shadow; o.receiveShadow = shadow; return o;
  };
  const box = (w, h, d, r, m, x, y, z) => mesh(new RoundedBoxGeometry(w, h, d, 4, r), m, x, y, z);
  const cyl = (rt, rb, h, m, x, y, z, seg = 40) => mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m, x, y, z);
  const lathe = (pts, m, seg = 48) => mesh(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg), m);
  const paint = (w, h, draw) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
  };

  /* ---------- the letters ---------- */
  const things = [], glyphs = []; let grab = null;
  const cap = letters.cap / 1000 * EM, deep = 0.78;
  for (const ch of 'MANJOT') {
    const g = letters.g[ch], path = new THREE.ShapePath(), k = EM / 1000;
    for (const [op, ...a] of g.p) {
      const n = a.map(v => v * k);
      if (op === 'M') path.moveTo(...n); else if (op === 'L') path.lineTo(...n);
      else if (op === 'Q') path.quadraticCurveTo(...n); else path.bezierCurveTo(...n);
    }
    let shapes = path.toShapes(false);
    if (!shapes.length || shapes.some(s => s.getPoints().length < 3)) shapes = path.toShapes(true);
    const geo = new THREE.ExtrudeGeometry(shapes, { depth: deep - 0.16, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.055, bevelOffset: -0.05, bevelSegments: 5, curveSegments: 14 });
    geo.computeBoundingBox();
    const bb = geo.boundingBox, w = bb.max.x - bb.min.x, h = bb.max.y - bb.min.y;
    geo.translate(-(bb.min.x + w / 2), -(bb.min.y + h / 2), -(deep - 0.16) / 2);
    const o = mesh(geo, M.chalk); scene.add(o);
    // group 2: letters bump into toys but not into each other
    const body = new CANNON.Body({ mass: 7, shape: new CANNON.Box(new CANNON.Vec3(w / 2, h / 2, deep / 2)), allowSleep: false, collisionFilterGroup: 2, collisionFilterMask: 1 });
    world.addBody(body);
    const t = { kind: 'letter', o, body, w, adv: g.w * k, home: V(0, cap / 2, 0) };
    o.userData.t = t; glyphs.push(t); things.push(t);
  }

  /* ---------- the toys ---------- */
  function toy(id, label, group, half, mass, stand = 0) {
    group.traverse(m => { m.userData.t = null; });
    const body = new CANNON.Body({ mass, collisionFilterGroup: 1, collisionFilterMask: 3, linearDamping: 0.08, angularDamping: 0.22, sleepSpeedLimit: 0.22, sleepTimeLimit: 0.5 });
    const t = { kind: 'toy', id, label, o: group, body, stand, size: 0 };
    t.scale = k => {
      if (k === t.size) return; t.size = k; group.scale.setScalar(k); body.shapes.length = body.shapeOffsets.length = body.shapeOrientations.length = 0;
      for (const [hx, hy, hz, oy = 0] of half) body.addShape(new CANNON.Box(new CANNON.Vec3(hx * k, hy * k, hz * k)), new CANNON.Vec3(0, oy * k, 0));
    };
    t.scale(1);
    group.traverse(m => { m.userData.t = t; });
    body.addEventListener('collide', e => {
      const hit = Math.abs(e.contact.getImpactVelocityAlongNormal());
      if (hit > 2.2) { knock(hit, mass); if (grab?.t === t) tick(4); }
      if (hit > 1.4 && e.body.mass === 7) wake();
    });
    world.addBody(body); scene.add(group); things.push(t); return t;
  }

  // Bus
  {
    const g = new THREE.Group();
    g.add(box(2.7, 1.0, 0.98, 0.17, M.yellow, 0, 0.06, 0), box(2.72, 0.2, 1.0, 0.06, M.blue, 0, -0.27, 0),
      box(2.36, 0.4, 1.0, 0.07, M.glassy, -0.06, 0.2, 0), box(0.12, 0.52, 0.8, 0.05, M.glassy, 1.31, 0.12, 0), box(0.12, 0.36, 0.72, 0.05, M.glassy, -1.31, 0.18, 0),
      box(0.9, 0.12, 0.6, 0.05, M.white, -0.5, 0.6, 0));
    for (const x of [-0.72, -0.22, 0.28]) g.add(box(0.07, 0.42, 1.015, 0.01, M.yellow, x, 0.2, 0));
    g.add(box(0.44, 0.74, 1.01, 0.03, M.glassy, 0.86, 0.04, 0), box(0.03, 0.76, 1.02, 0.01, M.yellow, 0.86, 0.04, 0));
    const sign = paint(256, 64, (c, w, h) => { c.fillStyle = '#0c0a08'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffb31a'; c.font = '800 44px "Mona Sans",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('321 Surrey', w / 2, h / 2 + 3); });
    const sm = new THREE.MeshBasicMaterial({ map: sign });
    const s1 = mesh(new THREE.PlaneGeometry(0.68, 0.17), sm, 1.375, 0.46, 0, false); s1.rotation.y = Math.PI / 2;
    const s2 = mesh(new THREE.PlaneGeometry(0.8, 0.2), sm, 0.05, 0.47, 0.506, false);
    const s3 = s2.clone(); s3.position.z = -0.506; s3.rotation.y = Math.PI; g.add(s1, s2, s3);
    for (const x of [-0.82, 0.62]) for (const z of [-0.42, 0.42]) {
      const w = cyl(0.23, 0.23, 0.2, M.rubber, x, -0.4, z); w.rotation.x = Math.PI / 2;
      const c = cyl(0.11, 0.11, 0.215, M.white, x, -0.4, z); c.rotation.x = Math.PI / 2; g.add(w, c);
    }
    for (const z of [-0.33, 0.33]) { const l = mesh(new THREE.SphereGeometry(0.075, 16, 12), M.lamp, 1.345, -0.24, z, false); l.scale.x = 0.5; g.add(l); }
    toy('translink', 'TransLink Tracker', g, [[1.35, 0.6, 0.5]], 3.2, 95);
  }
  // Lantern
  let glow;
  {
    const g = new THREE.Group();
    g.add(lathe([[0, -0.92], [0.5, -0.92], [0.53, -0.86], [0.53, -0.72], [0.46, -0.62], [0.36, -0.56], [0.3, -0.5], [0, -0.5]], M.iron),
      lathe([[0.3, -0.5], [0.4, -0.3], [0.44, -0.08], [0.38, 0.16], [0.27, 0.32]], M.glass),
      lathe([[0, 0.3], [0.32, 0.3], [0.34, 0.36], [0.28, 0.44], [0.2, 0.5], [0.24, 0.54], [0.24, 0.62], [0.12, 0.72], [0, 0.74]], M.iron));
    const f = mesh(new THREE.SphereGeometry(0.15, 24, 16), M.flame, 0, -0.18, 0, false); f.scale.y = 1.7; g.add(f);
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2 + 0.785, p = [[0.44, -0.62], [0.52, -0.2], [0.44, 0.2], [0.3, 0.42]].map(([r, y]) => V(Math.cos(a) * r, y, Math.sin(a) * r));
      g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 16, 0.022, 8), M.iron));
    }
    const h = mesh(new THREE.TorusGeometry(0.46, 0.026, 10, 40, Math.PI), M.iron, 0, 0.42, 0); h.scale.y = 1.25; g.add(h);
    const halo = paint(128, 128, (c) => { const r = c.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,214,120,.95)'); r.addColorStop(0.35, 'rgba(255,190,80,.35)'); r.addColorStop(1, 'rgba(255,170,60,0)'); c.fillStyle = r; c.fillRect(0, 0, 128, 128); });
    glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo, blending: THREE.AdditiveBlending, depthWrite: false })); glow.scale.set(2.3, 2.3, 1); glow.position.y = -0.18; g.add(glow);
    const pl = new THREE.PointLight('#ffb347', 9, 5, 1.8); pl.position.y = -0.1; g.add(pl);
    toy('horror', 'Horror Hospital', g, [[0.5, 0.92, 0.5]], 2.2, 60);
  }
  // Map pin
  {
    const g = new THREE.Group(), R = 0.62, cy = 0.36, tipY = -0.98, pts = [[0.001, tipY], [0.05, tipY + 0.02]];
    const d = cy - tipY, th = Math.acos(R / d);
    for (let i = 0; i <= 26; i++) { const a = -Math.PI / 2 + th + (Math.PI - th) * i / 26; pts.push([Math.max(0.001, Math.cos(a) * R), cy + Math.sin(a) * R]); }
    g.add(lathe(pts, M.blue, 56));
    const hole = cyl(0.27, 0.27, 1.28, M.chalk, 0, cy, 0); hole.rotation.x = Math.PI / 2; g.add(hole);
    toy('geosass', 'GeoSass', g, [[0.46, 0.46, 0.46, 0.36], [0.16, 0.5, 0.16, -0.48]], 1.8, 60);
  }
  // Risk dial
  {
    const g = new THREE.Group();
    const rim = lathe([[0, -0.2], [0.8, -0.2], [0.87, -0.13], [0.87, 0.13], [0.8, 0.2], [0.72, 0.2], [0.7, 0.15], [0, 0.15]], M.ink, 64); rim.rotation.x = Math.PI / 2; g.add(rim);
    const face = paint(512, 512, (c) => {
      c.fillStyle = '#fff'; c.fillRect(0, 0, 512, 512);
      ['#1640d6', '#ffbf0f', '#ff7a1a', '#d81f0c'].forEach((col, i) => { c.beginPath(); c.arc(256, 280, 168, Math.PI * (1 + i / 4 + 0.012), Math.PI * (1 + (i + 1) / 4 - 0.012)); c.lineWidth = 74; c.strokeStyle = col; c.stroke(); });
      c.fillStyle = '#1b1210'; c.font = '800 58px "Mona Sans",sans-serif'; c.textAlign = 'center'; c.fillText('Risk', 256, 400);
    });
    const f = mesh(new THREE.CircleGeometry(0.71, 64), new THREE.MeshPhysicalMaterial({ map: face, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.08 }), 0, 0, 0.16); f.castShadow = false; g.add(f);
    const n = box(0.05, 0.56, 0.05, 0.02, M.ink, 0, 0, 0); n.geometry.translate(0, 0.2, 0); n.position.set(0, -0.067, 0.22); n.rotation.z = 0.62; g.add(n);
    const hub = cyl(0.09, 0.09, 0.1, M.red, 0, -0.067, 0.23); hub.rotation.x = Math.PI / 2; g.add(hub, box(1.0, 0.16, 0.62, 0.06, M.ink, 0, -0.88, 0));
    toy('teck', 'Work experience', g, [[0.8, 0.84, 0.21, 0.02], [0.5, 0.08, 0.31, -0.88]], 2.4, 60);
  }
  // Three fuses
  for (const L of ['A', 'B', 'C']) {
    const g = new THREE.Group(), tag = paint(128, 64, (c) => { c.fillStyle = '#fff'; c.fillRect(0, 0, 128, 64); c.fillStyle = '#d81f0c'; c.font = '900 54px "Mona Sans",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(L, 32, 35); c.fillText(L, 96, 35); });
    for (const x of [-0.38, 0.38]) { const c = cyl(0.17, 0.17, 0.26, M.brass, x, 0, 0); c.rotation.z = Math.PI / 2; g.add(c); }
    const tube = cyl(0.145, 0.145, 0.56, M.glass, 0, 0, 0); tube.rotation.z = Math.PI / 2; tube.castShadow = false;
    const wire = cyl(0.018, 0.018, 0.6, M.brass, 0, 0, 0, 8); wire.rotation.z = Math.PI / 2;
    const band = mesh(new THREE.CylinderGeometry(0.149, 0.149, 0.24, 40, 1, true), new THREE.MeshPhysicalMaterial({ map: tag, roughness: 0.5 })); band.rotation.z = Math.PI / 2;
    g.add(tube, wire, band);
    toy('horror', 'Horror Hospital', g, [[0.5, 0.15, 0.15]], 0.7);
  }

  /* ---------- layout for any screen shape ---------- */
  let W = 0, H = 0, halfW = 6, tall = false, began = 0, dirty = 4;
  const wake = () => { dirty = Math.max(dirty, 40); };
  let fine = 1; const crisp = () => { renderer.setPixelRatio(Math.max(.75, sharp(W, H, W < 700 ? 1.75 : 2, 3.6e6) * fine)); renderer.setSize(W, H, false); };
  const smooth = pace(k => { fine = k; crisp(); const n = k < .7 ? 1024 : fineShadow; if (sun.shadow.mapSize.x !== n) { sun.shadow.mapSize.set(n, n); sun.shadow.map?.dispose(); sun.shadow.map = null; } });
  function layout() {
    const r = canvas.parentElement.getBoundingClientRect();
    if (!r.width || (r.width === W && r.height === H)) return;
    const first = !W, was = tall; W = r.width; H = r.height;
    crisp();
    const asp = W / H; tall = asp < 0.86;
    const rows = tall ? ['MAN', 'JOT'] : ['MANJOT'], gap = 0.1;
    let i = 0, widest = 0;
    rows.forEach((row, ri) => {
      const set = glyphs.slice(i, i + row.length), total = set.reduce((s, t) => s + t.w, 0) + gap * (row.length - 1);
      let x = -total / 2; widest = Math.max(widest, total);
      for (const t of set) { t.home.set(x + t.w / 2, cap / 2 + 0.02 + (rows.length - 1 - ri) * (cap + 0.12) + (tall ? 0.95 : 0), -0.35); x += t.w + gap; }
      i += row.length;
    });
    // the floor ends just above the text, and the letters get whatever height is left under the top bar
    const tan = Math.tan(cam.fov * Math.PI / 360), rowsH = rows.length * cap, textTop = intro.getBoundingClientRect().top - r.top, room = Math.max(180, textTop - 74);
    const visH = Math.max(widest / (tall ? 0.9 : 0.84) / asp, rowsH * (tall ? 1.5 : 1.62) * H / room), dist = visH / 2 / tan, el = tall ? 0.2 : 0.24, edge = tall ? 1.9 : 2.5;
    cam.aspect = asp; cam.updateProjectionMatrix();
    let lo = -visH, hi = visH;
    for (let n = 0; n < 24; n++) {
      const ty = (lo + hi) / 2; cam.position.set(0, ty + Math.sin(el) * dist, Math.cos(el) * dist); cam.lookAt(0, ty, 0); cam.updateMatrixWorld();
      const y = (1 - hit3.set(0, 0, edge).project(cam).y) / 2 * H; if (y > textTop - 6) hi = ty; else lo = ty;
    }
    halfW = visH * asp / 2;
    const lim = halfW * (1 - 1.6 / dist) - 0.05;
    wallL.position.x = -lim; wallR.position.x = lim; front.position.z = edge;
    for (const t of things) if (t.kind === 'toy') { t.body.position.x = Math.max(-lim + 1.4, Math.min(lim - 1.4, t.body.position.x)); t.body.wakeUp(); }
    for (const t of things) t.scale?.(tall ? 0.74 : 1);
    if (first || was !== tall) drop(!first);
    wake();
  }

  const spots = {
    wide: [[-4.1, 3.9, 1.1, 0.32], [4.7, 4.6, 0.9, 0.5], [1.75, 5.4, 1.2, 0.1], [-1.15, 5.8, 1.35, -0.28], [3.1, 4.4, 1.9, 0.7], [0.2, 6.6, 2.0, -0.5], [-6.0, 5.2, 1.8, 0.9]],
    tall: [[-1.3, 6.8, 0.9, 0.3], [2.3, 7.6, 0.8, 0.4], [0.5, 8.8, 1.0, 0.1], [-2.0, 9.6, 1.0, -0.2], [1.1, 7.2, 1.4, 0.6], [0.0, 10.2, 1.4, -0.5], [-2.4, 11.0, 1.3, 0.9]],
  };
  function drop(quick) {
    glyphs.forEach((t, i) => {
      t.at = still || quick ? 0 : 0.1 + i * 0.075;
      t.body.position.copy(t.home); if (!still && !quick) t.body.position.y += 11;
      t.body.quaternion.set(0, 0, 0, 1); t.body.velocity.setZero(); t.body.angularVelocity.setZero();
    });
    let k = 0; const S = spots[tall ? 'tall' : 'wide'];
    for (const t of things) if (t.kind === 'toy') {
      const [x, y, z, ry] = S[k], lim = Math.abs(wallR.position.x) - 1.1;
      t.body.position.set(Math.max(-lim, Math.min(lim, x)), y + (still ? 0 : 3 + k * 1.1), z);
      t.body.quaternion.setFromEuler(still ? 0 : (Math.random() - 0.5) * 0.35, ry, still ? 0 : (Math.random() - 0.5) * 0.35);
      t.body.velocity.setZero(); t.body.angularVelocity.setZero(); t.body.wakeUp(); k++;
    }
    began = 0;
    if (still) for (let n = 0; n < 240; n++) step(1 / 60);
  }

  /* ---------- letter springs ---------- */
  const q = new THREE.Quaternion(), ax = V(0, 0, 0), up = V(0, 1, 0), WN = 15, Z = 0.24;
  function step(dt) {
    began += dt;
    for (const t of glyphs) {
      const b = t.body; b.velocity.y += 22 * dt;                         // letters ignore gravity
      if (began < t.at) { b.velocity.setZero(); continue; }
      for (const c of ['x', 'y', 'z']) b.velocity[c] += (WN * WN * (t.home[c] - b.position[c]) - 2 * Z * WN * b.velocity[c]) * dt;
      q.copy(b.quaternion); if (q.w < 0) q.set(-q.x, -q.y, -q.z, -q.w);
      const an = 2 * Math.acos(Math.min(1, q.w)), s = Math.sqrt(1 - q.w * q.w); ax.set(q.x, q.y, q.z).multiplyScalar(s < 1e-4 ? 0 : an / s);
      for (const c of ['x', 'y', 'z']) b.angularVelocity[c] += (-WN * WN * 0.8 * ax[c] - 2 * Z * WN * b.angularVelocity[c]) * dt;
    }
    // toys get back on their feet by themselves
    for (const t of things) if (t.stand && grab?.t !== t && t.body.sleepState !== 2) {
      up.set(0, 1, 0).applyQuaternion(q.copy(t.body.quaternion)); const w = t.body.angularVelocity;
      w.x += -up.z * t.stand * dt - w.x * 2.2 * dt; w.z += up.x * t.stand * dt - w.z * 2.2 * dt; if (up.y < -0.95) w.x += 4 * dt;
    }
    world.step(1 / 60, dt, 3);
    for (const t of things) if (t.kind === 'toy') {
      const p = t.body.position, lim = Math.abs(wallR.position.x) + 1;
      if (p.y < -2 || Math.abs(p.x) > lim || p.y > 26 || Math.abs(p.z) > 6) { p.set(0, 7, 1.2); t.body.velocity.setZero(); }
    }
  }

  /* ---------- touch and mouse ---------- */
  const ray = new THREE.Raycaster(), m2 = new THREE.Vector2(), dragPlane = new THREE.Plane(), dir = V(0, 0, 0);
  const joint = new CANNON.Body({ mass: 0, type: CANNON.Body.STATIC, collisionFilterGroup: 0, collisionFilterMask: 0 }); joint.addShape(new CANNON.Sphere(0.1)); world.addBody(joint);
  let over = null, lastX = 0, lastY = 0;
  function pick(e) {
    const r = canvas.getBoundingClientRect();
    m2.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
    ray.setFromCamera(m2, cam);
    const h = ray.intersectObjects(things.map(t => t.o), true).find(h => h.object !== glow);
    return h ? { t: h.object.userData.t, p: h.point } : null;
  }
  function flick(t, p, dx, dy, power) {
    const b = t.body, r = p.clone().sub(t.o.position);
    b.velocity.x += dx * power; b.velocity.y += -dy * power; b.velocity.z -= 2.4 * power * 3;
    b.angularVelocity.x += -r.y * 3.4 * power * 3; b.angularVelocity.y += r.x * 5 * power * 3; b.angularVelocity.z += (dx * -r.y) * power * 0.6;
    knock(2.4, 7); tick(5); wake();
  }
  // Holding a toy should not scroll the page. Everything else on the canvas still does.
  canvas.addEventListener('touchstart', e => { const h = e.touches.length === 1 && pick(e.touches[0]); if (h && h.t.kind === 'toy') e.preventDefault(); }, { passive: false });
  canvas.addEventListener('pointerdown', e => {
    const h = pick(e); lastX = e.clientX; lastY = e.clientY; if (!h) return;
    if (h.t.kind === 'letter') return flick(h.t, h.p, 0, 0, 0.55);
    const b = h.t.body; b.wakeUp(); b.allowSleep = false;
    cam.getWorldDirection(dir); dragPlane.setFromNormalAndCoplanarPoint(dir, h.p);
    joint.position.copy(h.p);
    const local = b.pointToLocalFrame(new CANNON.Vec3(h.p.x, h.p.y, h.p.z));
    const c = new CANNON.PointToPointConstraint(b, local, joint, new CANNON.Vec3(0, 0, 0), 170 * b.mass);
    world.addConstraint(c); b.angularDamping = 0.9; b.linearDamping = 0.5;
    grab = { t: h.t, c, x: e.clientX, y: e.clientY, at: e.timeStamp, moved: 0 };
    try { canvas.setPointerCapture(e.pointerId); } catch { /* touch may already be released */ }
    canvas.style.cursor = 'grabbing'; tick(9); wake();
  });
  let late = null; canvas.addEventListener('pointermove', e => { if (!late) requestAnimationFrame(() => { const e = late; late = null; follow(e); }); late = e; }); // a mouse can report ten times per frame, once is enough
  function follow(e) {
    const dx = e.clientX - lastX, dy = e.clientY - lastY; lastX = e.clientX; lastY = e.clientY;
    if (grab) {
      grab.moved += Math.hypot(dx, dy); const r = canvas.getBoundingClientRect();
      m2.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(m2, cam);
      if (ray.ray.intersectPlane(dragPlane, hit3)) joint.position.set(hit3.x, Math.max(0.35, hit3.y), Math.max(-1.2, Math.min(front.position.z - 0.5, hit3.z)));
      label(null); wake(); return;
    }
    const h = pick(e), t = h?.t || null;
    if (t !== over) { if (t?.kind === 'letter' && !still) flick(t, h.p, dx * 0.09, dy * 0.09, 0.3); over = t; }
    canvas.style.cursor = t?.kind === 'toy' ? 'grab' : ''; label(t?.kind === 'toy' && !t.stand && e.pointerType === 'mouse' ? t : null);
  }
  const release = e => {
    if (!grab) return; const g = grab, b = g.t.body; grab = null;
    world.removeConstraint(g.c); b.angularDamping = 0.22; b.linearDamping = 0.08; b.allowSleep = true; canvas.style.cursor = '';
    const s = b.velocity.length(); if (s > 26) b.velocity.scale(26 / s, b.velocity);
    if (e.type === 'pointerup' && g.moved < 9 && e.timeStamp - g.at < 500) onOpen(g.t.id);
  };
  canvas.addEventListener('pointerup', release); canvas.addEventListener('pointercancel', release); canvas.addEventListener('lostpointercapture', release);
  canvas.addEventListener('pointerleave', () => { over = null; label(null); });

  const named = things.filter(t => t.stand).map(t => { const b = document.createElement('span'); b.className = 'toytag'; b.textContent = t.label; tags.append(b); return { t, b, w: 0 }; }); document.fonts?.ready.then(() => { for (const n of named) n.w = 0; });
  const SHORT = { translink: 'Buses', horror: 'Horror game', geosass: 'GeoSass', teck: 'Work' };
  function names() {
    const put = named.map(n => {
      const { t, b } = n, s = tall ? SHORT[t.id] : t.label; if (n.s !== s) { b.textContent = n.s = s; n.w = 0; } n.w ||= b.offsetWidth;
      hit3.copy(t.o.position); hit3.y += (t.id === 'translink' ? .82 : 1.14) * t.size; hit3.project(cam); const w = n.w / 2 + 6;
      return { b, w, x: Math.max(w, Math.min(W - w, (hit3.x + 1) / 2 * W)), y: (1 - hit3.y) / 2 * H };
    }).sort((p, q) => q.y - p.y);
    put.forEach((p, i) => { for (let n = 0; n < 3; n++) for (const q of put.slice(0, i)) if (Math.abs(p.x - q.x) < p.w + q.w - 6 && Math.abs(p.y - q.y) < 34) p.y = q.y - 35; p.b.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px) translate(-50%,-100%)`; p.b.style.opacity = began > .9 || still ? 1 : 0; });
  }
  let tagged = null;
  function label(t) { tagged = t; tip.hidden = !t; if (t) { tip.textContent = t.label; place(); } }
  function place() {
    hit3.copy(tagged.o.position); hit3.y += 1.15; hit3.project(cam);
    tip.style.transform = `translate(${((hit3.x + 1) / 2 * W).toFixed(1)}px,${((1 - hit3.y) / 2 * H).toFixed(1)}px) translate(-50%,-100%)`;
  }

  /* ---------- loop ---------- */
  let live = true, held = false, prev = 0;
  new IntersectionObserver(([e]) => { live = e.isIntersecting; prev = 0; }, { threshold: 0.02 }).observe(canvas);
  new ResizeObserver(layout).observe(canvas.parentElement);
  layout();
  function frame(now) {
    requestAnimationFrame(frame);
    if (!live || held || document.hidden) return;
    const dt = Math.min(0.05, prev ? (now - prev) / 1000 : 1 / 60); prev = now;
    const busy = grab || began < 6 || things.some(t => t.kind === 'toy' ? t.body.sleepState !== 2 : t.body.velocity.lengthSquared() > 0.0004 || t.body.angularVelocity.lengthSquared() > 0.0004);
    if (busy) dirty = Math.max(dirty, 3);
    if (dirty <= 0) return; dirty--; smooth(now);
    step(dt);
    for (const t of things) { t.o.position.copy(t.body.position); t.o.quaternion.copy(t.body.quaternion); }
    glow.material.opacity = 0.75 + Math.sin(now / 90) * 0.05 + Math.sin(now / 37) * 0.04;
    if (tagged) place(); names();
    renderer.render(scene, cam);
  }
  try { await renderer.compileAsync(scene, cam); } catch { /* it compiles on the first frame instead */ }
  requestAnimationFrame(frame);

  return {
    hold(v) { if (v !== held) { held = v; prev = 0; } },
    hop(id) {
      const t = things.find(t => t.id === id); if (!t || still) return;
      t.body.wakeUp(); t.body.velocity.y = 8.5; t.body.velocity.x -= t.body.position.x * 0.25; t.body.angularVelocity.set(0, 5, 0.6); wake();
    },
    shake() { for (const t of things) if (t.kind === 'toy') { t.body.wakeUp(); t.body.velocity.set((Math.random() - 0.5) * 9, 9 + Math.random() * 6, (Math.random() - 0.5) * 3); t.body.angularVelocity.set((Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9); } wake(); },
    gravity(x, y) { world.gravity.set(x, y, 0); for (const t of things) t.body.wakeUp(); wake(); },
    settle(n) { for (let i = 0; i < n; i++) step(1 / 60); wake(); },
    settled: () => things.every(t => t.kind !== 'toy' || t.body.sleepState === 2),
  };
}
