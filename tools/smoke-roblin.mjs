// Browser test: Roblin's model in the game. He is the model (not the stand-in of blocks); the pistol stays
// in his left hand standing, running, backing away and twisted at the waist; the machete stays in its sheath
// until the cut, is in his right hand at the blow and goes back; no shader is made in play.
// Pictures: tests/screens/roblin-game (01-...): look at them.
// Usage: node tools/smoke-roblin.mjs   (SMOKE_GPU=1: the graphics card. Needs playwright, see smoke.mjs)
import { startGame } from './lib/play.mjs';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { CONFIG } from '../src/config.js';
const { chromium } = createRequire(import.meta.url)('playwright');

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, 'tests', 'screens', 'roblin-game');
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
await page.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**', (route) => route.fulfill({ path: path.join(root, 'node_modules', 'three', route.request().url().split('three@0.160.0/')[1]), contentType: 'text/javascript' }));
await page.addInitScript(() => {
  window.__pads = [{ index: 0, id: 'DualSense Wireless Controller (STANDARD GAMEPAD)', mapping: 'standard', connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }];
  navigator.getGamepads = () => window.__pads;
});
const sleep = (ms) => page.waitForTimeout(ms);
const G = (fn, arg) => page.evaluate(fn, arg);
const check = (ok, what) => { if (!ok) errors.push('check failed: ' + what); else console.log('ok:', what); };
let shotN = 1;
const shot = async (name) => { await page.screenshot({ path: path.join(outDir, String(shotN++).padStart(2, '0') + '-' + name + '.png') }); console.log('shot', name); };
const hold = (b, on) => G(([b, on]) => { window.__pads[0].buttons[b].pressed = on; }, [b, on]);
const leftTo = (x, y) => G(([x, y]) => { window.__pads[0].axes[0] = x; window.__pads[0].axes[1] = y; }, [x, y]);
const rightTo = (x, y) => G(([x, y]) => { window.__pads[0].axes[2] = x; window.__pads[0].axes[3] = y; }, [x, y]);
const M = CONFIG.melee, V = CONFIG.player.view, R2 = 7, R1 = 5;
// the game moved on by `s` seconds in film steps of 1/60 (exact game time, however slow the pictures)
const run = async (s) => { for (let i = 0; i < Math.round(s * 60); i++) await G(() => window.__game.debug.tick(1 / 60)); };
// how far apart two joints are (m), and how high the lowest boot joint is
const apart = (a, b) => G(([a, b]) => { const g = window.__game, T = g.THREE, s = g.scene, pa = s.getObjectByName(a).getWorldPosition(new T.Vector3()), pb = s.getObjectByName(b).getWorldPosition(new T.Vector3()); return pa.distanceTo(pb); }, [a, b]);
// the machete's blade: how big it is drawn, and how far it is bent from the guard to the point (degrees)
const blade = () => G(() => { const g = window.__game, T = g.THREE, s = g.scene, q = new T.Quaternion(); for (const n of ['knife_1', 'knife_2', 'knife_3']) q.multiply(s.getObjectByName(n).quaternion); return { big: s.getObjectByName('knife_1').scale.x, bent: (2 * Math.acos(Math.min(1, Math.abs(q.w))) * 180) / Math.PI }; });
const near = async () => { const p = await G(() => window.__game.player); await G(([x, z]) => window.__game.debug.view(x, z, 20), [p.x, p.z]); await G(() => window.__game.debug.tick(0)); };

await page.goto(`http://localhost:${server.address().port}/#debug`);
await page.waitForFunction(() => window.__game?.ready, null, { timeout: 60000 });
const programs = await G(() => window.__game.programs);
{ const n = await G(() => { let n = 0; window.__game.scene.getObjectByName('player').traverse((o) => { if (o.isSkinnedMesh) n++; }); return n; });
  check(n === 1, `the player is Roblin's model, not the stand-in, baked into ONE object (${n} skinned mesh)`); }
{ const f = await G(() => window.__game.roblinFaces);
  check(f && f.shadow > 2000 && f.shadow < f.whole / 8, `his shadows are drawn from a light copy of him (${f?.shadow} faces of his ${f?.whole})`); }
await startGame(page); await sleep(200);
await G(() => { const g = window.__game.debug; g.hold(true); g.clear(); g.film(true); });
const gunAt = await apart('gun', 'wrist_l'), sheathAt = await apart('knife', 'pelvis');

// ---- standing, aiming
await rightTo(1, 0); await run(0.6); await near(); await shot('standing');
check((await apart('knife', 'pelvis')) < sheathAt + 0.02, 'standing: the machete is in its sheath');

// ---- running where he aims
await leftTo(1, 0); await run(0.8); await near(); await shot('running');
{ const p = await G(() => window.__game.player); check(p.speed > 4 && !p.back, 'he runs forwards'); }
check(Math.abs((await apart('gun', 'wrist_l')) - gunAt) < 0.01, 'running: the pistol is in his hand');

// ---- backing away, firing
await rightTo(-1, 0); await hold(R2, true); await run(0.8); await near(); await shot('backing-away-firing');
{ const p = await G(() => window.__game.player); check(p.back === true, 'going away from his aim: backwards'); }
check(Math.abs((await apart('gun', 'wrist_l')) - gunAt) < 0.01, 'firing backwards: the pistol is in his hand');

// ---- sideways, firing: the chest turned off the legs
await leftTo(0, -1); await run(0.7); await near(); await shot('sideways-firing');
check(Math.abs((await apart('gun', 'wrist_l')) - gunAt) < 0.01, 'twisted: the pistol is in his hand');
check((await apart('knife', 'pelvis')) < sheathAt + 0.02, 'twisted: the machete is in its sheath');
await hold(R2, false); await leftTo(0, 0); await run(0.4);

// ---- the cut: the machete leaves the sheath, is in his hand at the blow, and goes back
await hold(R1, true); await run(1 / 60); await hold(R1, false);
const feet0 = await apart('ankle_l', 'ankle_r');
await run(M.time * V.cutAt - 1 / 60); await near(); await shot('the-cut');
{ const b = await blade(), feet = await apart('ankle_l', 'ankle_r');
  check(b.big > 1.1 && b.bent > 5, `in the cut the blade is bigger and bent (${b.big.toFixed(2)} times, ${b.bent.toFixed(0)} degrees)`);
  check(feet > feet0 + 0.15, `and he has plunged onto his front foot (the feet ${feet0.toFixed(2)} -> ${feet.toFixed(2)} m apart)`); }
{ const d = await apart('knife', 'pelvis'), h = await apart('knife', 'wrist_r'); check(d > sheathAt + 0.15 && h < 0.2, `at the blow the machete is out of its sheath and in his right hand (${d.toFixed(2)} m from the hip, ${h.toFixed(2)} m from the wrist)`); }
await run(M.time * (1 - V.cutAt) + 0.3); await near(); await shot('after-the-cut');
check((await apart('knife', 'pelvis')) < sheathAt + 0.02, 'after it: back in the sheath');
check(Math.abs((await blade()).big - 1) < 0.01 && (await blade()).bent < 0.5, 'and the blade its own size and straight again');

// ---- the cut while he runs
await leftTo(1, 0); await rightTo(1, 0); await run(0.5);
await hold(R1, true); await run(1 / 60); await hold(R1, false); await run(M.time * V.cutAt); await near(); await shot('the-cut-running');
await leftTo(0, 0); await run(1);

check((await G(() => window.__game.programs)) === programs, `no shader made during play (a hitch): ${programs} -> ${await G(() => window.__game.programs)}`);
await browser.close();
server.close();
if (errors.length) { console.log('FAIL\n' + errors.join('\n')); process.exit(1); }
console.log('PASS');
