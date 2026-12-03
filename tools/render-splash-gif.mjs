// A GIF of the splash AS THE GAME DRAWS IT (the ship floating, the stars travelling), on the game's film clock:
// numbered and named, into tests/screens/splash/. Usage: node tools/render-splash-gif.mjs <number> <name> [seconds] [fps]
// --title: the name only, in REAL time (its animation goes by the wall clock), written in from the start.
// (SMOKE_GPU=1: the graphics card. Needs playwright and ffmpeg.)
import { execFileSync } from 'node:child_process';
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
const outDir = path.join(root, 'tests', 'screens', 'splash');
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
const page = await browser.newPage({ viewport: { width: 800, height: 450 } });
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
const [num, name, secs = '12', fps = '12'] = args.filter((a) => !a.startsWith('--'));
await sleep(300);
await G((t) => { const l = document.createElement('div'); l.textContent = t; l.style.cssText = 'position:absolute;left:10px;bottom:8px;z-index:99;font:13px Consolas,monospace;letter-spacing:.12em;color:#e8e4da;text-shadow:0 0 4px #000,0 0 4px #000;text-transform:uppercase'; document.getElementById('game').append(l); window.__game.debug.film(true); }, num + ' ' + name);
const dir = path.join(outDir, 'frames' + num); fs.mkdirSync(dir, { recursive: true });
const n = Number(secs) * Number(fps), title = args.includes('--title');
if (title) { await G(() => { window.__game.debug.film(false); window.__game.debug.titleWrite(); }); const t0 = Date.now(); for (let k = 0; k < n; k++) { await page.screenshot({ path: path.join(dir, String(k).padStart(4, '0') + '.png'), clip: { x: 0, y: 0, width: 800, height: 230 } }); const wait = t0 + ((k + 1) * 1000) / Number(fps) - Date.now(); if (wait > 0) await sleep(wait); } }
else for (let k = 0; k < n; k++) { await G((dt) => window.__game.debug.tick(dt), 1 / Number(fps)); await page.screenshot({ path: path.join(dir, String(k).padStart(4, '0') + '.png') }); }
const out = path.join(outDir, 'splash_' + num + '_' + name.replace(/[^a-z0-9]+/gi, '_').toLowerCase() + '.gif');
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', fps, '-i', path.join(dir, '%04d.png'), '-vf', 'split[a][b];[a]palettegen=max_colors=128[p];[b][p]paletteuse=dither=bayer:bayer_scale=4', out]);
fs.rmSync(dir, { recursive: true });
await browser.close(); server.close();
if (errors.length) { console.log('ERRORS:', errors.join(' | ')); process.exit(1); }
console.log('gif', out);
