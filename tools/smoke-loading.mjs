// The loading screen in the wacky yellow (index.html #loading, .ld-inner in src/styles.css): the models are held
// back so the bar can be seen part way, its fill and number follow the boot's steps, it reaches 100 and the cover
// lifts (the single-file build: only that it reaches 100 and lifts). Pictures to tests/screens/loading/ (or the folder given). `--num N` burns numbers from N into them.
//   node tools/smoke-loading.mjs [outDir] [--num 340] [--page artifact.html --root dist]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const flagged = new Set(['--page', '--root', '--num'].flatMap((f) => (args.includes(f) ? [args.indexOf(f), args.indexOf(f) + 1] : [])));
const outDir = path.resolve(args.find((a, i) => !flagged.has(i) && !a.startsWith('--')) || path.join(root, 'tests', 'screens', 'loading'));
const pageArg = args.includes('--page') ? args[args.indexOf('--page') + 1] : 'index.html';
const pageRoot = args.includes('--root') ? path.resolve(args[args.indexOf('--root') + 1]) : root;
let num = args.includes('--num') ? Number(args[args.indexOf('--num') + 1]) : null;
fs.mkdirSync(outDir, { recursive: true });

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.glb': 'model/gltf-binary', '.ogg': 'audio/ogg' };
let hold = true; // (the models wait while this is up: the bar stands at its first step)
const waiting = [];
const server = http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0].split('#')[0]);
  const file = path.join(pageRoot, url === '/' ? pageArg : url);
  if (!file.startsWith(pageRoot) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
  const send = () => { res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' }); fs.createReadStream(file).pipe(res); };
  if (hold && file.endsWith('.glb')) waiting.push(send); else send();
});
await new Promise((r) => server.listen(0, r));

const gpu = process.env.SMOKE_GPU === '1';
const browser = await chromium.launch({ ...(gpu ? { channel: process.env.SMOKE_CHANNEL || 'msedge' } : {}), args: gpu ? ['--ignore-gpu-blocklist', '--enable-gpu'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error' && !/favicon|fonts\.g/.test(m.location().url)) errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));
await page.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**', (route) => route.fulfill({ path: path.join(root, 'node_modules', 'three', route.request().url().split('three@0.160.0/')[1]), contentType: 'text/javascript' }));
const G = (fn, arg) => page.evaluate(fn, arg);
const check = (ok, what) => { if (!ok) errors.push('check failed: ' + what); else console.log('ok:', what); };
let shotN = 1;
const shot = async (name) => {
  // (a number and a short name burnt into a picture to judge: the designer's rule)
  if (num != null) await G(([n, t]) => { let d = document.getElementById('__lbl'); if (!d) { d = document.createElement('div'); d.id = '__lbl'; d.style.cssText = 'position:fixed;left:12px;top:10px;z-index:99;font:bold 22px monospace;color:#fff;background:#000c;padding:4px 10px'; document.body.appendChild(d); } d.textContent = n + ' ' + t; }, [num, name]);
  await page.screenshot({ path: path.join(outDir, (num != null ? num++ : String(shotN++).padStart(2, '0')) + '-' + name + '.png') });
  console.log('shot', name);
};

await page.goto(`http://localhost:${server.address().port}/#debug`);
// (the single-file build has its models inside it: nothing to hold back, the bar runs through at once)
const held = pageArg === 'index.html';
if (held) {
// the first step: 10, the letters in once Goblin One is
await page.waitForFunction(() => document.getElementById('ldNum')?.textContent === '10', null, { timeout: 15000 });
await page.waitForFunction(() => document.getElementById('ldBar').classList.contains('lt'), null, { timeout: 5000 });
await page.waitForTimeout(400);
const at = await G(() => { const b = document.getElementById('ldBar'), s = b.querySelector('.ld-s').getBoundingClientRect(), f = b.querySelector('.ld-s i').getBoundingClientRect(); return { k: getComputedStyle(b).getPropertyValue('--k').trim(), fill: f.width / s.width, font: getComputedStyle(b).fontFamily }; });
check(at.k === '0.1' && at.fill > 0.05 && at.fill < 0.2, `the bar stands at its first step (${at.k}, fill ${at.fill.toFixed(2)})`);
check(/Goblin One/.test(at.font), 'in Goblin One');
await shot('loading-10');
// (part way: the boot's later steps go by too fast to catch, so they are set here as the boot sets them)
for (const k of [0.4, 0.7]) {
  await G((k) => { const b = document.getElementById('ldBar'); b.style.setProperty('--k', k); document.getElementById('ldNum').textContent = Math.round(k * 100); }, k);
  await page.waitForTimeout(300);
  await shot('loading-' + Math.round(k * 100));
}
}
hold = false; waiting.splice(0).forEach((f) => f());
await page.waitForFunction(() => window.__game?.ready, null, { timeout: 120000 });
check(await G(() => document.getElementById('ldNum').textContent === '100'), 'it reached 100');
await page.waitForTimeout(600);
check(await G(() => document.getElementById('loading').hidden), 'the cover lifted');

await browser.close(); server.close();
if (errors.length) { console.error('FAILED:\n' + errors.join('\n')); process.exit(1); }
console.log('loading: all good');
