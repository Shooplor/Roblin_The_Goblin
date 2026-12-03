// Browser test: the splash (the designer, 2026-12-03) - Roblin's ship far off in dark space under the game's name,
// ONE button under her, the music far off; ENTER SHIP flies the camera in through her cockpit window while the
// music comes nearer, the picture is black before the camera is inside, the ship's inside is put up under the
// black and the black lifts slowly; the one save is begun and saved there, and the autosave's floppy disc turns
// in the lower right corner whenever the game saves in the ship. No shader is made by any of it.
// Pictures go to tests/screens/splashgame. Usage: node tools/smoke-splash.mjs [outDir] [--page p --root dir]   (SMOKE_GPU=1: see smoke.mjs)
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
const outDir = path.resolve(args.find((a, i) => !flagged.has(i) && !a.startsWith('--')) || path.join(root, 'tests', 'screens', 'splashgame'));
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
const sp = () => G(() => window.__game.splash);
const music = () => G(() => window.__game.music);
const SP = CONFIG.splash, Z = SP.enter, MU = CONFIG.audio.music, F = CONFIG.floppy;

// ---- the splash: the ship in space, far off, between the name and the one button
await sleep(400);
{ const s = await sp();
  check((await state()) === 'ready' && s.on && s.shown === 'space', 'the splash shows the ship in space');
  check(await page.isVisible('#btnEnter') && (await page.locator('#start .sp-menu button').count()) === 1 && (await page.textContent('#btnEnter')) === 'ENTER SHIP', 'one button: ENTER SHIP');
  check(!(await page.$('#btnEnter .eb-k')) && (await page.evaluate(() => getComputedStyle(document.querySelector('#btnEnter .eb-s')).backgroundColor)) === 'rgb(246, 229, 46)' && (await page.evaluate(() => getComputedStyle(document.querySelector('#start .sp-menu')).filter)).includes('ebCrt') && !!(await page.$('#ebCrt feTile')), 'in the wacky yellow: one yellow sheet saying ENTER SHIP, no E on it, under an old screen (lines, colours apart)');
  check(!(await page.$('#btnExit')) && !(await page.$('#btnSurvive')) && !(await page.$('#btnContinue')) && !(await page.$('#btnSplashSettings')), 'no Leave, no save slots, no Settings on it');
  check(Math.abs(s.view.dist - 120) < 12 && s.view.e === 0, `she is far off: ${s.view.dist.toFixed(0)} m`);
  // where she is in the picture: her ends, as the splash's camera sees them
  const box = await G(() => { const g = window.__game, b = new g.THREE.Box3().setFromObject(g.splashScene.getObjectByName('ship')), r = document.getElementById('view').getBoundingClientRect(); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) { const v = new g.THREE.Vector3(x, y, z).project(g.splashCamera), px = r.left + ((v.x + 1) / 2) * r.width, py = r.top + ((1 - v.y) / 2) * r.height; x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py); }
    return [x0, y0, x1, y1]; });
  const title = await page.locator('#startTitle').boundingBox(), btn = await page.locator('#btnEnter').boundingBox();
  console.log(`  the ship on the page: ${box.map(Math.round)}; the name ends at ${Math.round(title.y + title.height)}, the button begins at ${Math.round(btn.y)}`);
  check(box[1] > title.y + title.height - 12 && box[3] < btn.y + 4, 'she is under the name and over the button');
  check(box[2] - box[0] < 1280 * 0.28, `and small: ${Math.round(box[2] - box[0])} px of 1280 wide`);
  check((await music()).want === 'hub' && Math.abs((await music()).level - MU.far) < 1e-6 && (await G(() => window.__game.musicFar)) === 1, `the hub's music is far off: ${MU.far} of it, dulled`);
  check((await G(() => window.__game.floppy)).shows === 0, 'nothing saved yet: no floppy'); }
await shot('splash');
// the name over a bad line: written in, then standing, a happening now and then - and never too much
{ const T = CONFIG.splash.title, t = () => G(() => window.__game.splash.title);
  await G(() => window.__game && document.getElementById('startTitle')); // (it was written in as the splash came up)
  check((await t()).writes >= 1, 'the name was written in');
  await page.waitForFunction(() => window.__game.splash.title.phase === 'steady', null, { timeout: 8000 });
  { const s = await t(); check(s.hid[0] === 0 && s.hid[1] === 0 && s.sig === 1 && s.static <= T.static * 1.5 && !s.band, `standing: all of it there, a faint static in it (${s.static.toFixed(2)})`); }
  check((await page.textContent('#startTitle')).trim() === CONFIG.title.toUpperCase(), 'and it still reads ' + CONFIG.title.toUpperCase());
  const before = await t();
  await page.waitForFunction((n) => { const s = window.__game.splash.title; return s.glitches + s.losses > n; }, before.glitches + before.losses, { timeout: (T.every[1] + 2) * 1000 });
  await shot('title-happening');
  await page.waitForFunction(() => window.__game.splash.title.phase === 'steady', null, { timeout: 5000 });
  const p0 = (await t()).poses; await sleep(1000); const p1 = (await t()).poses;
  check(p1 - p0 >= T.fps - 3 && p1 - p0 <= T.fps + 3, `in poses: ${p1 - p0} in a second`); }
// she floats: she is not where she was
{ const y0 = await G(() => window.__game.splashScene.getObjectByName('ship').position.y); await sleep(700); const y1 = await G(() => window.__game.splashScene.getObjectByName('ship').position.y); check(y0 !== y1, 'she floats'); }
// the stars travel: the sky has turned on; and a shooting star comes by within its longest wait
{ const d0 = (await sp()).view.drift; await sleep(500); const d1 = (await sp()).view.drift; check(d1 > d0 && d1 < 0.2, 'the stars travel, slowly (' + ((d1 - d0) / 0.5).toFixed(4) + ' rad a second for the big ones)');
  { const w0 = (await sp()).view.wreck; await sleep(400); const w1 = (await sp()).view.wreck; check(w1.length === CONFIG.splash.wreck.pieces.length && w1.every((x, i) => x !== w0[i]), `the wreckage drifts past: ${w1.length} pieces, all moving`); }
  check(CONFIG.splash.lights.engines === undefined && !(await G(() => window.__game.splashScene.getObjectByName('ship').getObjectsByProperty('isSprite', true).length)), 'no fire in her engines: she floats, she is not travelling'); }

// ---- the button: idle it rocks in poses; under the cursor it grows in poses (src/styles.css, .sp-btn.eb)
{ const tf = (sel) => page.evaluate((q) => getComputedStyle(document.querySelector(q)).transform, sel);
  const seen = new Set();
  for (let i = 0; i < 12; i++) { seen.add(await tf('#btnEnter .eb-s')); await sleep(25); }
  check(seen.size >= 2 && seen.size <= 6, `idle, its sheet rocks in held poses (${seen.size} poses in 0.3 s)`);
  const scale = async () => { const m = (await tf('#btnEnter')).match(/matrix\(([^,]+), ([^,]+)/); return m ? Math.hypot(+m[1], +m[2]) : 1; };
  const s0 = await scale(), b = await page.locator('#btnEnter').boundingBox();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  const grow = new Set();
  for (let i = 0; i < 14; i++) { grow.add((await scale()).toFixed(3)); await sleep(25); }
  const s1 = await scale();
  check(Math.abs(s0 - 1) < 0.01 && Math.abs(s1 - 1.16) < 0.01 && grow.size >= 2 && grow.size <= 4, `under the cursor it grows to ${s1.toFixed(2)} in poses (${[...grow].join(' ')})`);
  await shot('enter-hover');
  await page.mouse.move(40, 40);
  await sleep(400);
  // (it is a button, not an E prompt: E does not enter, a click does)
  await page.keyboard.press('KeyE');
  await sleep(300);
  check((await state()) === 'ready' && !(await sp()).entering, 'E does not enter the ship'); }

// ---- ENTER SHIP, as the designer sees it
await G(() => { window.__fly = true; });
const n0 = (await G(() => window.__game.sounds)).length;
await page.click('#btnEnter');
await sleep(Z.menuOut * 1000 + 250);
{ const s = await sp();
  check((await state()) === 'ready' && s.entering && s.view.e > 0 && s.view.e < 0.5, `the camera is on its way (${(s.view.e * 100).toFixed(0)} % after ${(Z.menuOut + 0.25).toFixed(1)} s)`);
  check(s.menu === 0 && s.dark === 0, 'the name and the button are gone, the picture is light');
  check((await G(() => window.__game.sounds)).slice(n0).includes('travel'), 'the flight is heard'); }
// (the flight is in stop-motion: the camera stands, then jumps - about 12 poses a second, not every frame)
{ const seen = [], t0 = Date.now();
  while (Date.now() - t0 < 500) { seen.push((await sp()).view.e); await sleep(10); }
  const poses = new Set(seen).size;
  check(poses >= 4 && poses <= 8 && poses < seen.length * 0.6, `the camera flies in poses: ${poses} in 0.5 s (${seen.length} looks)`); }
await shot('fly-early');
// half way and near: nearer each time, the music with it
let lastE = 0, lastLevel = MU.far;
for (const [at, name] of [[0.55, 'fly-half'], [0.8, 'fly-near'], [0.9, 'fly-window']]) {
  await page.waitForFunction((z) => (window.__game.splash.entering?.z ?? 99) >= z, Z.time * at, { timeout: 15000 });
  const s = await sp(), m = await music();
  check(s.view.e > lastE && m.level > lastLevel - 1e-9, `${name}: ${s.view.left.toFixed(1)} m to go, the music at ${m.level.toFixed(2)}, black ${s.dark.toFixed(2)}`);
  lastE = s.view.e; lastLevel = m.level;
  await shot(name);
}
// black before the ship's inside is put up; the inside comes under the black
{ let seenBlackOutside = false, lightInside = false;
  for (let k = 0; k < 400; k++) { const [st, s] = await G(() => [window.__game.state, window.__game.splash]); if (st === 'ready' && s.dark > 0.99) seenBlackOutside = true; if (st === 'hub') { if (s.dark < 0.99 && s.entering && s.entering.z < 5.2 + 0.3) lightInside = true; break; } await sleep(25); }
  check(seenBlackOutside, 'the picture is black while the camera is still outside the pane');
  check((await state()) === 'hub' && !lightInside, 'the ship\'s inside is put up under the black'); }
{ const s = await sp(), p = await G(() => window.__game.profile);
  check(s.dark > 0.9, `still black just after (${s.dark.toFixed(2)})`);
  check((await G(() => window.__game.slot)) === SP.save && p && p.level === 1, 'the one save is begun');
  check((await G(() => window.__game.floppy)).shows === 1, 'and saved: the floppy has been called');
  check((await G(() => window.__game.musicFar)) === 0 && (await music()).level === 1, 'the music is here, and full'); }
await shot('black');
// the black lifts slowly: part way after a third of its time, gone at the end
await sleep((Z.hold + Z.open * 0.4) * 1000);
{ const s = await sp(); check(s.dark > 0.15 && s.dark < 0.95, `the black is lifting, gradually (${s.dark.toFixed(2)} at 0.4 of its time)`); }
await shot('opening');
await page.waitForFunction(() => !window.__game.splash.entering, null, { timeout: 15000 });
{ const s = await sp(); check(s.dark === 0 && !s.on && s.shown === 'room', 'then the ship\'s inside, clear'); }
await sleep(200);
await shot('inside');
check((await G(() => window.__game.programs)) === programs, `no shader made by the splash, the flight or the ship (${programs} -> ${await G(() => window.__game.programs)})`);

// ---- the autosave's floppy disc: whenever the game saves in the ship
await sleep(Math.max(0, F.time * 1000 - (Z.hold + Z.open) * 1000) + 300);
check(!(await G(() => window.__game.floppy)).on && !(await page.isVisible('.floppy')), 'the floppy has gone again');
await G(() => window.__game.debug.giveXp(10)); await sleep(F.time * 1000 * 0.45);
{ const fl = await G(() => window.__game.floppy), b = await page.locator('.floppy').boundingBox();
  check(fl.on && fl.shows === 2, 'XP gained, saved: the floppy is up again');
  check(b && b.x > 1280 * 0.8 && b.y > 720 * 0.7 && b.x + b.width <= 1280 && b.y + b.height <= 720, `in the lower right corner (${b && [b.x, b.y, b.width, b.height].map(Math.round)})`);
  // it is really drawn: its picture is not empty
  const inked = await G(() => { const c = document.querySelector('.floppy'), t = document.createElement('canvas'); t.width = c.width; t.height = c.height; const x = t.getContext('2d'); x.drawImage(c, 0, 0); const d = x.getImageData(0, 0, t.width, t.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 40) n++; return n / (t.width * t.height); });
  check(inked > 0.08 && inked < 0.8, `the disc is drawn in it (${(inked * 100).toFixed(0)} % of its picture)`);
  await shot('floppy');
  await page.locator('.floppy').screenshot({ path: path.join(outDir, 'floppy-close.png') });
  const t0 = fl.turn; await sleep(400); check((await G(() => window.__game.floppy)).turn !== t0, 'and it turns'); }
await sleep(F.time * 1000 * 0.6 + 200);
check(!(await G(() => window.__game.floppy)).on, 'then it goes');
// not in a battle: the save there shows no floppy
{ const n = (await G(() => window.__game.floppy)).shows; await G(() => window.__game.debug.battle()); await sleep(400); check((await G(() => window.__game.floppy)).shows === n && (await state()) === 'playing', 'in a battle no floppy shows'); }

// ---- back to the splash: the ship in space again, the music far off again; and in again
await page.keyboard.press('Escape'); await sleep(200);
await page.click('#btnQuit'); await sleep(400);
{ const s = await sp();
  check((await state()) === 'ready' && s.on && s.menu === 1 && s.dark === 0 && s.view.e === 0, 'Quit to menu: the splash as it was');
  check((await G(() => window.__game.musicFar)) === 1 && Math.abs((await music()).level - MU.far) < 1e-6, 'its music far off again'); }
await shot('splash-again');
await G(() => { window.__fly = false; });
await page.click('#btnEnter'); await sleep(400);
check((await state()) === 'hub' && (await G(() => window.__game.profile)).xp === 10, 'ENTER SHIP again: the same save, what was gained is kept');
// a narrow window: she is still between the name and the button
await page.keyboard.press('Escape'); await sleep(200); await page.click('#btnQuit'); await sleep(300);
await page.setViewportSize({ width: 900, height: 720 }); await sleep(400);
await shot('splash-narrow');
check((await G(() => window.__game.programs)) === programs, 'and still no shader made');

await browser.close();
server.close();
if (errors.length) { console.log('ERRORS:\n' + errors.join('\n')); process.exit(1); }
console.log('splash test passed');
