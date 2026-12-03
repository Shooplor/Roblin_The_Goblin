// Browser test: THE ENEMIES ARE GEM GNAWERS, ALL OF THEM ONE OBJECT (the designer, 2026-12-03: "baked as one object
// also since we can have TONS of these on screen at one time"): the model is loaded and baked (src/render/horde.js),
// each state shows its clip (out of the ground, walking, striking at Roblin, dying and gone), hundreds of them
// are still one draw and nothing is compiled; and it MEASURES a frame with 300 and with 400 of them.
// Pictures go to tests/screens/horde.
// Usage: node tools/smoke-horde.mjs [outDir] [--page p --root dir]   (SMOKE_GPU=1: see smoke.mjs)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { CONFIG } from '../src/config.js';
import { startGame } from './lib/play.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const flagged = new Set(['--page', '--root'].flatMap((f) => (args.includes(f) ? [args.indexOf(f), args.indexOf(f) + 1] : [])));
const outDir = path.resolve(args.find((a, i) => !flagged.has(i) && !a.startsWith('--')) || path.join(root, 'tests', 'screens', 'horde'));
const pageArg = args.includes('--page') ? args[args.indexOf('--page') + 1] : 'index.html';
const pageRoot = args.includes('--root') ? path.resolve(args[args.indexOf('--root') + 1]) : root;
fs.mkdirSync(outDir, { recursive: true });
for (const f of fs.readdirSync(outDir)) if (/^\d\d-.*\.png$/.test(f)) fs.rmSync(path.join(outDir, f)); // (the last run's pictures: their numbers may have moved)

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.glb': 'model/gltf-binary', '.mp3': 'audio/mpeg' };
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
page.on('console', (m) => { if (m.type() === 'error' && !/favicon|fonts\.g/.test(m.location().url)) errors.push(m.text()); if (m.type() === 'warning' && /model .* not loaded/.test(m.text())) errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));
// (three.js from node_modules, not the CDN: the test runs without the network)
await page.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**', (route) => route.fulfill({ path: path.join(root, 'node_modules', 'three', route.request().url().split('three@0.160.0/')[1]), contentType: 'text/javascript' }));
const sleep = (ms) => page.waitForTimeout(ms);
const G = (fn, arg) => page.evaluate(fn, arg);
const check = (ok, what) => { if (!ok) errors.push('check failed: ' + what); else console.log('ok:', what); };
let shotN = 1;
const shot = async (name) => { await page.screenshot({ path: path.join(outDir, String(shotN++).padStart(2, '0') + '-' + name + '.png') }); console.log('shot', name); };
const N = CONFIG.enemies, B = N.burst, V = N.view;

await page.goto(`http://localhost:${server.address().port}/#debug`);
await page.waitForFunction(() => window.__game?.ready, null, { timeout: 90000 });
const programs = await G(() => window.__game.programs);
await sleep(300);
await startGame(page);
await G(() => { window.__game.debug.film(true); window.__game.debug.stormHold(true); });
const tick = (dt) => G((dt) => window.__game.debug.tick(dt), dt);
const run = async (s, step = 1 / 30) => { for (let t = 0; t < s - 1e-9; t += step) await tick(Math.min(step, s - t)); };
// one frame's draws and triangles, every pass of it counted
const frame1 = async () => { await G(() => { const r = window.__game.renderer; r.info.autoReset = false; r.info.reset(); }); await tick(0); return G(() => { const r = window.__game.renderer, o = { calls: r.info.render.calls, triangles: r.info.render.triangles }; r.info.autoReset = true; return o; }); };
// (the game's own frame can fall between the reset and the read and be counted too: the least of three is one frame)
const frame = async () => { let best = null; for (let i = 0; i < 3; i++) { const f = await frame1(); if (!best || f.calls < best.calls) best = f; } return best; };

{ const fx = await G(() => window.__game.fx);
  check(fx.gnawerParts === 40 && fx.gnawerFaces === 2272, `the Gnawer is baked: ${fx.gnawerParts} parts, ${fx.gnawerFaces} triangles, one object`);
  check(await G(() => !!window.__game.scene.getObjectByName('gnawers')?.isInstancedMesh && !window.__game.scene.getObjectByName('enemies')), 'it is what the fight draws (no stand-ins)'); }
const empty = await frame();

// ---- one comes out of the ground: its clip, picture by picture, from near by
await run(CONFIG.waves.lead + 1 / 30); // (a wave's first hole opens CONFIG.waves.lead s in)
const first = await G(() => window.__game.enemies[0]);
check(!!first && first.under && first.rise > 0, 'the first breaks out of the ground');
await G(([x, z]) => { window.__game.debug.camHold(true); window.__game.debug.view(x, z, 11); window.__game.debug.hold(true); }, [first.x, first.z]);
for (let i = 1; i <= 6; i++) { await run(B.time / 6); await shot('emerge-' + i); }
check((await G(() => window.__game.enemies[0])).rise === 0, 'it has climbed out');
// ---- it walks
await G(() => window.__game.debug.hold(false));
for (let i = 1; i <= 3; i++) { await run(1 / 12); const e = await G(() => window.__game.enemies[0]); await G(([x, z]) => window.__game.debug.view(x, z, 11), [e.x, e.z]); await tick(0); await shot('walk-' + i); }
// ---- it dies: over, on its back, its light out, into the ground, gone
await G(() => window.__game.debug.hold(true));
{ const e = await G(() => window.__game.enemies[0]); await G((id) => window.__game.debug.kill(id), e.id);
  for (const [t, name] of [[0.2, 'death-thrown'], [0.3, 'death-over'], [0.6, 'death-on-its-back'], [N.fall - 1.1 - V.corpse.sink, 'death-lying'], [V.corpse.sink * 0.6, 'death-sinking']]) { await run(t); await shot(name); }
  await run(V.corpse.sink * 0.4 + 0.1);
  check(!(await G((id) => window.__game.enemies.some((q) => q.id === id), e.id)) && (await G(() => window.__game.fx.gnawers)) === (await G(() => window.__game.enemies.length)), 'the dead one is gone (its swarm still there)'); }
// ---- at Roblin it strikes (a picture: he is not hurt)
{ const p = await G(() => window.__game.player);
  await G(([x, z]) => { window.__game.debug.enemy(x + 1.05, z + 0.2); window.__game.debug.enemy(x - 0.9, z - 0.7); window.__game.debug.view(x, z, 12); }, [p.x, p.z]);
  for (let i = 1; i <= 6; i++) { await run(0.17); await shot('strike-' + i); } }

// ---- hundreds: still one draw more than an empty map (and one for their shadow), nothing compiled; how long a frame takes
const many = async (n) => {
  await G((n) => { const D = window.__game.debug; D.clear(); D.camHold(false); D.hold(false); D.view(0, 0);
    for (let i = 0; i < n; i++) { const a = i * 2.39996, r = 4 + 10 * Math.sqrt((i + 0.5) / n); D.enemy(Math.cos(a) * r, Math.sin(a) * r); } }, n);
  await run(0.5);
  const f = await frame(), drawn = await G(() => window.__game.fx.gnawers);
  check(drawn === n, `${n} of them are drawn`);
  check(f.calls - empty.calls <= 2, `and they are one object: ${f.calls} draws against ${empty.calls} with none (${(f.triangles / 1e6).toFixed(2)} million triangles a frame)`);
  await shot(n + '-gnawers');
  // in real time, as played: the time between frames for four seconds
  await G(() => window.__game.debug.film(false));
  const ms = await G(() => new Promise((done) => { const d = []; let last = performance.now(); const t0 = last; const step = (now) => { d.push(now - last); last = now; if (now - t0 < 4000) requestAnimationFrame(step); else done(d.slice(5)); }; requestAnimationFrame(step); }));
  await G(() => window.__game.debug.film(true));
  ms.sort((a, b) => a - b);
  const med = ms[Math.floor(ms.length / 2)], p95 = ms[Math.floor(ms.length * 0.95)];
  console.log(`MEASURED ${n} gnawers: a frame takes ${med.toFixed(1)} ms (${(1000 / med).toFixed(0)} a second), the slowest twentieth ${p95.toFixed(1)} ms`);
  return { med, p95 };
};
const m300 = await many(300);
await many(V.most);
if (gpu) check(m300.med <= 17.5, `300 of them at 60 frames a second on this PC's graphics card (${m300.med.toFixed(1)} ms)`);
await G(() => { window.__game.debug.clear(); window.__game.debug.view(0, 0, 9); }); await run(0.1);
check((await G(() => window.__game.programs)) === programs, 'no shader made by any of it');
await G(() => window.__game.debug.film(false));

await browser.close();
server.close();
if (errors.length) { console.log('ERRORS:\n' + errors.join('\n')); process.exit(1); }
console.log('horde test passed');
