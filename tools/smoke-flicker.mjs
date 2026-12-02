import { startGame } from './lib/play.mjs';
import { findFights } from './lib/find-fights.mjs';
// Browser test: no flickering textures (the designer, Enabled 072, 2026-11-22: "so I don't need to
// tell you every time"). A texture flickers where two faces lie in one plane, or so close to each other that
// the picture cannot keep them apart: the PS1 snapping moves every corner by up to a snap cell (a
// line of CONFIG.render.ps1.lines), so two parallel faces swap places unless they are further apart than that at
// their distance and slant - and on top of that the depth buffer's own precision. So, seen from each of
// the camera views in VIEWS below (the floor's middle and corners, zoomed in and out):
//   - every pair of parallel faces that overlap and face the same way (or either drawn from both
//     sides), both seen from a view,
//   - closer together than   cell(z) * sin(slant) + 4 * z^2 / (near * 2^24)
//     (cell(z): the size of a snap cell at distance z; slant: between the face's normal and the eye's
//     line - each face's corners move half a cell sideways at most, so off its plane by half a cell
//     times that, and the two can meet when their gap is under twice it),
//   - where the part of their overlap that can fight - as seen from there, less as their gap comes
//     near what is needed - covers two snap cells (PS1 pixels) of the picture or more, in a strip at
//     least half a cell wide (narrower, the snapping moves it more than it is wide),
// fails, unless one of them carries the depth bias that keeps it under or over the other (a
// polygon offset of the right sign and size: src/render/ps1.js, ps1Underlay / ps1Overlay; two
// overlays on each other need different levels).
// It looks at what is in the world, not at pictures: the PS1 dither and the swimming textures change
// pixels on purpose, a flicker in a picture could not be told from them.
// Usage: node tools/smoke-flicker.mjs [outDir] [--page artifact.html --root dist] [--all]
//   (--all: list every pair found, not only the first 25)   (SMOKE_GPU=1: see smoke.mjs)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { CONFIG } from '../src/config.js';
const { chromium } = createRequire(import.meta.url)('playwright'); // not in package.json: npm i --no-save playwright

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const flagged = new Set(['--page', '--root'].flatMap((f) => (args.includes(f) ? [args.indexOf(f), args.indexOf(f) + 1] : [])));
const outDir = path.resolve(args.find((a, i) => !flagged.has(i) && !a.startsWith('--')) || path.join(root, 'tests', 'screens'));
const pageArg = args.includes('--page') ? args[args.indexOf('--page') + 1] : 'index.html';
const pageRoot = args.includes('--root') ? path.resolve(args[args.indexOf('--root') + 1]) : root;
const listAll = args.includes('--all');
fs.mkdirSync(outDir, { recursive: true });

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.glb': 'model/gltf-binary', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg' };
const server = http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0].split('#')[0]);
  const file = path.join(pageRoot, url === '/' ? pageArg : url);
  if (!file.startsWith(pageRoot) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, r));

const gpu = process.env.SMOKE_GPU === '1';
const browser = await chromium.launch({ ...(gpu ? { channel: process.env.SMOKE_CHANNEL || 'msedge' } : {}), args: gpu ? ['--ignore-gpu-blocklist', '--enable-gpu'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error' && !/favicon/.test(m.location().url)) errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));
await page.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**', (route) => {
  const rel = route.request().url().split('three@0.160.0/')[1];
  route.fulfill({ path: path.join(root, 'node_modules', 'three', rel), contentType: 'text/javascript' });
});
const sleep = (ms) => page.waitForTimeout(ms);

// ---- what runs in the page: the faces of everything drawn, and the pairs that would fight
// ---- the floor, from a spread of camera views: [x, z, distance] (window.__game.debug.view)
// (add views here as the game gets places the camera can go: every place the player can look from)
const NEAR = 12, L = CONFIG.arena.size[0] / 2 - 1.2, M = CONFIG.arena.size[1] / 2 - 1.2;
await page.goto(`http://localhost:${server.address().port}/#debug`);
await page.waitForFunction(() => window.__game?.ready, null, { timeout: 60000 });
await startGame(page);
await sleep(500);
const D = (await page.evaluate(() => window.__game.cam)).d;
const VIEWS = [[0, 0, D], [0, 0, NEAR], [-L, -M, NEAR], [L, -M, NEAR], [-L, M, NEAR], [L, M, NEAR], [-L, 0, D], [0, -M, D], [L, M, D]];
const R = CONFIG.render, lines = R.ps1.lines / Math.max(0.25, R.ps1.vertexSnap);
const cellPerMetre = (2 * Math.tan((R.fov * Math.PI) / 360)) / lines;
async function pass(name, list, ready = null, cell = cellPerMetre) {
  const views = ready || [];
  if (!ready) for (const v of list) views.push(await page.evaluate((a) => { const g = window.__game; g.debug.view(...a); return { eye: g.camera.position.toArray(), quat: g.camera.quaternion.toArray() }; }, v));
  const t0 = Date.now();
  const r = await page.evaluate(findFights, { views, cellPerMetre: cell, near: ready ? CONFIG.hub.camera.near : R.near, minCells: ready ? 2 * (HUB_LINES / lines) ** 2 : 2, snapPx: 720 / lines });
  const n = r.fights.length;
  console.log(`${n ? 'FLICKER' : 'ok:'} ${name}: ${r.faces} faces seen from ${views.length} views, ${n} pairs that would flicker (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
  for (const f of r.fights.slice(0, listAll ? 1e9 : 25)) console.log(`  ${f.cells} cells (${f.cm2} cm2) at ${f.at.join(',')} (${f.z} m off; ${+(f.gap * 1000).toFixed(1)} mm apart at the closest, the worst ${+(f.gapTop * 1000).toFixed(1)} mm, needs ${+(f.need * 1000).toFixed(1)} mm; facing ${f.n.join(",")})
    ${f.a} (its face at ${f.la.join(',')})
    ${f.b} (its face at ${f.lb.join(',')})`);
  if (n) errors.push(`${name}: ${n} pairs of faces would flicker`);
}
await pass('the test floor', VIEWS);
// (no corner of the room is snapped to PS1 cells - that filter is off, and the room was never built for it: its
// faces can only meet within what the depth buffer and half a pixel of a 1080-line picture keep apart)
const HUB_LINES = 2160;
// the hub's room (a scene of its own: src/world/hubView.js), from its own camera - the one place it is seen from
{ const view = await page.evaluate(() => { const g = window.__game; if (!g.hubScene) return null; g.scene = g.hubScene; g.hubScene.updateMatrixWorld(true); g.hubCamera.updateMatrixWorld(true); return { eye: g.hubCamera.position.toArray(), quat: g.hubCamera.quaternion.toArray() }; });
  if (view) await pass("the hub's room", null, [view], (2 * Math.tan((CONFIG.hub.camera.fov * Math.PI) / 360)) / HUB_LINES); else errors.push("the hub's room is not there to check"); }

await browser.close();
server.close();
if (errors.length) { console.log('ERRORS:\n' + errors.join('\n')); process.exit(1); }
console.log('flicker test passed');
