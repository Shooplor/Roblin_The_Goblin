// Browser test: ROBLIN'S SHIP, walked through, and the way from it down to a battle (the designer, 2026-12-03) -
// played with real keys, the mouse and a faked controller, the way a player goes:
//   he walks (never runs) with a cup of coffee and its steam, the walls and things stop him, the steps lift him;
//   each spot shows its prompt in the room and works on E: the repair table (the upgrades), the hammock (the
//   eyelids close, dark, open), the chair (the camera to the window, the planets one at a time - A / D, one to pick -, the modes,
//   the light-travel, the door's green light), the door (only once she has travelled: the old TV off, on over
//   the planet, the beam brings him, "WAVE 1");
//   Esc in the ship pauses (no "Return to hub" there); a controller's Square is E; no shader is made anywhere.
// Pictures go to tests/screens/shipwalk. Usage: node tools/smoke-ship.mjs [outDir] [--page p --root dir]   (SMOKE_GPU=1: see smoke.mjs)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { CONFIG } from '../src/config.js';
import { GLASS } from '../src/ui/travelGlass.data.js';
const { chromium } = createRequire(import.meta.url)('playwright');

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const flagged = new Set(['--page', '--root'].flatMap((f) => (args.includes(f) ? [args.indexOf(f), args.indexOf(f) + 1] : [])));
const outDir = path.resolve(args.find((a, i) => !flagged.has(i) && !a.startsWith('--')) || path.join(root, 'tests', 'screens', 'shipwalk'));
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
// a fake DualSense controller, in the browser's standard layout (it lies still until the test's end)
await page.addInitScript(() => {
  window.__pads = [];
  navigator.getGamepads = () => window.__pads;
});
const sleep = (ms) => page.waitForTimeout(ms);
const G = (fn, arg) => page.evaluate(fn, arg);
const check = (ok, what) => { if (!ok) errors.push('check failed: ' + what); else console.log('ok:', what); };
let shotN = 1;
const shot = async (name) => { await page.screenshot({ path: path.join(outDir, String(shotN++).padStart(2, '0') + '-' + name + '.png') }); console.log('shot', name); };
const H = CONFIG.hub, TP = CONFIG.teleport;

await page.goto(`http://localhost:${server.address().port}/#debug`);
await page.waitForFunction(() => window.__game?.ready, null, { timeout: 90000 });
const programs = await G(() => window.__game.programs);
const state = () => G(() => window.__game.state);
const ship = () => G(() => window.__game.ship);
const pos = () => G(() => window.__game.player);
const sounds = () => G(() => window.__game.sounds);
const until = (fn, arg, ms = 8000) => page.waitForFunction(fn, arg, { timeout: ms }).then(() => true, () => false);
// he is walked to (x, z) with the keys, as a player would: W is up the picture (-z), D right (+x)
const KEYS = { w: false, a: false, s: false, d: false };
const hold = async (k, on) => { if (KEYS[k] === on) return; KEYS[k] = on; if (on) await page.keyboard.down(k); else await page.keyboard.up(k); };
async function walkTo(x, z, near = 0.18, ms = 9000) {
  const t0 = Date.now();
  for (;;) {
    const p = await pos(), dx = x - p.x, dz = z - p.z;
    if (Math.hypot(dx, dz) <= near || Date.now() - t0 > ms) break;
    await hold('d', dx > near * 0.6); await hold('a', dx < -near * 0.6); await hold('s', dz > near * 0.6); await hold('w', dz < -near * 0.6);
    await sleep(30);
  }
  for (const k of Object.keys(KEYS)) await hold(k, false);
  await sleep(250);
  const p = await pos();
  return Math.hypot(x - p.x, z - p.z);
}

// ---- into the ship
await sleep(300);
await page.click('#btnEnter'); await sleep(800);
{ const s = await ship();
  check((await state()) === 'hub' && s.state === 'walk', 'ENTER SHIP: the ship, and he can walk');
  check(s.holding === 'cup' && s.view.steam, 'a cup of coffee in his hand, steam over it');
  check(!(await page.$('#hubNewBattle')) && !(await page.$('#hubBack')), 'no NEW BATTLE and no BACK button any more');
  // the first time in the ship: the keys in the plate's place (W S A D - to move, E - to interact)
  const t = await G(() => window.__game.teaching);
  check(t?.move && t?.use && !(await page.isVisible('.hub-plate')) && (await page.isVisible('.hub-hints')) && !(await G(() => window.__game.upgradesOn)), 'the first time: the keys stand in the place of his plate; the upgrades are not up');
  check((await page.locator('.hub-hints .hint').allInnerTexts()).map((s) => s.replace(/\s+/g, '')).join('|') === 'WSADtomove|Etointeract', 'they read W S A D to move, E to interact');
  // "Mmmm...coffee." over his head as the ship comes up
  check(await until(() => window.__game.subtitle.id === 'coffee'), 'he says his first line');
  const sub = await G(() => ({ ...window.__game.subtitle, w: innerWidth, h: innerHeight }));
  check(sub.text === CONFIG.hub.lines.coffee.text && sub.y > sub.h * 0.2 && sub.y < sub.h * 0.62 && Math.abs(sub.x - sub.w * 0.61) < sub.w * 0.12, `"${sub.text}" stands over his head (${sub.x.toFixed(0)}, ${sub.y.toFixed(0)})`);
  { const v = await G(() => window.__game.subtitleView); check(v?.shown && v.text === CONFIG.hub.lines.coffee.text && !(await page.locator('.subt').evaluate((e) => getComputedStyle(e).visibility === 'visible')), 'it is drawn in the picture, under the look (the HTML one only keeps its place)'); }
  check(s.near === null && s.view.prompt === null, 'in the middle of the room: no prompt'); }
await shot('ship');
// (the cup and its steam from near by: the room's camera brought in for one picture, then put back)
const closeUp = async (name, dx = 0.9, dy = 2.0, dz = 3.4) => {
  await G(([dx, dy, dz]) => { const g = window.__game, c = g.hubCamera, p = g.player, y = g.ship.y; c.clearViewOffset(); c.position.set(p.x + dx, y + dy, p.z + dz); c.lookAt(p.x, y + 1.0, p.z); c.updateProjectionMatrix(); c.updateMatrixWorld(); }, [dx, dy, dz]);
  await sleep(200); await shot(name);
  await G(() => window.dispatchEvent(new Event('resize'))); await sleep(100);
};
await closeUp('cup-close');
await closeUp('cup-side', -3.2, 1.6, 1.2);

// ---- he walks: with the walk, never the run; steps are heard; the hull stops him
{ const a = await pos();
  await page.keyboard.down('a'); await sleep(900);
  const b = await pos();
  await page.keyboard.up('a'); await sleep(300);
  check(b.x < a.x - 0.8 && Math.abs(b.z - a.z) < 0.05, `A: he walks to the left of the picture (${(a.x - b.x).toFixed(2)} m)`);
  check(Math.abs(b.speed - H.walk.speed) < 0.05, `at his walk, not the run (${b.speed.toFixed(2)} m/s)`);
  check((await sounds()).includes('step'), 'his steps are heard');
  await shot('walking'); await page.keyboard.down('d'); await sleep(500); await closeUp('cup-walking'); await page.keyboard.up('d');
  await page.keyboard.down('s'); await sleep(2600); await page.keyboard.up('s'); await sleep(200);
  const c = await pos();
  check(c.z < 4.7 - 0.35 - H.walk.radius + 0.05 && c.z > 3.2, `S held: the hull stops him (z ${c.z.toFixed(2)})`);
  const d = await ship();
  check(d.near === null, 'at the door before she has travelled: no prompt (the door does not work yet)'); }

// ---- the repair table: E - UPGRADES
check((await walkTo(-3.0, 1.2)) < 0.4 && (await walkTo(-4.2, -0.9)) < 0.4, 'he walks to his repair table');
{ const s = await ship(), t = await G(() => window.__game.teaching);
  check(t && !t.move && t.use && (await G(() => window.__game.subtitle.id)) === null, 'he has walked: "to move" is gone, "to interact" still stands; his line is over');
  check(s.near === 'bench' && s.view.prompt === 'bench' && s.view.promptK === 1, 'near the table: its prompt hangs over it');
  check((await sounds()).includes('near'), 'coming near is heard');
  await shot('prompt-upgrades');
  await page.keyboard.press('e'); await sleep(250);
  check((await ship()).state === 'upgrades' && (await G(() => window.__game.upgradesOn)) && (await sounds()).includes('use'), 'E: the upgrades are up (and heard)');
if (CONFIG.hub.upgradesBox.world) { await sleep(200); const ub = await G(() => window.__game.upgradesBox), op = await page.evaluate(() => getComputedStyle(document.querySelector('.hub-sec.ups')).opacity);
  check(ub?.shown && ub.painted > 0 && op === '0', `the upgrades' box is drawn in the picture, the HTML one unseen (${JSON.stringify({ ...ub, key: undefined })}, opacity ${op})`); }
  check((await G(() => window.__game.teaching)) === null && ((await page.isVisible('.hub-plate')) || (await G(() => window.__game.plate))?.shown) && (await G(() => window.__game.profile)).taught?.use, 'E used: the keys are gone for good, his plate is up');
  await G(() => window.__game.debug.giveXp(400)); await sleep(200);
  await page.keyboard.down('a'); await sleep(300); await page.keyboard.up('a');
  await shot('upgrades');
  const first = Object.keys(CONFIG.progress.skills)[0];
  await page.click('#skill-' + first); await sleep(200);
  check(!!(await G(() => window.__game.profile)).skills?.[first] || (await G(() => window.__game.profile)).skills?.includes?.(first), 'an upgrade can be bought there');
  await page.keyboard.press('Escape'); await sleep(250);
  check((await ship()).state === 'walk' && (await state()) === 'hub' && !(await G(() => window.__game.upgradesOn)), 'Esc: they are put away (and the game is not paused)');
  await page.keyboard.press('e'); await sleep(200); await page.click('#hubUpgradesBack'); await sleep(200);
  check((await ship()).state === 'walk', 'E again and their BACK: put away too'); }

// ---- the hammock: E - SLEEP
check((await walkTo(-3.0, 1.2)) < 0.4 && (await walkTo(2.6, 2.5)) < 0.4 && (await walkTo(4.45, 2.4, 0.2)) < 0.45, 'he walks to his hammock, between the crates');
{ const s = await ship();
  check(s.near === 'hammock' && s.view.prompt === 'hammock', `near the hammock: its prompt (${s.near}, ${s.view.prompt}, ${(await pos()).x.toFixed(2)} ${(await pos()).z.toFixed(2)})`);
  await shot('prompt-sleep');
  await page.keyboard.press('e');
  await sleep(H.sleep.close * 1000 * 0.75);
  const half = (await G(() => window.__game.screenFx)).lids;
  check((await ship()).state === 'sleep' && half > 0.2 && half < 1, `E: his eyelids are closing (${half.toFixed(2)})`);
  await shot('eyelids-closing');
  check(await until(() => window.__game.screenFx.lids === 1), 'they shut: the whole screen is black');
  await shot('asleep');
  check((await until(() => window.__game.ship.state === 'walk')) && (await G(() => window.__game.screenFx)).lids === 0, 'and he wakes: the eyes are open, he can walk again');
 }

// ---- the engine: E - SETTINGS (their place in the ship)
check((await walkTo(2.6, 2.5)) < 0.5 && (await walkTo(2.3, 0.5)) < 0.5 && (await walkTo(2.6, -2.0)) < 0.5, 'he walks to the engine');
{ const s = await ship();
  check(s.near === 'engine' && s.view.prompt === 'engine', 'at the engine: its prompt');
  await shot('prompt-settings');
  await page.keyboard.press('e'); await sleep(250);
  check((await ship()).state === 'settings' && (await page.isVisible('#settingsPanel')) && (await state()) === 'hub', 'E: the settings are up (and the game is not paused)');
  await shot('settings');
  await page.keyboard.press('Escape'); await sleep(250);
  check((await ship()).state === 'walk' && !(await page.isVisible('#settingsPanel')) && (await state()) === 'hub', 'Esc: they are put away');
  await page.keyboard.press('e'); await sleep(250); await page.click('#btnSettingsBack'); await sleep(250);
  check((await ship()).state === 'walk' && !(await page.isVisible('#settingsPanel')), 'E again and their Back: put away too');
  await walkTo(2.3, 0.5); }

// ---- the chair: E - TRAVEL
// (his shadows go with him: drawn every frame while he walks, not 12 times a second - they flickered on him)
{ const d0 = (await G(() => window.__game.room)).shadowDraws, t0 = Date.now(); await walkTo(2.6, 2.5); const per = ((await G(() => window.__game.room)).shadowDraws - d0) / ((Date.now() - t0) / 1000);
  check(per > CONFIG.hub.shadow.fps * 1.8, `while he walks the lamps' shadows are drawn every frame (${per.toFixed(0)} a second)`); }
check((await walkTo(2.6, 2.5)) < 0.4 && (await walkTo(0, 0.5)) < 0.4 && (await walkTo(0, -3.75, 0.2)) < 0.45, 'he walks up the steps to his chair');
{ const s = await ship();
  check(s.y > 0.4, `the steps lifted him to the cockpit's deck (${s.y.toFixed(2)} m)`);
  check(s.near === 'chair' && s.view.prompt === 'chair', 'at the chair: its prompt');
  await shot('prompt-travel');
  await page.keyboard.press('e'); await sleep(300);
  check((await ship()).state === 'toWindow', 'E: the camera goes in to the window');
  check(await until(() => window.__game.ship.state === 'planets' && window.__game.ship.screen.mode === 'on'), 'the travel screen comes up on the window (its signal coming in)');
  check(await until(() => window.__game.subtitle.id === 'travel') && (await G(() => window.__game.subtitle.text)) === CONFIG.hub.lines.travel.text, 'at the window he says his second line');
  await sleep(300); await shot('travel-screen');
  // THE TRAVEL SCREEN: on the window's glass, one planet at a time - its pixel picture, its name, what is known, E - Travel
  const PL = CONFIG.hub.travel.planets.list, scr = () => page.evaluate(() => { const q = (c) => document.querySelector('.tscr ' + c), r = document.querySelector('.tscr').getBoundingClientRect();
    const cut = (document.querySelector('.tscr').style.clipPath.match(/[-\d.]+px [-\d.]+px/g) || []).map((p) => p.split(' ').map(parseFloat)), rim = q('.trim'), rd = rim.getContext('2d').getImageData(0, 0, rim.width, rim.height).data;
    let blue = 0; for (let i = 0; i < rd.length; i += 64) blue += rd[i + 3] > 0 && rd[i + 2] > rd[i] + 60;
    return { on: !document.querySelector('.tscr').hidden, rect: [r.left, r.top, r.width, r.height], cut, blue, name: q('.tname').textContent, lore: q('.tlore').textContent, head: q('.tbh span').textContent, go: q('.tgo .k2').textContent, err: !q('.terr').hidden, plate: getComputedStyle(document.querySelector('.hub-side')).visibility, pips: [...document.querySelectorAll('.tpips i')].findIndex((p) => p.classList.contains('on')), lit: (() => { const c = q('.tball'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) n += d[i] > 0; return n; })() }; });
  { const c = await scr(), v = await G(() => [window.innerWidth, window.innerHeight]);
    check(c.on && c.name === PL[0].name && c.lore === PL[0].text && c.head === 'Located' && c.go === 'Travel' && c.pips === 0, 'KARRA I: its name, what is known, Located, E - Travel, the first pip');
    check(c.lit > 1500, `its planet is drawn in pixels (${c.lit} of them)`);
    // (it fills the glass to its edges: the page cut to the glass traced on the view at the window, a blue edge along it)
    const xs = c.cut.map((p) => p[0]), ys = c.cut.map((p) => p[1]), bw = Math.max(...xs) - Math.min(...xs), bh = Math.max(...ys) - Math.min(...ys);
    check(c.cut.length === GLASS.length && bw > v[0] * 0.6 && Math.min(...xs) > 0 && Math.max(...xs) < v[0] && Math.min(...ys) > 0 && bh > v[1] * 0.6, `it is cut to the window's glass (${c.cut.length} points, ${bw.toFixed(0)} x ${bh.toFixed(0)} px)`);
    check(c.blue > 500, `a thick blue edge runs along the glass (${c.blue})`);
    check(c.plate === 'hidden', "the hub's plate is away while the planets are chosen");
    check(await page.isVisible('#planetPrev') && await page.isVisible('#planetNext') && await page.isVisible('#travelQuit'), 'A, D and the red Q are shown'); }
  // D: the next one - not located; E scans: Error 064, and he says so
  await page.keyboard.press('d'); await sleep(300);
  { const c = await scr(), s = await ship();
    check(s.planet === 1 && c.name === PL[1].name && c.lore === CONFIG.hub.travel.screen.nothing && c.head === 'No data' && c.go === 'Scan' && c.pips === 1, 'D: BOLE - No data, nothing located, E - Scan');
    await page.keyboard.press('e'); await sleep(150);
    check((await scr()).err && (await ship()).state === 'planets' && (await sounds()).slice(-3).includes('deny'), 'E: "Error 064 - Scanner malfunctioning"');
    await shot('travel-scan-error');
    check(await until(() => window.__game.subtitle.id === 'scan') && (await G(() => window.__game.subtitle.text)) === CONFIG.hub.lines.scan.text, 'and he says: "Gotta fix that darn scanner first."');
    check(await until(() => !document.querySelector('.tscr .terr').hidden === false, null, 6000), 'the error goes by itself'); }
  await page.keyboard.press('d'); await sleep(120); await page.keyboard.press('d'); await sleep(120); await page.keyboard.press('d'); await sleep(300);
  check((await ship()).planet === PL.length - 1 && (await scr()).name === PL[PL.length - 1].name, 'D no further than the last');
  await shot('travel-last');
  await page.click('#planetPrev'); await sleep(150); await page.keyboard.press('a'); await sleep(150); await page.keyboard.press('ArrowLeft'); await sleep(150); await page.keyboard.press('a'); await sleep(300);
  check((await ship()).planet === 0 && (await scr()).name === PL[0].name, 'A (its button, the key, the arrow): back to the first');
  // the signal drops now and then, and comes back
  check(await until(() => window.__game.ship.screen.mode === 'drop', null, 12000) && await until(() => window.__game.ship.screen.mode === 'on', null, 4000), 'the signal drops, and comes back');
  // now and then its picture jumps sideways and settles (the glass and its blue edge stay)
  { const cut0 = await G(() => document.querySelector('.tscr').style.clipPath);
    check(await until(() => window.__game.ship.screen.mode === 'on' && window.__game.ship.screen.shift !== 0, null, 9000), 'its picture jumps sideways');
    await shot('travel-jolt');
    check(await until(() => window.__game.ship.screen.shift === 0, null, 2000) && (await G(() => document.querySelector('.tscr').style.clipPath)) === cut0, 'and settles; the glass stays where it was'); }
  // Esc does not close it (it would drop the designer out of the whole screen); Q does - its signal goes, the camera comes back
  await page.keyboard.press('Escape'); await sleep(200);
  check((await ship()).state === 'planets' && (await state()) === 'hub', 'Esc: it stays');
  await page.keyboard.press('q'); await sleep(120);
  check((await ship()).state === 'fromWindow' && (await ship()).screen.mode === 'closing', 'Q: its signal goes, the camera comes back');
  check(await until(() => window.__game.ship.state === 'walk' && !window.__game.ship.screen.on), 'back in the room, the screen gone');
  check((await G(() => getComputedStyle(document.querySelector('.hub-side')).visibility)) === 'visible', "the hub's plate is back");
  await page.keyboard.press('e'); await sleep(300);
  check(await until(() => window.__game.ship.state === 'planets' && window.__game.ship.screen.on), 'E at the chair: the screen again');
  await page.mouse.move(10, 10); await page.hover('#planetGo'); await sleep(150);
  check((await sounds()).slice(-2).includes('hover'), 'E - Travel answers the cursor');
  await page.click('#planetGo'); await sleep(400);
  check((await ship()).state === 'modes' && (await ship()).screen.on && (await ship()).screen.page === 'modes' && (await page.isVisible('#mode-story')) && (await page.isVisible('#mode-endless')) && !(await page.isVisible('#btnStart')), 'Travel clicked: the modes on the same screen (the old windows not up)');
  check((await ship()).modeAt === 0 && (await page.locator('#mode-story.on').count()) === 1 && (await page.locator('#mode-endless.locked').count()) === 1, 'the Story in focus, Endless locked');
  check((await G(() => document.querySelectorAll('.mcard .mc-sk i.lit').length)) === 4 && (await G(() => document.querySelector('.thead').textContent)).includes('KARRA I'), 'the skulls (1 and 3), the planet named over them');
  await shot('modes');
  await page.keyboard.press('d'); await sleep(200);
  check((await ship()).modeAt === 1 && (await page.locator('#mode-endless.on').count()) === 1, 'D: Endless in focus');
  { const n = (await sounds()).length; await page.keyboard.press('e'); await sleep(200); check((await ship()).state === 'modes' && (await sounds()).slice(n).includes('deny'), 'E on it while locked: no'); }
  await shot('modes-endless');
  await page.keyboard.press('a'); await sleep(200);
  check((await ship()).modeAt === 0, 'A: the Story again');
  await page.mouse.move(10, 10); await page.hover('#mode-endless'); await sleep(200);
  check((await ship()).modeAt === 1, 'the cursor over a card brings it forward');
  await page.keyboard.press('Escape'); await sleep(200);
  check((await ship()).state === 'modes', 'Esc: it stays');
  await page.keyboard.press('q'); await sleep(300);
  check((await ship()).state === 'planets' && (await scr()).on && (await ship()).screen.page === 'plan', 'Q: the planets again, on the same screen');
  await page.keyboard.press('e'); await sleep(300);
  check((await ship()).state === 'modes' && (await ship()).modeAt === 0, 'E travels too; the Story in focus again');
  await page.click('#mode-story'); await sleep(200);
  check((await ship()).state === 'fromWindow' && (await ship()).warp >= 0 && (await sounds()).includes('warp'), 'Story picked: the camera goes back, she is off (heard)');
  check(await until(() => window.__game.ship.state === 'walk'), 'and he can walk again while she flies');
  await sleep(700);
  check((await ship()).view.warp > 0.8, 'the light-travel shows in the window');
  { const n = await G(() => new Promise((res) => { const seen = new Set(); let n = 0; const f = () => { seen.add(window.__game.hubCamera.position.x.toFixed(4) + window.__game.hubCamera.position.y.toFixed(4)); if (++n > 20) res(seen.size); else requestAnimationFrame(f); }; f(); })); check(n > 8, `the whole picture shakes through the light-travel (${n} places in 20 frames)`); }
  await shot('light-travel');
  check(await until(() => window.__game.ship.arrived, null, 9000), 'she arrives');
  await sleep(200);
  const v = (await ship()).view;
  check(v.there === 1 && v.warp === 0 && (await sounds()).includes('arrive'), 'the planet is in the window, the arrival is heard');
  { const n = await G(() => new Promise((res) => { const seen = new Set(); let n = 0; const f = () => { seen.add(window.__game.hubCamera.position.x.toFixed(4) + window.__game.hubCamera.position.y.toFixed(4)); if (++n > 10) res(seen.size); else requestAnimationFrame(f); }; f(); })); check(n === 1, 'and stands still once she is there'); }
  const blink = await G(() => new Promise((res) => { const seen = new Set(); const t0 = performance.now(); const f = () => { seen.add(window.__game.ship.view.signal); if (performance.now() - t0 > 900) res([...seen]); else requestAnimationFrame(f); }; f(); }));
  check(blink.includes(true) && blink.includes(false), 'the green light at the door flashes');
  await shot('arrived'); }

// ---- stop-motion: what the ship adds to the room (prompts, planets, the window, the door's lamp) is posed about 12 times a second
{ const a = (await ship()).view.posed; await sleep(1000); const n = (await ship()).view.posed - a;
  check(n >= 8 && n <= 14, `the room's added parts are posed in stop-motion (${n} poses in a second)`); }

// ---- the door: E - TELEPORT TO SURFACE
check((await walkTo(0, -1.6, 0.25)) < 0.5 && (await walkTo(-2.5, 3.3)) < 0.4, 'he walks to the door');
{ const s = await ship();
  check(s.near === 'door' && s.view.prompt === 'door', 'at the door: its prompt');
  await until(() => window.__game.ship.view.signal); await shot('prompt-teleport');
  check((await G(() => window.__game.programs)) === programs, 'no shader made in the ship');
  await page.keyboard.press('e'); await sleep(Math.round(TP.off * 1000 * 0.45));
  const tv = (await G(() => window.__game.screenFx)).tv;
  check((await ship()).state === 'tvOff' && tv > 0 && (await sounds()).includes('tvOff'), `E: the old TV goes off (${tv.toFixed(2)}; heard)`);
  await shot('tv-off');
  check(await until(() => window.__game.state === 'playing'), 'under the dark: the battle');
  check(!!(await G(() => window.__game.intro)) && !(await G(() => window.__game.room)).on, 'it opens with the arrival, on the planet');
  await shot('tv-on');
  const before = await pos();
  await page.keyboard.down('d');
  check(await until(() => window.__game.intro?.struck), 'the beam strikes');
  await sleep(60); await shot('beam-1'); await sleep(120); await shot('beam-2'); await sleep(160); await shot('beam-3');
  check((await G(() => window.__game.enemies)).length === 0, 'no enemy comes during the arrival');
  check(await until(() => !window.__game.intro), 'the arrival ends');
  const fx = await G(() => window.__game.screenFx), snd = await sounds();
  await until(() => window.__game.waveBar.on);
  { const b = await G(() => window.__game.waveBar); check(b.on && b.n === 1 && (await page.isVisible('.wbar')), 'wave 1 begins: its bar is up at the top, reading 1'); }
  { const b = await page.locator('.wbar').boundingBox(); check(Math.abs(b.x + b.width / 2 - 640) < 90 && b.y < 140, `at the top centre (${Math.round(b.x + b.width / 2)}, ${Math.round(b.y)})`); }
  check(['tvOn', 'teleport', 'wave'].every((n) => snd.includes(n)), 'the TV coming on, the beam and the wave are heard');
  await shot('wave-1');
  await sleep(500); await page.keyboard.up('d');
  const after = await pos();
  check(Math.hypot(before.x - CONFIG.player.start[0], before.z - CONFIG.player.start[1]) < 0.01 && Math.hypot(after.x - before.x, after.z - before.z) > 0.5, 'he could not be moved during the arrival, and can now');
  check((await ship()).holding === 'gun', 'the pistol is in his hand again');
  await sleep(TP.glow * 1000 + 800);
  const bm = await G(() => window.__game.beam);
  check(bm.scale.every((v) => Math.abs(v - 1) < 1e-6) && !bm.on, 'the beam is gone, he is his own size');
  await sleep(1200); await shot('battle');
  check((await G(() => window.__game.programs)) === programs, 'no shader made by the teleport or the battle\'s beginning'); }

// ---- back in the ship: Esc pauses (no run to give up there); she is still over the planet - the door works, and
// the chair: "Naah, I'm already where the money is." (until its wave 10 is won)
await page.keyboard.press('Escape'); await sleep(200);
await page.click('#btnAbandonRun'); await sleep(100); await page.click('#btnAbandonRun'); await sleep(700);
{ const s = await ship();
  check((await state()) === 'hub' && s.state === 'walk' && s.arrived && s.over === 0 && s.holding === 'cup', 'Return to hub: the ship, the cup, and she is still over the red planet');
  await G(() => window.__game.debug.shipPut(0, -3.7)); await sleep(250);
  await page.keyboard.press('e'); await sleep(300);
  check((await ship()).state === 'walk' && (await G(() => window.__game.subtitle))?.id === 'stay', 'E at the chair: he will not go - "Naah, I\'m already where the money is."');
  check((await G(() => window.__game.subtitleView))?.shown, 'his line is drawn in the picture');
  await shot('chair-stay');
  { const p = await G(() => window.__game.planetOpen); check(p && p[0] && !p[1], 'the second planet is not open yet'); }
  await G(() => window.__game.debug.planetWon(0)); // (as winning wave 10 on it does: tools/smoke-waves.mjs)
  { const p = await G(() => window.__game.planetOpen); check(p[1] && !p[2] && (await ship()).free, 'its wave 10 won: the second planet opens, she may travel on'); }
  await page.keyboard.press('Escape'); await sleep(250);
  check((await state()) === 'paused' && (await page.isVisible('#btnResume')) && !(await page.isVisible('#btnAbandonRun')) && (await G(() => window.__game.room)).on, 'Esc in the ship: the pause menu over the room, without "Return to hub"');
  await shot('paused-in-ship');
  await page.keyboard.press('Escape'); await sleep(250);
  check((await state()) === 'hub' && (await ship()).state === 'walk', 'Esc again: the ship'); }

// ---- a controller: Square is E, the prompt shows a square, X picks the planet (the Story)
await G(() => { window.__pads = [{ index: 0, id: 'DualSense Wireless Controller (STANDARD GAMEPAD)', mapping: 'standard', connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }]; });
const button = async (b) => { await G((b) => { window.__pads[0].buttons[b].pressed = true; }, b); await sleep(120); await G((b) => { window.__pads[0].buttons[b].pressed = false; }, b); await sleep(120); };
const stick = (x, y) => G(([x, y]) => { window.__pads[0].axes[0] = x; window.__pads[0].axes[1] = y; }, [x, y]);
await G(() => window.__game.debug.shipPut(-4.2, -0.2));
{ await stick(0, -1); await sleep(450); await stick(0, 0); await sleep(250);
  const s = await ship();
  check(s.pad && s.near === 'bench' && Math.abs((await pos()).z + 0.2) > 0.3, 'the left stick walks him; the prompt is the controller\'s');
  await shot('prompt-pad');
  await button(2);
  check((await ship()).state === 'upgrades', 'Square: the upgrades');
  await button(1);
  check((await ship()).state === 'walk', 'O: put away');
  await G(() => window.__game.debug.shipPut(0, -3.7)); await sleep(150);
  await button(2);
  check(await until(() => window.__game.ship.state === 'planets'), 'Square at the chair: the planets');
  await sleep(200); await button(15); await sleep(350);
  check((await ship()).planet === 1 && (await ship()).screen.pad, 'the right arrow: the next planet; the keys shown are its own');
  await shot('planet-pad');
  await button(15); await sleep(350); // (the second is open now: the third is the locked one)
  await button(2); check((await ship()).state === 'planets' && (await ship()).screen.err, 'Square on one not located: it scans, Error 064');
  await button(14); await sleep(350); await button(14); await sleep(350);
  check((await ship()).planet === 0, 'the left arrow: back');
  await button(0);
  check((await ship()).state === 'modes' && (await ship()).screen.page === 'modes', 'X: the red planet - the modes');
  await sleep(200); await button(15); await sleep(200);
  check((await ship()).modeAt === 1, 'the right arrow: Endless in focus');
  await button(14); await sleep(200); await button(0);
  check((await ship()).mode === 'story' && (await ship()).warp >= 0 && ['fromWindow', 'walk'].includes((await ship()).state), 'the left arrow, X: the Story - off she goes');
  check(await until(() => window.__game.ship.arrived, null, 9000), 'she arrives');
  await G(() => window.__game.debug.shipPut(-2.5, 3.3)); await sleep(200);
  await button(2);
  check(await until(() => window.__game.state === 'playing' && !window.__game.intro, null, 9000), 'Square at the door: down to the planet'); }
check((await G(() => window.__game.programs)) === programs, 'no shader made at all');

// ---- Quit to menu from the ship
await page.keyboard.press('Escape'); await sleep(200);
await page.click('#btnAbandonRun'); await sleep(100); await page.click('#btnAbandonRun'); await sleep(700);
await page.keyboard.press('Escape'); await sleep(250);
await page.click('#btnQuit'); await sleep(300);
check((await state()) === 'ready' && (await page.isVisible('#btnEnter')), 'Esc and Quit to menu in the ship: the splash');

await browser.close();
server.close();
if (errors.length) { console.log('ERRORS:\n' + errors.join('\n')); process.exit(1); }
console.log('ship test passed');
