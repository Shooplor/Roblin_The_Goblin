// Browser test: the land (V0.0.0.9) - the uneven ground, the rocks that stand in the way, the holes and
// the bones. It checks that he stands ON the ground wherever he is, that a larger rock stops him, the
// enemies (who go round it) and his shots, that shots fly through a great rib cage, and that none of it
// makes a shader in play. It also takes the numbered pictures for the designer (a number and a name
// burnt into each): tests/screens/land/.
// Usage: node tools/smoke-land.mjs [outDir] [--page artifact.html --root dist]   (SMOKE_GPU=1: see smoke.mjs)
import { startGame } from './lib/play.mjs';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { CONFIG } from '../src/config.js';
const { chromium } = createRequire(import.meta.url)('playwright'); // not in package.json: npm i --no-save playwright

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const flagged = new Set(['--page', '--root'].flatMap((f) => (args.includes(f) ? [args.indexOf(f), args.indexOf(f) + 1] : [])));
const outDir = path.resolve(args.find((a, i) => !flagged.has(i) && !a.startsWith('--')) || path.join(root, 'tests', 'screens', 'land'));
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
await page.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**', (route) => route.fulfill({ path: path.join(root, 'node_modules', 'three', route.request().url().split('three@0.160.0/')[1]), contentType: 'text/javascript' }));
const sleep = (ms) => page.waitForTimeout(ms);
const G = (fn, arg) => page.evaluate(fn, arg);
const check = (ok, what) => { if (!ok) errors.push('check failed: ' + what); else console.log('ok:', what); };
// a picture for the designer: its number and name burnt in (top left)
const FIRST = 60; // (the pictures of this game are numbered on from the Roblin study's 59)
let shotN = FIRST;
const shot = async (name) => {
  const n = shotN++;
  await G((t) => { let d = document.getElementById('shotLabel'); if (!d) { d = document.createElement('div'); d.id = 'shotLabel'; d.style.cssText = 'position:fixed;left:12px;top:10px;z-index:99;font:700 22px monospace;color:#fff;background:rgba(0,0,0,.7);padding:4px 10px'; document.body.appendChild(d); } d.textContent = t; }, `${n} · ${name}`);
  await sleep(120);
  await page.screenshot({ path: path.join(outDir, `${n}-${name.replace(/[^a-z0-9]+/gi, '-')}.png`) });
  console.log('shot', n, name);
};

await page.goto(`http://localhost:${server.address().port}/#debug`);
await page.waitForFunction(() => window.__game?.ready, null, { timeout: 60000 });
await startGame(page); await sleep(300);
await page.keyboard.press('KeyU'); // (the stand-in HUD off the pictures)
await G(() => window.__game.debug.hold(true));
const programs = await G(() => window.__game.programs);
const P = CONFIG.player, N = CONFIG.enemies, W = CONFIG.weapon;
const land = await G(() => window.__game.land);
const pos = () => G(() => window.__game.player);
const put = async (x, z) => { await G(([x, z]) => window.__game.debug.put(x, z), [x, z]); await sleep(150); };
const aimAt = async (x, z) => { const [px, py] = await G(([x, z]) => window.__game.groundOnPage(x, z), [x, z]); await page.mouse.move(px, py, { steps: 3 }); await sleep(250); };
const rocks = land.solids.filter((s) => s.kind === 'rock'), ribs = land.solids.filter((s) => s.kind === 'ribs' && s.first);
const big = land.craters.slice().sort((a, b) => b.r - a.r)[0];

// ---- what is there
check(rocks.length >= 5 && ribs.length >= 1 && land.craters.length >= 10, `the land has its rocks, rib cages and holes (${rocks.length}, ${ribs.length}, ${land.craters.length})`);
for (const kind of ['rock0', 'stone0', 'pebble0', 'bone', 'rib', 'skull', 'spine', 'cage', 'arm', 'bigRibs']) check(land.drawn[kind] > 0, `drawn: ${kind} (${land.drawn[kind]})`);
// ---- the painted ground (CONFIG.arena.paint, src/world/landPaint.js): the pebbles and loose bones are in the ground's picture, not drawn themselves
{ const p = land.painted, names = await G(() => { const n = []; window.__game.scene.getObjectByName('arena').traverse((o) => { if (o.isMesh) n.push(o.name); }); return n; });
  check(!!p && p.size >= 2048, `the ground is painted (a picture ${p?.size} px wide over ${p ? p.half * 2 : 0} m, ${p?.faces.join(' + ')} faces)`);
  check(p && p.brightest > 60 && p.brightest < 250, `the picture holds its brightest place (${p?.brightest} of 255)`);
  check(names.includes('ground') && names.includes('groundFar') && !names.some((n) => /^(pebble|bone$|rib$)/.test(n)), `the pebbles and loose bones are not drawn themselves (${names.length} things on the map)`);
  check(names.includes('rock0') && names.includes('skull') && names.includes('cage') && names.includes('bigRibs'), 'what stands up is still real: rocks, skulls, rib cages'); }
{ const [lo, hi] = await G(() => { let lo = 9, hi = -9; for (let x = -15; x <= 15; x += 0.5) for (let z = -15; z <= 15; z += 0.5) { const h = window.__game.heightAt(x, z); lo = Math.min(lo, h); hi = Math.max(hi, h); } return [lo, hi]; });
  check(hi - lo > 0.3 && hi < 0.6 && lo > -0.7, `the ground is uneven, gently (from ${lo.toFixed(2)} to ${hi.toFixed(2)} m)`); }

// ---- he stands on it: in the deepest hole, and on a rise
await shot('where he starts');
await put(big.x, big.z);
{ const y = await G(() => window.__game.scene.getObjectByName('player').position.y), h = await G(([x, z]) => window.__game.heightAt(x, z), [big.x, big.z]);
  check(Math.abs(y - h) < 1e-6 && y < -0.12, `in the big crater he stands ${(-y).toFixed(2)} m lower`); }
await shot('in the big crater');

// ---- a larger rock is in his way: walking at it, he never gets inside it
const rock = rocks.slice().sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z))[0];
let up; // (the way W goes on the floor)
{ await put(0, 0); const a = await pos(); await page.keyboard.down('KeyW'); await sleep(400); await page.keyboard.up('KeyW'); await sleep(300); const b = await pos(), d = Math.hypot(b.x - a.x, b.z - a.z); up = [(b.x - a.x) / d, (b.z - a.z) / d]; }
await put(rock.x - up[0] * 2.5, rock.z - up[1] * 2.5);
await shot('a rock in the way');
{ await page.keyboard.down('KeyW'); let least = 99; for (let i = 0; i < 18; i++) { await sleep(80); const p = await pos(); least = Math.min(least, Math.hypot(p.x - rock.x, p.z - rock.z)); } await page.keyboard.up('KeyW'); await sleep(250);
  check(least >= rock.r + P.radius - 1e-3 && least < rock.r + P.radius + 0.4, `the rock stops him (never nearer than ${least.toFixed(2)} m to its middle; it needs ${(rock.r + P.radius).toFixed(2)})`); }
await shot('stopped by the rock');

// ---- it stops his shots: an enemy behind it is not hit; one behind a rib cage is
{ await put(rock.x - up[0] * 3, rock.z - up[1] * 3); await G(() => window.__game.debug.clear());
  const id = await G(([x, z]) => window.__game.debug.enemy(x, z), [rock.x + up[0] * 2.2, rock.z + up[1] * 2.2]);
  await aimAt(rock.x, rock.z);
  const t0 = await G(() => window.__game.tally);
  await page.mouse.down(); await sleep(600); await shot('a shot stopped by the rock'); await page.mouse.up(); await sleep(400);
  const t1 = await G(() => window.__game.tally), e = (await G(() => window.__game.enemies)).find((e) => e.id === id);
  check(t1.shots > t0.shots && t1.hits === t0.hits && e && e.hp === N.hp, `shots stop at the rock: ${t1.shots - t0.shots} fired, the enemy behind it unhurt`); }
{ const s = ribs[0], side = [Math.cos(s.yaw), -Math.sin(s.yaw)]; // (across its backbone)
  await put(s.cx - side[0] * 3, s.cz - side[1] * 3); await G(() => window.__game.debug.clear());
  await G(([x, z]) => window.__game.debug.enemy(x, z), [s.cx + side[0] * 2.5, s.cz + side[1] * 2.5]);
  await aimAt(s.cx + side[0] * 2.5, s.cz + side[1] * 2.5);
  const t0 = await G(() => window.__game.tally);
  await page.mouse.down(); await sleep(500); await page.mouse.up(); await sleep(400);
  const t1 = await G(() => window.__game.tally);
  check(t1.hits > t0.hits, `shots fly between a great rib cage's ribs (${t1.hits - t0.hits} hits behind it)`);
  await shot('a great rib cage'); }

// ---- an enemy with a rock between it and him goes round it and reaches him
{ await G(() => window.__game.debug.clear());
  await put(rock.x - up[0] * 2.5, rock.z - up[1] * 2.5);
  const id = await G(([x, z]) => window.__game.debug.enemy(x, z), [rock.x + up[0] * 3, rock.z + up[1] * 3]);
  await G(() => window.__game.debug.hold(false));
  let inside = false, reached = false;
  for (let i = 0; i < 60 && !reached; i++) { await sleep(100); const e = (await G(() => window.__game.enemies)).find((e) => e.id === id), p = await pos(); if (!e) break;
    if (Math.hypot(e.x - rock.x, e.z - rock.z) < rock.r + N.radius - 0.02) inside = true;
    reached = Math.hypot(e.x - p.x, e.z - p.z) < N.radius + N.stop + 0.3; if (i === 12) await shot('an enemy going round the rock'); }
  check(reached && !inside, 'an enemy behind the rock goes round it to him, never through it');
  await G(() => { window.__game.debug.hold(true); window.__game.debug.clear(); }); }

// ---- the pictures: the rest of the land, from the game's camera
await page.mouse.move(640, 200);
{ const c = land.craters.filter((c) => c.r > 1).sort((a, b) => a.r - b.r)[0]; await put(c.x + c.r + 0.8, c.z); await shot('by a crater'); }
{ const s = ribs[ribs.length - 1]; await put(s.cx + 2.6, s.cz + 0.5); await shot('the other rib cage'); }
for (const [name, x, z] of [['open ground a', 4, 3], ['open ground b', -9, -8], ['open ground c', 5, -13], ['at the edge', 13.5, 13.5], ['a corner', -15, 15]]) { await put(x, z); await shot(name); }
// (closer than the game ever is: how the things themselves are made)
for (const [name, x, z] of [['close: a rock and its bones', rocks[0].x, rocks[0].z], ['close: a rib cage', ribs[0].cx, ribs[0].cz], ['close: the fallen', 9.5, 3.5], ['close: a crater', big.x - 3, big.z - 3]]) { await put(x + 1.6, z + 1.6); await G(async ([x, z]) => { const d = window.__game.debug; d.film(true); d.view(x, z, 20); await d.tick(0); }, [x, z]); await shot(name); await G(() => window.__game.debug.film(false)); }

check((await G(() => window.__game.programs)) === programs, `no shader made during play (a hitch): ${programs} -> ${await G(() => window.__game.programs)}`);
await browser.close();
server.close();
if (errors.length) { console.log('FAIL\n' + errors.join('\n')); process.exit(1); }
console.log('all ok');
