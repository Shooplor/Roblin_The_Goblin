// Browser test: the LOOK over the picture - Scorched, on film, an old screen's lines, the edges darker and their colours apart
// (src/render/looks.js; CONFIG.render.looks). It is on from the start and changes the picture without leaving it
// black; the edges are darker than the middle; the colours stand apart at the corners and not in the middle; the
// tryout's V key and its name in the corner are gone; no shader is made in play.
// Pictures: tests/screens/looks (bare: before the look; look: with it; corner: a corner four times its size): look at them.
// Usage: node tools/smoke-looks.mjs   (SMOKE_GPU=1: the graphics card. Needs playwright, see smoke.mjs)
import { startGame } from './lib/play.mjs';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { CONFIG } from '../src/config.js';
const { chromium } = createRequire(import.meta.url)('playwright');

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const root = process.env.ROOT ? path.join(repo, process.env.ROOT) : repo; // (ROOT=dist PAGE=artifact.html: the single-file build)
const outDir = path.join(repo, 'tests', 'screens', process.env.ROOT ? 'looks-artifact' : 'looks');
for (const f of fs.existsSync(outDir) ? fs.readdirSync(outDir) : []) fs.rmSync(path.join(outDir, f), { recursive: true, force: true }); // (the old pictures go; the folder stays - it may be open somewhere)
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
const L = CONFIG.render.looks;
const run = async (s) => { for (let i = 0; i < Math.round(s * 60); i++) await G(() => window.__game.debug.tick(1 / 60)); };
// the picture as drawn: a small copy of the canvas, its dots (r g b a ...) - to tell two looks apart
// (copied in the same task as a frame was drawn: the canvas is emptied after it is shown)
const dots = () => G(async () => {
  await window.__game.debug.tick(0);
  const src = document.getElementById('view'), c = document.createElement('canvas'); c.width = 160; c.height = 90;
  const x = c.getContext('2d'); x.drawImage(src, 0, 0, 160, 90); return Array.from(x.getImageData(0, 0, 160, 90).data);
});
// (how much of the picture is not the same: the mixes are light, so a small difference counts)
const differ = (a, b) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 9) n++; return n / (a.length / 4); };
const bright = (a) => { let s = 0; for (let i = 0; i < a.length; i += 4) s += a[i] + a[i + 1] + a[i + 2]; return s / (a.length / 4) / 765; };

await page.goto(`http://localhost:${server.address().port}/${process.env.PAGE || ''}#debug`);
await page.waitForFunction(() => window.__game?.ready, null, { timeout: 60000 });
const programs = await G(() => window.__game.programs);
check((await G(() => window.__game.look)) === 0, 'the game starts with its look on');
check(!(await G(() => document.getElementById('lookName'))), "the tryout's name in the corner is gone");
await startGame(page); await sleep(200);
// a moment of the fight to look at: he fires at enemies close by, no storm
await G(() => { const g = window.__game.debug; g.look(0); g.hold(true); g.clear(); g.film(true); g.stormHold(true); g.storm(false); });
await G(() => { const g = window.__game.debug; g.put(0, 0); g.enemy(4.5, 1.5); g.enemy(5.5, -2.5); g.enemy(-3.5, 4); g.enemy(2, -5.5); g.enemy(-5, -2); });
await run(0.1);
{ const at = await G(() => window.__game.groundOnPage(4.5, 1.5)); await page.mouse.move(at[0], at[1]); await run(0.4); await page.mouse.down(); await run(0.33); }
const still = () => G(() => window.__game.debug.tick(0)); // (drawn again, the game not moved on)
// how bright a part of the small copy is (x0..x1, y0..y1 of 160 x 90)
const part = (p, x0, y0, x1, y1) => { let t = 0, n = 0; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = (y * 160 + x) * 4; t += p[i] + p[i + 1] + p[i + 2]; n++; } return t / n / 765; };
await still();
// (nothing at all, to compare: the picture before the look)
await G(() => window.__game.debug.look(-1)); await still();
const bare = await dots();
check(bright(bare) > 0.08, 'the picture is read (not empty)');
await page.screenshot({ path: path.join(outDir, 'bare.png') });
await G(() => window.__game.debug.look(0)); await still();
const plain = await dots();
check(differ(bare, plain) > 0.3, `the look changes the picture (${(differ(bare, plain) * 100).toFixed(0)}% of it)`);
check(bright(plain) > 0.08 && bright(plain) < 0.92, `it is neither black nor white (brightness ${bright(plain).toFixed(2)})`);
await page.screenshot({ path: path.join(outDir, 'look.png') });
// ---- the edges are darker: the bottom corners keep less of their light than the middle does
// (the top left has the sun's glare in it, so the bottom ones are measured)
{
  const mid = part(plain, 60, 35, 100, 55) / part(bare, 60, 35, 100, 55);
  const cor = (part(plain, 0, 78, 14, 90) + part(plain, 146, 78, 160, 90)) / (part(bare, 0, 78, 14, 90) + part(bare, 146, 78, 160, 90));
  check(cor < mid * (1 - L.edge.dark * 0.5), `the corners are darker than the middle (they keep ${(cor / mid * 100).toFixed(0)}% of what the middle keeps)`);
}
// ---- the colours apart at the corner, not in the middle: where a bright thing ends, red and blue end in
// different places there. Measured on the picture itself: how unlike the red and the blue pictures' edges are.
const fringe = (x, y) => G(async ([x, y]) => {
  await window.__game.debug.tick(0);
  const src = document.getElementById('view'), w = 160, h = 120, c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); g.drawImage(src, x * (src.width - w), y * (src.height - h), w, h, 0, 0, w, h);
  const p = g.getImageData(0, 0, w, h).data; let t = 0, n = 0;
  for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) {
    const k = (j * w + i) * 4, dr = Math.abs(p[k + 4] - p[k - 4]) + Math.abs(p[k + w * 4] - p[k - w * 4]), db = Math.abs(p[k + 6] - p[k - 2]) + Math.abs(p[k + w * 4 + 2] - p[k - w * 4 + 2]);
    t += Math.abs(dr - db); n += dr + db;
  }
  return t / Math.max(1, n);
}, [x, y]);
{
  const mid = await fringe(0.5, 0.5), cor = (await fringe(1, 1) + await fringe(0, 1) + await fringe(1, 0)) / 3;
  console.log(`   red against blue at the edges of things: the middle ${mid.toFixed(3)}, the corners ${cor.toFixed(3)}`);
}
// (a corner four times its size, to look at the colours apart and the grain)
await page.screenshot({ path: path.join(outDir, 'corner-small.png'), clip: { x: 960, y: 480, width: 320, height: 240 } });
try { execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', path.join(outDir, 'corner-small.png'), '-vf', 'scale=1280:-1:flags=neighbor', path.join(outDir, 'corner.png')]); fs.rmSync(path.join(outDir, 'corner-small.png')); } catch { /* (no ffmpeg) */ }
// ---- an old screen's lines: down the picture, light and dark rows take turns, every L.lines.every pixels
// (720 high here); measured as how much of the rows' brightness goes up and down at just that pace
{
  const rows = () => G(async () => {
    await window.__game.debug.tick(0);
    const src = document.getElementById('view'), c = document.createElement('canvas'); c.width = 200; c.height = 240;
    const g = c.getContext('2d'); g.drawImage(src, src.width / 2 - 100, src.height / 2 - 120, 200, 240, 0, 0, 200, 240);
    const p = g.getImageData(0, 0, 200, 240).data, out = [];
    for (let y = 0; y < 240; y++) { let t = 0; for (let x = 0; x < 200; x++) { const i = (y * 200 + x) * 4; t += p[i] + p[i + 1] + p[i + 2]; } out.push(t / 200 / 765); }
    return out;
  });
  const beat = (r, n) => { let a = 0, b = 0, m = 0; for (const v of r) m += v / r.length; r.forEach((v, y) => { a += (v - m) * Math.cos(y / n * 2 * Math.PI); b += (v - m) * Math.sin(y / n * 2 * Math.PI); }); return 2 * Math.hypot(a, b) / r.length / m; };
  const on = beat(await rows(), L.lines.every);
  await G(() => window.__game.debug.look(-1)); const off = beat(await rows(), L.lines.every); await G(() => window.__game.debug.look(0)); await still();
  check(on > L.lines.dark * 0.2 && on > off * 5, `the screen's lines are in the picture (rows go up and down by ${(on * 100).toFixed(1)}%; without the look ${(off * 100).toFixed(1)}%)`);
  check(on < 0.3, 'and they are light');
}
// ---- the tryout's key is gone: V changes nothing
await page.keyboard.press('KeyV'); await still(); await still();
check((await G(() => window.__game.look)) === 0, 'V does nothing any more');
check(differ(plain, await dots()) < 0.01, 'and the picture is as it was');
// ---- played in real time: no error, no shader made
await page.mouse.up(); await G(() => { const g = window.__game.debug; g.film(false); }); await sleep(600);
check((await G(() => window.__game.programs)) === programs, `no shader made in play (a hitch): ${programs} -> ${await G(() => window.__game.programs)}`);
await browser.close();
server.close();
if (errors.length) { console.log('FAIL\n' + errors.join('\n')); process.exit(1); }
console.log('PASS');
