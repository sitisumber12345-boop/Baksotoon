// assets3d.js - Warung Toon 3D: katalog properti 3D (Three.js r160)
// Konvensi: 1 unit = 1 m, properti kecil dibesarkan S kali agar terbaca di 9:16.
// Semua builder mengembalikan THREE.Group dengan titik asal di tengah dasar (y=0 = menyentuh tanah),
// sudah punya outline tinta dan shadow. Hadap depan = +Z.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const S = 1.6;
export const PALETTE = {
  ink: 0x1b1410, cream: 0xf6efe0, blue: 0x2e6fd8, red: 0xd8402e, gold: 0xd4a73a, wood: 0x9a6a3f,
  steel: 0xc9ced6, broth: 0xe0a23a, bakso: 0xb08a66, noodle: 0xf2d36b, hot: 0xff5a1f, cold: 0x4aa3ff,
  leaf: 0x4f9d4a, leaf2: 0x2f7a3e, plastic: 0xd8402e, tin: 0x8d97a3,
};

// ---------- util ----------
export function rng(a) { // mulberry32, deterministik
  return () => { let t = (a += 0x6D2B79F5); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
let _grad = null;
export function toonGradient() {
  if (!_grad) {
    _grad = new THREE.DataTexture(new Uint8Array([70, 150, 255]), 3, 1, THREE.RedFormat);
    _grad.minFilter = _grad.magFilter = THREE.NearestFilter; _grad.generateMipmaps = false; _grad.needsUpdate = true;
  }
  return _grad;
}
export const toon = (color, o = {}) => new THREE.MeshToonMaterial({ color, gradientMap: toonGradient(), ...o });

const _ol = new Map();
function outlineMat(th, color) { // inverted hull: dorong vertex sepanjang normal
  const k = th + '_' + color;
  if (!_ol.has(k)) {
    const m = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide });
    m.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position + normalize(normal) * ${th.toFixed(5)};`); };
    m.customProgramCacheKey = () => 'ol' + k;
    _ol.set(k, m);
  }
  return _ol.get(k);
}
export function addOutline(root, th = 0.010, color = PALETTE.ink) {
  const list = [];
  root.traverse((o) => { if (o.isMesh && !o.isInstancedMesh && !o.userData.noOutline && !o.userData.isOutline) list.push(o); });
  for (const m of list) { const ol = new THREE.Mesh(m.geometry, outlineMat(th, color)); ol.userData.isOutline = true; ol.userData.noOutline = true; m.add(ol); }
  return root;
}
export function shadowify(o, cast = true, recv = true) {
  o.traverse((m) => { if (m.isMesh && !m.userData.isOutline) { m.castShadow = cast; m.receiveShadow = recv; } });
  return o;
}
const finish = (g, th) => shadowify(addOutline(g, th));
const lathe = (pts, mat, seg = 56) => new THREE.Mesh(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg), mat);
const DS = { side: THREE.DoubleSide };

export const easeOutBack = (x) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
export function popIn(obj, frame, start, dur = 8, to = 1) { // panah/badge muncul dengan overshoot
  const x = Math.min(1, Math.max(0, (frame - start) / dur));
  obj.visible = x > 0; obj.scale.setScalar(Math.max(0.0001, x <= 0 ? 0 : easeOutBack(x) * to));
}
export function textTexture(text, { w = 512, h = 256, bg = null, fg = '#1b1410', font, stroke = null } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d');
  if (bg) { x.fillStyle = bg; x.fillRect(0, 0, w, h); }
  x.font = font || `900 ${Math.round(h * 0.5)}px sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
  if (stroke) { x.lineWidth = h * 0.06; x.strokeStyle = stroke; x.strokeText(text, w / 2, h / 2); }
  x.fillStyle = fg; x.fillText(text, w / 2, h / 2);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

// ---------- cutaway / X-ray & panas ----------
export function setXray(root, on, opacity = 0.22) { // tembus; mesh dengan userData.keepSolid tetap padat
  root.traverse((m) => {
    if (!m.isMesh) return;
    if (m.userData.isOutline) { m.visible = !on; return; }
    if (m.userData.keepSolid || Array.isArray(m.material)) return;
    if (!m.userData.origMat) { m.userData.origMat = m.material; const x = m.material.clone(); x.transparent = true; x.depthWrite = false; m.userData.xrayMat = x; }
    m.userData.xrayMat.opacity = opacity;
    m.material = on ? m.userData.xrayMat : m.userData.origMat;
  });
}
export function heatColor(t) { // 0 dingin biru -> 1 panas oranye
  t = Math.min(1, Math.max(0, t));
  const c = new THREE.Color(), cold = new THREE.Color(PALETTE.cold), mid = new THREE.Color(0xffd166), hot = new THREE.Color(PALETTE.hot);
  return t < 0.5 ? c.copy(cold).lerp(mid, t * 2) : c.copy(mid).lerp(hot, (t - 0.5) * 2);
}
export function createHeatVolume({ radius = 0.18, height = 0.1, t = 1 } = {}) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 0.8, height, 32), new THREE.MeshBasicMaterial({ color: heatColor(t), transparent: true, opacity: 0.35, depthWrite: false }));
  m.position.y = height / 2; m.userData.noOutline = true;
  const g = new THREE.Group(); g.add(m); g.userData.mesh = m; return g;
}
export function setHeat(vol, t, opacity = 0.35) { const m = vol.userData.mesh; m.material.color.copy(heatColor(t)); m.material.opacity = opacity * (0.4 + 0.6 * t); }

// ---------- properti cerita: bakso ----------
function bowlProfile(R, h, wall, foot) {
  const N = 14, rAt = (u) => foot + (R - foot) * Math.sin(u * Math.PI / 2), floor = h * 0.14, pts = [[0, 0]];
  for (let i = 0; i <= N; i++) pts.push([rAt(i / N), h * i / N]);
  for (let i = N; i >= 0; i--) pts.push([Math.max(0.001, rAt(i / N) - wall), floor + (h - floor) * i / N]);
  pts.push([0, floor]);
  return { pts, rAt, floor };
}
export function createBowl({ radius = 0.125 * S, height = 0.08 * S, bodyMat = null, bandMat = null, gold = false } = {}) {
  const g = new THREE.Group(), p = bowlProfile(radius, height, 0.012, radius * 0.48);
  g.add(lathe(p.pts, bodyMat || toon(PALETTE.cream, DS)));
  const u = (height - 0.03) / height, rim = new THREE.Mesh(new THREE.TorusGeometry(p.rAt(u) + 0.002, 0.006, 8, 48), bandMat || toon(PALETTE.blue));
  rim.rotation.x = Math.PI / 2; rim.position.y = height - 0.03; g.add(rim);
  if (gold) { const lip = new THREE.Mesh(new THREE.TorusGeometry(p.rAt(1) - 0.006, 0.007, 8, 48), bandMat); lip.rotation.x = Math.PI / 2; lip.position.y = height; g.add(lip); }
  g.userData = { rimY: height, floorY: p.floor, outerR: radius, innerRadiusAt: (y) => p.rAt(Math.min(1, Math.max(0, (y - p.floor) / (height - p.floor)))) - 0.012 };
  return finish(g, 0.009);
}
export function createPorcelainBowl(o = {}) {
  const body = new THREE.MeshStandardMaterial({ color: 0xfbfaf6, roughness: 0.22, metalness: 0.0, side: THREE.DoubleSide });
  const goldMat = new THREE.MeshStandardMaterial({ color: PALETTE.gold, roughness: 0.35, metalness: 0.5 });
  return createBowl({ radius: 0.14 * S, height: 0.085 * S, bodyMat: body, bandMat: goldMat, gold: true, ...o });
}
export function createBakso(r = 0.04 * S) {
  const g = new THREE.Group(), m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 3), toon(PALETTE.bakso));
  m.scale.y = 0.95; g.add(m); return finish(g, 0.006);
}
export function createNoodles({ radius = 0.15, y = 0, seed = 5, count = 7 } = {}) {
  const g = new THREE.Group(), r = rng(seed + 3);
  for (let i = 0; i < count; i++) {
    const pts = [], a0 = r() * Math.PI * 2;
    for (let k = 0; k < 7; k++) { const a = a0 + k * 0.9 + r() * 0.4, d = radius * (0.3 + 0.6 * r()); pts.push(new THREE.Vector3(Math.cos(a) * d, y + 0.004 + 0.012 * Math.sin(k * 1.7 + i), Math.sin(a) * d)); }
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.007, 6, false), toon(PALETTE.noodle)));
  }
  return finish(g, 0.004);
}
export function fillBowl(bowl, { soup = true, level = 0.8, bakso = 4, noodles = true, soupColor = PALETTE.broth, seed = 7 } = {}) {
  const u = bowl.userData, r = rng(seed), y = u.floorY + (u.rimY - u.floorY) * level, ri = u.innerRadiusAt(y) - 0.004;
  const c = new THREE.Group(); c.name = 'contents';
  if (soup) { const s = new THREE.Mesh(new THREE.CircleGeometry(ri, 40), toon(soupColor)); s.rotation.x = -Math.PI / 2; s.position.y = y; s.name = 'broth'; s.userData.noOutline = true; c.add(s); }
  if (noodles) c.add(createNoodles({ radius: ri * 0.8, y, seed }));
  for (let i = 0; i < bakso; i++) { const a = (i / bakso) * Math.PI * 2 + r() * 0.5, d = ri * (0.35 + 0.25 * r()), b = createBakso(); b.position.set(Math.cos(a) * d, y + 0.004, Math.sin(a) * d); c.add(b); }
  c.traverse((m) => { m.userData.keepSolid = true; });
  bowl.add(c); u.contentsY = y; return c;
}
export function createPlate({ radius = 0.25, color = PALETTE.cream } = {}) { // piring kecil penutup
  const R = radius, pts = [[0, 0], [R * 0.5, 0], [R * 0.5, 0.01], [R * 0.9, 0.03], [R, 0.05], [R - 0.01, 0.052], [R * 0.85, 0.034], [R * 0.45, 0.018], [0, 0.018]];
  const g = new THREE.Group(); g.add(lathe(pts, toon(color, DS)));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(R - 0.004, 0.005, 8, 48), toon(PALETTE.blue)); ring.rotation.x = Math.PI / 2; ring.position.y = 0.05; g.add(ring);
  g.userData = { restDrop: 0.028, radius: R };
  return finish(g, 0.007);
}
export const coverY = (bowl, plate) => bowl.userData.rimY - plate.userData.restDrop; // y piring saat menutup mangkuk
export function createLadle({ length = 0.55 } = {}) {
  const g = new THREE.Group(), cup = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), toon(PALETTE.steel, DS));
  cup.position.y = 0.06; g.add(cup);
  const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0.05, 0.1, 0), new THREE.Vector3(length * 0.4, 0.3, 0), new THREE.Vector3(length * 0.75, 0.42, 0)]);
  g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.012, 8), toon(PALETTE.wood)));
  return finish(g, 0.006);
}
export function createPot({ radius = 0.32, height = 0.4, color = PALETTE.steel, lid = false } = {}) { // panci kuah
  const g = new THREE.Group(), w = 0.016;
  g.add(lathe([[0, 0], [radius * 0.94, 0], [radius, 0.04], [radius, height], [radius - w, height], [radius - w, 0.06], [0, 0.05]], toon(color, DS), 48));
  const rim = new THREE.Mesh(new THREE.TorusGeometry(radius - w / 2, 0.012, 8, 48), toon(color)); rim.rotation.x = Math.PI / 2; rim.position.y = height; g.add(rim);
  for (const s of [-1, 1]) { const h = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.013, 8, 20, Math.PI), toon(0x3b2a20)); h.position.set(s * (radius + 0.005), height * 0.78, 0); h.rotation.z = s > 0 ? -Math.PI / 2 : Math.PI / 2; g.add(h); }
  const broth = new THREE.Mesh(new THREE.CircleGeometry(radius - w - 0.004, 40), toon(PALETTE.broth)); broth.rotation.x = -Math.PI / 2; broth.position.y = height * 0.82; broth.name = 'broth'; broth.userData.noOutline = true; g.add(broth);
  g.userData = { mouthY: height, brothY: height * 0.82, radius };
  if (lid) {
    const l = new THREE.Group(); l.add(lathe([[0, 0.09], [radius * 0.35, 0.085], [radius * 0.8, 0.05], [radius + 0.01, 0], [radius + 0.01, -0.012], [0, -0.012]], toon(color, DS), 48));
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 8), toon(0x3b2a20)); knob.position.y = 0.11; l.add(knob);
    l.position.y = height + 0.012; g.add(l); g.userData.lid = l;
  }
  return finish(g, 0.010);
}
export function createSteam({ count = 16, height = 0.6, radius = 0.1, size = 0.05, color = 0xffffff, opacity = 0.8 } = {}) {
  const im = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }), count);
  im.frustumCulled = false; im.userData = { count, height, radius, size, noOutline: true };
  const g = new THREE.Group(); g.add(im); g.userData.steam = im; updateSteam(g, 0, 30, 1); return g;
}
const _d = new THREE.Object3D();
export function updateSteam(g, frame, fps = 30, intensity = 1) { // deterministik per frame
  const im = g.userData.steam, u = im.userData, t = frame / fps;
  for (let i = 0; i < u.count; i++) {
    const hh = Math.sin(i * 127.1) * 43758.5453, ph = hh - Math.floor(hh), life = (((t * 0.35 + ph) % 1) + 1) % 1, a = ph * 6.283, sw = Math.sin(t * 2 + i * 1.7) * u.radius * 0.6 * life;
    _d.position.set(Math.cos(a) * u.radius * 0.5 * (1 - life) + sw, life * u.height, Math.sin(a) * u.radius * 0.5 * (1 - life) + Math.cos(t * 1.6 + i) * u.radius * 0.3 * life);
    _d.scale.setScalar(Math.max(0.0001, u.size * Math.sin(Math.PI * life) * (0.6 + 0.8 * life) * intensity));
    _d.updateMatrix(); im.setMatrixAt(i, _d.matrix);
  }
  im.instanceMatrix.needsUpdate = true; im.visible = intensity > 0.001;
}

// ---------- penjelas 3D ----------
export function createArrow3D({ length = 0.6, thick = 0.07, head = 0.22, color = PALETTE.hot } = {}) { // menunjuk +X
  const sh = new THREE.Shape(), w = thick, hw = thick * 2.1, L = length;
  sh.moveTo(0, -w / 2); sh.lineTo(L - head, -w / 2); sh.lineTo(L - head, -hw / 2); sh.lineTo(L, 0); sh.lineTo(L - head, hw / 2); sh.lineTo(L - head, w / 2); sh.lineTo(0, w / 2); sh.closePath();
  const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.04, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2 }); geo.translate(0, 0, -0.02);
  const g = new THREE.Group(); g.add(new THREE.Mesh(geo, toon(color, { emissive: color, emissiveIntensity: 0.25 })));
  g.userData.length = L; return finish(g, 0.008);
}
export function createBadge3D(text, { w = 0.7, h = 0.35, color = PALETTE.hot, fg = '#ffffff', font } = {}) { // badge teks melayang
  const r = Math.min(w, h) * 0.3, x = -w / 2, y = -h / 2, sh = new THREE.Shape();
  sh.moveTo(x + r, y); sh.lineTo(x + w - r, y); sh.quadraticCurveTo(x + w, y, x + w, y + r); sh.lineTo(x + w, y + h - r); sh.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  sh.lineTo(x + r, y + h); sh.quadraticCurveTo(x, y + h, x, y + h - r); sh.lineTo(x, y + r); sh.quadraticCurveTo(x, y, x + r, y);
  const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.05, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2 }); geo.translate(0, 0, -0.025);
  const g = new THREE.Group(); g.add(new THREE.Mesh(geo, toon(color)));
  const cw = 512, ch = Math.round(512 * h / w), face = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.86, h * 0.8), new THREE.MeshBasicMaterial({ map: textTexture(text, { w: cw, h: ch, fg, font }), transparent: true }));
  face.position.z = 0.04; face.userData.noOutline = true; g.add(face); return finish(g, 0.008);
}

// ---------- katalog properti tetap ----------
export function createPlasticChair({ color = PALETTE.plastic } = {}) {
  const g = new THREE.Group(), m = toon(color);
  const seat = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.05, 0.42, 3, 0.015), m); seat.position.y = 0.45; g.add(seat);
  const back = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.4, 0.04, 3, 0.015), m); back.position.set(0, 0.68, -0.2); back.rotation.x = -0.08; g.add(back);
  for (const [x, z] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.45, 8), m); l.position.set(x, 0.225, z); g.add(l); }
  return finish(g, 0.008);
}
export function createTable({ w = 1.2, d = 0.7, h = 0.75, color = 0xe9e2cf } = {}) {
  const g = new THREE.Group(), top = new THREE.Mesh(new RoundedBoxGeometry(w, 0.05, d, 3, 0.015), toon(color)); top.position.y = h - 0.025; g.add(top);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, h - 0.05, 10), toon(PALETTE.tin)); l.position.set(sx * (w / 2 - 0.08), (h - 0.05) / 2, sz * (d / 2 - 0.08)); g.add(l); }
  g.userData.topY = h; return finish(g, 0.009);
}
export function createDisplayShelf({ w = 1.6, h = 2, d = 0.45, tiers = 4, wood = PALETTE.wood } = {}) {
  const g = new THREE.Group(), m = toon(wood), box = (sx, sy, sz, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), m); b.position.set(x, y, z); g.add(b); };
  box(0.04, h, d, -w / 2, h / 2, 0); box(0.04, h, d, w / 2, h / 2, 0); box(w, h, 0.03, 0, h / 2, -d / 2);
  for (let i = 0; i <= tiers; i++) box(w, 0.035, d, 0, 0.03 + (h - 0.06) * i / tiers, 0);
  g.userData.tierY = (i) => 0.05 + (h - 0.06) * i / tiers; return finish(g, 0.009);
}
export function createStreetLamp({ h = 4, color = 0x3d4650 } = {}) {
  const g = new THREE.Group(), m = toon(color), pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, h, 10), m); pole.position.y = h / 2; g.add(pole);
  const arm = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0, h, 0), new THREE.Vector3(0.1, h + 0.25, 0), new THREE.Vector3(0.6, h + 0.3, 0)]), 12, 0.04, 8), m); g.add(arm);
  const head = lathe([[0.02, 0.0], [0.2, 0.02], [0.24, 0.1], [0.02, 0.14]], m, 24); head.position.set(0.6, h + 0.2, 0); g.add(head);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffe9a8 })); bulb.position.set(0.6, h + 0.17, 0); bulb.userData.noOutline = true; g.add(bulb);
  g.userData.lightAnchor = new THREE.Vector3(0.6, h + 0.1, 0); return finish(g, 0.012);
}
export function createSignboard({ w = 1.4, h = 0.5, text = '', bg = '#d8402e', fg = '#fff6e0' } = {}) {
  const g = new THREE.Group(), post = (x) => { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.2, 8), toon(PALETTE.wood)); p.position.set(x, 0.6, 0); g.add(p); };
  post(-w / 2 + 0.08); post(w / 2 - 0.08);
  const board = new THREE.Mesh(new RoundedBoxGeometry(w, h, 0.06, 3, 0.02), toon(0xffffff)); board.position.y = 1.2 + h / 2 - 0.1; g.add(board);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.94, h * 0.86), new THREE.MeshBasicMaterial({ map: textTexture(text, { w: 1024, h: Math.round(1024 * h / w), bg, fg }) }));
  face.position.set(0, board.position.y, 0.034); face.userData.noOutline = true; g.add(face); return finish(g, 0.009);
}
export function createFoliageCluster({ count = 22, spread = 0.9, size = 0.35, colors = [PALETTE.leaf, PALETTE.leaf2], seed = 3 } = {}) {
  const r = rng(seed), g = new THREE.Group(), trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, spread * 0.8, 8), toon(PALETTE.wood)); trunk.position.y = spread * 0.4; g.add(trunk);
  const im = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), toon(0xffffff), count), o = new THREE.Object3D(), c = new THREE.Color();
  for (let i = 0; i < count; i++) {
    o.position.set((r() - 0.5) * spread, spread * 0.8 + r() * spread * 0.6, (r() - 0.5) * spread); o.scale.setScalar(size * (0.55 + r() * 0.6)); o.rotation.set(r() * 3, r() * 3, 0); o.updateMatrix();
    im.setMatrixAt(i, o.matrix); im.setColorAt(i, c.set(colors[Math.floor(r() * colors.length)]));
  }
  im.castShadow = true; im.userData.noOutline = true; g.add(im); return finish(g, 0.010);
}

// ---------- GLB (opsional, taruh di assets/models/<nama>.glb) ----------
const _gltf = new GLTFLoader();
export async function loadGLB(url, { height = 1, toonify = true, shadow = true } = {}) {
  const root = (await _gltf.loadAsync(url)).scene, size = new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3());
  root.scale.multiplyScalar(height / (size.y || 1));
  const b = new THREE.Box3().setFromObject(root), c = b.getCenter(new THREE.Vector3());
  root.position.x -= c.x; root.position.z -= c.z; root.position.y -= b.min.y; // pivot di dasar
  const g = new THREE.Group(); g.add(root);
  if (toonify) root.traverse((o) => { if (o.isMesh && o.material && o.material.isMeshStandardMaterial) o.material = toon(o.material.color, { map: o.material.map }); });
  if (shadow) shadowify(g); return addOutline(g, 0.008);
}
export const CATALOG = {
  bowl: createBowl, porcelainBowl: createPorcelainBowl, plate: createPlate, pot: createPot, ladle: createLadle, bakso: createBakso,
  steam: createSteam, arrow: createArrow3D, badge: createBadge3D, chair: createPlasticChair, table: createTable,
  shelf: createDisplayShelf, lamp: createStreetLamp, sign: createSignboard, foliage: createFoliageCluster, heat: createHeatVolume,
};
export async function getProp(name, opts = {}) { // pakai GLB jika ada, kalau tidak builder prosedural
  try { const url = `assets/models/${name}.glb`, r = await fetch(url, { method: 'HEAD' }); if (r.ok) return await loadGLB(url, opts); } catch (e) { /* fallback */ }
  return name === 'badge' ? CATALOG.badge(opts.text || '', opts) : CATALOG[name](opts);
}
