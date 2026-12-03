// Browser test: the controller (a PS5 DualSense, faked: the test has no real one). X starts the game
// from the start panel; the left stick moves the player - a light push walks, a full push runs; the
// right stick aims it, and it keeps facing there when the stick is let go; the mouse takes the aim back
// when it moves; Options pauses and resumes.
// Usage: node tools/smoke-pad.mjs   (SMOKE_GPU=1: the graphics card. Needs playwright, see smoke.mjs)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { CONFIG } from '../src/config.js';
const { chromium } = createRequire(import.meta.url)('playwright');

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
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
await page.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**', (route) => route.fulfill({ path: path.join(root, 'node_modules', 'three', route.request().url().split('three@0.160.0/')[1]), contentType: 'text/javascript' }));
// a fake DualSense controller, in the browser's standard layout
await page.addInitScript(() => {
  window.__pads = [{ index: 0, id: 'DualSense Wireless Controller (STANDARD GAMEPAD)', mapping: 'standard', connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }];
  navigator.getGamepads = () => window.__pads;
});
const sleep = (ms) => page.waitForTimeout(ms);
const G = (fn, arg) => page.evaluate(fn, arg);
const check = (ok, what) => { if (!ok) errors.push('check failed: ' + what); else console.log('ok:', what); };
// (y as the browser gives it: down is +). left: axes 0, 1; right: axes 2, 3
const leftTo = (x, y) => G(([x, y]) => { window.__pads[0].axes[0] = x; window.__pads[0].axes[1] = y; }, [x, y]);
const rightTo = (x, y) => G(([x, y]) => { window.__pads[0].axes[2] = x; window.__pads[0].axes[3] = y; }, [x, y]);
const button = async (b) => { await G((b) => { window.__pads[0].buttons[b].pressed = true; }, b); await sleep(120); await G((b) => { window.__pads[0].buttons[b].pressed = false; }, b); await sleep(120); };
const P = CONFIG.player;
const turn = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
// the yaw that faces along a direction on the picture ([x, y], right and up), from the camera's yaw
const yawOnPicture = (x, y) => { const a = (CONFIG.camera.yaw * Math.PI) / 180, up = [-Math.sin(a), -Math.cos(a)], right = [Math.cos(a), -Math.sin(a)]; return Math.atan2(right[0] * x + up[0] * y, right[1] * x + up[1] * y); };

await page.goto(`http://localhost:${server.address().port}/#debug`);
await page.waitForFunction(() => window.__game?.ready, null, { timeout: 60000 });
await button(0);
check((await G(() => window.__game.state)) === 'hub', 'X on the start panel: into the ship');
// (the ship with a controller - Square at its spots, down to the planet - is played in tools/smoke-ship.mjs)
await G(() => window.__game.debug.battle()); await sleep(200);
check((await G(() => window.__game.state)) === 'playing', 'and the game is on');

// a light push up the stick: it walks, up the picture, and turns to where it goes (nothing aims yet)
const pos = () => G(() => window.__game.player);
let a = await pos();
await leftTo(0, -0.4); await sleep(1500);
let b = await pos();
check(Math.abs(b.speed - P.walk) < 0.05, `a light push: the walk (${b.speed.toFixed(2)} m/s)`);
check(turn(b.yaw, yawOnPicture(0, 1)) < 0.05, 'no aim: it faces where it goes (up the picture)');
{ const up = yawOnPicture(0, 1), d = [b.x - a.x, b.z - a.z], l = Math.hypot(...d); check(l > 0.5 && turn(Math.atan2(d[0], d[1]), up) < 0.05, 'it went up the picture'); }
await leftTo(0, -1); await sleep(700);
b = await pos();
check(Math.abs(b.speed - P.speed) < 0.05, `a full push: the run (${b.speed.toFixed(2)} m/s)`);

// the right stick aims: running up, facing right
await rightTo(1, 0); await sleep(500);
b = await pos();
check((await G(() => window.__game.aim)).by === 'pad', 'the right stick: it aims');
check(turn(b.yaw, yawOnPicture(1, 0)) < 0.05, `running up the picture, it faces right (${turn(b.yaw, yawOnPicture(1, 0)).toFixed(3)} rad off)`);
check(Math.abs(b.speed - P.speed) < 0.05, 'and still runs');
// let go of both: it stands, still facing where the stick last aimed
await rightTo(0, 0); await leftTo(0, 0); await sleep(700);
b = await pos();
check(b.speed === 0, 'let go: it stands');
check(turn(b.yaw, yawOnPicture(1, 0)) < 0.05, 'and keeps facing where the stick aimed');
// a small push of the right stick, inside its dead zone, does not aim
await rightTo(0, CONFIG.pad.aimDead * 0.6); await sleep(400);
check(turn((await pos()).yaw, yawOnPicture(1, 0)) < 0.05, 'the right stick inside its dead zone: no aim');
await rightTo(0, 0);
// the mouse takes the aim back when it moves
await page.mouse.move(300, 600, { steps: 4 }); await sleep(450);
check((await G(() => window.__game.aim)).by === 'mouse', 'the mouse moved: the aim is the cursor again');

// Options: pause, and back
await button(9);
check((await G(() => window.__game.state)) === 'paused', 'Options: paused');
await button(9);
check((await G(() => window.__game.state)) === 'playing', 'Options: back to the game');

await browser.close();
server.close();
if (errors.length) { console.log('FAIL\n' + errors.join('\n')); process.exit(1); }
console.log('PASS');
