// Browser test: the hub's room (Roblin's home in the wreck, src/world/hubView.js) behind the hub's screen -
// its parts and lamps are there by name, it is what is drawn while the hub's screen is up and the map is what
// is drawn otherwise, Roblin stands in it on its floor and clear of the upgrades' column, going in and out
// makes no shader, a frame of it is quick, and it fits a narrow window too.
// Pictures go to tests/screens/hubroom. Usage: node tools/smoke-hub.mjs [outDir] [--page p --root dir]   (SMOKE_GPU=1: see smoke.mjs)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { CONFIG } from '../src/config.js';
const { chromium } = createRequire(import.meta.url)('playwright');

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const flagged = new Set(['--page', '--root'].flatMap((f) => (args.includes(f) ? [args.indexOf(f), args.indexOf(f) + 1] : [])));
const outDir = path.resolve(args.find((a, i) => !flagged.has(i) && !a.startsWith('--')) || path.join(root, 'tests', 'screens', 'hubroom'));
const pageArg = args.includes('--page') ? args[args.indexOf('--page') + 1] : 'index.html';
const pageRoot = args.includes('--root') ? path.resolve(args[args.indexOf('--root') + 1]) : root;
fs.mkdirSync(outDir, { recursive: true });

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

await page.goto(`http://localhost:${server.address().port}/#debug`);
await page.waitForFunction(() => window.__game?.ready, null, { timeout: 90000 });
const programs = await G(() => window.__game.programs);
const state = () => G(() => window.__game.state);
const room = () => G(() => window.__game.room);
const H = CONFIG.hub;

// ---- the room is built: its parts and its lamps, by name
const PARTS = ['base', 'floor', 'marks', 'hull', 'cables', 'cockpit', 'chair', 'workbench', 'cable_drum', 'wall_lamp', 'engine', 'hammock', 'locker', 'camp', 'door', 'crates', 'scrap_bin'];
{ const r = await room();
  check(!!r, 'the room\'s model loaded');
  const missing = PARTS.filter((p) => !r.parts.includes(p));
  check(!missing.length, `every part is there by name (${r.parts.length} parts${missing.length ? ', missing ' + missing.join(' ') : ''})`);
  check(r.lamps.length === 9 && r.lamps.filter((l) => l.shadow).length === 5, `nine lamps, five of them with shadows (${r.lamps.length}, ${r.lamps.filter((l) => l.shadow).length})`);
  check(!r.on && !r.roblinIn, 'on the splash the map is drawn, not the room'); }

// ---- into the hub: the room, Roblin in it
await sleep(300);
await page.click('#btnEnter'); await sleep(700);
check((await state()) === 'hub' && (await room()).on && (await room()).roblinIn, 'ENTER SHIP: the hub, the room drawn, Roblin in it');
{ const p = await G(() => window.__game.player), r = await room();
  check(Math.abs(p.x - H.stand[0]) < 1e-6 && Math.abs(p.z - H.stand[1]) < 1e-6, `he stands at his place (${p.x}, ${p.z})`);
  check(r.floorY > -0.2 && r.floorY < 0.4, `on the room's floor (${r.floorY.toFixed(3)} m)`);
  const feet = await G(([x, y, z]) => window.__game.pointOnPage(x, y, z), [p.x, r.floorY, p.z]), head = await G(([x, y, z]) => window.__game.pointOnPage(x, y, z), [p.x, r.floorY + 1.8, p.z]);
  const side = await page.locator('.hub-side').boundingBox();
  check(feet[0] > 0 && feet[0] < 1280 && feet[1] < 720 && head[1] > 0, `he is in the picture (feet at ${feet.map(Math.round)}, head at ${head.map(Math.round)})`);
  check(!(head[0] < side.x + side.width && head[1] < side.y + side.height), 'and not under the upgrades\' column');
  console.log(`  he is ${Math.round(feet[1] - head[1])} px tall in a 720 px picture`); }
// the room's corners are in the picture (the hull's ends, the back wall's top, the front edge)
{ const pts = await G(() => { const g = window.__game, b = new g.THREE.Box3().setFromObject(g.hubScene.getObjectByName('hull')); return [[b.min.x, 0, 0], [b.max.x, 0, 0], [0, b.max.y, b.min.z], [0, 0, b.max.z]].map((p) => g.pointOnPage(...p)); });
  check(pts.every(([x, y]) => x > -30 && x < 1310 && y > -30 && y < 750), `the hull's ends are in the picture (${pts.map((p) => p.map(Math.round).join(',')).join(' | ')})`); }
await shot('hub');
check((await G(() => window.__game.programs)) === programs, 'no shader made by going into the hub');
// the plate is drawn in the room, under the look (src/world/plateView.js): shown, with the HTML plate's numbers, the HTML one unseen
{ const pl = await G(() => window.__game.plate);
  if (CONFIG.hub.plate.world) check(pl && !pl.htmlSeen && (pl.shown || (await G(() => window.__game.teaching))) && (!pl.shown || pl.key.startsWith(pl.html.level + '|')), `the plate is drawn in the picture, the HTML one unseen (${JSON.stringify(pl && { key: pl.key, shown: pl.shown })})`); }
// a frame of it is quick (with the graphics card; the software renderer is only told)
{ const ms = await G(() => new Promise((res) => { let n = 0, t0 = 0; const f = (t) => { if (!n) t0 = t; if (++n > 60) res((t - t0) / 60); else requestAnimationFrame(f); }; requestAnimationFrame(f); }));
  console.log(`  a frame of the hub: ${ms.toFixed(1)} ms`);
  if (gpu) check(ms < 25, `the hub's frame is quick (${ms.toFixed(1)} ms)`); }
// without the menus over it (U), to judge the room itself
await page.keyboard.press('u'); await sleep(200); await shot('hub-room-only'); await page.keyboard.press('u'); await sleep(100);

// ---- a battle: the map again, he on it (the ship's own way down: tools/smoke-ship.mjs)
await G(() => window.__game.debug.battle()); await sleep(500);
{ const r = await room(), p = await G(() => window.__game.player);
  check((await state()) === 'playing' && !r.on && !r.roblinIn, 'the battle: the map drawn, Roblin on it');
  check(Math.abs(p.x - CONFIG.player.start[0]) < 0.5 && Math.abs(p.z - CONFIG.player.start[1]) < 0.5, 'he starts the battle at the map\'s start, not at his place in the room'); }
await shot('battle');
// ---- back to the hub the way a player does: pause, Return to hub, twice
await page.keyboard.press('Escape'); await sleep(200);
await page.click('#btnAbandonRun'); await sleep(100); await page.click('#btnAbandonRun'); await sleep(600);
check((await state()) === 'hub' && (await room()).on && (await room()).roblinIn, 'Return to hub: the room again');
await shot('hub-again');
// XP rising over the room
await page.keyboard.press(CONFIG.splash.xpKey.replace('Key', '').toLowerCase()); await sleep(1500); await shot('hub-xp');
await sleep(2200);
if (CONFIG.hub.plate.world) { const pl = await G(() => window.__game.plate), h = pl.html;
  check(pl.key === `${h.level}|${Math.floor(h.xp)}|${h.need}|${h.points}`, `the plate in the picture shows the XP gained (${pl.key})`); }
check((await G(() => window.__game.programs)) === programs, 'no shader made by the battle, the way back or the XP');

// ---- a narrow window: the room steps back, still whole
await page.setViewportSize({ width: 900, height: 900 }); await sleep(500);
{ const pts = await G(() => { const g = window.__game, b = new g.THREE.Box3().setFromObject(g.hubScene.getObjectByName('hull')); return [[b.min.x, 0, 0], [b.max.x, 0, 0]].map((p) => g.pointOnPage(...p)); });
  check(pts.every(([x]) => x > -30 && x < 930), `a square window: the hull's ends still in the picture (${pts.map((p) => Math.round(p[0])).join(', ')})`); }
await shot('hub-square');
await page.setViewportSize({ width: 1920, height: 1080 }); await sleep(500); await shot('hub-1080');
// ---- Back: the splash, the map
await page.setViewportSize({ width: 1280, height: 720 }); await sleep(300);
await page.keyboard.press('Escape'); await sleep(250);
check((await state()) === 'paused' && (await room()).on, 'Esc in the ship: paused, the room still drawn');
await page.click('#btnQuit'); await sleep(300);
check((await state()) === 'ready' && !(await room()).on, 'Quit to menu: the splash, the map behind it');
check((await G(() => window.__game.programs)) === programs, 'no shader made at all');

await browser.close();
server.close();
if (errors.length) { console.log('ERRORS:\n' + errors.join('\n')); process.exit(1); }
console.log('hub room test passed');
