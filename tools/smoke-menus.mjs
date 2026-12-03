// Browser test: the menus, the save slots and the hub (the make of Gaia's Stand's, brought over 2026-12-02):
// the splash and its buttons, the settings from it, the Leave popup, a new game in a slot, the hub with
// its plate and upgrades (XP rising, a level, an upgrade bought and felt in the run), the modes with
// Endless locked, the pause menu with its settings and Return to hub, Continue after a reload, the
// overwrite and delete popups, the slot's picture, the screen transition - and no shader made by any of it.
// Pictures go to tests/screens/menus. Usage: node tools/smoke-menus.mjs [outDir]   (SMOKE_GPU=1: see smoke.mjs)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { CONFIG } from '../src/config.js';
import { openUpgrades, openModes, pickPlanet, travelAndTeleport, quitToSplash } from './lib/play.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const flagged = new Set(['--page', '--root'].flatMap((f) => (args.includes(f) ? [args.indexOf(f), args.indexOf(f) + 1] : [])));
const outDir = path.resolve(args.find((a, i) => !flagged.has(i) && !a.startsWith('--')) || path.join(root, 'tests', 'screens', 'menus'));
const pageArg = args.includes('--page') ? args[args.indexOf('--page') + 1] : 'index.html';
const pageRoot = args.includes('--root') ? path.resolve(args[args.indexOf('--root') + 1]) : root;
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
page.on('console', (m) => { if (m.type() === 'error' && !/favicon|fonts\.g/.test(m.location().url)) errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));
// (three.js from node_modules, not the CDN: the test runs without the network)
await page.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**', (route) => route.fulfill({ path: path.join(root, 'node_modules', 'three', route.request().url().split('three@0.160.0/')[1]), contentType: 'text/javascript' }));
const sleep = (ms) => page.waitForTimeout(ms);
const G = (fn, arg) => page.evaluate(fn, arg);
const check = (ok, what) => { if (!ok) errors.push('check failed: ' + what); else console.log('ok:', what); };
let shotN = 1;
const shot = async (name) => { await page.screenshot({ path: path.join(outDir, String(shotN++).padStart(2, '0') + '-' + name + '.png') }); console.log('shot', name); };

await page.goto(`http://localhost:${server.address().port}/#debug`);
await page.waitForFunction(() => window.__game?.ready, null, { timeout: 60000 });
const programs = await G(() => window.__game.programs);
const state = () => G(() => window.__game.state);
const sounds = () => G(() => window.__game.sounds);
const heard = async (n, since) => (await sounds()).slice(since).includes(n);
const key = (code) => page.keyboard.press(code.replace('Key', '').toLowerCase());

// ---- the splash
await sleep(400);
check(await page.isVisible('#btnSurvive') && !(await page.isVisible('#btnContinue')), 'nothing saved: Survive, no Continue');
check((await page.textContent('#startTitle')).trim() === CONFIG.title.toUpperCase(), 'the name stands over the menu');
check((await page.textContent('#startVersion')).includes(CONFIG.meta.version), 'the version under it');
await shot('splash');
{ const n = (await sounds()).length; await page.hover('#btnSurvive'); await sleep(80); check(await heard('hover', n), 'a button ticks under the cursor'); }
// the settings from the splash, and back
await page.click('#btnSplashSettings'); await sleep(150);
check(await page.isVisible('#settingsPanel') && !(await page.isVisible('#start')), 'Settings: its box, the menu away');
await page.locator('#setSfx').fill('0.35'); await sleep(80);
check((await page.textContent('#outSfx')) === '35%', 'a slider shows its value');
await shot('settings');
await page.click('#btnSettingsBack'); await sleep(150);
check(await page.isVisible('#btnSurvive') && !(await page.isVisible('#pause')), 'Back: the menu again');
// Leave asks first; Esc is the safe answer
await page.click('#btnExit'); await sleep(400);
check(await page.isVisible('#popSafe') && await page.isVisible('#popBad'), 'Leave: a popup asks');
await shot('leave-popup');
await page.keyboard.press('Escape'); await sleep(400);
check(!(await page.isVisible('#popSafe')) && (await state()) === 'ready', 'Esc: the popup away, still on the splash');
check(await page.evaluate(() => !document.getElementById('view').style.filter && !document.getElementById('start').style.filter), 'and what was behind it is sharp again');

// ---- a new game in a slot: the hub
await page.click('#btnSurvive'); await sleep(150);
check((await page.locator('#start .card').count()) === CONFIG.splash.slots, `the slots: ${CONFIG.splash.slots} cards`);
await page.hover('#start .card[data-slot="0"]'); await sleep(80);
check((await page.textContent('#start .card[data-slot="0"]')).includes('START HERE'), 'an empty slot under the cursor: START HERE');
await shot('slots-new');
await page.click('#start .card[data-slot="0"]'); await sleep(300);
check((await state()) === 'hub' && await G(() => window.__game.hubOn), 'a slot picked: the hub');
check(await G(() => window.__game.slidPicture), 'the picture slid aside for the column');
{ const p = await G(() => window.__game.profile); check(p.level === 1 && p.points === 0 && p.skills.length === 0, 'a fresh profile: level 1, nothing bought'); }
{ const pos = await G(() => { const g = window.__game, p = g.player; return g.pointOnPage(p.x, 1, p.z); }), side = await page.locator('.hub-side').boundingBox();
  check(pos[0] > side.x + side.width + 20, `Roblin stands clear of the column (${Math.round(pos[0])} px, the column ends at ${Math.round(side.x + side.width)})`); }
await shot('hub');
// the upgrades: at his repair table (E)
await openUpgrades(page);
// too poor to buy: denied
{ const n = (await sounds()).length; await page.click('#skill-gun1'); await sleep(100);
  check(await heard('deny', n) && (await G(() => window.__game.profile)).skills.length === 0, 'no points: the upgrade says no'); }
await page.hover('#skill-gun2'); await sleep(100);
check(await page.isVisible('.hub-tip') && (await page.textContent('.hub-tip')).includes('Needs'), 'an upgrade under the cursor: what it is and what it needs');
await shot('hub-tip');
// XP (the temporary testing key): the bar rises, a level, a point
{ const n = (await sounds()).length; await page.mouse.move(900, 600); await key(CONFIG.splash.xpKey); await sleep(1300);
  await shot('hub-xp-rising'); await sleep(2200);
  const p = await G(() => window.__game.profile);
  check(p.level === 2 && p.points === 1, `XP given: level ${p.level}, ${p.points} point`);
  check(await heard('rise', n) && await heard('levelUp', n), 'the XP is heard rising, and the level');
  check((await page.textContent('.hub-plate')).includes('LEVEL 2'), 'the plate shows the level'); }
{ const n = (await sounds()).length; await page.click('#skill-gun1'); await sleep(150);
  const p = await G(() => window.__game.profile);
  check(p.skills.includes('gun1') && p.points === 0 && await heard('success', n), 'the upgrade bought for the point');
  check(await page.locator('#skill-gun1.owned').count() === 1, 'and shown as owned'); }
await shot('hub-bought');

// ---- the travel: the chair, the red planet, the modes
await page.keyboard.press('Escape'); await sleep(200);
check(!(await G(() => window.__game.upgradesOn)) && (await state()) === 'hub', 'Esc puts the upgrades away');
await openModes(page); await sleep(200);
check(await page.isVisible('#btnStart') && await page.isVisible('#btnEndless'), 'the chair and the red planet: the two modes');
check(await page.locator('#btnEndless.locked').count() === 1, 'Endless is locked');
await shot('modes');
{ const n = (await sounds()).length; await page.click('#btnEndless', { force: true }); await sleep(150); check(await heard('deny', n) && (await state()) === 'hub', 'a click on it: no'); }
await key(CONFIG.splash.unlockKey); await sleep(150);
check(await page.locator('#btnEndless.locked').count() === 0, 'the testing key opens it');
await shot('modes-open');
await key(CONFIG.splash.unlockKey); await sleep(150);
check(await page.locator('#btnEndless.locked').count() === 1, 'and locks it again');
await page.click('#modeBack'); await sleep(150);
check(!(await page.isVisible('#btnStart')) && (await G(() => window.__game.ship.state)) === 'planets', 'Back: the planets again');
await pickPlanet(page);
await travelAndTeleport(page); await sleep(300);
check((await state()) === 'playing' && !(await page.isVisible('#start')) && !(await page.isVisible('#hubUi')), 'Story: the battle, the menus away');
{ const r = await G(() => window.__game.run); check(Math.abs(r.gun - CONFIG.weapon.damage * 1.03) < 1e-9 && r.melee === CONFIG.melee.damage, `the upgrade is in the run (a shot does ${r.gun})`); }
check(!(await G(() => window.__game.slidPicture)), 'the picture is back in the middle');

// ---- the pause menu
await sleep(600);
await page.keyboard.press('Escape'); await sleep(200);
check((await state()) === 'paused' && await page.isVisible('#pauseMain'), 'Esc: paused');
await shot('paused');
await page.click('#btnSettings'); await sleep(100);
check(await page.isVisible('#settingsPanel') && !(await page.isVisible('#pauseMain')), 'its Settings');
check((await page.textContent('#outSfx')) === '35%', 'what was set on the splash is still set');
await shot('paused-settings');
await page.click('#btnSettingsBack'); await sleep(100);
check(await page.isVisible('#pauseMain'), 'Back: the pause menu');
await page.click('#btnAbandonRun'); await sleep(100);
check((await state()) === 'paused' && (await page.textContent('#btnAbandonRun')).includes('?'), 'Return to hub asks first');
await shot('paused-sure');
await page.click('#btnAbandonRun'); await sleep(300);
check((await state()) === 'hub' && await G(() => window.__game.hubOn), 'a second click: the hub');
check(((await G(() => window.__game.profile)).thumb || '').startsWith('data:image/jpeg'), 'the slot got a picture of the run');
await quitToSplash(page);
check((await state()) === 'ready' && await page.isVisible('#btnContinue') && await page.isVisible('#btnNew'), 'Esc and Quit to menu: the splash, now with Continue');
await shot('splash-continue');

// ---- kept over a reload
await page.reload();
await page.waitForFunction(() => window.__game?.ready, null, { timeout: 60000 });
await sleep(300);
check(await page.isVisible('#btnContinue'), 'after a reload: Continue is there');
await page.click('#btnContinue'); await sleep(300);
{ const p = await G(() => window.__game.profile); check((await state()) === 'hub' && p.level === 2 && p.skills.includes('gun1'), 'one save: straight to its hub, its level and upgrade kept'); }
check((await page.textContent('#outSfx')) === '35%', 'the settings kept too');
await quitToSplash(page);

// ---- a second slot, then the choice of two; overwrite and delete
await page.click('#btnNew'); await sleep(150);
check(await page.locator('#start .card.full').count() === 1, 'New survival: the taken slot shows what is in it');
check(await page.locator('#start .card.full').evaluate((e) => e.style.getPropertyValue('--thumb').startsWith('url(data:')), 'with its picture');
await shot('slots-taken');
await page.click('#start .card[data-slot="0"]'); await sleep(400);
check(await page.isVisible('#popBad') && (await page.textContent('.sp-pop')).includes('OVERWRITE'), 'a taken slot: overwrite?');
await shot('overwrite-popup');
await page.click('#popSafe'); await sleep(400);
check((await state()) === 'ready' && (await page.locator('#start .card.full').count()) === 1, 'Back: nothing lost');
await page.click('#start .card[data-slot="1"]'); await sleep(300);
check((await state()) === 'hub' && (await G(() => window.__game.slot)) === 1 && (await G(() => window.__game.profile)).level === 1, 'the second slot: its own fresh profile');
await quitToSplash(page);
await page.click('#btnContinue'); await sleep(200);
check(await page.locator('#start .card.full').count() === 2 && await page.locator('#start .card .tag').count() === 1, 'Continue with two saves: pick one, the newest marked');
await shot('slots-continue');
await page.click('#start .card[data-slot="0"]', { button: 'right' }); await sleep(150);
check(await page.isVisible('#slotDelete'), 'a right click on a save: Delete slot');
await shot('slot-menu');
await page.click('#slotDelete'); await sleep(400);
check((await page.textContent('.sp-pop')).includes('DELETE SLOT 1'), 'it asks');
await shot('delete-popup');
{ const n = (await sounds()).length; await page.click('#popBad'); await sleep(300);
  check(await page.locator('#start .card.full').count() === 1 && await heard('slotDelete', n), 'Delete: the slot is empty'); }
await page.click('#slotBack'); await sleep(150);

// ---- the screen transition, as the designer sees it
await G(() => { window.__wipe = true; });
await page.click('#btnContinue'); await sleep(300);
await G(() => window.__game.debug.battle()); await sleep(300);
await page.keyboard.press('Escape'); await sleep(200);
await page.click('#btnAbandonRun'); await sleep(100); await page.click('#btnAbandonRun'); await sleep(450);
check((await G(() => window.__game.wipe)) === 'close' && (await state()) !== 'hub', 'Return to hub: the screen closes in blocks first');
await shot('wipe-closing');
await sleep(550);
await shot('wipe-black');
await page.waitForFunction(() => window.__game.wipe === 'off', null, { timeout: 5000 });
check((await state()) === 'hub', 'and opens on the ship');
check(await page.evaluate(() => !document.getElementById('view').style.filter), 'the picture is sharp again');
await sleep(200);
await shot('after-wipe');
// Quit to menu from the pause
await page.keyboard.press('Escape'); await sleep(200);
await page.click('#btnQuit'); await sleep(300);
check((await state()) === 'ready' && await page.isVisible('#btnContinue'), 'Quit to menu: the splash');

check((await G(() => window.__game.programs)) === programs, `no shader made by the menus (a hitch): ${programs} -> ${await G(() => window.__game.programs)}`);

await browser.close();
server.close();
if (errors.length) { console.log('ERRORS:\n' + errors.join('\n')); process.exit(1); }
console.log('menus test passed');
