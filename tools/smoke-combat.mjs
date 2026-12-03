// Browser test: the two attacks and the stand-in enemies, with the mouse and keys and with a faked
// controller. The gun fires while its button is HELD (no press per shot) and stops when let go; shots
// fly where he aims and kill an enemy in the way; the melee swing goes on a PRESS, with nobody near
// too, and strikes those in front of him; enemies come in from the edges on their own; the body's two
// halves stay together while he backs away firing; every attack has its sound; no shader is made in play.
// Pictures: tests/screens/combat (01-...).
// Usage: node tools/smoke-combat.mjs   (SMOKE_GPU=1: the graphics card. Needs playwright, see smoke.mjs)
import { startGame } from './lib/play.mjs';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { CONFIG } from '../src/config.js';
const { chromium } = createRequire(import.meta.url)('playwright');

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, 'tests', 'screens', 'combat');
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
const press = async (b) => { await hold(b, true); await sleep(80); await hold(b, false); };
const leftTo = (x, y) => G(([x, y]) => { window.__pads[0].axes[0] = x; window.__pads[0].axes[1] = y; }, [x, y]);
const rightTo = (x, y) => G(([x, y]) => { window.__pads[0].axes[2] = x; window.__pads[0].axes[3] = y; }, [x, y]);
const tally = () => G(() => window.__game.tally);
const sounds = () => G(() => window.__game.sounds);
const turn = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
const W = CONFIG.weapon, M = CONFIG.melee, N = CONFIG.enemies, R2 = 7, R1 = 5;

await page.goto(`http://localhost:${server.address().port}/#debug`);
await page.waitForFunction(() => window.__game?.ready, null, { timeout: 60000 });
const programs = await G(() => window.__game.programs);
await startGame(page); await sleep(200);

// ---- enemies come on their own, from the edges, at him
await sleep(Math.round((N.first + N.every * 4) * 1000));
{ const L = await G(() => window.__game.enemies); check(L.length >= 3, `enemies come on their own (${L.length} after a few seconds)`); const half = CONFIG.arena.size[0] / 2; check(L.every((e) => Math.hypot(e.x, e.z) < Math.hypot(half + N.outside, half + N.outside) + 0.1), 'from the map\'s edges'); }
await shot('enemies-coming');

// ---- the gun with the mouse: held, it keeps firing; let go, it stops
await G(() => { window.__game.debug.hold(true); window.__game.debug.clear(); });
await page.mouse.move(900, 300, { steps: 3 }); await sleep(300);
const p0 = await G(() => window.__game.player);
await page.mouse.down();
await sleep(1000);
const p1 = await G(() => window.__game.player), c1 = await G(() => window.__game.cam);
const a = await tally(); // (read before the picture: taking it takes time, and the gun goes on firing)
await shot('firing');
check(Math.abs(a.shots - W.rate) <= 2, `the left button held for a second: ${a.shots} shots (${W.rate} a second), one press`);
check((await G(() => window.__game.combat)).shots > 0, 'shots are in the air');
check((await G(() => window.__game.fx)).drawn >= 2, 'and drawn: the bolt, its glow, its trail');
await page.mouse.up(); await sleep(600);
const b = await tally(); await sleep(400);
check((await tally()).shots === b.shots, 'let go: it stops');
check((await G(() => window.__game.fx)).drawn === 0, 'and nothing of the shots is left in the picture a second after');
// every shot is felt: he is shoved back from where he fires, and the picture jolts and comes back
{
  const back = (p0.x - p1.x) * Math.sin(p1.yaw) + (p0.z - p1.z) * Math.cos(p1.yaw), want = (a.shots * W.recoil) / CONFIG.player.pushStop;
  check(back > want * 0.5 && back < want * 1.3, `a second of fire pushed him back ${back.toFixed(2)} m (about ${want.toFixed(2)})`);
  check(Math.hypot(c1.kx, c1.kz) > 0.002 && Math.hypot(c1.kx, c1.kz) <= CONFIG.camera.kickMost + 1e-6, `the picture is jolted while he fires (${Math.hypot(c1.kx, c1.kz).toFixed(3)} m)`);
  const p2 = await G(() => window.__game.player), c2 = await G(() => window.__game.cam);
  check(Math.hypot(c2.kx, c2.kz) < 0.002, 'and back in its place a second after');
  check(p2.push[0] === 0 && p2.push[1] === 0 && p2.speed === 0, 'he stands again');
}
check((await sounds()).includes('shot'), 'a shot has its sound');

// ---- shots leave the pistol's mouth: the rules' point (CONFIG.weapon.muzzle / side / height) is where the model's
// pistol ends while he holds it out, and the flash and each shot are drawn from the mouth as drawn
{
  const off = () => G(() => { const g = window.__game, p = g.player, m = g.muzzle, f = g.fx.flashAt, h = g.heightAt(p.x, p.z), s = Math.sin(p.yaw), c = Math.cos(p.yaw);
    const rel = (v) => v && [(v[0] - p.x) * s + (v[2] - p.z) * c, (v[0] - p.x) * c - (v[2] - p.z) * s, v[1] - h];
    return { mouth: rel(m), flash: rel(f) }; });
  const m = (await off()).mouth;
  if (m) {
    check(Math.abs(m[0] - W.muzzle) < 0.04 && Math.abs(m[1] - W.side) < 0.04 && Math.abs(m[2] - W.height) < 0.04, `the pistol's mouth on his model (${m.map((v) => v.toFixed(2)).join(' / ')} m ahead / left / up) is where shots leave by the rules (${W.muzzle} / ${W.side} / ${W.height})`);
    {
      await page.mouse.down(); await sleep(160); const o = await off(); await page.mouse.up(); await sleep(500);
      const d = Math.hypot(o.flash[0] - o.mouth[0], o.flash[1] - o.mouth[1], o.flash[2] - o.mouth[2]);
      check(d < 0.2, `the flash is at the pistol's mouth (${d.toFixed(2)} m off, the kick between them)`);
    }
  }
}

// ---- stop-motion: the shots (flash, bolt, trail, sparks) are moved only so many times a second and held between
// (a shot leaving is posed at once, so a little more often while he fires); T makes them smooth again
{ const count = () => G(async () => { const g = window.__game, d = g.debug; d.film(true); await d.tick(0); const a = g.fx.posed; for (let i = 0; i < 30; i++) await d.tick(1 / 30); d.film(false); return g.fx.posed - a; });
  const F = W.fx.stop;
  const idle = await count(); check(Math.abs(idle - F.fps) <= 1, `stop-motion: the shots' pictures were posed ${idle} times in a second (${F.fps} asked)`);
  await page.mouse.down(); await sleep(100); const firing = await count(); await shot('firing in stop-motion');
  check(firing >= F.fps - 1 && firing <= F.fps + W.rate + 1, `while he fires: ${firing} times (each shot posed as it leaves)`);
  await page.keyboard.press('KeyT'); await page.waitForFunction(() => window.__game.stopMotion === false); const smooth = await count();
  check(smooth === 30, `T: smooth again (${smooth} of 30 frames)`);
  await page.keyboard.press('KeyT'); await page.waitForFunction(() => window.__game.stopMotion === true); await page.mouse.up(); await sleep(700); }

// ---- stop-motion's end. a shot kills what is in the way: an enemy put where he aims
{
  const p = await G(() => window.__game.player), d = 7, x = p.x + Math.sin(p.yaw) * d, z = p.z + Math.cos(p.yaw) * d;
  await G(([x, z]) => window.__game.debug.enemy(x, z), [x, z]);
  await page.mouse.down(); await sleep(250);
  await shot('enemy-hit');
  await sleep(900); await page.mouse.up();
  const t = await tally();
  check(t.kills === 1 && t.hits >= N.hp / W.damage, `the enemy in the line of fire is killed (${t.hits} hits, ${t.kills} kill)`);
  await sleep(N.fall * 1000 + 300); // (the body lies for N.fall, then is gone)
  check((await G(() => window.__game.enemies)).length === 0, 'and gone once it has fallen');
  check((await sounds()).includes('kill') && (await sounds()).includes('hit'), 'a hit and a kill have their sounds');
}

// ---- the melee swing: on a press, with nobody near too
{
  const t0 = await tally();
  const p0 = await G(() => window.__game.player);
  await page.mouse.click(900, 300, { button: 'right' }); await sleep(60);
  check((await G(() => window.__game.combat)).swing >= 0, 'the right button: a swing, with nobody near');
  { const fx = await G(() => window.__game.fx); check(fx.dust >= 0 && Math.hypot(fx.dustAt[0] - p0.x, fx.dustAt[2] - p0.z) < 0.5, `dust where he launches from (picture ${fx.dust})`); }
  await page.waitForFunction(() => window.__game.fx.rush >= 0, null, { timeout: 2000 }).then(() => check(true, 'the wind\'s lines along his way show'), () => check(false, 'the wind\'s lines along his way show'));
  await page.waitForFunction(() => window.__game.fx.slash >= 1, null, { timeout: 2000 }).catch(() => {});
  { const fx = await G(() => window.__game.fx), p = await G(() => window.__game.player);
    check(fx.sweep && fx.slash >= 1, `the cut's crescent of wind shows (picture ${fx.slash})`);
    check(Math.hypot(fx.slashAt[0] - p.x, fx.slashAt[2] - p.z) < M.fx.ahead + 0.3, 'in front of him, where he cut'); }
  await shot('swing');
  await sleep(M.time * 1000 + 6000 * M.fx.every + 250);
  { const p = await G(() => window.__game.player), gone = (p.x - p0.x) * Math.sin(p0.yaw) + (p.z - p0.z) * Math.cos(p0.yaw);
    check(Math.abs(gone - M.lunge.dist) < 0.1, `the cut launched him ${gone.toFixed(2)} m forward (a mini dash of ${M.lunge.dist})`);
    check((await G(() => window.__game.fx)).slash === -1, 'the crescent is gone after the swing'); }
  const t1 = await tally();
  check(t1.swings === t0.swings + 1 && t1.hits === t0.hits, 'it swung and struck nothing');
  check((await G(() => window.__game.combat)).swing < 0, 'and ended');
  check((await sounds()).includes('swing'), 'the swing has its sound');
  // two in front and one behind: the two are struck
  const p = await G(() => window.__game.player), f = [Math.sin(p.yaw), Math.cos(p.yaw)], s = [Math.cos(p.yaw), -Math.sin(p.yaw)];
  await G(([p, f, s, L]) => { const g = window.__game.debug; const d = 1.5 + L; g.enemy(p.x + f[0] * d + s[0] * 0.6, p.z + f[1] * d + s[1] * 0.6, 99); g.enemy(p.x + f[0] * d - s[0] * 0.6, p.z + f[1] * d - s[1] * 0.6, 99); g.enemy(p.x - f[0] * 1.6, p.z - f[1] * 1.6, 99); }, [p, f, s, M.lunge.dist]); // (ahead of where the cut lands him)
  await page.keyboard.press('Space'); await sleep(M.time * 1000 + 250);
  const L = await G(() => window.__game.enemies);
  check(L.filter((e) => e.hp === 99 - M.damage).length === 2 && L.filter((e) => e.hp === 99).length === 1, `Space: the two in front are struck, the one behind is not (${L.map((e) => e.hp).join(', ')})`);
  check((await sounds()).includes('strike'), 'a blow that lands has its sound');
  await G(() => window.__game.debug.clear());
}

// ---- the controller: R2 held fires where the right stick aims, R1 swings
{
  await rightTo(-1, 0); await sleep(400);
  const want = (() => { const a = (CONFIG.camera.yaw * Math.PI) / 180; return Math.atan2(-Math.cos(a), Math.sin(a)); })(); // (left on the picture)
  const t0 = await tally();
  await hold(R2, true); await sleep(1000);
  const p = await G(() => window.__game.player), t1 = await tally();
  check(Math.abs(t1.shots - t0.shots - W.rate) <= 2, `R2 held for a second: ${t1.shots - t0.shots} shots`);
  check(turn(p.yaw, want) < 0.06, 'fired where the right stick aims (left on the picture)');
  // backing away from where he aims, firing: the legs walk backwards under the chest
  await leftTo(1, 0); await sleep(700);
  const q = await G(() => window.__game.player);
  await shot('backing-away-firing');
  check(q.back === true && q.speed > 3, 'going right while aiming left: he walks backwards');
  check(turn(q.yaw, q.legYaw) <= (CONFIG.player.twist * Math.PI) / 180 + 1e-6, `the legs stay under the chest (${((turn(q.yaw, q.legYaw) * 180) / Math.PI).toFixed(0)} degrees off)`);
  // sideways: the legs turn, but only so far
  await leftTo(0, -1); await sleep(600);
  const s = await G(() => window.__game.player);
  await shot('strafing-firing');
  check(turn(s.yaw, want) < 0.06, 'going up the picture: still aiming left');
  check(turn(s.yaw, s.legYaw) > 0.3 && turn(s.yaw, s.legYaw) <= (CONFIG.player.twist * Math.PI) / 180 + 1e-6, `sideways: the legs are turned, within the limit (${((turn(s.yaw, s.legYaw) * 180) / Math.PI).toFixed(0)} degrees)`);
  await leftTo(0, 0); await hold(R2, false); await sleep(300);
  const t2 = await tally();
  await press(R1); await sleep(120);
  check((await tally()).swings === t2.swings + 1, 'R1: a swing');
  await sleep(M.time * 1000 + 250);
  await rightTo(0, 0);
}

check((await G(() => window.__game.programs)) === programs, `no shader made during play (a hitch): ${programs} -> ${await G(() => window.__game.programs)}`);

await browser.close();
server.close();
if (errors.length) { console.log('FAIL\n' + errors.join('\n')); process.exit(1); }
console.log('PASS');
