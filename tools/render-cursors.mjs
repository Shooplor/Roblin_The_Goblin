// The game's cursors drawn big, for judging: node tools/render-cursors.mjs <number> [out.png]
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = process.cwd(), n = process.argv[2] || '0', out = process.argv[3] || `tests/screens/cursors/${n}-cursors.png`;
fs.mkdirSync(path.dirname(out), { recursive: true });
const server = http.createServer((req, res) => { const file = path.join(root, decodeURIComponent(req.url.split('?')[0])); if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(200, { 'Content-Type': 'text/html' }); res.end('<html><body style="background:#5a3a2a"></body></html>'); return; } res.writeHead(200, { 'Content-Type': 'text/javascript' }); fs.createReadStream(file).pipe(res); });
await new Promise((r) => server.listen(0, r));
const browser = await chromium.launch({ channel: 'msedge' });
const page = await browser.newPage({ viewport: { width: 560, height: 260 } });
await page.goto(`http://localhost:${server.address().port}/x.html`);
await page.evaluate(async (n) => {
  const { EAR, AIM } = await import('/src/ui/cursor.js');
  const { CONFIG } = await import('/src/config.js');
  const C = CONFIG.cursor, draw = (rows, cols, x0, s) => { const cv = document.createElement('canvas'); cv.width = 180; cv.height = 200; cv.style.cssText = `position:absolute;left:${x0}px;top:30px`; const c = cv.getContext('2d');
    rows.forEach((row, y) => [...row].forEach((ch, x) => { if (ch === ' ') return; c.fillStyle = ch === '#' ? C.edge : ch === 'i' ? cols.inner : ch === 'h' ? cols.light : cols.fill; c.fillRect(x * s, y * s, s, s); })); document.body.append(cv); };
  draw(EAR, C.ear.colors, 20, 8); draw(EAR, C.ear.lit, 200, 8); draw(AIM, { fill: C.aim.fill }, 380, 8);
  const t = document.createElement('div'); t.textContent = `${n} cursors: ear / ear over a button / crosshair in a fight (x4)`; t.style.cssText = 'position:absolute;left:10px;top:4px;color:#fff;font:bold 14px sans-serif'; document.body.append(t);
}, n);
await page.screenshot({ path: out });
await browser.close(); server.close();
