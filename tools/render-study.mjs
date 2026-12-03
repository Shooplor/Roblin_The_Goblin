// Pictures of a model under study (CLAUDE.md "Прво студија"): numbered, named views and a turning
// GIF, from tests/screens/<name>/model/<name>.glb into tests/screens/<name>/.
// Usage: node tools/render-study.mjs <name> [size m] [--gif]
// Uses tools/model-viewer.html, the installed Microsoft Edge and ffmpeg (for the GIFs).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const name = process.argv[2], size = Number(process.argv[3]) || 1.5, gif = process.argv.includes('--gif'), clipsOnly = process.argv.includes('--clips');
const outDir = path.join(root, 'tests', 'screens', name);
const glb = `tests/screens/${name}/model/${name}.glb`;
const BG = 0xe9e2d2; // a warm light backdrop: the toys are light and matte

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.glb': 'model/gltf-binary' };
const server = http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0]);
  const file = path.join(root, url);
  if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, r));

const OFF = Number(process.env.NUM || 0); // added to every picture's number (a second version keeps its own numbers)
const v = (label, yaw, more = {}) => ({ kind: 'model', glbs: [glb], yaw, pitch: 0.12, dist: size * 3.3, camY: size * 0.5, lookY: size * 0.5, bg: BG, ink: '#3a2e29', stand: size * 0.55, ...more, label: label.replace(/^\d+/, (n) => Number(n) + OFF) });
const T = { arm_l: [0, 0, Math.PI / 2], arm_r: [0, 0, -Math.PI / 2] }; // the sheet's T-pose
const GD = size * 5.5, GAME = { pitch: 0, fov: 26, cam: { pos: [0, size * 0.45 + GD * Math.SQRT1_2, GD * Math.SQRT1_2], down: 45 } }; // the game's camera: 45 degrees down, further off
const SHOTS = {
  '01_turn': { w: 460, h: 520, views: [v('1 front', 0), v('2 side', Math.PI / 2), v('3 back', Math.PI), v('4 three-quarter', -0.6)] },
  '02_tpose': { w: 620, h: 520, views: [v('5 T-pose front', 0, { rot: T, pitch: 0 }), v('6 T-pose back', Math.PI, { rot: T, pitch: 0 })] },
  '03_close': { w: 560, h: 520, views: [v('7 face', 0, { dist: size * 1.5, camY: size * 0.82, lookY: size * 0.8, pitch: 0.05 }), v('8 face three-quarter', -0.6, { dist: size * 1.5, camY: size * 0.82, lookY: size * 0.8, pitch: 0.05 }), v('9 back pack', Math.PI - 0.5, { dist: size * 2.2, camY: size * 0.75, lookY: size * 0.6 })] },
  '05_detail': { w: 560, h: 520, views: [v('16 hand', -1.0, { dist: size * 1.3, camY: size * 0.2, lookY: size * 0.16, lookX: size * 0.2, pitch: 0.05 }), v('17 shoulder and seams', 0.9, { dist: size * 1.4, camY: size * 0.62, lookY: size * 0.56 }), v('18 folds, lower body', 0.35, { dist: size * 1.7, camY: size * 0.3, lookY: size * 0.27 })] },
  '06_patches': { w: 560, h: 520, views: [v('19 knee patch', 0.5, { dist: size * 1.3, camY: size * 0.26, lookY: size * 0.22 }), v('20 elbow patch', 2.15, { dist: size * 1.4, camY: size * 0.62, lookY: size * 0.58 }), v('33 dent and hose', Math.PI + 0.9, { dist: size * 1.25, camY: size * 0.95, lookY: size * 0.84, pitch: 0.3 }), v('34 tears and tape', 0.15, { dist: size * 1.5, camY: size * 0.42, lookY: size * 0.4 }), v('32 wrench', -1.0, { dist: size * 1.5, camY: size * 0.3, lookY: size * 0.28, lookX: size * 0.12 }), v('31 shoulder guard', 0.9, { dist: size * 1.5, camY: size * 0.78, lookY: size * 0.68 })] },
  '04_game': { w: 460, h: 520, views: [v('10 game camera', 0.5, GAME), v('11 game camera, back', Math.PI + 0.5, GAME), v('12 from above', 0, { pitch: 1.2, dist: size * 3.6 }), v('13 wire', -0.6, { wire: true, bg: 0x1c1c1e, ink: '#e8e4da', stand: 0 })] },
};
let OWN_TURN = null; // (views.json "turn": { w, h, nums: [a, b], labels, more: [view, view] } - a model too big for the figure's turning views, like a room, brings its own two)
// a model may bring its own close-ups (model/views.json: { shot: { w, h, views: [[label, yaw, { dist, camY, lookY, lookX: in the figure's heights, ... }]] } }): they replace the scientist's
{ const own = path.join(outDir, 'model', 'views.json'); if (fs.existsSync(own)) for (const [n, c] of Object.entries(JSON.parse(fs.readFileSync(own, 'utf8')))) if (n === 'turn') OWN_TURN = c; else SHOTS[n] = { w: c.w, h: c.h, views: c.views.map(([label, yaw, more]) => v(label, yaw, Object.fromEntries(Object.entries(more).map(([k, x]) => [k, ['dist', 'camY', 'lookY', 'lookX'].includes(k) ? x * size : x])))) }; }
const only = process.env.SHOTS ? process.env.SHOTS.split(',') : null;
const gpu = process.env.SMOKE_GPU !== '0';
const browser = await chromium.launch({ ...(gpu ? { channel: 'msedge' } : {}), args: gpu ? ['--ignore-gpu-blocklist', '--enable-gpu'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const errors = [];
async function shot(cfg, file) {
  const page = await browser.newPage({ viewport: { width: cfg.w * cfg.views.length, height: cfg.h } });
  page.on('console', (m) => { if (m.type() === 'error' && !/favicon/.test(m.location().url)) errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(`http://localhost:${server.address().port}/tools/model-viewer.html?cfg=${encodeURIComponent(JSON.stringify(cfg))}`);
  await page.waitForFunction(() => window.__ready, null, { timeout: 30000 }).catch(() => errors.push('the viewer never finished'));
  await page.waitForTimeout(150);
  await page.screenshot({ path: file });
  await page.close();
}
for (const [n, cfg] of clipsOnly ? [] : Object.entries(SHOTS)) { if (only && !only.includes(n)) continue; await shot(cfg, path.join(outDir, `${name}_${n}.png`)); console.log('shot', n); }
if (gif) {
  // 14: turning at eye level; 15: turning under the game's camera
  for (const [num, label, more] of OWN_TURN ? OWN_TURN.nums.map((n, k) => [n, OWN_TURN.labels[k], OWN_TURN.more[k]]) : [[14, 'turn', {}], [15, 'turn, game camera', GAME]]) {
    const dir = path.join(outDir, 'frames' + num); fs.mkdirSync(dir, { recursive: true });
    const N = 36;
    for (let k = 0; k < N; k++) await shot({ w: OWN_TURN?.w || 460, h: OWN_TURN?.h || 520, views: (OWN_TURN?.row || [{}]).map(({ tag, ...r }, i) => v(tag ? (i ? tag : `${num} ${label}: ${tag}`) : `${num} ${label}`, (k / N) * Math.PI * 2, { ...more, ...r })) }, path.join(dir, String(k).padStart(3, '0') + '.png')); // (turn.row [{ tag, ...view }]: several things side by side, each turning on its own middle - a prop's variants)
    const out = path.join(outDir, `${name}_${num + OFF}_turn.gif`);
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '12', '-i', path.join(dir, '%03d.png'), '-vf', 'split[a][b];[a]palettegen[p];[b][p]paletteuse', out]);
    fs.rmSync(dir, { recursive: true });
    console.log('gif', out);
  }
}
// --clips: every clip of the model as a GIF from the front, the side and the game's camera (one row),
// the quick ones again slowed down. CLIPS in the model's folder: clips.json [{ num, name, duration, loop, slow }]
if (clipsOnly) {
  const list = JSON.parse(fs.readFileSync(path.join(outDir, 'model', 'clips.json'), 'utf8')), want = process.env.CLIPS ? process.env.CLIPS.split(',') : null;
  for (const c of list) for (const slow of c.slow ? [1, c.slow] : [1]) {
    if (want && !want.includes(c.name)) continue;
    const num = c.num + (slow > 1 ? 1 : 0), tag = c.name + (slow > 1 ? ', ' + slow + 'x slower' : '');
    const legs = process.env.ZOOM === 'legs' ? { dist: size * 2.1, camY: size * 0.3, lookY: size * 0.26 } : process.env.ZOOM === 'top' ? { dist: size * 2.2, camY: size * 0.78, lookY: size * 0.7 } : {}; // (ZOOM=legs: close on the legs, to check the joints)
    const far = { dist: size * 4.6, ...legs, stand: size * 1.25, clip: c.name, time: 0, offset: [0, 0, -(c.back || 0)], ...(c.more || {}) }; // (more: the clip's own view, e.g. a floor that hides what is under the ground) (back: m the figure starts behind the middle, for a clip that falls forward)
    const cfg = { w: 400, h: 440, views: [v(num + ' ' + tag + ', front', 0, far), v(num + ' side', Math.PI / 2, far), v(num + ' game camera', 0.5, { ...GAME, stand: size * 1.25, clip: c.name, time: 0, offset: [0, 0, -(c.back || 0)], ...(c.more ? Object.fromEntries(Object.entries(c.more).filter(([k]) => !['dist', 'camY', 'lookY'].includes(k))) : {}), ...(c.third || {}) })] }; // (third: the third view's own, e.g. its camera further off for a big thing)
    const page = await browser.newPage({ viewport: { width: cfg.w * 3, height: cfg.h } });
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto('http://localhost:' + server.address().port + '/tools/model-viewer.html?cfg=' + encodeURIComponent(JSON.stringify(cfg)));
    await page.waitForFunction(() => window.__ready, null, { timeout: 30000 });
    const dir = path.join(outDir, 'frames_' + num); fs.mkdirSync(dir, { recursive: true });
    const FPS = 25, frames = Math.round(c.duration * slow * FPS), reps = c.loop ? Math.max(1, Math.round(2.4 / (c.duration * slow))) : 1, hold = c.loop ? 0 : 20; // a one-shot clip rests on its last frame
    let f = 0;
    for (let r = 0; r < reps; r++) for (let k = 0; k < frames + (r === reps - 1 ? hold : 0); k++) {
      const t = Math.min(c.duration - (c.loop ? 0 : 1e-4), (k / frames) * c.duration);
      await page.evaluate((tt) => window.__setTime(tt), c.loop ? t % c.duration : t);
      await page.screenshot({ path: path.join(dir, String(f++).padStart(4, '0') + '.png') });
    }
    await page.close();
    const out = path.join(outDir, name + '_' + num + '_' + c.name + (slow > 1 ? '_slow' : '') + '.gif');
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', path.join(dir, '%04d.png'), '-vf', 'split[a][b];[a]palettegen[p];[b][p]paletteuse', out]);
    fs.copyFileSync(path.join(dir, String(Math.floor(f / 2)).padStart(4, '0') + '.png'), path.join(outDir, name + '_' + num + '_mid.png')); // a frame to look at
    fs.rmSync(dir, { recursive: true });
    console.log('gif', out);
  }
}
await browser.close(); server.close();
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
