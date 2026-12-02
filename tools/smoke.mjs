// Browser test: the game loads with no console errors, the loading cover lifts only over a finished
// picture, Play starts it, W A S D move the player along the screen, the mouse aims it (it faces the
// point under the cursor while going another way), the camera stands still with the whole map in the
// picture, the rim holds it, Esc pauses and
// resumes, and no shader is made during play (a hitch).
// Pictures go to tests/screens/smoke (01-...): look at them before saying a visible change works.
// Usage: node tools/smoke.mjs [outDir] [--page artifact.html --root dist]
//   SMOKE_GPU=1: the installed Microsoft Edge on the graphics card (as tools/run-tests.mjs runs it);
//   without it a software renderer (slow, but runs anywhere). Needs: npm i --no-save playwright@1.56.1
import { startGame } from './lib/play.mjs';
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
const outDir = path.resolve(args.find((a, i) => !flagged.has(i) && !a.startsWith('--')) || path.join(root, 'tests', 'screens', 'smoke'));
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
{ const lifted = await G(() => window.__game.lifted); check(lifted.length >= 2 && lifted.every((s) => s === 'ready'), `the loading cover goes only after the game is drawn under it (${lifted.join(', ')})`); }
check((await G(() => window.__game.state)) === 'ready', 'loaded: the start panel is up');
await sleep(500);
await shot('start');
const programs = await G(() => window.__game.programs);

await startGame(page); await sleep(300);
check((await G(() => window.__game.state)) === 'playing', 'Play: the game is on');
check((await G(() => window.__game.sounds)).includes('ui'), 'the button has its sound');
await shot('floor');

const pos = () => G(() => window.__game.player);
const onPage = (p) => G(([x, z]) => window.__game.groundOnPage(x, z), [p.x, p.z]);
const turn = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))); // (the angle between two yaws)
// the player stands in the picture, feet and head
{ const p = await pos(); for (const y of [0, 1.8]) { const [px, py] = await G(([x, y, z]) => window.__game.pointOnPage(x, y, z), [p.x, y, p.z]); check(px > 0 && px < 1280 && py > 0 && py < 720, `the player is in the picture at ${y} m (${px.toFixed(0)}, ${py.toFixed(0)})`); } }

// the whole map is in the picture: its four corners, on the ground and at a figure's height
const mapInPicture = async (w, h, what) => {
  if (!CONFIG.camera.still) return;
  const hx = CONFIG.arena.size[0] / 2, hz = CONFIG.arena.size[1] / 2; let out = 0;
  for (const x of [-hx, hx]) for (const z of [-hz, hz]) for (const y of [0, 1.8]) { const [px, py] = await G(([x, y, z]) => window.__game.pointOnPage(x, y, z), [x, y, z]); if (!(px >= 0 && px <= w && py >= 0 && py <= h)) out++; }
  check(out === 0, `${what}: the whole map is in the picture (${out} corners out)`);
};
await mapInPicture(1280, 720, 'a wide window');

// W: up the picture (measured against the floor)
{
  const a0 = await pos(), cam0 = await G(() => window.__game.cam);
  await page.keyboard.down('KeyW'); await sleep(700);
  const mid = await pos(), [mx, my] = await onPage(mid), [ox, oy] = await onPage(a0);
  await page.keyboard.up('KeyW'); await sleep(400); // (let go: it slows to a stop)
  const a1 = await pos(), cam1 = await G(() => window.__game.cam);
  check(Math.hypot(a1.x - a0.x, a1.z - a0.z) > 1.5, `W moves the player (${(a1.x - a0.x).toFixed(2)}, ${(a1.z - a0.z).toFixed(2)})`);
  check(my < oy - 10 && Math.abs(mx - ox) < Math.abs(my - oy) * 0.3, `W goes up the picture (${(mx - ox).toFixed(0)}, ${(my - oy).toFixed(0)} px from where it started)`);
  check(a1.speed === 0, 'let go: it stands');
  if (CONFIG.camera.still) check(cam1.x === cam0.x && cam1.z === cam0.z && cam1.d === cam0.d, 'the camera stands still');
  else check(Math.hypot(cam1.x - cam0.x, cam1.z - cam0.z) > 0.5, 'the camera follows it');
}
check((await G(() => window.__game.sounds)).includes('step'), 'walking has its footsteps');

// the mouse aims: it faces the point under the cursor, standing and while going another way
const aimAt = async (px, py) => { await page.mouse.move(px, py, { steps: 4 }); await sleep(450); };
const faces = async (px, py) => {
  // (where the cursor's point is on the floor, by the game's own camera: the yaw from the player to it)
  const want = await G(([px, py]) => { const g = window.__game, r = g.renderer.domElement.getBoundingClientRect(), T = g.THREE; const ray = new T.Raycaster(); ray.setFromCamera({ x: ((px - r.left) / r.width) * 2 - 1, y: 1 - ((py - r.top) / r.height) * 2 }, g.camera); const h = ray.ray.intersectPlane(new T.Plane(new T.Vector3(0, 1, 0), 0), new T.Vector3()); const p = g.player; return Math.atan2(h.x - p.x, h.z - p.z); }, [px, py]);
  return turn((await pos()).yaw, want);
};
await aimAt(1000, 200);
check((await G(() => window.__game.aim)).by === 'mouse', 'the mouse moved: it aims');
{ const d = await faces(1000, 200); check(d < 0.05, `standing, it faces the cursor (${d.toFixed(3)} rad off)`); }
await shot('aim-right');
// Roblin's skin holds together (V0.0.0.5: in the single-file build his skin was bound to the wrong numbers
// and he was drawn as a burst of spikes across the picture - and every other check passed)
{ const size = await G(() => { const g = window.__game, T = g.THREE, box = new T.Box3(); let n = 0; g.scene.getObjectByName('player').traverse((o) => { if (o.isSkinnedMesh && !/blood/.test(o.name)) { o.computeBoundingBox(); box.union(o.boundingBox.clone().applyMatrix4(o.matrixWorld)); n++; } }); return n ? box.getSize(new T.Vector3()).toArray() : null; });
  if (size) check(Math.max(...size) < 3 && size[1] > 1, `Roblin's skin holds together (he fills ${size.map((v) => v.toFixed(2)).join(' x ')} m)`); }
await aimAt(250, 560);
{ const d = await faces(250, 560); check(d < 0.05, `the cursor moved: it turns to it (${d.toFixed(3)} rad off)`); }
await shot('aim-left');
{
  // going right while aiming at the left: it faces the cursor, not where it goes
  const a0 = await pos();
  await page.keyboard.down('KeyD'); await sleep(600);
  const d = await faces(250, 560), a1 = await pos();
  await shot('strafe');
  await page.keyboard.up('KeyD'); await sleep(400);
  check(Math.hypot(a1.x - a0.x, a1.z - a0.z) > 1, 'D moves it while it aims');
  check(d < 0.12, `going right, it still faces the cursor (${d.toFixed(3)} rad off)`);
}

// the rim holds: walked into a corner it stops on the floor
await G(() => window.__game.debug.put(-16, -16));
await page.keyboard.down('KeyW'); await page.keyboard.down('KeyA');
await sleep(2500);
await page.keyboard.up('KeyW'); await page.keyboard.up('KeyA');
{ const p = await pos(), hx = CONFIG.arena.size[0] / 2, hz = CONFIG.arena.size[1] / 2; check(Math.abs(p.x) <= hx - CONFIG.player.radius + 1e-6 && Math.abs(p.z) <= hz - CONFIG.player.radius + 1e-6, `the rim holds the player (${p.x.toFixed(2)}, ${p.z.toFixed(2)})`); }
await sleep(600);
await shot('corner');

// another window shape: still in the picture
await page.setViewportSize({ width: 900, height: 900 }); await sleep(500);
{ const p = await pos(), [px, py] = await onPage(p); check(px > 0 && px < 900 && py > 0 && py < 900, 'a square window: the player still in the picture'); }
await mapInPicture(900, 900, 'a square window');
await shot('square-window');
await page.setViewportSize({ width: 500, height: 900 }); await sleep(500);
await mapInPicture(500, 900, 'a tall window');
await shot('tall-window');
await page.setViewportSize({ width: 1280, height: 720 }); await sleep(300);

// Esc: pause and back
await page.keyboard.press('Escape'); await sleep(200);
check((await G(() => window.__game.state)) === 'paused' && await page.isVisible('#pause'), 'Esc pauses');
await shot('paused');
await page.keyboard.press('Escape'); await sleep(200);
check((await G(() => window.__game.state)) === 'playing' && !(await page.isVisible('#pause')), 'Esc again resumes');

check((await G(() => window.__game.programs)) === programs, `no shader made during play (a hitch): ${programs} -> ${await G(() => window.__game.programs)}`);

await browser.close();
server.close();
if (errors.length) { console.log('ERRORS:\n' + errors.join('\n')); process.exit(1); }
console.log('smoke test passed');
