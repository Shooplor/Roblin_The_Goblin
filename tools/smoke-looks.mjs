// Browser test: the LOOK over the picture - Scorched - and the tryout of ten mixes of it (src/render/looks.js;
// CONFIG.render.looks). The game starts with Scorched alone; V goes to the next mix, Shift+V to the one before,
// after the last comes Scorched alone; each mix changes the picture, none leaves it black, its number and name
// stand in the corner, and going through them makes no shader.
// Pictures: tests/screens/looks (00-scorched, 01-..., and all.jpg: every look on one sheet - needs ffmpeg): look at them.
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
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.glb': 'model/gltf-binary', '.mp3': 'audio/mpeg' };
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
const L = CONFIG.render.looks, COUNT = L.names.length - 1;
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
check((await G(() => window.__game.look)) === L.on, `the game starts with look ${L.on} (${L.names[L.on]}), as CONFIG.render.looks.on says`);
const nameOf = (n) => (n ? n + ' ' + L.names[0] + ' + ' + L.names[n] : L.names[0] + ' alone');
await startGame(page); await sleep(200);
// a moment of the fight to look at: he fires at enemies close by, no storm
await G(() => { const g = window.__game.debug; g.look(0); g.hold(true); g.clear(); g.film(true); g.stormHold(true); g.storm(false); });
await G(() => { const g = window.__game.debug; g.put(0, 0); g.enemy(4.5, 1.5); g.enemy(5.5, -2.5); g.enemy(-3.5, 4); g.enemy(2, -5.5); g.enemy(-5, -2); });
await run(0.1);
{ const at = await G(() => window.__game.groundOnPage(4.5, 1.5)); await page.mouse.move(at[0], at[1]); await run(0.4); await page.mouse.down(); await run(0.33); }
const label = () => G(() => document.getElementById('lookName').textContent);
const still = () => G(() => window.__game.debug.tick(0)); // (drawn again, the game not moved on)
await still();
// (nothing at all, to compare: the picture before the look)
await G(() => window.__game.debug.look(-1)); await still();
const bare = await dots();
check(bright(bare) > 0.08, 'the picture is read (not empty)');
check((await label()) === '', 'no look at all: nothing in the corner');
await page.screenshot({ path: path.join(outDir, 'bare.png') });
await G(() => window.__game.debug.look(0)); await still();
const plain = await dots();
check(differ(bare, plain) > 0.3, `Scorched changes the picture (${(differ(bare, plain) * 100).toFixed(0)}% of it)`);
check((await label()) === nameOf(0), `its name in the corner: "${await label()}"`);
await page.screenshot({ path: path.join(outDir, '00-scorched.png') });

// ---- V: each of the ten mixes in turn
const seen = [plain];
for (let n = 1; n <= COUNT; n++) {
  await page.keyboard.press('KeyV'); await still(); await still();
  check((await G(() => window.__game.look)) === n, `V: look ${n} is on`);
  check((await label()) === nameOf(n), `its name in the corner: "${await label()}"`);
  const d = await dots(), k = differ(plain, d), b = bright(d);
  check(k > 0.05, `mix ${n} (${L.names[n]}) changes the picture (${(k * 100).toFixed(0)}% of it)`);
  check(b > 0.08 && b < 0.92, `look ${n} is neither black nor white (brightness ${b.toFixed(2)})`);
  for (let j = 1; j < seen.length; j++) check(differ(seen[j], d) > 0.04, `mix ${n} is not mix ${j}`);
  seen.push(d);
  await page.screenshot({ path: path.join(outDir, String(n).padStart(2, '0') + '-' + L.names[n].toLowerCase().replace(/[^a-z0-9]+/g, '-') + '.png') });
}
// ---- after the last: none, and the picture is as it was; Shift+V goes back
await page.keyboard.press('KeyV'); await still(); await still();
check((await G(() => window.__game.look)) === 0, 'V after the last: Scorched alone');
check(differ(plain, await dots()) < 0.01, 'with Scorched alone, the picture is as it was');
await page.keyboard.down('ShiftLeft'); await page.keyboard.press('KeyV'); await still(); // (Shift held over the frame, as a hand holds it)
check((await G(() => window.__game.look)) === COUNT, `Shift+V from Scorched alone: the last (${COUNT})`);
await page.keyboard.press('KeyV'); await still(); await page.keyboard.up('ShiftLeft');
check((await G(() => window.__game.look)) === COUNT - 1, 'Shift+V again: the one before');
// ---- U hides the name with the rest of the UI
await page.keyboard.press('KeyU'); await still();
check(await G(() => getComputedStyle(document.getElementById('lookName')).visibility === 'hidden'), 'U: the name is hidden');
await page.keyboard.press('KeyU');
// ---- played with a look on, in real time: no error, no shader made
await page.mouse.up(); await G(() => { const g = window.__game.debug; g.film(false); g.look(3); }); await sleep(600);
check((await G(() => window.__game.programs)) === programs, `no shader made by going through the looks (a hitch): ${programs} -> ${await G(() => window.__game.programs)}`);
await browser.close();
server.close();
// every look on one sheet (the corner of each picture says which)
try {
  const files = fs.readdirSync(outDir).filter((f) => /^\d\d-.*\.png$/.test(f)).sort();
  const list = path.join(outDir, 'list.txt');
  fs.writeFileSync(list, files.map((f) => `file '${f}'\nduration 1\n`).join(''));
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', list, '-vf', 'scale=640:-1,tile=3x4', '-frames:v', '1', path.join(outDir, 'all.jpg')]);
  fs.rmSync(list);
} catch { /* (no ffmpeg: the single pictures are there) */ }
if (errors.length) { console.log('FAIL\n' + errors.join('\n')); process.exit(1); }
console.log('PASS');
