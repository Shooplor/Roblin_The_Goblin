// Roblin's sprite sheets (a TRYOUT, the designer 2026-12-02: 2D pictures rendered from the 3D model, 12
// facings, the first Diablo's way). Renders assets/models/roblin.glb through tools/bake-sprites.html -
// the game's camera angle, lights and posing - and writes
//   assets/sprites/roblin_legs.png, roblin_body.png, roblin_cut.png   the pictures
//   src/world/roblinSprites.data.js                                   where each lies (read by the game)
// How many facings and pictures, and how fine: CONFIG.player.sprites. Run it again after the model, its
// clips, the lights or the camera's angle change.
// Usage: node tools/bake-sprites.mjs      (the installed Microsoft Edge; needs playwright, see smoke.mjs)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.glb': 'model/gltf-binary' };
const server = http.createServer((req, res) => {
  const file = path.join(root, decodeURIComponent(req.url.split('?')[0]));
  if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, r));
const browser = await chromium.launch({ channel: 'msedge', args: ['--ignore-gpu-blocklist', '--enable-gpu'] });
const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error' && !/favicon/.test(m.location().url)) errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));
await page.goto(`http://localhost:${server.address().port}/tools/bake-sprites.html`);
await page.waitForFunction(() => window.__ready, null, { timeout: 60000 }).catch(() => errors.push('the baker never got ready'));
if (errors.length) { console.error(errors.join('\n')); await browser.close(); server.close(); process.exit(1); }
const t0 = Date.now();
const { data, png } = await page.evaluate(() => window.__bake());
await browser.close(); server.close();
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }

fs.mkdirSync(path.join(root, 'assets', 'sprites'), { recursive: true });
let dots = 0;
for (const [name, b64] of Object.entries(png)) {
  const sh = data.sheets[name], bytes = Buffer.from(b64, 'base64');
  fs.writeFileSync(path.join(root, sh.file), bytes);
  dots += sh.w * sh.h;
  console.log(`${sh.file}: ${sh.w} x ${sh.h}, cells ${sh.cw} x ${sh.ch}, ${(bytes.length / 1e6).toFixed(2)} MB`);
}
fs.writeFileSync(path.join(root, 'src', 'world', 'roblinSprites.data.js'),
  '// WRITTEN BY tools/bake-sprites.mjs: do not edit. Where each of Roblin\'s pictures lies on its sheet.\n'
  + '// px: dots a metre; idle: seconds his standing lasts; sheets: file, its size (w, h), a cell\'s (cw, ch), cells in a\n'
  + '// row (cols), metres from a cell\'s left edge (uL) and top (vT) to where he stands; pelvis[facing][gait picture]:\n'
  + '// where his pelvis is in the legs\' picture, metres right and up from where he stands.\n'
  + 'export const ROBLIN_SPRITES = ' + JSON.stringify(data) + ';\n');
console.log(`${(dots / 1e6).toFixed(1)} million dots (${(dots * 4 / 1e6).toFixed(0)} MB on the graphics card), ${((Date.now() - t0) / 1000).toFixed(0)} s`);
