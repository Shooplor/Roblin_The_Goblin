// Browser test: the music (the designer's two tracks, 2026-12-02): the hub's on the splash and in the hub,
// the battle's in the fight, quieter under the pause menu, the hub's again back on the splash - and that both tracks unpack and really come out (a meter on the music's way out: a whole build of
// an earlier game once shipped silent). Usage: node tools/smoke-music.mjs [outDir] [--page f --root dir]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { CONFIG } from '../src/config.js';
import { openModes, travelAndTeleport } from './lib/play.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const flagged = new Set(['--page', '--root'].flatMap((f) => (args.includes(f) ? [args.indexOf(f), args.indexOf(f) + 1] : [])));
const outDir = path.resolve(args.find((a, i) => !flagged.has(i) && !a.startsWith('--')) || path.join(root, 'tests', 'screens', 'music'));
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

const M = CONFIG.audio.music;
const music = () => G(() => window.__game.music);
// (the loudest the music's way out gets over a moment: music has quiet instants)
const loud = async (ms = 1500) => { let m = 0; for (let t = 0; t < ms; t += 100) { m = Math.max(m, (await music()).peak); await sleep(100); } return m; };

await sleep(300);
check((await music()).want === 'hub' && (await music()).now == null, 'the splash: the hub track is wanted, and waits for the first click');
await page.click('#btnEnter'); await sleep(400);
check((await state()) === 'hub' && (await music()).want === 'hub', 'the hub: the same track');
await page.waitForFunction((n) => window.__game.music.loaded.length === n, Object.keys(M.tracks).length, { timeout: 30000 });
check(true, 'both tracks unpacked: ' + (await music()).loaded.join(', '));
await sleep(M.fade * 1000 + 300);
check((await music()).now === 'hub', 'the hub track plays');
{ const p = await loud(); check(p > 0.005, `and is heard (peak ${p.toFixed(3)})`); }
await openModes(page); await sleep(200);
check((await music()).now === 'hub', 'picking a mode: still the hub track');
await travelAndTeleport(page); await sleep(300);
check((await state()) === 'playing' && (await music()).now === 'battle', 'the battle: its track');
await sleep(M.fade * 2000 + 500);
const full = await loud(2500);
check(full > 0.005, `and is heard (peak ${full.toFixed(3)})`);
// its layers: all begun together, the stage says which are heard - the stage is the wave's number
{ const B = M.tracks.battle, names = Object.keys(B.layers), near = (a, b) => Math.abs(a - (b ?? 0)) < 0.05;
  const mixIs = async (n) => { const m = await music(); return Math.min(m.stage, B.stages.length) === n && names.every((k) => near(m.layers[k], B.stages[n - 1][k])); };
  check((await music()).parts === names.length, `${names.length} layers play in step`);
  check(await mixIs(1), 'the fight begins at stage 1: only ' + Object.keys(B.stages[0]).join(', '));
  await G(() => { window.__game.debug.hold(false); window.__game.debug.wave(5); }); await sleep(300); await G(() => window.__game.debug.hold(true)); await sleep(M.stageFade * 2000 + 500);
  check(await mixIs(5), 'wave 5: ' + Object.keys(B.stages[4]).join(', ') + ' - the slow beginning gone');
  { const p = await loud(); check(p > 0.005, `heard (peak ${p.toFixed(3)})`); }
  await G(() => { window.__game.debug.hold(false); window.__game.debug.wave(50); }); await sleep(300); await G(() => window.__game.debug.hold(true)); await sleep(M.stageFade * 2000 + 500);
  check(await mixIs(B.stages.length), 'wave 50: the last stage, and it stays');
  { const p = await loud(); check(p > full, `the full music is louder than the bare beginning (${p.toFixed(3)} > ${full.toFixed(3)})`); } }
await page.keyboard.press('Escape'); await sleep(M.duck * 1000 + 800);
{ const m = await music(); check((await state()) === 'paused' && m.now === 'battle' && m.level === M.paused, 'paused: the same track, turned down'); }
await page.keyboard.press('Escape'); await sleep(300);
check((await music()).level === 1, 'resumed: up again');
await page.keyboard.press('Escape'); await sleep(300);
await page.click('#btnQuit'); await sleep(600);
check((await state()) === 'ready' && (await music()).now === 'hub', 'Quit to menu: the hub track on the splash');
await sleep(M.fade * 2000 + 600);
{ const p = await loud(); check(p > 0.005, `and is heard (peak ${p.toFixed(3)})`); }
check(JSON.stringify(await G(() => window.__game.tunes)) === JSON.stringify(['hub', 'battle', 'hub']), 'asked for in order: hub, battle, hub');

await browser.close();
server.close();
if (errors.length) { console.log('ERRORS:\n' + errors.join('\n')); process.exit(1); }
console.log('music test passed');
