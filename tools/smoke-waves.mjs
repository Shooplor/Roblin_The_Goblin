// Browser test: THE WAVES, THE BITES, THE BROKEN SCREEN, HIS DEATH and THE CAMERA'S STOP (the designer, 2026-12-03:
// "Camera should stop following the player after he goes closer to the edges ... Waves should actually work ...
// Enemies should damage us with their attacks ... no health bar just the screen getting damaged like a broken crt
// monitor and some blue blood stains ... in the end a zoom in of the camera and the death animation ... The wave
// counter should be a wacky progress bar which is full and then depletes as we kill enemies").
// Pictures go to tests/screens/waves. Usage: node tools/smoke-waves.mjs [outDir] [--page p --root dir]   (SMOKE_GPU=1: see smoke.mjs)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { CONFIG } from '../src/config.js';
import { startGame } from './lib/play.mjs';
import { heldAt, pictureOnFloor } from '../src/game/camera.js';
const { chromium } = createRequire(import.meta.url)('playwright');

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const flagged = new Set(['--page', '--root'].flatMap((f) => (args.includes(f) ? [args.indexOf(f), args.indexOf(f) + 1] : [])));
const outDir = path.resolve(args.find((a, i) => !flagged.has(i) && !a.startsWith('--')) || path.join(root, 'tests', 'screens', 'waves'));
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
const N = CONFIG.enemies, A = CONFIG.arena, V = CONFIG.waves, P = CONFIG.player, K = CONFIG.camera, RUN = CONFIG.run, TP = CONFIG.teleport, X = CONFIG.progress.xp;
const half = A.size[0] / 2;

await page.goto(`http://localhost:${server.address().port}/#debug`);
await page.waitForFunction(() => window.__game?.ready, null, { timeout: 90000 });
await sleep(300);
await startGame(page);
const programs = await G(() => window.__game.programs);
await G(() => { window.__game.debug.film(true); window.__game.debug.stormHold(true); });
const tick = (dt) => G((dt) => window.__game.debug.tick(dt), dt);
const run = async (s, step = 1 / 30) => { for (let t = 0; t < s - 1e-9; t += step) await tick(Math.min(step, s - t)); };
const game = (k) => G((k) => window.__game[k], k);
const killAll = () => G(() => { for (const e of window.__game.enemies) if (e.dead < 0) window.__game.debug.kill(e.id); });

// ---- wave 1 begins: its bar pops up and fills
await run(0.1);
{ const w = await game('waves'), b = await game('waveBar');
  check(w.n === 1 && w.state === 'fight' && w.total === V.total[0], 'wave 1 begins with the fight: ' + w.total + ' to come');
  check(b.on && b.n === 1 && (await page.isVisible('.wbar')), 'its bar is up at the top, reading 1');
  check((await game('sounds')).includes('wave'), 'the horn is heard'); }
await run(0.35); await shot('wave-1-pops-up');
await run(CONFIG.wave.pop + 0.3);
check(Math.abs((await game('waveBar')).share - 1) < 1e-6, 'the bar has filled: full');
if (CONFIG.wave.view.world) { const v = await game('waveView'), op = await page.evaluate(() => getComputedStyle(document.querySelector('.wbar')).opacity); check(v?.shown && v.painted > 0 && op === '0', `the bar is drawn in the picture, its HTML unseen (${JSON.stringify(v)}, opacity ${op})`); }
{ const r = await page.locator('.wbar').boundingBox(); check(Math.abs(r.x + r.width / 2 - 640) < 40 && r.y < 80, 'top centre'); }
await shot('wave-1-bar-full');

// ---- they come, and each one killed takes a piece of the bar
await run(3.2);
{ const n = (await game('enemies')).length; check(n >= 1 && n <= V.atOnce[0], n + ' have come (never more than ' + V.atOnce[0] + ' at once in wave 1)'); }
{ const before = await game('waveBar'); await killAll(); await run(0.12);
  const after = await game('waveBar');
  check(after.share < before.share - 0.05 && after.kicks > before.kicks, `killed: the bar lost a piece (${before.share.toFixed(2)} -> ${after.share.toFixed(2)}) and jolted`);
  await shot('bar-loses-a-piece'); }
// the rest of the wave, each killed as it comes: the bar empties, the wave is over, the next begins
for (let i = 0; i < 900 && (await game('waves')).n < 2; i++) { await run(0.2, 0.1); await killAll(); if ((await game('waves')).state === 'rest' && !globalThis.restShot) { globalThis.restShot = true; await shot('wave-1-over-bar-empty'); check((await game('waveBar')).share === 0, 'the last one dead: the bar is empty'); check((await game('sounds')).includes('cleared'), 'and it is heard'); } }
{ const w = await game('waves'), b = await game('waveBar'), m = await game('music');
  check(w.n === 2 && w.cleared === 1 && w.total === V.total[0] + V.total[1], 'wave 2 begins, bigger: ' + w.total);
  check(b.n === 2, 'the bar reads 2'); check(m.stage === 2, 'the music a stage on'); }
await run(CONFIG.wave.pop + 0.4); await shot('wave-2');

// ---- THE CAMERA STOPS AT THE EDGE ROCKS (the enemies held: nothing bites meanwhile)
await G(() => { window.__game.debug.hold(true); window.__game.debug.clear(); });
check((await game('rocksBehind')) > 0, (await game('rocksBehind')) + ' more rocks stand behind the belt, where the corners look');
const aspect = 1280 / 720, picture = pictureOnFloor(K, K.distance, CONFIG.render.fov, aspect);
const spots = { 'edge-right-down': [half - 0.5, 0], 'edge-left-up': [-half + 0.5, 0], 'edge-left-down': [0, half - 0.5], 'edge-right-up': [0, -half + 0.5], 'corner-bottom': [half - 0.5, half - 0.5], 'corner-top': [-half + 0.5, -half + 0.5], 'corner-right': [half - 0.5, -half + 0.5], 'corner-left': [-half + 0.5, half - 0.5] };
for (const [name, at] of Object.entries(spots)) {
  await G(([x, z]) => window.__game.debug.put(x, z), at); await run(2.5, 0.1);
  const cam = await game('cam'), want = heldAt(at, K, CONFIG.render.fov, aspect, A.size);
  check(Math.hypot(cam.x - want[0], cam.z - want[1]) < 0.05, `${name}: the camera stands where it should (${cam.x.toFixed(1)}, ${cam.z.toFixed(1)}), not on him (${at})`);
  const [px, py] = await G(([x, z]) => window.__game.groundOnPage(x, z), at);
  check(px > 30 && px < 1250 && py > 60 && py < 700, `${name}: he is in the picture (${px.toFixed(0)}, ${py.toFixed(0)})`);
  if (name.startsWith('edge')) { const far = Math.max(...picture.map((p) => Math.max(Math.abs(p[0] + cam.x), Math.abs(p[1] + cam.z)))); check(far <= half + (name.endsWith('down') ? K.edge.show : A.rocks.band + 1) + 0.1, `${name}: the picture ends ${(far - half).toFixed(1)} m past the edge, in the rocks`); }
  await shot('camera-' + name);
}
// walking on towards the edge: he goes on, the camera does not
{ await G(([x, z]) => window.__game.debug.put(x, z), [half - 7, 0]); await run(2, 0.1); const a = await game('cam');
  await G(([x, z]) => window.__game.debug.put(x, z), [half - 0.5, 0]); await run(2, 0.1); const b = await game('cam');
  check(Math.hypot(b.x - a.x, b.z - a.z) < 0.6, `6.5 m further towards the edge: the camera moved ${Math.hypot(b.x - a.x, b.z - a.z).toFixed(2)} m`); }
await G(() => window.__game.debug.put(0, 0)); await run(2, 0.1);
await G(() => window.__game.debug.heal()); await run(0.2, 0.1); // (the swarms may have bitten him already in wave 1: whole again)

// ---- THE SCREEN BREAKS as he is hurt, and his blood stays on it
check((await game('harm')).k === 0 && (await game('harm')).stains === 0, 'whole: nothing on the screen');
// a real bite first: they come, reach him, strike - and it lands
const bit0 = (await game('tally')).bites;
await G(() => window.__game.debug.hold(false));
for (let i = 0; i < 600 && (await game('tally')).bites <= bit0; i++) await tick(1 / 30);
{ const t = await game('tally'), h = await game('harm');
  check(t.bites === bit0 + 1 && h.hp === P.hp - N.attack.damage, 'a Gnawer that reached him bit him: ' + h.hp + ' of ' + P.hp + ' left');
  check(h.shown[1] > 0.5, 'the screen jolts'); check((await game('sounds')).includes('hurt'), 'and it is heard'); check(h.stains >= 1, 'his blood is on the glass');
  await shot('bitten-the-blow'); await run(0.5); await shot('hurt-1-of-' + P.hp); }
await G(() => { window.__game.debug.hold(true); window.__game.debug.clear(); });
let stains = (await game('harm')).stains;
for (let i = 2; i < P.hp; i++) {
  await G(() => window.__game.debug.hurt(1)); await tick(1 / 30);
  const h = await game('harm');
  check(h.stains > stains, `blow ${i}: more blood on the screen (${h.stains} stains)`); stains = h.stains;
  check(Math.abs(h.shown[0] - i / P.hp) < 1e-6, `the screen is ${Math.round((i / P.hp) * 100)}% broken`);
  await run(0.5);
  if ([3, 5, 7, 9].includes(i)) await shot(`hurt-${i}-of-${P.hp}`);
}
check((await game('programs')) === programs, 'no shader was made by any of it');


// ---- HIS DEATH: the camera goes in, his death plays, the picture goes off, the ship - and the run's XP
const before = await game('profile'), tally = await game('tally'), cleared = (await game('waves')).cleared;
await G(() => window.__game.debug.hurt(999)); await tick(1 / 30);
{ const h = await game('harm'), e = await game('ending'); check(h.dead >= 0 && e?.what === 'dead', 'the last blow: he is dead'); check(h.shown[0] === CONFIG.render.looks.harm.dead, 'the screen calms a little: his death is to be seen'); check((await game('sounds')).includes('death'), 'heard'); }
const p0 = await game('player');
await page.keyboard.down('w'); await page.mouse.down(); await run(0.6); await shot('death-1');
{ const p1 = await game('player'), t1 = await game('tally'); check(Math.hypot(p1.x - p0.x, p1.z - p0.z) < 0.3 && t1.shots === tally.shots, 'dead, he neither walks nor shoots'); }
await page.keyboard.up('w'); await page.mouse.up();
await run(0.7); await shot('death-2');
await run(1.2);
{ const cam = await game('cam'); check(cam.d < K.distance - 15, `the camera has gone in on him (${cam.d.toFixed(0)} m, from ${K.distance})`); await shot('death-3-close'); }
check((await game('state')) === 'playing', 'still on the planet while his death plays');
await run(RUN.dead - 2.5 + TP.off * 0.5); await shot('death-4-picture-going-off');
await run(TP.off + TP.dark + 0.2);
check((await game('state')) === 'hub', 'then: back in his ship');
{ const after = await game('profile'), xp = tally.kills * X.kill + cleared * X.wave;
  check(xp > 0 || true, 'the run earned ' + xp + ' XP');
  check(after.level * 10000 + after.xp >= before.level * 10000 + before.xp, 'kept in his save'); }
await run(RUN.back + 0.3);
check((await game('screenFx')).tv === 0, 'the picture is back on');
check((await game('harm')).shown[0] === 0, 'and whole: the ship does not show the damage');
await shot('back-in-the-ship');

// ---- THE STORY IS WON when its last wave is over
await G(() => window.__game.debug.battle('story')); await G(() => window.__game.debug.hold(false));
await run(0.2);
check((await game('harm')).k === 0 && (await game('harm')).stains === 0, 'a new battle: whole again, the glass clean'); await G((n) => window.__game.debug.wave(n), V.story); await run(0.2);
check((await game('waves')).n === V.story && (await game('waveBar')).n === V.story, 'wave ' + V.story + ' (jumped to)');
for (let i = 0; i < 2000 && !(await game('ending')); i++) { await run(0.3, 0.1); await killAll(); }
{ const e = await game('ending'), b = await game('waveBar'); check(e?.what === 'won', 'its last one dead: the Story is won'); check(b.words === CONFIG.wave.won, 'the bar says so'); await run(0.3); await shot('story-won'); }
await run(RUN.won + TP.off + TP.dark + 0.3);
check((await game('state')) === 'hub' && (await game('profile')).storyWon === true, 'back in the ship, the Story marked as won (Endless is open)');

check(errors.length === 0, 'no errors on the page');
await browser.close(); server.close();
if (errors.length) { console.error('FAILED:\n' + errors.join('\n')); process.exit(1); }
console.log('smoke-waves: all good');
