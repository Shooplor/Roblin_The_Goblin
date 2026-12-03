// Pictures of the splash's study: Roblin's ship floating in space (tools/splash-study.html), numbered and
// named, into tests/screens/splash/. Build the ship's study model first: node tools/build-ship.mjs
// Usage: node tools/render-splash.mjs [--gif]      SHOTS=222,224 picks some
// Uses the installed Microsoft Edge and ffmpeg (for the GIFs).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, 'tests', 'screens', 'splash'); fs.mkdirSync(outDir, { recursive: true });
const gifs = process.argv.includes('--gif'), only = process.env.SHOTS ? process.env.SHOTS.split(',').map(Number) : null;

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.glb': 'model/gltf-binary' };
const server = http.createServer((req, res) => {
  const file = path.join(root, decodeURIComponent(req.url.split('?')[0]));
  if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, r));

// the views: how the ship lies (yaw: its nose turned to the viewer's left), where it is, where the camera stands
const three = { ship: { yaw: -0.8, pitch: 0.04 }, cam: { pos: [0, 7.5, 33], look: [0, 0, 0], fov: 30 } };
const right = { ship: { yaw: -1.0, pitch: 0.04, at: [10.5, -6, -10] }, cam: { pos: [0, 6, 36], look: [0, 0, 0], fov: 30 } };
const nose = { ship: { yaw: -0.22, pitch: 0.02 }, cam: { pos: [0, 4.5, 27], look: [0, 0.3, 0], fov: 30 } };
// the splash as the designer described it (2026-12-03): the title, the ship far off under it, one button under the ship
const far = { ship: { yaw: -0.5, pitch: 0.03 }, cam: { pos: [0, 5, 120], look: [0, 4.2, 0], fov: 30 }, title: 'one' };
const STILLS = [
  [229, 'the splash: the ship far off, one button', { ...far }],
  [231, 'the fly-in, on the way', { ...far, zoom: 0.8 }],
  [232, 'the fly-in, coming through the window', { ...far, zoom: 1.22 }],
  [222, 'the ship in space', { ...three }],
  [223, 'with the red planet below', { ...three, planet: true }],
  [224, 'the ship to the right, a MOCK of the menu over it', { ...right, title: true }],
  [225, 'the same with the planet', { ...right, planet: true, title: true }],
  [226, 'nose on: where the fly-in would begin', { ...nose, planet: true }],
];
const FLY = [ // [number, name, view, how many times slower]
  [233, 'ENTER SHIP: the fly-in and the fade', { ...far }, 1],
  [234, 'the same, 4 times slower', { ...far }, 4],
];
const GIFS = [
  [227, 'floating', { ...three }, 20],
  [228, 'floating over the planet', { ...three, planet: true }, 20],
];

const gpu = process.env.SMOKE_GPU !== '0';
const browser = await chromium.launch({ ...(gpu ? { channel: 'msedge' } : {}), args: gpu ? ['--ignore-gpu-blocklist', '--enable-gpu'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const errors = [];
async function open(cfg) {
  const page = await browser.newPage({ viewport: { width: cfg.w, height: cfg.h } });
  page.on('console', (m) => { if (m.type() === 'error' && !/favicon|fonts\.g/.test(m.location().url)) errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(`http://localhost:${server.address().port}/tools/splash-study.html?cfg=${encodeURIComponent(JSON.stringify(cfg))}`);
  await page.waitForFunction(() => window.__ready, null, { timeout: 60000 }).catch(() => errors.push('the study never finished'));
  await page.waitForTimeout(200);
  return page;
}
for (const [num, name, view] of STILLS) {
  if (only && !only.includes(num)) continue;
  const page = await open({ w: 1280, h: 720, label: `${num} ${name}`, t: 3, ...view });
  await page.screenshot({ path: path.join(outDir, `splash_${num}.png`) }); await page.close(); console.log('shot', num);
}
if (gifs) for (const [num, name, view, secs] of GIFS) {
  if (only && !only.includes(num)) continue;
  const page = await open({ w: 800, h: 450, label: `${num} ${name}`, t: 0, ...view });
  const dir = path.join(outDir, 'frames' + num); fs.mkdirSync(dir, { recursive: true });
  const FPS = 12, n = secs * FPS;
  for (let k = 0; k < n; k++) { await page.evaluate((t) => window.__setTime(t), k / FPS); await page.screenshot({ path: path.join(dir, String(k).padStart(4, '0') + '.png') }); }
  await page.close();
  const out = path.join(outDir, `splash_${num}_float.gif`);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', path.join(dir, '%04d.png'), '-vf', 'split[a][b];[a]palettegen=max_colors=128[p];[b][p]paletteuse=dither=bayer:bayer_scale=4', out]);
  fs.rmSync(dir, { recursive: true }); console.log('gif', out);
}
// the fly-in: a second of the splash standing, the press, the flight, the dark, the interior
if (gifs) for (const [num, name, view, slow] of FLY) {
  if (only && !only.includes(num)) continue;
  const page = await open({ w: 800, h: 450, label: `${num} ${name}`, t: 0, ...view });
  const dir = path.join(outDir, 'frames' + num); fs.mkdirSync(dir, { recursive: true });
  const FPS = 25, before = slow > 1 ? 0.4 : 1.2, len = 1.3 + 0.24 + 0.06 + 0.35 + 0.9, n = Math.round((before + len * slow) * FPS);
  for (let k = 0; k < n; k++) { const t = k / FPS, z = t < before ? null : (t - before) / slow; await page.evaluate(([a, b]) => window.__setTime(a, b), [3 + Math.min(t, before) + (z || 0), z]); await page.screenshot({ path: path.join(dir, String(k).padStart(4, '0') + '.png') }); }
  await page.close();
  const out = path.join(outDir, `splash_${num}_fly.gif`);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', path.join(dir, '%04d.png'), '-vf', 'split[a][b];[a]palettegen=max_colors=160[p];[b][p]paletteuse=dither=bayer:bayer_scale=4', out]);
  fs.rmSync(dir, { recursive: true }); console.log('gif', out);
}
await browser.close(); server.close();
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
