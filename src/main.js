// Boot and main loop: the renderer, the map, the player (moved with one hand, aimed with the other: a
// twin stick game), his gun and his melee swing, the stand-in enemies that come at him, the 45-degree
// camera that stands still over the whole map, and the game flow (loading -> ready -> playing <-> paused).
// This is the FIRST PROTOTYPE (docs/concept.md): movement, aim and the two attacks, to be felt and
// tuned. No health, no waves, no hub yet. Rules live in src/game/ (pure, tested); this file only glues them to the keyboard,
// the mouse, the controller and the picture.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { createRetroPass } from './render/retro.js';
import { createLooksPass } from './render/looks.js';
import { installPs1, setPs1, setPs1Resolution } from './render/ps1.js';
import { installStaticMatrices } from './render/staticMatrices.js';
import { loadModels, model } from './render/models.js';
import { CONFIG } from './config.js';
import { lettersReady } from './core/pixelfont.js';
import { createFlow } from './game/flow.js';
import { createCamera, cameraPose, screenAxes, followCamera, frameMap, kickCamera, settleCamera } from './game/camera.js';
import { createPlayer, movePlayer, pushPlayer, onFloor, yawAlong, yawTo } from './game/player.js';
import { createCombat, stepCombat } from './game/combat.js';
import { createEnemies, stepEnemies } from './game/enemies.js';
import { createRng } from './core/rng.js';
import { createGround, keepOff } from './game/ground.js';
import { Input } from './input/input.js';
import { pixelCursors } from './ui/cursor.js';
import { fullscreenOnFirstClick } from './ui/fullscreen.js';
import { Sfx } from './audio/sfx.js';
import { buildArena } from './world/arena.js';
import { buildPlayer } from './world/playerView.js';
import { buildRoblin } from './world/roblinView.js';
import { buildShotFx } from './fx/shotFx.js';
import { buildFight } from './world/fightView.js';
import { loadRoblinSprites, buildRoblinSprites } from './world/roblinSprites.js';
import { ROBLIN_SPRITES } from './world/roblinSprites.data.js';
import { createStorm, stepStorm, gustOf, callStorm } from './game/storm.js';
import { buildStorm } from './world/stormView.js';

installPs1(); // patch mesh shaders for the PS1 filter (off: CONFIG.render.ps1), before any material compiles
installStaticMatrices(); // objects that don't move aren't recomputed every frame

const DEBUG = location.hash === '#' + CONFIG.debug.allowHash;
const R = CONFIG.render, CAM = CONFIG.camera, P = CONFIG.player, A = CONFIG.arena, W = CONFIG.weapon, M = CONFIG.melee, N = CONFIG.enemies, S = CONFIG.storm;

// the game's own mouse cursor, everywhere on the page: an arrow, and a hand over what can be worked
const CURSOR = pixelCursors(CONFIG.cursor);
document.documentElement.style.setProperty('--cursor', CURSOR.arrow);
document.documentElement.style.setProperty('--cursor-hand', CURSOR.hand);

// ------------------------------------------------------------------ renderer
const canvas = document.getElementById('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, R.maxPixelRatio));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = R.exposure;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
const ps1 = R.ps1.on;
const fogColor = ps1 ? R.ps1.fogColor : R.fogColor;
scene.background = new THREE.Color(fogColor);
scene.fog = new THREE.FogExp2(fogColor, R.fogDensity * (ps1 ? R.ps1.fogScale : 1));
const camera = new THREE.PerspectiveCamera(R.fov, 1, R.near, R.far);
scene.add(camera);
// (every light is made here, at boot: a light added later recompiles every shader - a hitch. A light
// that is not wanted yet is made now and dimmed to 0)
const hemi = new THREE.HemisphereLight(R.hemiSky, R.hemiGround, R.hemiIntensity);
scene.add(hemi);
const sun = new THREE.DirectionalLight(R.sun.color, R.sun.intensity);
sun.position.set(...R.sun.from);
scene.add(sun);
const fill = new THREE.DirectionalLight(R.fill.color, R.fill.intensity); // (casts no shadows)
fill.position.set(...R.fill.from);
scene.add(fill);
scene.add(sun.target, fill.target); // (they follow the camera: placeCamera())
// (a camera that stands still shows the whole map: the shadows cover all of it, rocks and all)
const SH = CAM.still ? { ...R.shadows, area: Math.hypot(A.size[0], A.size[1]) / 2 + CAM.around + 3 } : R.shadows;
if (SH.on) {
  // soft-edged shadows (SH.soft), on from boot (turning them on later recompiles every shader)
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = SH.soft ? THREE.PCFShadowMap : THREE.BasicShadowMap;
  sun.shadow.radius = SH.soft ? SH.radius : 1;
  sun.castShadow = true;
  sun.shadow.mapSize.set(SH.size, SH.size);
  Object.assign(sun.shadow.camera, { left: -SH.area, right: SH.area, top: SH.area, bottom: -SH.area, near: 1, far: 80 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = SH.bias; sun.shadow.normalBias = SH.normalBias;
}
// every solid thing casts a shadow and takes them; the floor ('ground') only takes them. Run now and
// then: things come and go
function castShadows(root) {
  if (!SH.on) return;
  root.traverse((o) => {
    if (!o.isMesh || o.userData.shadowSet) return;
    o.userData.shadowSet = true;
    const m = o.material, solid = m && !Array.isArray(m) && !m.transparent && (m.isMeshLambertMaterial || m.isMeshStandardMaterial || m.isMeshPhongMaterial);
    if (o.name === 'ground') o.receiveShadow = true;
    else if (solid) { o.castShadow = true; o.receiveShadow = true; }
  });
}

// (the picture is drawn into the composer's buffer: its smooth edges - R.samples - are asked for there, not on the canvas)
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(window.innerWidth, window.innerHeight, { type: THREE.HalfFloatType, samples: ps1 ? 0 : R.samples }));
composer.addPass(new RenderPass(scene, camera));
// the glow round what is brighter than white, before the colours are squeezed onto the screen
if (R.bloom.on && !ps1) composer.addPass(new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), R.bloom.strength, R.bloom.radius, R.bloom.threshold));
composer.addPass(new OutputPass());
// the LOOK over the picture: Scorched (the designer's pick), and the tryout of ten mixes of it (V) - one pass and
// one shader for all, so going to the next never makes a shader
const looks = createLooksPass(R.looks);
composer.addPass(looks);
// (the mix's number and name in the corner, so the designer can say which: gone with the rest of the UI on U)
function showLook() { const n = looks.look(), el = document.getElementById('lookName'); el.textContent = n > 0 ? n + ' ' + R.looks.names[0] + ' + ' + R.looks.names[n] : n === 0 ? R.looks.names[0] + ' alone' : ''; }
// the PS1 screen filter of the earlier games, on the final image (off: CONFIG.render.ps1)
const retro = createRetroPass();
retro.enabled = ps1;
composer.addPass(retro);
setPs1(ps1);

// ------------------------------------------------------------------ systems
const sfx = new Sfx();
const input = new Input(canvas);
const flow = createFlow('loading');
const axes = screenAxes(CAM);
const ground = createGround(A); // (how high the ground is, and what stands on it: the same every run)
let player = createPlayer(P);
// the camera: standing still over the whole map (set for the window's shape in resize()), or following him
const newCamera = () => (CAM.still ? frameMap(CAM, A.size, R.fov, camera.aspect) : createCamera(CAM, [player.x, player.z]));
let cam = newCamera();
let combat = createCombat(), enemies = createEnemies(N), rng = createRng(N.seed);
// the sandstorms: when one blows and how strongly (its own dice: the weather must not change who comes when)
let stormRng = createRng(S.seed), storm = createStorm(S, stormRng);
const tally = { shots: 0, swings: 0, hits: 0, kills: 0 }; // (the tests: what has happened since Play)
// the aim: the yaw the player should face (null: where it goes), and what gave it last - the mouse
// (it faces the point under the cursor) or the right stick (it faces along the stick, and keeps
// facing there when the stick is let go)
const aim = { by: null, yaw: null };
let shotFx = null; // (the gun's shot as drawn: src/fx/shotFx.js)
let arena = null, playerView = null, fight = null, stormView = null; // built in boot()
// A TRYOUT (CONFIG.player.sprites): Roblin as 2D pictures rendered from his model. Both are there from boot; the
// one not wanted is not seen (the pictures shrunk to nothing; the model drawn into nothing - it still throws his shadow)
let spriteView = null, rigMats = [];
function showSprites(on) {
  if (!spriteView) return;
  spriteView.show(on);
  for (const m of rigMats) { m.colorWrite = !on; m.depthWrite = !on; }
}
// where the pistol's mouth is DRAWN now (shots and their flash start there): on his model; with his pictures on, the
// model's mouth turned round him to the facing the upper body's picture shows (one of CONFIG.player.sprites.dirs)
const mouth = new THREE.Vector3();
function mouthNow() {
  if (!playerView?.muzzle) return null; // (the stand-in of blocks: where the rules have it)
  playerView.muzzle(mouth);
  if (spriteView?.state.on) {
    const a = (spriteView.state.dirU * Math.PI * 2) / P.sprites.dirs - player.yaw, s = Math.sin(a), c = Math.cos(a), dx = mouth.x - player.x, dz = mouth.z - player.z;
    mouth.x = player.x + dx * c + dz * s; mouth.z = player.z - dx * s + dz * c;
  }
  return mouth;
}
const played = []; // (the tests: the sounds played)
sfx.onPlay = (name) => { if (DEBUG) played.push(name); };

// ------------------------------------------------------------------ menus (PLACEHOLDERS: the designer designs them)
const $ = (id) => document.getElementById(id);
$('title').textContent = CONFIG.title;
for (const el of document.querySelectorAll('.version')) el.textContent = 'V' + CONFIG.meta.version;
for (const b of document.querySelectorAll('.mbtn')) b.addEventListener('pointerenter', () => sfx.play('hover'));
const click = (id, fn) => $(id).addEventListener('click', () => { sfx.unlock(); sfx.play('ui'); fn(); });
const play = () => { newRun(); flow.go('playing'); sfx.startMusic(); };
click('btnPlay', play);
click('btnResume', () => flow.go('playing'));
click('btnQuit', () => flow.go('ready'));
// The whole screen from the first click (the designer, 2026-12-02). Leaving it in the middle of a fight
// pauses: where the browser keeps Escape for itself, that press never reaches the game. (The tests keep
// their window, except the one that asks: ?fullscreen)
const screenState = CONFIG.screen.full && (!DEBUG || location.search.includes('fullscreen'))
  ? fullscreenOnFirstClick({ keepEscape: CONFIG.screen.keepEscape, onLeave: () => { input.pressed.delete('Escape'); if (flow.state === 'playing') { flow.go('paused'); sfx.play('pause'); } } })
  : null;
flow.onChange((to) => {
  $('start').hidden = to !== 'ready';
  $('pause').hidden = to !== 'paused';
  $('hud').hidden = !(to === 'playing' || to === 'paused');
});
function newRun() {
  player = createPlayer(P); cam = newCamera(); aim.by = null; aim.yaw = null;
  combat = createCombat(); enemies = createEnemies(N); rng = createRng(N.seed);
  tally.shots = tally.swings = tally.hits = tally.kills = 0;
  stormRng = createRng(S.seed); storm = createStorm(S, stormRng);
}

// ------------------------------------------------------------------ the frame
function placeCamera() {
  const pose = cameraPose(cam, CAM);
  camera.position.set(...pose.eye);
  camera.lookAt(...pose.target);
  camera.updateMatrixWorld();
  // the sun and its shadows go with what the camera looks at (the shadows cover CONFIG.render.shadows.area
  // round it), moved by whole texels of the shadow map so the shadows' edges do not crawl
  const step = (2 * SH.area) / SH.size, x = CAM.still ? 0 : Math.round(cam.x / step) * step, z = CAM.still ? 0 : Math.round(cam.z / step) * step;
  sun.position.set(R.sun.from[0] + x, R.sun.from[1], R.sun.from[2] + z);
  sun.target.position.set(x, 0, z);
  fill.position.set(R.fill.from[0] + x, R.fill.from[1], R.fill.from[2] + z);
  fill.target.position.set(x, 0, z);
}
// the point on the floor under the cursor: [x, z], or null (the cursor off the picture, or over the sky)
const ray = new THREE.Raycaster(), floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3();
function cursorOnFloor() {
  if (!input.cursor.inside) return null;
  ray.setFromCamera({ x: input.cursor.x, y: input.cursor.y }, camera);
  // (the ground is uneven: found on the flat first, then at the height the ground has there, twice)
  floorPlane.constant = 0;
  for (let i = 0; i < 3; i++) { if (!ray.ray.intersectPlane(floorPlane, hit)) return null; floorPlane.constant = -ground.heightAt(hit.x, hit.z); }
  return [hit.x, hit.z];
}
// where the player should face this frame: the right stick wins while it is pushed, the mouse takes
// over as soon as it moves
function readAim() {
  const s = input.aimStick(CONFIG.pad.aimDead);
  if (s) { aim.by = 'pad'; aim.yaw = yawAlong(...onFloor(s[0], s[1], axes)); }
  else if (input.cursor.moved) aim.by = 'mouse';
  if (aim.by === 'mouse') { const at = cursorOnFloor(); if (at) aim.yaw = yawTo(player, at[0], at[1]) ?? aim.yaw; }
  return aim.yaw;
}
function update(dt) {
  input.poll(); // (the controller)
  if (input.was('toggleUi')) document.body.classList.toggle('noUi');
  if (input.was('stopMotion') && playerView?.stopMotion) { playerView.stopMotion(!playerView.stopMotion()); sfx.play('ui'); }
  if (input.was('look')) { looks.step(input.is('lookBack') ? -1 : 1); showLook(); sfx.play('ui'); }
  if (input.was('sprites') && spriteView) { showSprites(!spriteView.state.on); sfx.play('ui'); }
  if (flow.state === 'playing') {
    if (input.was('pause')) { flow.go('paused'); sfx.play('pause'); }
    const [x, y] = input.stick(CONFIG.pad.dead);
    if (movePlayer(player, x, y, readAim(), dt, P, A, axes)) sfx.play('step'); // (a footstep as a foot lands)
    keepOff(player, P.radius, ground.solids); // (the larger rocks and the great rib cages are in his way)
    if (hold.enemies) enemies.next = 1; // (the tests: none come, and those there stand - but the dead still fall)
    stepEnemies(enemies, player, dt, hold.enemies ? STILL : N, A, rng, ground.solids);
    // the two attacks: the gun while its button is held, the swing on its button's press
    for (const e of stepCombat(combat, player, enemies.list, input.is('fire'), input.was('melee'), dt, W, M, N, ground.solids)) {
      shotFx.on(e);
      if (e.what === 'shot') {
        tally.shots++; sfx.play('shot');
        // every shot is felt: he is shoved back along the floor, and the picture jolts the same way
        const bx = -Math.sin(e.yaw), bz = -Math.cos(e.yaw);
        pushPlayer(player, bx, bz, W.recoil); kickCamera(cam, bx, bz, CAM.kick, CAM);
      }
      else if (e.what === 'swing') { tally.swings++; sfx.play('swing'); }
      else if (e.what === 'strike') { if (e.n) sfx.play('strike'); }
      else if (e.what === 'hit') { tally.hits++; if (e.by === 'shot') sfx.play('hit'); }
      else if (e.what === 'kill') { tally.hits++; tally.kills++; sfx.play('kill'); }
    }
    if (!hold.storm) stepStorm(storm, dt, S, stormRng); // (it only blows: no rule of the fight changes)
    if (!CAM.still) followCamera(cam, [player.x, player.z], CAM, dt);
    settleCamera(cam, CAM, dt);
  } else if (flow.state === 'paused' && input.was('pause')) flow.go('playing');
  else if (flow.state === 'ready' && input.was('padPlay')) { sfx.unlock(); sfx.play('ui'); play(); }
  const vdt = flow.state === 'playing' ? dt : 0;
  playerView?.update(player, combat, vdt, ground.heightAt(player.x, player.z));
  spriteView?.update(player, combat, vdt, ground.heightAt(player.x, player.z));
  fight?.update(enemies, combat, player, vdt);
  const stopOn = playerView?.stopMotion?.() ?? true; // (the shots and the sand are in stop-motion with him: the same switch)
  shotFx?.update(combat, vdt, mouthNow(), camera, W.fx.stop.on && stopOn);
  // the storm: its sand over the picture, the sun dimmed by it, the wind heard (not in the menus)
  const gust = gustOf(storm.t, S);
  stormView?.update(storm, cam.x, cam.z, gust, S.stop.on && stopOn);
  sun.intensity = R.sun.intensity * (1 - S.dim * storm.k);
  sfx.wind(flow.state === 'playing' ? storm.k * gust * S.sound : 0);
  placeCamera();
  input.endFrame();
}

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  composer.setSize(w, h);
  setPs1Resolution(w, h, renderer.getPixelRatio());
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  stormView?.setSize(w, h);
  if (CAM.still) cam = newCamera(); // (the whole map in the picture, for this window's shape)
  placeCamera();
}
window.addEventListener('resize', resize);
resize();

let last = performance.now();
// (the tests' film clock, only with #debug: while on, each frame moves the game on by what tick() asks
// and nothing else - frames on exact game time, however slow the pictures are taken)
const film = { on: false, dt: 0, t: 0, drawn: null };
const hold = { enemies: false, storm: false }, STILL = { ...N, speed: 0 }; // (the tests: no more enemies come, and those there stand still)
function frame(now) {
  requestAnimationFrame(frame);
  // seconds since the last frame, clamped: a background tab must not cause a huge jump
  let dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (film.on) { dt = film.dt; film.dt = 0; film.t += dt; }
  update(dt);
  castShadows(scene);
  retro.uniforms.time.value = now / 1000;
  looks.uniforms.time.value = film.on ? film.t : now / 1000; // (the tests' film clock: the looks' grain on exact game time)
  composer.render();
  if (film.drawn) { const d = film.drawn; film.drawn = null; d(); }
  if (DEBUG && window.__game && window.__game.drawn.length < 20) window.__game.drawn.push(flow.state); // (the tests: what the first frames showed)
}

// ------------------------------------------------------------------ boot
async function boot() {
  // (a frame drawn between steps, so the loading bar moves)
  const step = async (k) => { $('ldFill').style.width = Math.round(k * 100) + '%'; await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0))); };
  await step(0.1);
  await Promise.all([loadModels(), lettersReady()]);
  await step(0.4);
  arena = buildArena(A, ground, R.sun.from);
  scene.add(arena.group);
  // (Roblin's model; the stand-in of blocks only if it did not load)
  playerView = model('roblin') ? buildRoblin(model('roblin'), P, W, M) : buildPlayer(P.coat, M, W);
  scene.add(playerView.group);
  // (the tryout: his pictures, if they loaded and the graphics card takes sheets that big)
  const pics = model('roblin') ? await loadRoblinSprites(ROBLIN_SPRITES, P.sprites) : null;
  if (pics && Object.values(ROBLIN_SPRITES.sheets).every((s) => Math.max(s.w, s.h) <= renderer.capabilities.maxTextureSize)) {
    for (const t of Object.values(pics)) renderer.initTexture(t); // (onto the graphics card now, not when first shown)
    spriteView = buildRoblinSprites(ROBLIN_SPRITES, pics, P, W, M, CAM);
    scene.add(spriteView.group);
    playerView.group.traverse((o) => { if (o.isMesh) rigMats.push(o.material); });
    spriteView.update(player, combat, 0, ground.heightAt(player.x, player.z));
    showSprites(P.sprites.on);
  }
  fight = buildFight(N, W, M, ground.heightAt); // (the enemies, the shots, the swing: all made now)
  scene.add(fight.group);
  shotFx = buildShotFx(W, ground.heightAt); // (the gun's shot: its flash, bolt, trail and where it lands - all made now)
  renderer.initTexture(shotFx.sheet);
  scene.add(shotFx.mesh);
  stormView = buildStorm(S); // (the sandstorm's haze and grains: there from the start, see-through in the calm)
  stormView.setSize(window.innerWidth, window.innerHeight);
  scene.add(stormView.group);
  playerView.update(player, combat, 0, ground.heightAt(player.x, player.z));
  fight.update(enemies, combat, player, 0);
  shotFx.update(combat, 0, null, camera);
  placeCamera();
  await step(0.7);
  // everything that first shows in play is compiled now, behind the loading screen (no hitch the
  // first time it appears) - for where the world is really drawn: the composer's buffer, not the screen
  castShadows(scene);
  renderer.setRenderTarget(composer.readBuffer);
  try { await (renderer.compileAsync ? renderer.compileAsync(scene, camera) : renderer.compile(scene, camera)); } catch { /* they compile on first draw instead */ }
  composer.render(); // (and drawn once: some programs are only finished on first use)
  renderer.setRenderTarget(null);
  await step(0.9);
  flow.go('ready');
  // Only now the first frames, and a couple of them under the cover before it lifts: nothing half
  // built must show for a frame as the cover goes (a bug on Enabled 072)
  requestAnimationFrame(frame);
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  await step(1);
  if (DEBUG) window.__game.lifted = [...window.__game.drawn];
  $('loading').classList.add('done');
  setTimeout(() => { $('loading').hidden = true; }, 400);
  if (DEBUG) window.__game.ready = true;
}

// Debug hooks for the browser tests (tools/smoke*.mjs), only with #debug.
if (DEBUG) {
  const toPage = (v) => { const r = canvas.getBoundingClientRect(); return [r.left + ((v.x + 1) / 2) * r.width, r.top + ((1 - v.y) / 2) * r.height]; };
  window.__game = {
    ready: false,
    drawn: [], lifted: null, // (the state each of the first frames was drawn in; those drawn when the loading cover went)
    get state() { return flow.state; },
    get player() { return { ...player }; },
    get aim() { return { ...aim }; },
    get combat() { return { shots: combat.shots.length, swing: combat.swing, wait: combat.wait }; },
    get enemies() { return enemies.list.map((e) => ({ ...e })); },
    get tally() { return { ...tally }; },
    get fx() { return { ...fight.state, ...shotFx.state }; },
    get cam() { return { ...cam }; },
    get muzzle() { const v = mouthNow(); return v ? [v.x, v.y, v.z] : null; }, // (the pistol's mouth as drawn)
    get stopMotion() { return playerView.stopMotion?.() ?? null; }, get poses() { return playerView.poses ?? null; },
    get sprites() { return spriteView ? { ...spriteView.state } : null; },
    get storm() { return { ...storm, drawnAt: stormView.time }; },
    get sounds() { return played.slice(); },
    get look() { return looks.look(); },
    get screen() { return screenState ? { ...screenState } : null; },
    camera, renderer, THREE, composer, // (the flicker test reads the scene's faces with these: tools/lib/find-fights.mjs)
    scene,
    // how many shader programs the renderer has made (play must not add any: no hitch)
    get programs() { return renderer.info.programs?.length ?? -1; },
    // a point on the floor, in page pixels
    groundOnPage(x, z) { return toPage(new THREE.Vector3(x, ground.heightAt(x, z), z).project(camera)); },
    get land() { return { solids: ground.solids.map((s) => ({ ...s })), craters: ground.craters.map((c) => ({ ...c })), drawn: arena.count }; },
    heightAt: (x, z) => ground.heightAt(x, z),
    pointOnPage(x, y, z) { return toPage(new THREE.Vector3(x, y, z).project(camera)); },
    debug: {
      // the camera looking at (x, z) from d m, at once (the flicker test's views)
      view(x, z, d = cam.d) { cam.x = x; cam.z = z; cam.d = d; placeCamera(); },
      // the film clock: on/off; tick(dt): the game moved on by dt s and drawn (a promise)
      film(on) { film.on = on; },
      tick(dt) { film.dt = dt; return new Promise((r) => { film.drawn = r; }); },
      put(x, z) { player.x = x; player.z = z; if (!CAM.still) { cam.x = x; cam.z = z; } },
      // the enemies: none come and none move (hold), all gone (clear), one put at (x, z) with hp
      hold(on) { hold.enemies = on; },
      look(n) { looks.setLook(n); showLook(); }, // (the tryout: one of the looks - 0 Scorched alone, -1 nothing at all)
      sprites(on) { showSprites(on); }, // (the tryout: his pictures or his model)
      // the weather: a storm begins now (true) or dies down now (false); stormHold: the weather's clock stands
      storm(on) { callStorm(storm, on); },
      stormHold(on) { hold.storm = on; },
      clear() { enemies.list.length = 0; },
      enemy(x, z, hp = N.hp) { const e = { id: enemies.id++, x, z, yaw: 0, hp, flash: 0, vx: 0, vz: 0, dead: -1, phase: 0 }; enemies.list.push(e); return e.id; },
    },
  };
}

showLook();
boot();
