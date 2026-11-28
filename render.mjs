// render.mjs - render frame (Playwright + Chromium SwiftShader) lalu encode segmen H.264 dengan ffmpeg.
// Contoh: node render.mjs --shard=0 --shards=6 | node render.mjs --from=0 --to=210 --tag=preview [--scale=0.5]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright';

const A = Object.fromEntries(process.argv.slice(2).map((a) => { const [k, v = '1'] = a.replace(/^--/, '').split('='); return [k, v]; }));
const ROOT = process.cwd(), FPS = 30, scale = parseFloat(A.scale || '1');
const W = Math.round(1080 * scale / 2) * 2, H = Math.round(1920 * scale / 2) * 2;
const TOTAL = JSON.parse(fs.readFileSync('timing.json', 'utf8')).totalFrames;
const shards = +(A.shards || 1), shard = +(A.shard || 0);
const from = A.from !== undefined ? +A.from : Math.floor((TOTAL * shard) / shards);
const to = A.to !== undefined ? +A.to : Math.floor((TOTAL * (shard + 1)) / shards); // eksklusif
const tag = A.tag || String(shard).padStart(2, '0');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.mp3': 'audio/mpeg' };

const server = http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]).replace(/^\//, '') || 'index.html');
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: W, height: H } });
page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) console.log('[page]', m.text().slice(0, 300)); });
page.on('pageerror', (e) => { console.error('[pageerror]', e); process.exitCode = 1; });
await page.goto(`http://127.0.0.1:${port}/index.html?scale=${scale}`);
await page.waitForFunction(() => window.ready === true, null, { timeout: 120000 });

fs.mkdirSync('frames', { recursive: true }); fs.mkdirSync('out', { recursive: true });
console.log(`render ${from}..${to - 1} (${to - from} frame) @ ${W}x${H}`);
const t0 = Date.now();
for (let f = from; f < to; f++) {
  const url = await page.evaluate((i) => { window.renderFrame(i); return document.getElementById('c').toDataURL('image/jpeg', 0.96); }, f);
  fs.writeFileSync(`frames/f_${String(f).padStart(6, '0')}.jpg`, Buffer.from(url.split(',')[1], 'base64'));
  if ((f - from) % 25 === 0) console.log(`frame ${f}/${to - 1} (${((Date.now() - t0) / 1000).toFixed(0)}s)`);
}
await browser.close(); server.close();
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-start_number', String(from), '-i', 'frames/f_%06d.jpg',
  '-frames:v', String(to - from), '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-pix_fmt', 'yuv420p', '-g', '30', '-keyint_min', '30',
  '-sc_threshold', '0', '-x264-params', 'open-gop=0', '-r', String(FPS), `out/seg_${tag}.mp4`], { stdio: 'inherit' });
console.log(`selesai out/seg_${tag}.mp4 dalam ${((Date.now() - t0) / 1000).toFixed(0)}s`);
