// Browser test: THE GEMS (the designer, 2026-12-03: "a collectible 3D gem that the enemies will drop when dying ...
// 5 variants that will randomly drop as loot flying with a light path from dead enemies") - a Gnawer shot dead
// with the real gun lands on its back, its belly swells and bursts (the designer: "their bellies burst when they die
// and then from there the gem pops out") and throws its gem, a path of light behind it; it lands, lies glowing, comes to Roblin when he
// is near and is his; forty at once are all drawn, every shape; nothing is compiled.
// Pictures (the flight frame by frame on the game's own clock, a gem from near by) go to tests/screens/gems.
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
const outDir = path.resolve(args.find((a, i) => !flagged.has(i) && !a.startsWith('--')) || path.join(root, 'tests', 'screens', 'gems'));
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
const N = CONFIG.enemies, LT = CONFIG.loot, T = LT.view.trail;

await page.goto(`http://localhost:${server.address().port}/#debug`);
await page.waitForFunction(() => window.__game?.ready, null, { timeout: 90000 });
const programs = await G(() => window.__game.programs);
await sleep(300);
await startGame(page);
// (on the game's own clock from here: every picture at an exact moment)
await G(() => { window.__game.debug.film(true); window.__game.debug.stormHold(true); });
const tick = (dt) => G((dt) => window.__game.debug.tick(dt), dt);
const run = async (s, step = 1 / 30) => { for (let t = 0; t < s - 1e-9; t += step) await tick(Math.min(step, s - t)); };
await G(() => { const d = window.__game.debug; d.hold(true); d.clear(); d.put(0, 0); });

// ---- one enemy shot dead with the real gun: its gem flies out of it along a path of light, lands, lies
const id = await G(() => window.__game.debug.enemy(4.5, 0, 1));
await G(() => { window.__game.debug.camHold(true); window.__game.debug.view(4.5, 0, 14); });
await tick(0);
{ const [x, y] = await G(() => window.__game.groundOnPage(4.5, 0)); await page.mouse.move(x, y - 12, { steps: 3 }); await tick(1 / 30); await page.mouse.down(); }
let killed = false;
for (let i = 0; i < 40 && !killed; i++) { await tick(1 / 60); killed = (await G(() => window.__game.tally.kills)) > 0; }
await page.mouse.up();
check(killed, 'the Gnawer is shot dead');
// its belly swells as it lands on its back, and bursts: only then the gem
check((await G(() => window.__game.loot.list.length)) === 0, 'no gem yet: its belly has not burst');
{ const P = N.pop, sw = N.view.pop.swell; await run(P.at - sw - 0.05); await shot('on-its-back');
  for (let i = 1; i <= 3; i++) { await run(sw / 3 - (i === 3 ? 0.02 : 0)); await shot('belly-swells-' + i); }
  check((await G(() => window.__game.loot.list.length)) === 0, 'swollen, not burst yet');
  await run(0.1); }
{ const l = await G(() => window.__game.loot), e = await G((id) => window.__game.enemies.find((e) => e.id === id), id);
  const bx = e.x + N.pop.off[0] * Math.cos(e.yaw) + N.pop.off[1] * Math.sin(e.yaw), bz = e.z - N.pop.off[0] * Math.sin(e.yaw) + N.pop.off[1] * Math.cos(e.yaw);
  check(l.list.length === 1 && !l.list[0].down && Math.abs(l.list[0].x0 - bx) < 1e-6 && Math.abs(l.list[0].z0 - bz) < 1e-6, 'the belly bursts: the gem pops out of it');
  check(l.view.bursts === 1 && (await G(() => window.__game.sounds)).includes('pop'), 'the burst is drawn and heard');
  await shot('fly-0');
  let most = 0, top = 0;
  for (let i = 1; i <= 6; i++) { await run(LT.fly / 6); const s = await G(() => window.__game.loot); most = Math.max(most, s.view.trails); top = Math.max(top, s.list[0].h); await shot('fly-' + i); }
  check(most >= T.segs - 1, `a path of light lies behind it as it flies (${most} pieces)`);
  check(top > LT.high * 0.8, `it flies in an arc (${top.toFixed(2)} m up)`);
  await run(T.len + 0.15); await shot('landed');
  const s = await G(() => window.__game.loot), g = s.list[0], d = Math.hypot(g.x - g.x0, g.z - g.z0);
  check(g.down && g.h === 0 && d >= LT.throw[0] - 1e-6 && d <= LT.throw[1] + 1e-6, `it has landed ${d.toFixed(2)} m from the belly`);
  check(s.view.trails === 0 && s.view.gems === 1 && s.view.pictures === 1, 'the path is gone; the gem is drawn, and its light on the ground');
  await run(2); check((await G(() => window.__game.loot)).list.length === 1 && (await G(() => window.__game.loot)).got === 0, 'it lies there, no one near');
  await G(([x, z]) => window.__game.debug.view(x, z, 6), [g.x, g.z]); await tick(0); await shot('lying-close');
  await G(([x, z]) => window.__game.debug.view(x, z), [g.x, g.z]); await tick(0); await shot('lying-game-distance');
  // ---- Roblin comes near: it flies to him and is his, and is heard
  await G(([x, z]) => window.__game.debug.put(x, z), [g.x + LT.reach - 0.2, g.z]);
  await tick(1 / 30); check((await G(() => window.__game.loot)).list[0]?.pull > 0, 'he comes near: it begins to come to him');
  await run(0.1, 1 / 60); await shot('coming');
  let took = false; for (let i = 0; i < 60 && !took; i++) { await tick(1 / 60); took = (await G(() => window.__game.loot.got)) === 1; }
  check(took && (await G(() => window.__game.loot.list.length)) === 0, 'it is taken');
  check((await G(() => window.__game.sounds)).includes('gem'), 'and heard');
  await shot('taken-flash'); }

// ---- many die at once: a gem each, every shape, all drawn; then he walks through them
await G(() => { const d = window.__game.debug; d.put(0, 0); d.camHold(false); d.view(0, 0); for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2, r = 4 + (i % 4) * 1.6; d.kill(d.enemy(Math.sin(a) * r, Math.cos(a) * r)); } });
await run(N.pop.at + LT.fly * 0.5); await shot('many-flying');
await run(LT.fly + T.len);
{ const s = await G(() => window.__game.loot);
  check(s.list.length === 40 && s.list.every((g) => g.down), 'forty die: forty gems on the ground');
  check(s.view.gems === 40 && s.view.kinds.every((n) => n > 0), `all drawn, every shape among them (${s.view.kinds.join(' ')})`);
  const land = await G(() => window.__game.land.solids);
  check(s.list.every((g) => land.every((r) => Math.hypot(g.x - r.x, g.z - r.z) >= r.r + LT.radius - 1e-6)), 'none in a rock'); }
await shot('many-lying');
await G(() => window.__game.debug.storm(true)); await G(() => window.__game.debug.stormHold(false)); await run(8, 1 / 20); await shot('in-a-storm');
check((await G(() => window.__game.programs)) === programs, 'no shader made by any of it');
await G(() => window.__game.debug.film(false));

await browser.close();
server.close();
if (errors.length) { console.log('ERRORS:\n' + errors.join('\n')); process.exit(1); }
console.log('gems test passed');
