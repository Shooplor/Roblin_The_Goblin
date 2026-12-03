// Browser test: THE UPGRADE CARDS AFTER A WAVE (the designer, 2026-12-03: "the upgrade cards that will come on the
// screen after every wave ... these cards should come out of some box"; "Yes, placeholders") - wave 1's last enemy
// dies, the scrap crate comes up over the dimmed battle, opens, three cards fly into a row; the fight stands still;
// the mouse lifts the card it is over, A / D turn from card to card, a click or E takes one; the chosen card gets
// its tick, the others fall, all goes and the fight goes on; HOT SHOT makes the gun stronger, CHITIN GUARD a blow
// weaker, for this run only; nothing is compiled when the crate comes.
// Pictures go to tests/screens/draft.
// Usage: node tools/smoke-draft.mjs [outDir] [--page p --root dir]   (SMOKE_GPU=1: see smoke.mjs)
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
const outDir = path.resolve(args.find((a, i) => !flagged.has(i) && !a.startsWith('--')) || path.join(root, 'tests', 'screens', 'draft'));
const pageArg = args.includes('--page') ? args[args.indexOf('--page') + 1] : 'index.html';
const pageRoot = args.includes('--root') ? path.resolve(args[args.indexOf('--root') + 1]) : root;
fs.mkdirSync(outDir, { recursive: true });
for (const f of fs.readdirSync(outDir)) if (/^\d\d-.*\.png$/.test(f)) fs.rmSync(path.join(outDir, f)); // (the last run's pictures: their numbers may have moved)

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.ogg': 'audio/ogg', '.json': 'application/json', '.glb': 'model/gltf-binary', '.mp3': 'audio/mpeg' };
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
const DR = CONFIG.draft, T = DR.time, OPEN = T.come + T.release;

await page.goto(`http://localhost:${server.address().port}/#debug`);
await page.waitForFunction(() => window.__game?.ready, null, { timeout: 90000 });
const programs = await G(() => window.__game.programs);
await sleep(300);
await G(() => { window.__draft = true; }); // (the tests' games get the cards only when they ask)
await startGame(page);
await G(() => { window.__game.debug.film(true); window.__game.debug.stormHold(true); });
const tick = (dt) => G((dt) => window.__game.debug.tick(dt), dt);
const run = async (s, step = 1 / 30) => { for (let t = 0; t < s - 1e-9; t += step) await tick(Math.min(step, s - t)); };
const draft = () => G(() => window.__game.draft);
const toPage = ([x, y]) => [((x + 1) / 2) * 1280, ((1 - y) / 2) * 720];
const base = await G(() => window.__game.run.gun);

// ---- wave 1 fought through (each enemy dies as it comes): its last death brings the crate
await page.mouse.move(640, 40);
let due = -1;
for (let i = 0; i < 900 && due < 0; i++) {
  await tick(1 / 30);
  await G(() => { for (const e of window.__game.enemies) if (e.dead < 0) window.__game.debug.kill(e.id); });
  due = (await draft()).due;
}
check(due > 0 && (await G(() => window.__game.waves.cleared)) === 1, 'wave 1 is over: the crate is due (' + due.toFixed(2) + ' s)');
check((await draft()).state === 'none', 'not at once: he has a moment first');
await run(DR.after + 0.05);
let d = await draft();
check(d.state === 'opening' && d.view.on, 'the crate comes: ' + d.state);
check((await G(() => window.__game.sounds)).includes('crate'), 'it is heard');
const frozen = await G(() => ({ t: window.__game.waves.t, storm: window.__game.storm.t, x: window.__game.player.x }));
const OP = DR.view.open;
check((await G(() => getComputedStyle(document.querySelector('.wbar')).visibility)) === 'hidden', 'the wave bar is away while the cards are up');
await run(T.come * 0.5); await shot('crate-coming');
await run(T.come * 0.5 + OP.each * 0.4); await shot('first-knock');
check((await draft()).view.knock > 0.2, 'something knocks from inside: the crate swells');
await run(OP.each * 2); await shot('third-knock');
await run(OP.each * 0.6 + 0.05); await shot('burst-of-light');
d = await draft();
check(d.view.flash > 0.5, 'it bursts in light');
check((await G(() => window.__game.sounds)).filter((q) => q === 'knock').length === OP.bumps && (await G(() => window.__game.sounds)).includes('crateBurst'), 'three knocks and the burst are heard');
await run(0.15); await shot('cards-thrown-out');
check((await draft()).state === 'opening', 'still opening: nothing can be picked');
await page.keyboard.press('e'); await sleep(80);
check((await draft()).state === 'opening', 'E does nothing while the crate opens');
await run(OPEN);
d = await draft();
check(d.state === 'choose' && d.focus === -1, 'the cards are in their row and wait: ' + d.state);
check(d.view.title, 'CHOOSE REWARD stands over them');
check(d.view.cam === 1 && Math.abs(d.view.dim - DR.view.dim) < 1e-6, 'the camera is on the row, the battle dimmed');
check(d.view.cards.every((r) => Math.abs(r[0]) + r[2] < 1 && Math.abs(r[1]) + r[3] < 1), 'all three cards are whole in the picture');
check(d.view.cards[0][0] < d.view.cards[1][0] && d.view.cards[1][0] < d.view.cards[2][0], 'left to right as offered');
await run(0.5); await shot('row');
await page.keyboard.down('d'); await run(0.5); await page.keyboard.up('d');
const now = await G(() => ({ t: window.__game.waves.t, storm: window.__game.storm.t, x: window.__game.player.x }));
check(now.t === frozen.t && now.x === frozen.x, 'the fight stands still while the cards are up (he cannot be walked either)');
check((await G(() => window.__game.programs)) === programs, 'nothing was compiled as the crate came');

// ---- the mouse: the card under it lifts and lights, and settles when it leaves
await page.mouse.move(640, 700); await sleep(80);
check((await draft()).focus === -1, 'the mouse off every card: none in focus');
await page.mouse.move(...toPage(d.view.cards[0]), { steps: 3 }); await sleep(80);
check((await draft()).focus === 0, 'the mouse on the left card: it is in focus');
await run(0.15); check((await draft()).view.clips[0] === 'focus', 'it lifts');
await run(0.5); d = await draft();
check(d.view.clips[0] === 'hover' && d.view.clips[1] === 'focus', 'then it rocks; the others wait');
check((await G(() => getComputedStyle(document.getElementById('view')).cursor)).length > 4, 'the cursor is the hand over it');
await shot('mouse-on-hot-shot');
// ---- the keys: D to the next, no further than the last, A back
await page.keyboard.press('d'); await sleep(80); check((await draft()).focus === 1, 'D: the next card');
await page.keyboard.press('ArrowRight'); await sleep(80); check((await draft()).focus === 2, 'the arrow: the last card');
await page.keyboard.press('d'); await sleep(80);
check((await draft()).focus === 2 && (await G(() => window.__game.sounds)).slice(-1)[0] === 'deny', 'no further: it says no');
await run(0.6); await shot('keys-on-scrap-dash');
// ---- a click on HOT SHOT takes it
await page.mouse.move(640, 700); await sleep(60);
await page.mouse.click(640, 700); await sleep(80);
check((await draft()).state === 'choose', 'a click beside the cards takes nothing');
await page.mouse.move(...toPage(d.view.cards[0]), { steps: 2 }); await sleep(60);
await page.mouse.down(); await sleep(80); await page.mouse.up();
d = await draft();
check(d.state === 'picked' && d.picked === 0 && d.taken.hot_shot === 1, 'a click on HOT SHOT takes it');
check(Math.abs((await G(() => window.__game.run.gun)) - base * (1 + DR.cards.hot_shot.mods.gun)) < 1e-9, 'the gun is stronger by its share at once');
await run(0.25); await shot('chosen-punch');
check((await draft()).view.clips.join() === 'choose,drop,drop', 'the chosen one is punched, the others fall');
await run(0.4); await shot('chosen-tick');
await run(T.picked - 0.65 + T.away * 0.5); await shot('going');
await run(T.away); d = await draft();
check(d.state === 'none' && !d.view.on, 'all gone');
const shotsBefore = await G(() => window.__game.tally.shots), wt = await G(() => window.__game.waves.t);
await run(0.4);
check((await G(() => window.__game.waves.t)) !== wt, 'the fight goes on');
check((await G(() => window.__game.tally.shots)) === shotsBefore, 'the click that took the card fires nothing after it');
await shot('fight-again');

// ---- again (the tests' hook): the keys alone - from none A goes to the middle one, Enter takes CHITIN GUARD
await G(() => window.__game.debug.hold(true));
await G(() => window.__game.debug.cards());
await run(0.05 + OPEN + 0.1);
check((await draft()).state === 'choose', 'the crate again');
await page.keyboard.press('a'); await sleep(80); check((await draft()).focus === 1, 'A from none: the middle card');
// (Esc: the pause menu over it, and back to the cards)
await page.keyboard.press('Escape'); await sleep(150);
check((await G(() => window.__game.state)) === 'paused', 'Esc pauses with the cards up');
await page.keyboard.press('Escape'); await sleep(150);
d = await draft();
check((await G(() => window.__game.state)) === 'playing' && d.state === 'choose' && d.focus === 1, 'and back: the cards still wait');
await page.keyboard.press('Enter'); await sleep(80);
d = await draft();
check(d.state === 'picked' && d.taken.chitin_guard === 1 && d.taken.hot_shot === 1, 'Enter takes CHITIN GUARD; HOT SHOT is kept');
await run(T.picked + T.away + 0.1);
const hp0 = await G(() => window.__game.harm.hp);
await G(() => window.__game.debug.hurt(1)); await tick(1 / 60);
const hp1 = await G(() => window.__game.harm.hp);
check(Math.abs(hp0 - hp1 - (1 - DR.cards.chitin_guard.mods.guard)) < 1e-9, 'a blow takes ' + (hp0 - hp1).toFixed(2) + ' of him, not 1');
// ---- a third time: E takes SCRAP DASH (which gives nothing yet)
await G(() => window.__game.debug.cards());
await run(0.05 + OPEN + 0.1);
await page.keyboard.press('d'); await sleep(60); await page.keyboard.press('d'); await sleep(60);
await page.keyboard.press('e'); await sleep(80);
check((await draft()).taken.scrap_dash === 1, 'E takes the card in focus');
await run(T.picked + T.away + 0.1);

// ---- left with the cards up: they go with the run
await G(() => window.__game.debug.cards()); await run(0.05 + OPEN + 0.1);
await G(() => window.__game.debug.film(false));
await page.keyboard.press('Escape'); await sleep(200);
await page.click('#btnQuit');
await page.waitForFunction(() => window.__game.state === 'ready', null, { timeout: 5000 });
await sleep(200);
d = await draft();
check(d.state === 'none' && !d.view.on, 'quit with the cards up: they are gone');
// ---- a new run begins with nothing of it
await startGame(page);
await sleep(200);
d = await draft();
check(Object.keys(d.taken).length === 0 && d.mods.gun === 0 && d.mods.hurt === 1, 'a new run: no card is kept');
check((await G(() => window.__game.run.gun)) === base, 'the gun is as it was');
check((await G(() => window.__game.programs)) === programs, 'no shader was compiled in all of it');

await browser.close();
server.close();
if (errors.length) { console.error('FAILED:\n' + errors.join('\n')); process.exit(1); }
console.log('smoke-draft: all good');
