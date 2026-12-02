// GIFs of the machete's cut for the designer to judge: the study model's `melee` clip with the crescent
// of wind (src/fx/slashFx.js), on a ground of the game's colour (the wind is pale: it cannot be seen on
// the studies' light backdrop). Three views in a row: front, side, the game's camera.
//   110: as the game plays it - the whole clip in CONFIG.melee.time, posed 12 times a second (stop-motion)
//   111: smooth and 4 times slower, to judge the move
//   112: the game camera alone, close, as the game plays it, three times over
// Usage: node tools/render-cut.mjs   (after node tools/build-roblin.mjs) -> tests/screens/cut/
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { CONFIG } = await import(pathToFileURL(path.join(root, 'src', 'config.js')));
const glb = 'tests/screens/roblin/model/roblin.glb', outDir = path.join(root, 'tests', 'screens', 'cut');
fs.mkdirSync(outDir, { recursive: true });
const clip = JSON.parse(fs.readFileSync(path.join(root, 'tests', 'screens', 'roblin', 'model', 'clips.json'), 'utf8')).find((c) => c.name === 'melee');

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.json': 'application/json', '.glb': 'model/gltf-binary' };
const server = http.createServer((req, res) => {
  const file = path.join(root, decodeURIComponent(req.url.split('?')[0]));
  if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, r));

const size = 1.25, GD = size * 5.5, BG = 0x7a3f2c, base = { kind: 'model', glbs: [glb], bg: BG, ink: '#fff3dc', stand: size * 2.3, standColor: 0x96503a, clip: 'melee', time: 0, fx: 'slash' };
const eye = (label, yaw, more = {}) => ({ ...base, yaw, pitch: 0.12, dist: size * 5.6, camY: size * 0.5, lookY: size * 0.45, label, ...more });
const gameCam = (label, yaw, d = GD) => ({ ...base, yaw, pitch: 0, fov: 26, cam: { pos: [0, size * 0.45 + d * Math.SQRT1_2, d * Math.SQRT1_2], down: 45 }, label });
const FPS = 25, T = CONFIG.melee.time, POSE = 1 / CONFIG.player.view.stop.fps;
const JOBS = [
  { num: 110, file: 'cut_game_speed', w: 420, views: (n) => [eye(n + ' the cut, as in the game, front', 0), eye(n + ' side', Math.PI / 2), gameCam(n + ' game camera', 0.5, GD * 1.3)], secs: T, stop: true, reps: 3 },
  { num: 111, file: 'cut_slow', w: 420, views: (n) => [eye(n + ' the cut, 4x slower, front', 0), eye(n + ' side', Math.PI / 2), gameCam(n + ' game camera', 0.5, GD * 1.3)], secs: T * 4, stop: false, reps: 1 },
  { num: 113, file: 'cut_faster_game_camera', w: 620, views: (n) => [gameCam(n + ' the cut, 0.4 s, game camera', -0.6, GD * 1.05), gameCam(n + ' aiming the other way', 2.4, GD * 1.05)], secs: T, stop: true, reps: 3 },
];
const only = process.env.ONLY ? process.env.ONLY.split(',').map(Number) : null;
const browser = await chromium.launch({ channel: 'msedge', args: ['--ignore-gpu-blocklist', '--enable-gpu'] });
const errors = [];
for (const J of JOBS) {
  if (only && !only.includes(J.num)) continue;
  const cfg = { w: J.w, h: 460, views: J.views(J.num) };
  const page = await browser.newPage({ viewport: { width: cfg.w * cfg.views.length, height: cfg.h } });
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error' && !/favicon/.test(m.location().url)) errors.push(m.text()); });
  await page.goto('http://localhost:' + server.address().port + '/tools/model-viewer.html?cfg=' + encodeURIComponent(JSON.stringify(cfg)));
  await page.waitForFunction(() => window.__ready, null, { timeout: 30000 });
  const dir = path.join(outDir, 'frames_' + J.num); fs.mkdirSync(dir, { recursive: true });
  const frames = Math.round(J.secs * FPS), rest = 12; let f = 0;
  for (let r = 0; r < J.reps; r++) for (let k = 0; k < frames + rest; k++) {
    let s = (k / FPS / J.secs) * T, sFx = s; // seconds into the swing, in the game's time (sFx: the crescent's, which goes on after the swing)
    if (J.stop) { s = Math.floor(s / POSE + 1e-6) * POSE; sFx = s; }
    s = Math.min(T, s); // (held between the poses; the swing's first frame is always a pose)
    await page.evaluate(([tt, kk]) => window.__setTime(tt, kk), [k >= frames ? 0 : Math.min(clip.duration - 1e-4, (s / T) * clip.duration), sFx / T]); // (after it: standing, as the game's gait takes him back)
    await page.screenshot({ path: path.join(dir, String(f++).padStart(4, '0') + '.png') });
  }
  await page.close();
  const out = path.join(outDir, J.num + '_' + J.file + '.gif');
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', path.join(dir, '%04d.png'), '-vf', 'split[a][b];[a]palettegen[p];[b][p]paletteuse', out]);
  if (!process.env.KEEP) fs.rmSync(dir, { recursive: true });
  console.log('gif', out);
}
await browser.close(); server.close();
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
