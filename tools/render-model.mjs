// Renders pictures of the models in assets/models/ with tools/model-viewer.html:
// clean turnarounds, wireframes and close-ups, and the first-person view
// through the game's own PS1 filter. Add a shot per new model to SHOTS. Usage: node tools/render-model.mjs [outDir]   (SHOTS=name,name: only those)
// (default tests/screens/renders: pictures to show, not kept). Uses the installed Microsoft Edge and the
// graphics card, like the GPU smoke tests; SMOKE_GPU=0 falls back to software.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.resolve(process.argv[2] || path.join(root, 'tests', 'screens', 'renders'));
fs.mkdirSync(outDir, { recursive: true });

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.glb': 'model/gltf-binary' };
const server = http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0].split('#')[0]);
  const file = path.join(root, url);
  if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, r));

// Shots: one entry per picture (a row of views). Each view's label is burnt into the picture - a
// number and a short name, so the designer can answer "3 is wrong". Keep the numbers across re-renders.
// Each model on a stand: three-quarter from the front, from behind, the wireframe, and from above as
// the game's 45-degree camera sees it. size: about how big the model is (m), for the camera's distance.
const MODELS = {
  // name: { size (m), lookY (m), glb (default assets/models/<name>.glb) } - add each model here
};
const view = (name, yaw, more = {}) => { const M = MODELS[name]; return { kind: 'model', glbs: [M.glb || `assets/models/${name}.glb`], yaw, pitch: 0.2, dist: M.size * 2.5, camY: M.size * 0.35, lookY: M.lookY, offset: M.offset, ...more }; };
const SHOTS = {};
let num = 1;
for (const name of Object.keys(MODELS)) {
  SHOTS[name] = { w: 420, h: 380, views: [view(name, 0.6, { label: `${num++} ${name} front` }), view(name, 3.6, { label: `${num++} back` }), view(name, 0.6, { wire: true, label: `${num++} wire` }), view(name, 0.3, { pitch: Math.PI / 4, dist: MODELS[name].size * 3.2, label: `${num++} 45 deg` })] };
  SHOTS[name + '_game'] = { ps1: true, w: 420, h: 380, views: [view(name, 0.3, { pitch: Math.PI / 4, dist: MODELS[name].size * 3.2, fogNear: MODELS[name].size * 3, fogFar: MODELS[name].size * 8, label: `${num++} ${name} in the filter` })] };
}

// the soldiers' faces close up (the designer, 2026-11-22: a test for an idea for the UI): the head of
// the v3 rifleman and gunner from the front, three-quarter each side, the side and a little below;
// clean, then through the PS1 filter
for (const who of ['rifleman', 'gunner']) {
  const face = (yaw, label, more = {}) => ({ kind: 'model', glbs: [`assets/models/v3/${who}.glb`], yaw, pitch: 0.06, dist: 1.3, camY: 1.66, lookY: 1.62, label, ...more });
  const n = who === 'rifleman' ? 101 : 111;
  SHOTS['face_' + who] = { w: 360, h: 400, views: [face(0, `${n} ${who} face front`), face(0.6, `${n + 1} three-quarter`), face(-0.6, `${n + 2} other side`), face(1.57, `${n + 3} side`), face(0.3, `${n + 4} from below`, { pitch: -0.25, camY: 1.45 })] };
  SHOTS['face_' + who + '_ps1'] = { ps1: true, w: 360, h: 400, views: [face(0, `${n + 5} ${who} face, PS1`), face(0.6, `${n + 6} three-quarter, PS1`)] };
}

// the workers' vehicles (2026-11-23, v3): front, back, from above as the game sees them, the wire
[['truck', 3.4, 0.6, 201], ['dozer', 4.2, 0.8, 211], ['sapper', 2.6, 1.0, 221], ['gunner', 2.4, 0.9, 231], ['plate', 6, 0, 241], ['hq', 14, 2.2, 251], ['bunker', 6, 1.0, 261], ['mothership', 16, 0, 271], ['egg', 2.2, 0.6, 281]].forEach(([n, size, lookY, k]) => {
  const v = (yaw, label, more = {}) => ({ kind: 'model', glbs: [`assets/models/v3/${n}.glb`], yaw, pitch: 0.2, dist: size * 2.5, camY: size * 0.35, lookY, label, ...more });
  SHOTS['v3_' + n] = { w: 420, h: 380, views: [v(0.6, `${k} ${n} front`), v(3.6, `${k + 1} back`), v(0.3, `${k + 2} 45 deg`, { pitch: Math.PI / 4, dist: size * 3.2 }), v(0.6, `${k + 3} wire`, { wire: true })] };
});

// the yard's props one by one (2026-11-23: more detail), each from its place on the render sheet
['block', 'track', 'boxcar', 'gantry', 'tree', 'fence', 'pipe', 'crate', 'barrier', 'rubble'].forEach((n, i) => {
  const at = [((i % 5) - 2) * 9, 0, Math.floor(i / 5) * -16], size = { block: 15, track: 7, boxcar: 8, gantry: 9, tree: 5.5, fence: 4.5, pipe: 8, crate: 1.8, barrier: 3, rubble: 3.2 }[n];
  const v = (yaw, label, more = {}) => ({ kind: 'model', glbs: ['assets/models/yard_props.glb'], yaw, pitch: 0.25, dist: size * 1.9, camY: size * 0.45, lookY: size * 0.22, offset: at.map((c) => -c), label, ...more });
  SHOTS['prop_' + n] = { w: 420, h: 380, views: [v(0.6, `${301 + i * 3} ${n}`), v(3.6, `${302 + i * 3} back`), v(0.3, `${303 + i * 3} as the game sees it`, { pitch: Math.PI / 4, dist: size * 2.6 })] };
});

// ... and the buildings round the yard, one by one
[['panel5', 0, 16], ['panel5_ruin', 16, 16], ['block_burnt', 32, 10], ['factory', 50, 18], ['hall_ruin', 72, 18], ['water_tower', 88, 14]].forEach(([n, x, size], i) => {
  const v = (yaw, label, more = {}) => ({ kind: 'model', glbs: ['assets/models/yard_buildings.glb'], yaw, pitch: 0.2, dist: size * 2.0, camY: size * 0.5, lookY: size * 0.3, offset: [-x, 0, 0], label, ...more });
  SHOTS['bld_' + n] = { w: 420, h: 380, views: [v(0.6, `${341 + i * 2} ${n}`), v(3.6, `${342 + i * 2} back`)] };
});

const gpu = process.env.SMOKE_GPU !== '0';
const browser = await chromium.launch({ ...(gpu ? { channel: process.env.SMOKE_CHANNEL || 'msedge' } : {}), args: gpu ? ['--ignore-gpu-blocklist', '--enable-gpu'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const errors = [];
const only = process.env.SHOTS ? process.env.SHOTS.split(',') : null;
for (const [name, cfg] of Object.entries(SHOTS)) {
  if (only && !only.includes(name)) continue;
  const page = await browser.newPage({ viewport: { width: cfg.w * cfg.views.length, height: cfg.h } });
  page.on('console', (m) => { if (m.type() === 'error' && !/favicon/.test(m.location().url)) errors.push(`${name}: ${m.text()}`); });
  page.on('pageerror', (e) => errors.push(`${name}: ${e}`));
  await page.goto(`http://localhost:${server.address().port}/tools/model-viewer.html?cfg=${encodeURIComponent(JSON.stringify(cfg))}`);
  await page.waitForFunction(() => window.__ready, null, { timeout: 30000 }).catch(() => errors.push(`${name}: the viewer never finished`));
  await page.waitForTimeout(200);
  await page.screenshot({ path: path.join(outDir, name + '.png') });
  console.log('shot', name);
  await page.close();
}
await browser.close();
server.close();
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
