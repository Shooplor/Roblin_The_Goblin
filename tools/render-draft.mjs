// Pictures and a GIF of the upgrade cards after a wave, as the game draws them, each with its number and name burnt
// in (for the designer to judge): node tools/render-draft.mjs [outDir] <first number>   (SMOKE_GPU=1; needs ffmpeg)
// Stills: the crate opening, the row, a card under the mouse, a card chosen. The GIF: the whole of it at 12 a second.
import { execFileSync } from 'node:child_process';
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
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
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
const DR = CONFIG.draft, T = DR.time, OPEN = T.come + T.release, FPS = 12;
const first = Number(args.find((a) => /^[0-9]+$/.test(a)) || 1);
await page.goto(`http://localhost:${server.address().port}/#debug`);
await page.waitForFunction(() => window.__game?.ready, null, { timeout: 90000 });
await sleep(300);
await startGame(page);
await G(() => { window.__game.debug.film(true); window.__game.debug.stormHold(true); window.__game.debug.hold(true); window.__game.debug.clear(); });
await G(() => { const l = document.createElement('div'); l.id = 'lbl'; l.style.cssText = 'position:absolute;left:10px;bottom:8px;z-index:99;font:14px Consolas,monospace;letter-spacing:.1em;color:#e8e4da;text-shadow:0 0 4px #000,0 0 4px #000'; document.body.appendChild(l); });
const label = (t) => G((t) => { document.getElementById('lbl').textContent = t; }, t);
const tick = (dt) => G((dt) => window.__game.debug.tick(dt), dt);
const run = async (s, step = 1 / 30) => { for (let t = 0; t < s - 1e-9; t += step) await tick(Math.min(step, s - t)); };
const toPage = ([x, y]) => [((x + 1) / 2) * 960, ((1 - y) / 2) * 540];
const dir = path.join(outDir, 'frames'); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
let k = 0;
const film = async (s) => { for (let i = 0; i < Math.round(s * FPS); i++) { await tick(1 / FPS); await page.screenshot({ path: path.join(dir, String(k++).padStart(4, '0') + '.png') }); } };
const still = async (n, name) => { await label(n + ' ' + name); await tick(0); await page.screenshot({ path: path.join(outDir, n + '_' + name.replace(/[^a-z0-9]+/gi, '_').toLowerCase() + '.png') }); await label(first + 4 + ' the cards after a wave'); console.log('picture', n, name); };
await page.mouse.move(480, 520);
await label(first + 4 + ' the cards after a wave');
await run(0.5);
await G(() => window.__game.debug.cards());
await film(T.come + 0.9);
await still(first, 'the crate opens');
await film(OPEN - T.come - 0.9 + 0.8);
await still(first + 1, 'the three cards');
const cards = (await G(() => window.__game.draft)).view.cards;
await page.mouse.move(...toPage(cards[2]), { steps: 2 }); await sleep(60); await film(0.7);
await page.mouse.move(...toPage(cards[1]), { steps: 2 }); await sleep(60); await film(0.7);
await page.mouse.move(...toPage(cards[0]), { steps: 2 }); await sleep(60); await film(1.1);
await still(first + 2, 'the mouse on a card');
await page.mouse.down(); await sleep(60); await page.mouse.up();
await film(0.6);
await still(first + 3, 'a card chosen');
await film(T.picked - 0.6 + T.away + 0.8);
const out = path.join(outDir, (first + 4) + '_the_cards_after_a_wave.gif');
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', path.join(dir, '%04d.png'), '-vf', 'scale=560:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=80[p];[b][p]paletteuse=dither=bayer:bayer_scale=4', out]);
fs.rmSync(dir, { recursive: true, force: true });
console.log('GIF', first + 4, out, (fs.statSync(out).size / 1e6).toFixed(1) + ' MB');
await browser.close();
server.close();
if (errors.length) { console.error('ERRORS: ' + errors.join(' | ')); process.exit(1); }
