// Browser test: the TRYOUT of Roblin as 2D pictures rendered from his model (CONFIG.player.sprites;
// src/world/roblinSprites.js, sheets by tools/bake-sprites.mjs). Turned on (the game starts with what
// CONFIG.player.sprites.on says), the pictures show and the model is not seen; each half faces one of 12 ways; the legs' picture follows his step, the upper body's a
// shot's kick and the cut; T switches to the model and back; no shader is made in play or by switching.
// Pictures: tests/screens/sprites (01-...): look at them. FILM=1 also films him (frames for GIFs).
// Usage: node tools/smoke-sprites.mjs   (SMOKE_GPU=1: the graphics card. Needs playwright, see smoke.mjs)
import { startGame } from './lib/play.mjs';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { CONFIG } from '../src/config.js';
const { chromium } = createRequire(import.meta.url)('playwright');

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const root = process.env.ROOT ? path.join(repo, process.env.ROOT) : repo; // (ROOT=dist PAGE=artifact.html: the single-file build)
const outDir = path.join(repo, 'tests', 'screens', process.env.ROOT ? 'sprites-artifact' : 'sprites');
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
const near = async () => { const p = await G(() => window.__game.player); await G(([x, z]) => window.__game.debug.view(x, z, 20), [p.x, p.z]); await G(() => window.__game.debug.tick(0)); };

await page.goto(`http://localhost:${server.address().port}/${process.env.PAGE || ''}#debug`);
await page.waitForFunction(() => window.__game?.ready, null, { timeout: 60000 });
const programs = await G(() => window.__game.programs);
const sp = () => G(() => window.__game.sprites);
check(!!(await sp()), 'his pictures loaded');
check((await sp())?.on === CONFIG.player.sprites.on, 'the game starts with ' + (CONFIG.player.sprites.on ? 'his pictures' : 'his model') + ', as CONFIG.player.sprites.on says');
await G(() => window.__game.debug.sprites(true));
await startGame(page); await sleep(200);
await G(() => { const g = window.__game.debug; g.hold(true); g.clear(); g.film(true); g.stormHold?.(true); });
const D = CONFIG.player.sprites.dirs;
// what is seen of him: how many dots of the picture round him are not ground (the pictures on / the model on)
const pair = async (name) => { await near(); await shot(name + '-pictures'); await G(() => window.__game.debug.sprites(false)); await G(() => window.__game.debug.tick(0)); await shot(name + '-model'); await G(() => window.__game.debug.sprites(true)); await G(() => window.__game.debug.tick(0)); };

// ---- standing, aiming each of the 12 ways: each is its own picture
{ const seen = new Set();
  for (let k = 0; k < D; k++) { const a = (k / D) * Math.PI * 2; await rightTo(Math.sin(a), -Math.cos(a)); await run(0.5); const s = await sp(); seen.add(s.dirU); check(s.dirL === s.dirU || Math.abs(((s.dirU - s.dirL + D + D / 2) % D) - D / 2) <= 2, `aim ${k}: the halves are never more than two facings apart (${s.dirL}, ${s.dirU})`); if (k % 3 === 0) { await near(); await shot('standing-' + k); } }
  check(seen.size === D, `aiming all round shows all ${D} facings (${seen.size})`); }
await rightTo(1, 0); await run(0.6); await pair('standing');
{ const s = await sp(); check(s.on && s.gait === 'idle' && s.upper === 'gait', 'standing: the standing pictures'); }

// ---- running where he aims: the step's pictures go round
await leftTo(1, 0); await run(0.8);
{ const frames = new Set(); for (let i = 0; i < 40; i++) { await run(1 / 60); frames.add((await sp()).frame); }
  const s = await sp(); check(s.gait === 'run' && frames.size === CONFIG.player.sprites.frames.gait, `running: all ${CONFIG.player.sprites.frames.gait} pictures of the run are shown (${frames.size})`); }
await pair('running');

// ---- backing away, firing: the legs backwards, the upper body a shot's kick
await rightTo(-1, 0); await hold(R2, true); await run(0.8);
{ const ups = new Set(); let g; for (let i = 0; i < 30; i++) { await run(1 / 60); const s = await sp(); ups.add(s.upper + s.k); g = s.gait; }
  check(g === 'run_back', 'going away from his aim: the backwards run (' + g + ')'); check([...ups].filter((u) => u.startsWith('shot')).length >= 2, 'firing: the pictures of the kick show (' + [...ups].join(' ') + ')'); }
await pair('backing-away-firing');

// ---- sideways, firing: the upper body turned off the legs
await leftTo(0, -1); await run(0.7);
{ const s = await sp(); check(s.dirL !== s.dirU, `sideways: the halves face different ways (${s.dirL}, ${s.dirU})`); }
await pair('sideways-firing');
await hold(R2, false); await leftTo(0, 0); await run(0.4);

// ---- the cut
await hold(R1, true); await run(1 / 60); await hold(R1, false);
await run(M.time * V.cutAt - 1 / 60);
{ const s = await sp(); check(s.upper === 'cut', 'the cut: its own pictures (' + s.upper + s.k + ')'); }
await pair('the-cut');
await run(M.time * (1 - V.cutAt) + 0.3);
{ const s = await sp(); check(s.upper === 'gait', 'after the cut: back to the pictures of the gait'); }

// ---- by a rock: he is covered by it and covers it as a standing thing
{ const rock = (await G(() => window.__game.land)).solids.filter((r) => r.kind === 'rock').sort((a, b) => b.r - a.r)[0];
  if (rock) { for (const [dx, dz, n] of [[-1, -1, 'behind'], [1, 1, 'in-front']]) { const d = (rock.r + 0.75) * Math.SQRT1_2; await G(([x, z]) => window.__game.debug.put(x, z), [rock.x + dx * d, rock.z + dz * d]); await run(0.1); await pair('rock-' + n); } } }

// ---- T switches to the model and back, and makes no shader
await G(() => window.__game.debug.film(false));
await page.keyboard.press('KeyR'); await sleep(150);
check((await sp()).on === false, 'R: the model');
{ const seen = await G(() => { let n = 0; window.__game.scene.getObjectByName('player').traverse((o) => { if (o.isMesh && o.material.colorWrite) n++; }); return n; }); check(seen > 0, 'with the model on, it is drawn'); }
await page.keyboard.press('KeyR'); await sleep(150);
check((await sp()).on === true, 'R again: the pictures');
check((await G(() => window.__game.programs)) === programs, `no shader made during play (a hitch): ${programs} -> ${await G(() => window.__game.programs)}`);

// ---- FILM=1: frames for the GIFs, 30 a second of game time, close on him
if (process.env.FILM) {
  await G(() => window.__game.debug.film(true));
  const film = async (name, secs, each, model) => {
    await G((m) => window.__game.debug.sprites(!m), !!model);
    const dir = path.join(outDir, 'film_' + name + (model ? '_model' : '')); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
    for (let i = 0; i < Math.round(secs * 30); i++) { await each?.(i / 30); await run(1 / 30); const p = await G(() => window.__game.player); await G(([x, z]) => window.__game.debug.view(x, z, 20), [p.x, p.z]); await G(() => window.__game.debug.tick(0)); await page.screenshot({ path: path.join(dir, String(i).padStart(4, '0') + '.png'), clip: { x: 340, y: 60, width: 600, height: 600 } }); }
  };
  const reset = async () => { await hold(R2, false); await leftTo(0, 0); await rightTo(0, 1); await G(() => window.__game.debug.put(0, 0)); await run(0.5); };
  for (const model of [false, true]) {
    await reset(); await film('turn', 4, async (t) => { const a = (t / 4) * Math.PI * 2; await rightTo(Math.sin(a), Math.cos(a)); }, model);
    await reset(); await film('run', 5, async (t) => { const a = (t / 5) * Math.PI * 2; await leftTo(Math.sin(a), Math.cos(a)); await rightTo(Math.sin(a), Math.cos(a)); }, model);
    await reset(); await film('strafe', 4, async (t) => { await rightTo(1, 0); await hold(R2, true); const a = (t / 4) * Math.PI * 2; await leftTo(Math.sin(a), Math.cos(a)); }, model);
    await reset(); await film('cut', 3, async (t) => { await rightTo(0.7, 0.7); await leftTo(t > 1.5 ? 1 : 0, 0); await hold(R1, Math.abs(t - 0.3) < 0.02 || Math.abs(t - 1.9) < 0.02); }, model);
  }
  await G(() => window.__game.debug.sprites(true));
}
await browser.close();
server.close();
if (errors.length) { console.log('FAIL\n' + errors.join('\n')); process.exit(1); }
console.log('PASS');
