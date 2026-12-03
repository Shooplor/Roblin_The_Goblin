// Browser test: the batch of 2026-12-03 - THE SAVE SLOTS after ENTER SHIP (pick an empty one, a saved one; delete one
// with two right clicks; a controller's keys), THE MENUS PAINTED UNDER THE LOOK (the pause menu and the settings worked
// by keys and by the mouse), the goblin's ear and the fight's crosshair, the swarms out of few holes, the see-through
// blood, the gems. Pictures go to tests/screens/slots. Usage: node tools/smoke-slots.mjs [outDir]   (SMOKE_GPU=1)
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
const outDir = path.resolve(args.find((a, i) => !flagged.has(i) && !a.startsWith('--')) || path.join(root, 'tests', 'screens', 'slots'));
const pageArg = args.includes('--page') ? args[args.indexOf('--page') + 1] : 'index.html';
const pageRoot = args.includes('--root') ? path.resolve(args[args.indexOf('--root') + 1]) : root;
fs.mkdirSync(outDir, { recursive: true });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.json': 'application/json', '.glb': 'model/gltf-binary', '.ogg': 'audio/ogg' };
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
page.on('console', (m) => { if (m.type() === 'error' && !/favicon|fonts\.g/.test(m.location().url)) errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));
await page.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**', (route) => route.fulfill({ path: path.join(root, 'node_modules', 'three', route.request().url().split('three@0.160.0/')[1]), contentType: 'text/javascript' }));
await page.addInitScript(() => { window.__slots = true; try { localStorage.clear(); } catch {} });
const sleep = (ms) => page.waitForTimeout(ms);
const G = (fn, arg) => page.evaluate(fn, arg);
const check = (ok, what) => { if (!ok) errors.push('check failed: ' + what); else console.log('ok:', what); };
let shotN = 1;
const shot = async (name) => { await page.screenshot({ path: path.join(outDir, String(shotN++).padStart(2, '0') + '-' + name + '.png') }); console.log('shot', name); };
const M = () => G(() => window.__game.menus);
const state = () => G(() => window.__game.state);

await page.goto(`http://localhost:${server.address().port}/#debug`);
await page.waitForFunction(() => window.__game?.ready, null, { timeout: 60000 });
const programs = await G(() => window.__game.programs);
await sleep(400);
check((await M()).cursor === 'ear', 'the pointer is the game\'s own (the goblin\'s ear)');

// ---- ENTER SHIP: the slots' window, painted
await page.click('#btnEnter'); await sleep(300);
check((await state()) === 'ready' && await page.isVisible('#slot0'), 'ENTER SHIP: the slots\' window, not the ship yet');
check((await M()).up >= 1 && (await M()).painted > 0, 'the window is painted into the picture');
await page.hover('#slot1'); await sleep(250);
await shot('slots-empty');
// a controller: its arrows to slot 3, X picks it -> the ship, in slot 3
await page.mouse.move(5, 5);
await page.keyboard.press('ArrowRight'); await sleep(120);
await page.keyboard.press('ArrowRight'); await sleep(120);
await page.keyboard.press('Enter'); await sleep(500);
check((await state()) === 'hub' && (await M()).slot === 2, `Enter on the third card: the ship, in slot 3 (${(await M()).slot})`);
// back to the splash: the slot is saved
await page.keyboard.press('Escape'); await sleep(200);
await page.click('#btnQuit'); await sleep(400);
check((await state()) === 'ready', 'Quit to menu: the splash');
await page.click('#btnEnter'); await sleep(300);
check(await page.isVisible('#slot2.full'), 'the third slot holds a save now');
await page.hover('#slot2'); await sleep(250);
await shot('slots-saved');
// a right click: it asks; leaving keeps it; two right clicks delete it
await page.click('#slot2', { button: 'right' }); await sleep(250);
check(await page.isVisible('#slot2.doom'), 'a right click: DELETE? on it');
await shot('slots-delete-asked');
await page.mouse.move(5, 5); await sleep(100);
check(!(await page.isVisible('#slot2.doom')) && (await M()).slots[2], 'the cursor leaves: it is kept');
await page.click('#slot2', { button: 'right' }); await sleep(100);
await page.click('#slot2', { button: 'right' }); await sleep(250);
check(!(await M()).slots[2] && !(await page.isVisible('#slot2.full')), 'a second right click: deleted');
// the red Q goes back to ENTER SHIP; Q too
await page.keyboard.press('q'); await sleep(250);
check(await page.isVisible('#btnEnter') && !(await page.isVisible('#slot0')), 'Q: ENTER SHIP again');
// a click on an empty slot: a new game in it
await page.click('#btnEnter'); await sleep(250);
await page.click('#slot0'); await sleep(500);
check((await state()) === 'hub' && (await M()).slot === 0, 'a click on slot 1: the ship, in slot 1');

// ---- THE PAUSE MENU AND THE SETTINGS, painted; worked by keys
await page.keyboard.press('Escape'); await sleep(250);
check((await M()).up >= 1, 'the pause menu is painted');
await page.keyboard.press('ArrowDown'); await sleep(120);
await shot('pause');
await page.keyboard.press('e'); await sleep(250);
check(await page.isVisible('#settingsPanel'), 'down, E: the settings');
const before = await page.inputValue('#setMusic');
await page.keyboard.press('ArrowLeft'); await sleep(120);
check(+(await page.inputValue('#setMusic')) < +before, `left on the music: quieter (${before} -> ${await page.inputValue('#setMusic')})`);
await page.keyboard.press('ArrowDown'); await sleep(80); await page.keyboard.press('ArrowDown'); await sleep(200);
await shot('settings');
await page.hover('#setSfx'); await sleep(250);
await shot('settings-mouse');
await page.keyboard.press('q'); await sleep(250);
check(await page.isVisible('#pauseMain') && !(await page.isVisible('#settingsPanel')), 'Q: back to the pause menu');
await page.keyboard.press('Escape'); await sleep(250);
check((await state()) === 'hub', 'Esc: the ship again');

// ---- THE FIGHT: the crosshair, swarms out of few holes, the blood, the gems
await G(() => window.__game.debug.battle()); await sleep(300);
check((await M()).cursor === 'aim', 'in a fight the mouse aims with the crosshair');
await page.mouse.move(820, 330);
await sleep(6000);
await G(() => window.__game.debug.hold(true));
const holes = await G(() => window.__game.holes.length), seen = await G(() => window.__game.enemies.length);
check(holes >= 1 && seen >= holes * 3, `swarms: ${seen} out of ${holes} holes`);
await shot('swarm');
await G(() => { const d = window.__game.debug; d.hurt(2); }); await sleep(400);
await G(() => window.__game.debug.hurt(2)); await sleep(400);
await shot('blood');
await G(() => { const d = window.__game.debug, p = window.__game.player; d.clear(); d.put(0, 0); for (let i = 0; i < 6; i++) d.gem(3 + (i % 3), -2 + Math.floor(i / 3) * 2); });
await sleep(1500);
await shot('gems');
await page.keyboard.press('Escape'); await sleep(250);
check((await M()).cursor === 'ear', 'paused: the ear again');
await shot('pause-fight');

check((await G(() => window.__game.programs)) === programs, 'no shader made by any of it');
console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'no errors');
await browser.close(); server.close();
process.exit(errors.length ? 1 : 0);
