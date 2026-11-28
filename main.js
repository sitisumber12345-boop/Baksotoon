// main.js (SEMENTARA) - orkestrator minimal: dunia + mood per beat + dolly kamera placeholder.
// Akan diganti versi penuh yang menyambung paint.js, characters.js, motion.js (31 shot PLAN.md).
import * as Wd from './world3d.js';
const q = new URLSearchParams(location.search), scale = parseFloat(q.get('scale') || '1'), FPS = 30;
const W = Math.round(1080 * scale / 2) * 2, H = Math.round(1920 * scale / 2) * 2;
const T = await (await fetch('./timing.json')).json();
const renderer = Wd.createRenderer(document.getElementById('c'), { width: W, height: H });
const cam = Wd.createCamera(); cam.aspect = W / H;
const world = Wd.buildWorld();
const clamp01 = (x) => Math.min(1, Math.max(0, x)), ease = (x) => x * x * (3 - 2 * x), lerp = (a, b, t) => a + (b - a) * t;
function mood(f) {
  const bs = T.beats; let i = 0; bs.forEach((b, k) => { if (f >= b.startFrame) i = k; });
  const cur = Wd.BEAT_MOOD[bs[i].id], prev = i > 0 ? Wd.BEAT_MOOD[bs[i - 1].id] : cur;
  return [prev, cur, ease(clamp01((f - bs[i].startFrame) / 20))];
}
window.TOTAL_FRAMES = T.totalFrames;
window.renderFrame = (f) => { // deterministik: hanya bergantung pada f
  const k = ease(clamp01(f / 90));
  cam.position.set(lerp(0.9, 0.3, k), lerp(3.6, 2.2, k), lerp(15.5, 9.5, k)); cam.fov = lerp(58, 38, k); cam.updateProjectionMatrix();
  cam.lookAt(lerp(1.0, 0.2, k), lerp(1.5, 1.2, k), lerp(0, 1.6, k));
  Wd.applyMood(world, ...mood(f)); Wd.updateWorld(world, f, FPS);
  renderer.toneMappingExposure = world.exposure; renderer.render(world.scene, cam);
};
window.renderFrame(0); window.ready = true;
