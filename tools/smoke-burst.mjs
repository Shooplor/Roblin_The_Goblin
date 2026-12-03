// Browser test: the enemies BREAK OUT OF THE GROUND and leave holes (the designer, 2026-12-03: "Enemies should
// burst out of the ground leaving holes behind them ... a nicely animated 3D burst with a realistic-looking deep
// hole leaving a crater-like shape on the ground. Don't make the holes too big") - each comes up where a hole
// opens, never near Roblin, is heard, climbs out and only then walks; its hole stays; nothing is compiled.
// Pictures (the burst frame by frame on the game's own clock, a hole from near by) go to tests/screens/burst.
// Usage: node tools/smoke-burst.mjs [outDir] [--page p --root dir]   (SMOKE_GPU=1: see smoke.mjs)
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
const outDir = path.resolve(args.find((a, i) => !flagged.has(i) && !a.startsWith('--')) || path.join(root, 'tests', 'screens', 'burst'));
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
const N = CONFIG.enemies, B = N.burst, A = CONFIG.arena;

await page.goto(`http://localhost:${server.address().port}/#debug`);
await page.waitForFunction(() => window.__game?.ready, null, { timeout: 90000 });
const programs = await G(() => window.__game.programs);
await sleep(300);
await startGame(page);
// (on the game's own clock from here: every picture at an exact moment)
await G(() => { window.__game.debug.film(true); window.__game.debug.stormHold(true); });
const tick = (dt) => G((dt) => window.__game.debug.tick(dt), dt);
const run = async (s, step = 1 / 30) => { for (let t = 0; t < s - 1e-9; t += step) await tick(Math.min(step, s - t)); };

// ---- the first one: nothing before its time, then a hole and an enemy in it, under the ground
await run(CONFIG.waves.lead - 0.1); // (a wave's first hole opens CONFIG.waves.lead s in)
check((await G(() => window.__game.enemies.length)) === 0 && (await G(() => window.__game.holes.length)) === 0, 'before the first comes: no enemy, no hole');
await run(0.1 + 1 / 30);
const first = await G(() => ({ e: window.__game.enemies[0], h: window.__game.holes[0], p: window.__game.player, sounds: window.__game.sounds }));
check(!!first.e && !!first.h && first.e.x === first.h.x && first.e.z === first.h.z, 'the first breaks out: a hole, and the enemy in it');
check(first.e.under && first.e.rise > 0, 'it is still under the ground (nothing can hit it yet)');
check(first.sounds.includes('burst'), 'the burst is heard');
{ const d = Math.hypot(first.h.x - first.p.x, first.h.z - first.p.z);
  check(d >= B.clear - 1e-6, `not near Roblin (${d.toFixed(1)} m; never under ${B.clear})`);
  check(Math.abs(first.h.x) <= A.size[0] / 2 - B.edge + 1e-6 && Math.abs(first.h.z) <= A.size[1] / 2 - B.edge + 1e-6, 'on the map, in from its edge'); }
// the burst, picture by picture, from near by
await G(([x, z]) => { window.__game.debug.camHold(true); window.__game.debug.view(x, z, 13); }, [first.h.x, first.h.z]);
await tick(0); await shot('burst-0');
for (let i = 1; i <= 7; i++) { await run(B.time / 7 * 1.15); await shot('burst-' + i); }
{ const e = (await G(() => window.__game.enemies)).find((q) => q.id === first.e.id);
  check(e && e.rise === 0 && !e.under, 'it has climbed out');
  await run(1.0);
  const e2 = (await G(() => window.__game.enemies)).find((q) => q.id === first.e.id), p = await G(() => window.__game.player);
  check(Math.hypot(e2.x - p.x, e2.z - p.z) < Math.hypot(e.x - p.x, e.z - p.z) - 0.5, 'and only then goes at him'); }
await shot('hole-left-behind');
await G(([x, z]) => window.__game.debug.view(x, z, 7), [first.h.x, first.h.z]); await tick(0); await shot('hole-close');
await G(([x, z]) => window.__game.debug.view(x, z, 24), [first.h.x, first.h.z]); await tick(0); await shot('hole-far');
await G(([x, z]) => window.__game.debug.view(x, z), [first.h.x, first.h.z]); await tick(0); await shot('hole-game-distance');

// ---- many: every hole clear of the rocks and of each other, all of them stay, the fight draws them all
await G(() => { window.__game.debug.camHold(false); window.__game.debug.view(0, 0); window.__game.debug.wave(5); }); // (a later wave: enough of them at once)
await run(12, 1 / 20); await G(() => window.__game.debug.hold(true)); await tick(0.1); // (a pose's time with nothing new: the last hole is drawn)
{ const s = await G(() => ({ holes: window.__game.holes, land: window.__game.land.solids, bursts: window.__game.bursts, n: window.__game.enemies.length }));
  check(s.holes.length >= 4 && s.n >= s.holes.length * 2 && s.holes.every((h) => h.out < 0), `their holes stay, each with its swarm (${s.holes.length} holes, ${s.n} enemies)`);
  check(s.bursts.holes === s.holes.length, `every hole is drawn (${s.bursts.holes} of ${s.holes.length})`);
  check(s.holes.every((h) => s.land.every((r) => Math.hypot(h.x - r.x, h.z - r.z) >= r.r + N.radius)), 'none under a rock or a rib cage');
  let near = Infinity; for (let i = 0; i < s.holes.length; i++) for (let j = i + 1; j < s.holes.length; j++) near = Math.min(near, Math.hypot(s.holes[i].x - s.holes[j].x, s.holes[i].z - s.holes[j].z));
  check(near >= B.apart - 1e-6, `and apart from each other (the nearest two ${near.toFixed(2)} m)`); }
await shot('many-holes');
check((await G(() => window.__game.programs)) === programs, 'no shader made by any of it');
await G(() => window.__game.debug.film(false));

await browser.close();
server.close();
if (errors.length) { console.log('ERRORS:\n' + errors.join('\n')); process.exit(1); }
console.log('burst test passed');
