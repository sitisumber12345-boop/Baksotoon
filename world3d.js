// world3d.js - Warung Toon 3D: diorama jalan (gerobak Mang Ujang | kedai Koh Hendra | jalan sore)
// Koordinat: 1 unit = 1 m. +X kanan, +Y atas, +Z ke arah kamera. Trotoar z -0.5..3.0 (permukaan y=GROUND_Y), jalan z 3..11.
// Konsumen modul ini: main.js (buildWorld, applyMood, updateWorld), motion.js (anchors/props), characters.js (anchors).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import {
  S, PALETTE, toon, rng, addOutline, shadowify, textTexture, setXray, coverY,
  createBowl, createPorcelainBowl, fillBowl, createPlate, createPot, createLadle, createSteam, updateSteam,
  createTable, createPlasticChair, createDisplayShelf, createStreetLamp, createFoliageCluster,
} from './assets3d.js';

export const W = 1080, H = 1920, GROUND_Y = 0.12, COUNTER_Y = 1.02;
const fin = (g, th = 0.012) => shadowify(addOutline(g, th));
const box = (w, h, d, mat, x = 0, y = 0, z = 0, r = 0) => {
  const m = new THREE.Mesh(r ? new RoundedBoxGeometry(w, h, d, 3, r) : new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); return m;
};
const glassMat = () => new THREE.MeshPhysicalMaterial({ color: 0xcfe9f2, transparent: true, opacity: 0.2, roughness: 0.05, depthWrite: false });
const spot = (parent, reg, name, x, y, z, ry = 0) => { const o = new THREE.Object3D(); o.name = name; o.position.set(x, y, z); o.rotation.y = ry; parent.add(o); reg[name] = o; return o; };
function fascia(w, h, text, bg, fg) {
  const f = new THREE.Group(); f.add(box(w, h, 0.08, toon(0xffffff), 0, 0, 0, 0.02));
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.95, h * 0.85), new THREE.MeshBasicMaterial({ map: textTexture(text, { w: 1024, h: Math.round(1024 * h / w), bg, fg }) }));
  face.position.z = 0.045; face.userData.noOutline = true; f.add(face); return fin(f, 0.008);
}

// ---------- bagian arsitektur ----------
export function createCorrugatedRoof({ w = 2.3, d = 1.35, pitch = 0.1, color = PALETTE.tin } = {}) {
  const N = Math.round(w / 0.09), sh = new THREE.Shape(); sh.moveTo(-w / 2, 0);
  for (let i = 0; i <= 2 * N; i++) sh.lineTo(-w / 2 + (w * i) / (2 * N), i % 2 ? 0.022 : 0);
  sh.lineTo(w / 2, -0.012); sh.lineTo(-w / 2, -0.012); sh.closePath();
  const geo = new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: false }); geo.translate(0, 0, -d / 2);
  const g = new THREE.Group(); g.add(new THREE.Mesh(geo, toon(color))); g.rotation.x = pitch; return fin(g, 0.006);
}
export function createPitchedRoof({ w = 4.6, d = 3.0, h = 1.1, color = 0xb5532f, overhang = 0.25 } = {}) {
  const hw = w / 2 + overhang, dd = d + overhang * 2, sh = new THREE.Shape(); sh.moveTo(-hw, 0); sh.lineTo(hw, 0); sh.lineTo(0, h); sh.closePath();
  const geo = new THREE.ExtrudeGeometry(sh, { depth: dd, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1 }); geo.translate(0, 0, -dd / 2);
  const g = new THREE.Group(); g.add(new THREE.Mesh(geo, toon(color)));
  const ridge = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, dd + 0.06, 8), toon(0x8a3b20)); ridge.rotation.x = Math.PI / 2; ridge.position.y = h; g.add(ridge);
  return fin(g, 0.014);
}
export function createHouse({ w = 3, h = 2.4, d = 3, wall = 0xf2d9a6, roof = 0xb5532f, seed = 1 } = {}) {
  const r = rng(seed), g = new THREE.Group();
  g.add(box(w, h, d, toon(wall), 0, h / 2, 0, 0.04));
  const rf = createPitchedRoof({ w, d, h: 0.9 + r() * 0.3, color: roof }); rf.position.y = h; 
  g.add(box(0.7, 1.5, 0.06, toon(0x7a4a2b), -w * 0.18, 0.75, d / 2 + 0.02));
  g.add(box(0.7, 0.7, 0.06, toon(0xcfe8f0), w * 0.22, h * 0.6, d / 2 + 0.02));
  fin(g, 0.014); g.add(rf); return g;
}
export function createCable(a, b, sag = 0.6, th = 0.012) {
  const m = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5); m.y -= sag;
  const m1 = new THREE.Vector3().lerpVectors(a, b, 0.25), m2 = new THREE.Vector3().lerpVectors(a, b, 0.75); m1.y -= sag * 0.75; m2.y -= sag * 0.75;
  return new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([a.clone(), m1, m, m2, b.clone()]), 24, th, 5), toon(0x14110f));
}
export function createUtilityPole({ h = 6.5 } = {}) {
  const g = new THREE.Group(), m = toon(0x6b6257);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, h, 10), m); pole.position.y = h / 2; g.add(pole);
  g.add(box(1.6, 0.1, 0.1, m, 0, h - 0.4, 0));
  const tips = [-0.7, 0, 0.7].map((x) => new THREE.Vector3(x, h - 0.3, 0));
  g.userData.tips = tips; return fin(g, 0.014);
}
export function createSky() {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(0x7bbcf0) }, horizon: { value: new THREE.Color(0xffe6b8) } },
    vertexShader: ['varying vec3 vP;', 'void main() {', '  vP = normalize(position);', '  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);', '}'].join('\n'),
    fragmentShader: ['uniform vec3 top;', 'uniform vec3 horizon;', 'varying vec3 vP;', 'void main() {', '  float t = smoothstep(0.0, 0.6, vP.y);', '  gl_FragColor = vec4(mix(horizon, top, t), 1.0);', '  #include <colorspace_fragment>', '}'].join('\n'),
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(180, 24, 16), mat); m.renderOrder = -1; m.userData.noOutline = true; return m;
}

// ---------- set A: gerobak Mang Ujang ----------
function buildSetA(reg, props, sway) {
  const set = new THREE.Group(); set.name = 'setA'; set.position.y = GROUND_Y;
  const red = toon(0xc23b2a), cream = toon(PALETTE.cream), rubber = toon(0x2a2623), wood = toon(PALETTE.wood);
  const cart = new THREE.Group(); cart.position.set(-2.6, 0, 1.2);
  const shell = new THREE.Group();
  shell.add(box(1.8, 0.62, 0.8, red, 0, 0.66, 0, 0.03), box(1.95, 0.05, 0.95, cream, 0, 0.995, 0, 0.015));
  for (const sx of [-1, 1]) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.31, 0.06, 20), wood); wheel.rotation.z = Math.PI / 2; wheel.position.set(sx * 0.98, 0.34, 0);
    const tire = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.035, 8, 24), rubber); tire.rotation.y = Math.PI / 2; tire.position.copy(wheel.position); shell.add(wheel, tire);
  }
  for (const [x, z] of [[-0.95, -0.4], [0.95, -0.4], [-0.95, 0.4], [0.95, 0.4]]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.4, 8), wood); p.position.set(x, COUNTER_Y + 0.7, z); shell.add(p); }
  const roof = createCorrugatedRoof({ w: 2.3, d: 1.35, pitch: 0.1 }); roof.position.y = COUNTER_Y + 1.42; shell.add(roof);
  const sign = fascia(1.7, 0.3, 'BAKSO MANG UJANG', '#c23b2a', '#fff6e0'); sign.position.set(0, COUNTER_Y + 1.2, 0.5);
  const glass = box(0.85, 0.5, 0.5, glassMat(), -0.5, COUNTER_Y + 0.25, -0.15); glass.userData.noOutline = true; glass.userData.noShadow = true;
  fin(shell); cart.add(shell, sign, glass);
  props.cartPot = createPot({ radius: 0.3, height: 0.38 }); props.cartPot.position.set(0.5, COUNTER_Y, 0); cart.add(props.cartPot);
  const ladle = createLadle(); ladle.position.set(0.88, COUNTER_Y, 0.28); ladle.rotation.y = -0.6; cart.add(ladle); props.ladle = ladle;
  const potSteam = spot(cart, reg, 'potSteamSpot', 0.5, COUNTER_Y + 0.38, 0); props.potSteam = createSteam({ height: 0.9, radius: 0.12, size: 0.07, count: 18 }); potSteam.add(props.potSteam);
  for (let i = 0; i < 3; i++) { const b = createBowl(); b.position.set(-0.85, COUNTER_Y + i * 0.05, 0.25); cart.add(b); } // tumpukan mangkuk kosong
  const cb = spot(cart, reg, 'cartBowlSpot', -0.35, COUNTER_Y, 0.28);
  props.cartBowl = createBowl(); cb.add(props.cartBowl);
  props.cartPlate = createPlate(); props.cartPlate.position.y = coverY(props.cartBowl, props.cartPlate) + 0.6; props.cartPlate.visible = false; cb.add(props.cartPlate); // diturunkan motion.js
  props.cartSteam = createSteam({ height: 0.5, radius: 0.07, size: 0.045, count: 12 }); props.cartSteam.position.y = props.cartBowl.userData.rimY; cb.add(props.cartSteam);
  set.add(cart); reg.cartCounterY = GROUND_Y + COUNTER_Y;
  // meja plastik + kursi, tembok ruko, pohon, lampu jalan
  const tbl = createTable({ w: 0.9, d: 0.6, h: 0.72, color: 0xdfe7ee }); tbl.position.set(-4.9, 0, 1.5); set.add(tbl);
  const c1 = createPlasticChair(); c1.position.set(-4.9, 0, 2.15); c1.rotation.y = Math.PI; const c2 = createPlasticChair(); c2.position.set(-4.9, 0, 0.85); set.add(c1, c2);
  const wall = new THREE.Group(); wall.add(box(6.8, 2.4, 0.3, toon(0xe8c872), -4.6, 1.2, -0.65, 0.03), box(2.0, 1.9, 0.1, toon(0x9aa3ad), -4.6, 0.95, -0.46));
  for (let i = 0; i < 9; i++) wall.add(box(2.0, 0.025, 0.12, toon(0x7f8892), -4.6, 0.15 + i * 0.2, -0.43));
  set.add(fin(wall));
  const tree = createFoliageCluster({ count: 26, spread: 1.4, size: 0.5, seed: 5 }); tree.position.set(-7.6, 0, 0.3); tree.scale.setScalar(1.5); set.add(tree); sway.push({ o: tree, ph: 0.4, amp: 0.012 });
  const lamp = createStreetLamp({ h: 4 }); lamp.position.set(-6.0, 0, 2.6); set.add(lamp);
  spot(set, reg, 'ujangSpot', -1.35, 0, 1.7); // Mang Ujang berdiri di sisi kanan depan gerobak
  ['custCart0', 'custCart1', 'custCart2'].forEach((n, i) => spot(set, reg, n, [-3.9, -3.3, -4.4][i], 0, [2.1, 2.7, 2.6][i], -0.3 + i * 0.3));
  for (let i = 0; i < 6; i++) spot(set, reg, 'queue' + i, -3.6 + 0.5 * i, 0, 2.45, Math.PI); // antrean menghadap gerobak
  return set;
}

// ---------- set B: kedai Koh Hendra ----------
function buildSetB(reg, props, sway, fanRef) {
  const set = new THREE.Group(); set.name = 'setB';
  const cx = 3.4, cz = -2.0, BW = 4.6, BD = 3.0, BH = 3.0, cream = toon(0xf6efe0), dark = toon(0x3d2b1f);
  const shell = new THREE.Group();
  shell.add(box(BW, 0.12, BD, toon(0xcab8a0), cx, 0.06, cz), box(BW, BH, 0.15, cream, cx, GROUND_Y + BH / 2, cz - BD / 2 + 0.07),
    box(0.15, BH, BD, cream, cx - BW / 2, GROUND_Y + BH / 2, cz), box(0.15, BH, BD, cream, cx + BW / 2, GROUND_Y + BH / 2, cz),
    box(BW, 0.1, BD, cream, cx, GROUND_Y + BH, cz), box(BW, 0.8, 0.15, toon(0x7a5a3f), cx, GROUND_Y + 0.4, cz + BD / 2 - 0.07),
    box(BW, 0.4, 0.15, dark, cx, GROUND_Y + BH - 0.2, cz + BD / 2 - 0.07));
  for (const x of [-2.3, -1.15, 0, 1.15, 2.3]) shell.add(box(0.06, 1.8, 0.1, dark, cx + x, GROUND_Y + 1.7, cz + BD / 2 - 0.07));
  fin(shell, 0.014);
  const gl = box(BW - 0.3, 1.8, 0.04, glassMat(), cx, GROUND_Y + 1.7, cz + BD / 2 - 0.07); gl.userData.noOutline = true; gl.userData.noShadow = true; set.add(shell, gl);
  const sign = fascia(3.6, 0.38, 'KEDAI BAKSO PREMIUM', '#2b2118', '#e9c46a'); sign.position.set(cx - 0.3, GROUND_Y + BH - 0.2, cz + BD / 2 + 0.03); set.add(sign);
  const roof = createPitchedRoof({ w: BW, d: BD, h: 1.1 }); roof.position.set(cx, GROUND_Y + BH + 0.05, cz); set.add(roof);
  const aw = new THREE.Group(); // kanopi bergaris
  for (let i = 0; i < 8; i++) aw.add(box(0.6, 0.05, 1.1, toon(i % 2 ? 0xf6efe0 : 0x8f2b2b), -2.1 + i * 0.6, 0, 0));
  aw.position.set(cx, GROUND_Y + 2.45, cz + BD / 2 + 0.5); aw.rotation.x = 0.3; set.add(fin(aw, 0.01));
  const shelf = createDisplayShelf({ w: 3.2, h: 2.2, d: 0.4, tiers: 4 }); shelf.position.set(cx, GROUND_Y, cz - BD / 2 + 0.35); set.add(shelf);
  const pb = createPorcelainBowl(); props.kedaiBowls = [];
  for (let t = 1; t <= 3; t++) for (const x of [-1.0, 0, 1.0]) {
    const b = pb.clone(); b.position.set(x, shelf.userData.tierY(t), 0); shelf.add(b);
    const p = createPlate({ radius: 0.29 }); p.position.set(x, shelf.userData.tierY(t) + b.userData.rimY - p.userData.restDrop + 0.6, 0); p.visible = false; shelf.add(p);
    props.kedaiBowls.push({ bowl: b, plate: p });
  }
  for (const x of [2.3, 4.5]) {
    const t = createTable({ w: 0.9, d: 0.9, h: 0.74, color: 0xffffff }); t.position.set(x, GROUND_Y, cz + 0.2); set.add(t);
    const ch = createPlasticChair({ color: 0x7a4a2b }); ch.position.set(x, GROUND_Y, cz + 0.95); ch.rotation.y = Math.PI; set.add(ch);
  }
  for (const [i, x] of [-1.2, 0, 1.2].entries()) { // lampu gantung
    const l = new THREE.Group(); l.position.set(cx + x, GROUND_Y + BH - 0.05, cz + 0.2);
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.5, 5), toon(0x14110f)); cord.position.y = -0.25;
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffe9a8 })); bulb.position.y = -0.58; bulb.userData.noOutline = true; bulb.userData.noShadow = true;
    l.add(cord, bulb); set.add(l); sway.push({ o: l, ph: i * 1.3, amp: 0.05 });
  }
  const fan = new THREE.Group(); fan.position.set(cx, GROUND_Y + BH - 0.12, cz - 0.5); fan.add(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.1, 10), dark));
  for (let i = 0; i < 4; i++) { const bl = box(0.7, 0.02, 0.14, toon(0x7a5a3f), 0.4, -0.03, 0); const a = new THREE.Group(); a.rotation.y = (i * Math.PI) / 2; a.add(bl); fan.add(a); }
  set.add(fin(fan, 0.008)); fanRef.fan = fan;
  const tt = createTable({ w: 0.9, d: 0.9, h: 0.74, color: 0xffffff }); tt.position.set(3.5, GROUND_Y, 1.5); set.add(tt);
  for (const [z, ry] of [[2.25, Math.PI], [0.75, 0]]) { const ch = createPlasticChair({ color: 0x7a4a2b }); ch.position.set(3.5, GROUND_Y, z); ch.rotation.y = ry; set.add(ch); }
  const hb = spot(set, reg, 'hendraBowlSpot', 3.5, GROUND_Y + 0.74, 1.5);
  props.hendraBowl = createPorcelainBowl(); fillBowl(props.hendraBowl, { bakso: 3, seed: 9 }); hb.add(props.hendraBowl);
  props.hendraSteam = createSteam({ height: 0.5, radius: 0.07, size: 0.045, count: 12 }); props.hendraSteam.position.y = props.hendraBowl.userData.rimY; hb.add(props.hendraSteam);
  for (const x of [5.95]) { const f = createFoliageCluster({ count: 14, spread: 0.6, size: 0.25, seed: 8 + x }); f.position.set(x, GROUND_Y, 2.4); set.add(f); sway.push({ o: f, ph: x, amp: 0.02 }); }
  spot(set, reg, 'hendraSpot', 2.4, GROUND_Y, 2.2);
  ['custKedai0', 'custKedai1', 'custKedai2'].forEach((n, i) => spot(set, reg, n, [4.7, 5.3, 5.0][i], GROUND_Y, [2.0, 2.5, 1.2][i], 0.2));
  return set;
}

// ---------- set C: jalan, latar rumah, bukit, tiang listrik ----------
function buildSetC(reg) {
  const set = new THREE.Group(); set.name = 'setC'; const shell = new THREE.Group();
  shell.add(box(90, 0.1, 8, toon(0x4a4d55), 0, -0.05, 7), box(90, 0.12, 3.5, toon(0xd9cfc0), 0, 0.06, 1.25), box(90, 0.16, 0.18, toon(0xf0e8da), 0, 0.08, 3.1));
  const gnd = box(120, 0.1, 60, toon(0xb9c47a), 0, -0.06, -32); shell.add(gnd);
  for (let i = -8; i <= 8; i++) shell.add(box(1.2, 0.01, 0.14, toon(0xf6efe0), i * 3.4, 0.005, 7));
  set.add(fin(shell, 0.01));
  const r = rng(21), walls = [0xf2d9a6, 0xc9e0d0, 0xf0b8a0, 0xd8d0f0, 0xf6e0a0, 0xa9d0e8], roofs = [0xb5532f, 0x7a4a2b, 0x5a6f8a];
  for (let i = 0; i < 9; i++) { const h = createHouse({ w: 2.8 + r() * 1.4, h: 2.2 + r() * 0.8, d: 3, wall: walls[i % 6], roof: roofs[i % 3], seed: i + 3 }); h.position.set(-20 + i * 5 + r() * 1.2, 0, -12 - r() * 2); set.add(h); }
  for (let i = 0; i < 6; i++) { const t = createFoliageCluster({ count: 20, spread: 1.6, size: 0.55, seed: 30 + i }); t.position.set(-16 + i * 6.5, 0, -8); t.scale.setScalar(1.6); set.add(t); }
  for (const [x, s] of [[-24, 1], [10, 1.3], [38, 1.1]]) { const hill = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12), toon(0x6fa8a0)); hill.scale.set(26 * s, 7 * s, 8); hill.position.set(x, -1, -46); hill.userData.noOutline = true; set.add(hill); }
  const poles = [-13, -1.0, 13].map((x) => { const p = createUtilityPole(); p.position.set(x, 0, 0.1); set.add(p); return p; });
  for (let k = 0; k < 2; k++) for (let i = 0; i < 3; i++) {
    const a = poles[k].userData.tips[i].clone().add(poles[k].position), b = poles[k + 1].userData.tips[i].clone().add(poles[k + 1].position);
    set.add(createCable(a, b, 0.6));
  }
  return set;
}

// ---------- cahaya, mood per beat ----------
const M = (key, keyI, keyPos, hemiSky, hemiGround, hemiI, rim, rimI, fog, fogD, skyTop, skyHor, exp) => ({ key, keyI, keyPos, hemiSky, hemiGround, hemiI, rim, rimI, fog, fogD, skyTop, skyHor, exp });
export const MOODS = {
  hook: M(0xffe2b0, 2.6, [-6, 8, 9], 0xbfe3ff, 0xe9d3a8, 0.85, 0xffd9a0, 1.1, 0xf4e1c1, 0.012, 0x7bbcf0, 0xffe6b8, 1.05),
  skeptic: M(0xe6efff, 2.0, [4, 9, 10], 0xaecbe6, 0xb9b4a6, 0.8, 0xa8c4ff, 0.9, 0xcfd9e4, 0.016, 0x8da8c4, 0xd6dde4, 0.98),
  explain: M(0xffd79a, 2.9, [-5, 7, 9], 0xcfe6f5, 0xe6c88f, 0.8, 0xffc98a, 1.2, 0xf0d8b0, 0.01, 0x78b5e6, 0xffdca0, 1.05),
  dusk: M(0xff9a5a, 2.2, [-9, 3.5, 6], 0x9fb0e0, 0xd9a07a, 0.7, 0xff8f6a, 1.3, 0xe8b08a, 0.014, 0x4a5a9a, 0xff9a6a, 1.0),
  wrap: M(0xffc46b, 3.0, [-8, 4.5, 8], 0xb9c6ee, 0xf0c288, 0.8, 0xffb36b, 1.3, 0xf2c99a, 0.011, 0x7a8fcf, 0xffb36b, 1.05),
};
export const BEAT_MOOD = { B1: 'hook', B2: 'skeptic', B3: 'explain', B4: 'dusk', B5: 'wrap' };
export function createLightRig(scene) {
  const hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1), key = new THREE.DirectionalLight(0xffffff, 2), rim = new THREE.DirectionalLight(0xffffff, 1), fill = new THREE.DirectionalLight(0xbcd4ff, 0.35);
  key.castShadow = true; key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -10, right: 10, top: 8, bottom: -8, near: 1, far: 45 });
  key.shadow.bias = -0.0004; key.shadow.normalBias = 0.03; key.shadow.radius = 4;
  rim.position.set(6, 5, -8); fill.position.set(8, 3, 10);
  scene.add(hemi, key, key.target, rim, fill); return { hemi, key, rim, fill, dim: 0 };
}
const _t = new THREE.Color();
const mix = (dst, a, b, t) => dst.set(a).lerp(_t.set(b), t);
export function applyMood(world, a, b = a, t = 0) { // blend mood a -> b; dipanggil tiap frame oleh main.js
  const A = MOODS[a], B = MOODS[b], L = (x, y) => x + (y - x) * t, { rig, scene } = world, dim = 1 - 0.55 * rig.dim;
  mix(rig.key.color, A.key, B.key, t); rig.key.intensity = L(A.keyI, B.keyI) * dim;
  rig.key.position.set(L(A.keyPos[0], B.keyPos[0]), L(A.keyPos[1], B.keyPos[1]), L(A.keyPos[2], B.keyPos[2]));
  mix(rig.hemi.color, A.hemiSky, B.hemiSky, t); mix(rig.hemi.groundColor, A.hemiGround, B.hemiGround, t); rig.hemi.intensity = L(A.hemiI, B.hemiI) * dim;
  mix(rig.rim.color, A.rim, B.rim, t); rig.rim.intensity = L(A.rimI, B.rimI);
  mix(scene.fog.color, A.fog, B.fog, t); scene.fog.density = L(A.fogD, B.fogD) * (1 + rig.dim * 1.5);
  mix(world.sky.material.uniforms.top.value, A.skyTop, B.skyTop, t); mix(world.sky.material.uniforms.horizon.value, A.skyHor, B.skyHor, t);
  world.exposure = L(A.exp, B.exp);
}
export function cutawayMode(world, target, amount) { // 0..1: redupkan lingkungan + X-ray pada target; lalu panggil applyMood lagi
  world.rig.dim = amount; if (target) setXray(target, amount > 0.5, 0.2);
}

// ---------- perakitan dunia ----------
export function buildWorld() {
  const scene = new THREE.Scene(), anchors = {}, props = {}, sway = [], fanRef = {};
  scene.fog = new THREE.FogExp2(0xf4e1c1, 0.012);
  const sky = createSky(); scene.add(sky);
  const A = buildSetA(anchors, props, sway), B = buildSetB(anchors, props, sway, fanRef), C = buildSetC(anchors);
  scene.add(C, A, B);
  // meja depan untuk hook: dua mangkuk bersebelahan di tengah diorama
  const hook = new THREE.Group(); hook.position.set(0, GROUND_Y, 2.3); const ht = createTable({ w: 1.2, d: 0.6, h: 0.75, color: 0xe9e2cf }); hook.add(ht);
  for (const [n, x, mk] of [['hookL', -0.3, createBowl], ['hookR', 0.3, createPorcelainBowl]]) {
    const sp = spot(hook, anchors, n + 'Spot', x, 0.75, 0), b = mk(); fillBowl(b, { bakso: 4, seed: n === 'hookL' ? 7 : 11 }); sp.add(b); props[n + 'Bowl'] = b;
    const pl = createPlate({ radius: n === 'hookL' ? 0.25 : 0.29 }); pl.position.y = coverY(b, pl) + 0.6; pl.visible = false; sp.add(pl); props[n + 'Plate'] = pl;
    const st = createSteam({ height: 0.5, radius: 0.07, size: 0.045, count: 12 }); st.position.y = b.userData.rimY; sp.add(st); props[n + 'Steam'] = st;
  }
  props.cartContents = fillBowl(props.cartBowl, { bakso: 4, seed: 13 }); props.cartContents.visible = false; // motion.js: tampilkan mi+bakso (susun), lalu 'broth' (tuang kuah)
  scene.add(hook);
  const world = { scene, sky, sets: { A, B, C }, props, anchors, sway, fan: fanRef.fan, rig: createLightRig(scene), exposure: 1.05,
    steams: { pot: props.potSteam, cart: props.cartSteam, hookL: props.hookLSteam, hookR: props.hookRSteam, hendra: props.hendraSteam },
    steamI: { pot: 1, cart: 0, hookL: 1, hookR: 0.15, hendra: 0.15 } };
  scene.traverse((m) => { if (m.isMesh && m.userData.noShadow) m.castShadow = false; });
  applyMood(world, 'hook'); return world;
}
export function updateWorld(world, frame, fps = 30) { // gerak lingkungan deterministik: uap, dedaunan, lampu, kipas
  const t = frame / fps;
  for (const k in world.steams) updateSteam(world.steams[k], frame, fps, world.steamI[k]);
  for (const s of world.sway) s.o.rotation.z = Math.sin(t * 1.3 + s.ph) * s.amp;
  world.fan.rotation.y = t * 4;
}
export function createRenderer(canvas = null, { width = W, height = H, pixelRatio = 1 } = {}) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  r.setPixelRatio(pixelRatio); r.setSize(width, height, false); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
  r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05; return r;
}
export function createCamera() { const c = new THREE.PerspectiveCamera(36, W / H, 0.05, 300); c.position.set(0, 2.4, 12); c.lookAt(0, 1.2, 0); return c; }
