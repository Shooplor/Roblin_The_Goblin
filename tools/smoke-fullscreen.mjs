// Browser test: the whole screen from the first click (src/ui/fullscreen.js; CONFIG.screen). Before any
// click the game is in its window; the first click (the start panel's button) takes it to the whole
// screen and starts the game all the same; Escape pauses and does NOT leave the whole screen (Chrome and
// Edge give the key to the page), Escape again plays on; leaving the whole screen in the middle of a
// fight pauses; a click after that does not take the whole screen again (it is asked for once).
// Not tested here, a real browser's own doing: HOLDING Escape leaves the whole screen.
// Usage: node tools/smoke-fullscreen.mjs   (SMOKE_GPU=1: the graphics card. Needs playwright, see smoke.mjs)
import { startGame } from './lib/play.mjs';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const root = process.env.ROOT ? path.join(repo, process.env.ROOT) : repo; // (ROOT=dist PAGE=artifact.html: the single-file build)
const outDir = path.join(repo, 'tests', 'screens', process.env.ROOT ? 'fullscreen-artifact' : 'fullscreen');
fs.mkdirSync(outDir, { recursive: true });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.glb': 'model/gltf-binary', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg' };
const server = http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0].split('#')[0]);
  const file = path.join(root, url === '/' ? 'index.html' : url);
  if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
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
await page.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**', (route) => route.fulfill({ path: path.join(repo, 'node_modules', 'three', route.request().url().split('three@0.160.0/')[1]), contentType: 'text/javascript' }));
const sleep = (ms) => page.waitForTimeout(ms);
const G = (fn, arg) => page.evaluate(fn, arg);
const check = (ok, what) => { if (!ok) errors.push('check failed: ' + what); else console.log('ok:', what); };
const full = () => G(() => !!document.fullscreenElement);
const state = () => G(() => window.__game.state);
const scr = () => G(() => window.__game.screen);

// (the tests keep their window; ?fullscreen asks for the real thing)
await page.goto(`http://localhost:${server.address().port}/${process.env.PAGE || ''}?fullscreen#debug`);
await page.waitForFunction(() => window.__game?.ready, null, { timeout: 60000 });
check(!(await full()) && !(await scr()).asked, 'before any click: in its window, nothing asked');
await page.click('#btnSurvive'); await sleep(600);
check(await full(), 'the first click (a button of the splash) takes the game to the whole screen');
check(await page.isVisible('#start .card[data-slot="0"]'), 'and the same click does its own work: the save slots are up');
await page.click('#start .card[data-slot="0"]'); await sleep(300);
await G(() => window.__game.debug.battle()); await sleep(400); // (the ship's own way down: tools/smoke-ship.mjs)
check((await state()) === 'playing' && (await full()), 'through the hub into the battle, still on the whole screen');
const s = await scr();
console.log('the screen:', JSON.stringify(s));
check(s.on && s.escapeKept, 'the browser gave the Escape key to the game (Chrome and Edge)');
check(await G(() => { const c = document.getElementById('view'); return c.clientWidth === innerWidth && c.clientHeight === innerHeight; }), 'the picture fills the whole screen');
await page.screenshot({ path: path.join(outDir, '01-whole-screen.png') });
await page.keyboard.press('Escape'); await sleep(300);
check((await state()) === 'paused' && (await full()), 'Escape pauses and does not leave the whole screen');
await page.screenshot({ path: path.join(outDir, '02-paused.png') });
await page.keyboard.press('Escape'); await sleep(300);
check((await state()) === 'playing' && (await full()), 'Escape again plays on, still on the whole screen');
await G(() => document.exitFullscreen()); await sleep(500);
check(!(await full()) && (await state()) === 'paused', 'leaving the whole screen in a fight pauses the game');
check(!(await scr()).escapeKept, 'the Escape key is given back with it');
await page.click('#btnResume'); await sleep(500);
check(!(await full()) && (await state()) === 'playing', 'a later click does not take the whole screen again (asked once)');

// and without ?fullscreen the other tests keep their window
await page.goto(`http://localhost:${server.address().port}/${process.env.PAGE || ''}#debug`);
await page.reload();
await page.waitForFunction(() => window.__game?.ready, null, { timeout: 60000 });
await startGame(page); await sleep(400);
check(!(await full()) && (await scr()) === null, 'the other tests (no ?fullscreen) keep their window');

await browser.close(); server.close();
if (errors.length) { console.log('FAIL\n' + errors.join('\n')); process.exit(1); }
console.log('PASS');
