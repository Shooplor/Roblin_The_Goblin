// Browser test: the sandstorms (V0.0.0.10) - a storm comes by itself after a while, rises, blows at its
// height, dies down and leaves the picture as it was; the sun is dimmed with it; paused, it stands;
// nothing of it makes a shader in play. It also takes the numbered pictures and GIFs for the designer
// (a number and a name burnt into each): tests/screens/storm/. The GIFs need ffmpeg.
// Usage: node tools/smoke-storm.mjs [outDir] [--page artifact.html --root dist]   (SMOKE_GPU=1: see smoke.mjs)
import { startGame } from './lib/play.mjs';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { CONFIG } from '../src/config.js';
const { chromium } = createRequire(import.meta.url)('playwright'); // not in package.json: npm i --no-save playwright

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const flagged = new Set(['--page', '--root'].flatMap((f) => (args.includes(f) ? [args.indexOf(f), args.indexOf(f) + 1] : [])));
const outDir = path.resolve(args.find((a, i) => !flagged.has(i) && !a.startsWith('--')) || path.join(root, 'tests', 'screens', 'storm'));
const pageArg = args.includes('--page') ? args[args.indexOf('--page') + 1] : 'index.html';
const pageRoot = args.includes('--root') ? path.resolve(args[args.indexOf('--root') + 1]) : root;
const noGifs = args.includes('--no-gifs');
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
await page.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**', (route) => route.fulfill({ path: path.join(root, 'node_modules', 'three', route.request().url().split('three@0.160.0/')[1]), contentType: 'text/javascript' }));
const sleep = (ms) => page.waitForTimeout(ms);
const G = (fn, arg) => page.evaluate(fn, arg);
const check = (ok, what) => { if (!ok) errors.push('check failed: ' + what); else console.log('ok:', what); };
// a picture for the designer: its number and name burnt in (top left)
const FIRST = 78; // (the pictures of this game are numbered on from the land's 77)
let shotN = FIRST;
const label = (t) => G((t) => { let d = document.getElementById('shotLabel'); if (!d) { d = document.createElement('div'); d.id = 'shotLabel'; d.style.cssText = 'position:fixed;left:12px;top:10px;z-index:99;font:700 22px monospace;color:#fff;background:rgba(0,0,0,.7);padding:4px 10px'; document.body.appendChild(d); } d.textContent = t; }, t);
const shot = async (name) => {
  const n = shotN++;
  await label(`${n} · ${name}`);
  await sleep(120);
  await page.screenshot({ path: path.join(outDir, `${n}-${name.replace(/[^a-z0-9]+/gi, '-')}.png`) });
  console.log('shot', n, name);
};

await page.goto(`http://localhost:${server.address().port}/#debug`);
await page.waitForFunction(() => window.__game?.ready, null, { timeout: 60000 });
await startGame(page); await sleep(300);
await page.keyboard.press('KeyU'); // (the stand-in HUD off the pictures)
const S = CONFIG.storm, R = CONFIG.render;
const programs = await G(() => window.__game.programs);
const storm = () => G(() => window.__game.storm);
const sunNow = () => G(() => { let s = null; window.__game.scene.traverse((o) => { if (o.isDirectionalLight && o.castShadow) s = o.intensity; }); return s; });
const hazeK = () => G(() => window.__game.scene.getObjectByName('stormHaze').material.uniforms.k.value);
// the film clock: the game moved on by s seconds in steps of 1/30 (exact game time, however slow the pictures)
const adv = (s) => G(async (n) => { for (let i = 0; i < n; i++) await window.__game.debug.tick(1 / 30); }, Math.round(s * 30));
// a GIF for the designer: s seconds of the game, FPS pictures a second, its number and name burnt in
const FPS = 12;
const gif = async (name, s) => {
  const n = shotN++, dir = path.join(outDir, 'frames-' + n);
  if (noGifs) { await adv(s); return; }
  fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  await label(`${n} · ${name}`);
  for (let i = 0; i < Math.round(s * FPS); i++) { await G((dt) => window.__game.debug.tick(dt), 1 / FPS); await page.screenshot({ path: path.join(dir, String(i).padStart(4, '0') + '.jpg'), type: 'jpeg', quality: 90 }); }
  const out = path.join(outDir, `${n}-${name.replace(/[^a-z0-9]+/gi, '-')}.gif`);
  try { execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', path.join(dir, '%04d.jpg'), '-vf', 'scale=640:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=96[p];[b][p]paletteuse=dither=bayer:bayer_scale=4', out]); console.log('gif', n, name); }
  catch (e) { console.log('no GIF (ffmpeg?):', e.message); }
  fs.rmSync(dir, { recursive: true, force: true });
};

// ---- a scene to look at: he stands and fires, a few enemies stand round him
await G(() => { const d = window.__game.debug; d.hold(true); d.clear(); d.film(true);
  for (const [x, z] of [[3, -2.5], [-3.5, -1], [1, 4], [-2, 3.2], [5, 1.5], [-5.5, -4.5], [0.5, -5.5]]) d.enemy(x, z, 99999); });
{ const [px, py] = await G(() => window.__game.groundOnPage(3, -2.5)); await page.mouse.move(px, py, { steps: 3 }); }
await adv(0.5);

// ---- calm at first
{ const s = await storm(); check(s.phase === 'calm' && s.k === 0 && (await hazeK()) === 0, 'calm at first: nothing blows'); check(Math.abs((await sunNow()) - R.sun.intensity) < 1e-6, 'the sun is whole'); }
await shot('calm');

// ---- a storm comes by itself, in its time
{ let at = -1; for (let t = 0; t < S.first[1] + 1 && at < 0; t += 0.5) { await adv(0.5); if ((await storm()).phase !== 'calm') at = (await storm()).t; }
  check(at >= S.first[0] && at <= S.first[1] + 1, `the first storm comes by itself (after ${at.toFixed(1)} s of play; ${S.first[0]}-${S.first[1]} asked)`); }
// (back to the calm for the pictures: this one is sent away)
await G(() => window.__game.debug.storm(false)); await adv(S.fall + 0.5);
check((await storm()).phase === 'calm' && (await hazeK()) === 0, 'sent away, it is calm again');

// ---- one called: it rises without a jump
await page.mouse.down(); // (he fires through all of it)
await G(() => window.__game.debug.storm(true));
{ let last = 0, jump = 0; for (let i = 0; i < 6; i++) { await adv(S.rise / 12); const k = (await storm()).k; jump = Math.max(jump, k - last); last = k; }
  check(last > 0.3 && last < 0.7 && jump < 0.3, `it rises (half way: ${last.toFixed(2)})`); }
await shot('a storm coming');
await adv(S.rise / 2 + 0.2);
{ const s = await storm(); check(s.phase === 'full' && s.k === 1 && (await hazeK()) === 1, 'at its height'); check(Math.abs((await sunNow()) - R.sun.intensity * (1 - S.dim)) < 1e-6, `the sun is dimmed (${(await sunNow()).toFixed(2)} of ${R.sun.intensity})`); }
await G(() => window.__game.debug.stormHold(true)); // (it stays at its height for the pictures)
await adv(1); await shot('at its height');
await adv(1.3); await shot('at its height, a moment later');
{ await G(async () => { const g = window.__game, d = g.debug; d.view(g.player.x, g.player.z, 22); await d.tick(0); }); await shot('close: the grains');
  await G(async (far) => { const g = window.__game, d = g.debug; d.view(g.player.x, g.player.z, far); await d.tick(0); }, CONFIG.camera.distance); }
await gif('at its height', 4);
await G(() => window.__game.debug.stormHold(false));

// ---- stop-motion: the sand is moved only so many times a second, and T makes it (and him) smooth again
{ const count = () => G(async () => { const seen = new Set(); for (let i = 0; i < 30; i++) { await window.__game.debug.tick(1 / 30); seen.add(window.__game.storm.drawnAt); } return seen.size; });
  const stepped = await count();
  check(Math.abs(stepped - S.stop.fps) <= 1, `stop-motion: the sand moved ${stepped} times in a second (${S.stop.fps} asked)`);
  await page.keyboard.press('KeyT'); await adv(0.1); const smooth = await count();
  check(smooth === 30, `T: smooth again (${smooth} of 30 frames moved it)`);
  await page.keyboard.press('KeyT'); await adv(0.1);
  check(Math.abs((await count()) - S.stop.fps) <= 1, 'T again: stop-motion again'); }

// ---- it leaves, and the picture is as it was
await G(() => window.__game.debug.storm(false));
await gif('it leaves', S.fall + 1);
{ const s = await storm(); check(s.phase === 'calm' && s.k === 0 && (await hazeK()) === 0, 'it is over: calm again'); check(Math.abs((await sunNow()) - R.sun.intensity) < 1e-6, 'the sun is whole again'); }
await G(() => window.__game.debug.storm(true));
await gif('it comes', S.rise + 2);
await page.mouse.up();
check((await storm()).n >= 3, 'storms so far: ' + (await storm()).n);

// ---- paused, it stands
await G(() => window.__game.debug.film(false));
await page.keyboard.press('Escape'); await sleep(200);
{ const a = (await storm()).t; await sleep(400); check((await G(() => window.__game.state)) === 'paused' && (await storm()).t === a, 'paused: the storm stands'); }
await page.keyboard.press('Escape'); await sleep(200);

check((await G(() => window.__game.programs)) === programs, `no shader made during play (a hitch): ${programs} -> ${await G(() => window.__game.programs)}`);
await browser.close();
server.close();
if (errors.length) { console.log('FAIL\n' + errors.join('\n')); process.exit(1); }
console.log('all ok');
