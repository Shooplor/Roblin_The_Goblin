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
import { newProfile, readProfile, addXp, buySkill, modsOf } from './game/progress.js';
import { createCamera, cameraPose, screenAxes, followCamera, frameMap, kickCamera, settleCamera } from './game/camera.js';
import { createPlayer, movePlayer, pushPlayer, keepInArena, onFloor, yawAlong, yawTo } from './game/player.js';
import { createCombat, stepCombat } from './game/combat.js';
import { createEnemies, stepEnemies } from './game/enemies.js';
import { createRng } from './core/rng.js';
import { createGround, keepOff } from './game/ground.js';
import { Input } from './input/input.js';
import { pixelCursors } from './ui/cursor.js';
import { Splash } from './ui/splash.js';
import { Hub } from './ui/hub.js';
import { Menus, loadSettings } from './ui/settings.js';
import { BlocksWipe } from './ui/blocksWipe.js';
import { installBackButton } from './ui/backButton.js';
import { fullscreenOnFirstClick } from './ui/fullscreen.js';
import { Sfx } from './audio/sfx.js';
import { buildArena } from './world/arena.js';
import { buildPlayer } from './world/playerView.js';
import { buildRoblin } from './world/roblinView.js';
import { buildHub } from './world/hubView.js';
import { buildShotFx } from './fx/shotFx.js';
import { buildSlashFx } from './fx/slashFx.js';
import { buildFight } from './world/fightView.js';
import { createStorm, stepStorm, gustOf, callStorm } from './game/storm.js';
import { buildStorm } from './world/stormView.js';

installPs1(); // patch mesh shaders for the PS1 filter (off: CONFIG.render.ps1), before any material compiles
installStaticMatrices(); // objects that don't move aren't recomputed every frame

const DEBUG = location.hash === '#' + CONFIG.debug.allowHash;
const R = CONFIG.render, CAM = CONFIG.camera, H = CONFIG.hub, P = CONFIG.player, A = CONFIG.arena, W = CONFIG.weapon, M = CONFIG.melee, N = CONFIG.enemies, S = CONFIG.storm;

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
const worldPass = new RenderPass(scene, camera); // (the map, or the hub's room: showNow())
composer.addPass(worldPass);
// the glow round what is brighter than white, before the colours are squeezed onto the screen
const bloom = R.bloom.on && !ps1 ? new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), R.bloom.strength, R.bloom.radius, R.bloom.threshold) : null;
if (bloom) composer.addPass(bloom);
composer.addPass(new OutputPass());
// the LOOK over the picture: Scorched, on film, the edges darker and their colours apart (the designer's pick)
const looks = createLooksPass(R.looks);
composer.addPass(looks);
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
let slashFx = null, slashT = -1; // (the cut's crescent of wind: src/fx/slashFx.js; slashT: s since the last swing began)
let arena = null, playerView = null, fight = null, stormView = null; // built in boot()
let hubView = null; // (the hub's room, a scene of its own: src/world/hubView.js; null if its model did not load - then the map is the hub's picture)
// where the pistol's mouth is DRAWN now (shots and their flash start there): on his model
const mouth = new THREE.Vector3();
function mouthNow() {
  if (!playerView?.muzzle) return null; // (the stand-in of blocks: where the rules have it)
  playerView.muzzle(mouth);
  return mouth;
}
const played = []; // (the tests: the sounds played)
sfx.onPlay = (name) => { if (DEBUG) played.push(name); };
const tunes = []; // (the tests: the music asked for, in order)
let battleT = 0; // (TEMPORARY, until there are waves: seconds of this fight - the battle music's stage goes by it)
sfx.onMusic = (name) => { if (DEBUG) tunes.push(name); };

// ------------------------------------------------------------------ the menus, the save slots and the hub
// (the make of Gaia's Stand's, brought over 2026-12-02 as the base the designer restyles: the splash and its
// slots - src/ui/splash.js; the pause menu and the settings - src/ui/settings.js; the hub - src/ui/hub.js;
// the screen transition - src/ui/blocksWipe.js)
const $ = (id) => document.getElementById(id);
for (const el of document.querySelectorAll('.version')) el.textContent = 'V' + CONFIG.meta.version;
for (const b of document.querySelectorAll('.mbtn, .sbtn')) b.addEventListener('pointerenter', () => sfx.play('hover'));
const click = () => { sfx.unlock(); sfx.play('ui'); };
const settings = loadSettings();
function applySettings(s) { sfx.setVolume(s.sfxVolume); sfx.setMusicVolume(s.musicVolume ?? 1); }
applySettings(settings);

// The save slots: the browser's storage on this computer (CONFIG.splash.slots of them). Each holds one
// profile - Roblin's level, XP, skill points and upgrades (src/game/progress.js). Where the page may not
// keep anything (a frame that forbids it), they live as long as the page does.
const SLOT = 'roblin-slot-', UNLOCK = 'roblin-endless-open', kept = {};
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return kept[k] ?? null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { kept[k] = v; } },
  del(k) { try { localStorage.removeItem(k); } catch { delete kept[k]; } },
};
const SLOTS = Array.from({ length: CONFIG.splash.slots }, (_, i) => i);
const readSlot = (i) => readProfile(store.get(SLOT + i));
// the slot played and its profile (written back whenever it changes); the mode of the run; what the
// upgrades bought make of the gun and the machete in it
let slot = null, profile = null, runMode = 'story', Wrun = W, Mrun = M;
let gainFrom = null; // (XP gained: the hub shows it rising from here)
function writeProfile() { if (slot == null || !profile) return; profile.at = Date.now(); store.set(SLOT + slot, JSON.stringify(profile)); }
// (Endless: open once this slot's Story is won; the key is the TEMPORARY testing switch, for all)
const endlessOpen = () => !!profile?.storyWon || store.get(UNLOCK) === '1';
// a picture of the game now for the slot's card: the middle of the view, the card's shape
function thumbNow() {
  try {
    composer.render();
    const c = document.createElement('canvas'), sw = canvas.width * 0.5, sh = (sw * 95) / 414;
    c.width = 414; c.height = 95;
    c.getContext('2d').drawImage(canvas, (canvas.width - sw) / 2, (canvas.height - sh) / 2, sw, sh, 0, 0, 414, 95);
    return c.toDataURL('image/jpeg', 0.7);
  } catch { return null; }
}

// The screen transition (CONFIG.look.wipe): into a battle and back to the hub; `swap` is done under the
// black. The tests' games swap at once (their waits are timed to it) unless window.__wipe.
const wipe = new BlocksWipe();
function wipeTo(swap, text, sub) {
  if (DEBUG && !window.__wipe) { swap(); return; }
  wipe.run(swap, text, sub); // (one at a time: a second click while it runs does nothing)
}
function updateWipe(dt) {
  if (!wipe.on) return;
  const { block } = wipe.update(dt), b = block * Math.min(window.innerWidth / 2000, window.innerHeight / 1125);
  splash.pixelate(wipe.on ? b : 0, [$('start'), $('pause'), $('hud'), hub.root, canvas]);
}

const menus = new Menus(settings, {
  onClick: click,
  onResume: () => flow.go('playing'),
  // Quit to menu: the slot keeps a picture of where he stood; the splash
  onQuit: () => { leaveRun(); slot = null; profile = null; flow.go('ready'); },
  // Return to hub: the run given up
  onAbandonRun: () => { leaveRun(); wipeTo(goHub, 'RETURNING', 'To the hub'); },
  onSettings: applySettings,
  onFullscreen: fullscreen,
});
function leaveRun() { if (!profile) return; profile.thumb = thumbNow() || profile.thumb; writeProfile(); }

const splash = new Splash({
  saves: () => SLOTS.map(readSlot),
  onClick: click, onHover: () => sfx.play('hover'), onDeny: () => sfx.play('deny'),
  // a new game in slot i (an old one in it was asked about first): a fresh profile, then the hub
  onNew: (i) => { slot = i; profile = newProfile(); writeProfile(); goHub(); },
  // a slot opened: its hub
  onLoad: (i) => { const p = readSlot(i); if (!p) { sfx.play('deny'); return; } slot = i; profile = p; goHub(); },
  // the hub's New Battle, a mode picked
  onMode: (mode) => wipeTo(() => startRun(mode), 'DEPLOYING', mode === 'endless' ? 'Endless mode' : 'Story mode'),
  onModeBack: () => { $('start').hidden = true; hub.show(profile); },
  onSettings: () => menus.settingsFromStart(),
  onDelete: (i) => { store.del(SLOT + i); if (slot === i) { slot = null; profile = null; } sfx.play('slotDelete'); },
  endlessOpen,
  // (TEMPORARY, for testing: Endless locked or unlocked at once - CONFIG.splash.unlockKey on the modes' screen)
  onUnlock: () => { if (store.get(UNLOCK) === '1') { store.del(UNLOCK); sfx.play('deny'); } else { store.set(UNLOCK, '1'); sfx.play('success'); } },
  // Leave: a page can't close its own tab - it tries, then the splash says to close it
  onAbandon: () => { try { window.close(); } catch { /* not ours to close */ } splash.show('quit'); },
  // (the world behind a popup in blocks with the page: the picture itself through the same filter)
  mosaic: (px) => { canvas.style.filter = px ? 'url(#pxl)' : ''; },
});
splash.version(CONFIG.meta.version);
installBackButton(); // (the mouse's back button: one screen back)
// no browser menu on a right click anywhere in the game (a right click deletes a save slot, and swings)
document.addEventListener('contextmenu', (e) => e.preventDefault());

const hub = new Hub({
  onClick: click, onHover: () => sfx.play('hover'), onDeny: () => sfx.play('deny'),
  onRise: () => sfx.play('rise'), onLevel: () => sfx.play('levelUp'),
  // New Battle: the two modes' windows (the splash's), Endless locked until this slot has won the Story
  onNewBattle: () => { hub.hide(); $('start').hidden = false; splash.show('mode'); },
  onBack: () => { hub.hide(); profile = null; slot = null; flow.go('ready'); },
  onBuySkill: (id) => { if (!buySkill(CONFIG, profile, id)) { sfx.play('deny'); return false; } writeProfile(); sfx.play('success'); return true; },
});
// The hub: Roblin standing in his room in the wreck, his plate and upgrades over it
function goHub() {
  newRun();
  if (hubView) { player.x = H.stand[0]; player.z = H.stand[1]; player.yaw = player.legYaw = H.face; }
  if (flow.state !== 'hub') flow.go('hub');
  $('start').hidden = true;
  hub.show(profile);
  if (gainFrom) { hub.celebrate(gainFrom); gainFrom = null; }
}
// XP for the slot's profile, shown rising in the hub. Nothing in the game gives XP yet (no death, no
// wave): for now only the TEMPORARY testing key in the hub does (CONFIG.splash.xpKey)
function giveXp(n) {
  if (!profile) return;
  gainFrom = { level: profile.level, xp: profile.xp, points: profile.points };
  addXp(CONFIG, profile, n); writeProfile();
  if (hub.on) { hub.show(profile); hub.celebrate(gainFrom); gainFrom = null; }
}
document.addEventListener('keydown', (e) => { if (e.code === CONFIG.splash.xpKey && flow.state === 'hub' && hub.on && !e.repeat) giveXp(CONFIG.splash.xpGift); });
// A new battle for the slot's profile, with what its upgrades add (both modes are the same fight for now:
// there are no waves yet)
function startRun(mode) {
  runMode = mode;
  const mods = modsOf(CONFIG, profile?.skills);
  Wrun = { ...W, damage: W.damage * (1 + (mods.gun || 0)) };
  Mrun = { ...M, damage: M.damage * (1 + (mods.melee || 0)) };
  newRun();
  if (profile) { profile.games++; writeProfile(); }
  hub.hide();
  flow.go('playing');
}
// (a controller cannot work the menus yet: X on the splash goes straight into a Story battle - the newest
// slot's, or a new one in the first slot; X in the hub starts one)
function padStart() {
  click();
  if (flow.state === 'ready') {
    const saves = SLOTS.map(readSlot), i = saves.reduce((b, s, k) => (s && (b < 0 || s.at > saves[b].at) ? k : b), -1);
    slot = i < 0 ? 0 : i; profile = saves[slot] || newProfile(); writeProfile();
    flow.go('hub');
  }
  startRun('story');
}

// The whole screen from the first click (the designer, 2026-12-02; src/ui/fullscreen.js) - if the settings'
// box says so (it does until it is turned off). Leaving it in the middle of a fight pauses: where the browser
// keeps Escape for itself, that press never reaches the game. (The tests keep their window, except the one
// that asks: ?fullscreen.) The settings' box shows whether the game is on the whole screen now, and a click
// on it asks for it or leaves it; a page in a frame that doesn't allow it just stays as it is.
const screenState = CONFIG.screen.full && settings.fullscreen && (!DEBUG || location.search.includes('fullscreen'))
  ? fullscreenOnFirstClick({ keepEscape: CONFIG.screen.keepEscape, onLeave: () => { input.pressed.delete('Escape'); if (flow.state === 'playing') { flow.go('paused'); sfx.play('pause'); } } })
  : null;
const isFull = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
function fullscreen(on) {
  if (on === isFull()) { menus.fullscreenState(on); return; }
  try {
    const el = document.documentElement, p = on ? (el.requestFullscreen || el.webkitRequestFullscreen)?.call(el, { navigationUI: 'hide' }) : (document.exitFullscreen || document.webkitExitFullscreen)?.call(document);
    if (!p?.catch) { menus.fullscreenState(isFull(), on && !isFull()); return; }
    p.catch(() => menus.fullscreenState(isFull(), on));
  } catch { menus.fullscreenState(isFull(), on); }
}
for (const e of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(e, () => menus.fullscreenState(isFull()));
window.addEventListener('pointerdown', () => sfx.unlock(), { once: true, capture: true });
menus.fullscreenState(isFull());

// What is drawn: the hub's room while the hub's screen is up (its own scene, camera, brightness and glow, and no
// sun's shimmer over it), the map otherwise. Roblin's figure goes with it - he stands in the room. Nothing is
// made here: both were drawn once behind the loading cover.
let roomOn = false;
function showNow(room = !!hubView && flow.state === 'hub' && hub.on) {
  if (room === roomOn) return;
  roomOn = room;
  worldPass.scene = room ? hubView.scene : scene; worldPass.camera = room ? hubView.camera : camera;
  (room ? hubView.scene : scene).add(playerView.group);
  renderer.toneMappingExposure = room ? H.exposure : R.exposure;
  if (bloom) Object.assign(bloom, room ? H.bloom : { strength: R.bloom.strength, radius: R.bloom.radius, threshold: R.bloom.threshold });
  looks.setOutdoors(room ? 0 : 1);
}
const viewCamera = () => (roomOn ? hubView.camera : camera);
// in the hub the picture is slid to the right, so Roblin stands clear of the column on the left (without the
// room's model: the map's picture; the room's camera slides its own - CONFIG.hub.camera.shift)
let slid = false;
function slidePicture() {
  const want = !hubView && flow.state === 'hub' && hub.on;
  if (want === slid) return;
  slid = want;
  const w = window.innerWidth, h = window.innerHeight;
  if (want) camera.setViewOffset(w, h, -w * CONFIG.look.hub.shift, 0, w, h); else camera.clearViewOffset();
}
flow.onChange((to) => {
  // (the music of where he is now: the hub's, the battle's - quieter under the pause menu - or none)
  sfx.music(CONFIG.audio.music.where[to] || null, to === 'paused' ? CONFIG.audio.music.paused : 1);
  $('start').hidden = to !== 'ready';
  if (to === 'ready') splash.show('menu');
  if (to !== 'hub') hub.hide();
  menus.showPause(to === 'paused');
  $('hud').hidden = !(to === 'playing' || to === 'paused');
});
function newRun() {
  battleT = 0; sfx.musicStage(1); // (every battle's music starts bare)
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
  if (flow.state === 'playing') {
    if (input.was('pause')) { flow.go('paused'); sfx.play('pause'); }
    const [x, y] = input.stick(CONFIG.pad.dead);
    if (movePlayer(player, x, y, readAim(), dt, P, A, axes)) sfx.play('step'); // (a footstep as a foot lands)
    keepOff(player, P.radius, ground.solids); // (the larger rocks and the great rib cages are in his way)
    if (hold.enemies) enemies.next = 1; // (the tests: none come, and those there stand - but the dead still fall)
    stepEnemies(enemies, player, dt, hold.enemies ? STILL : N, A, rng, ground.solids);
    // the two attacks: the gun while its button is held, the swing on its button's press
    for (const e of stepCombat(combat, player, enemies.list, input.is('fire'), input.was('melee'), dt, Wrun, Mrun, N, ground.solids)) {
      shotFx.on(e);
      if (e.what === 'shot') {
        tally.shots++; sfx.play('shot');
        // every shot is felt: he is shoved back along the floor, and the picture jolts the same way
        const bx = -Math.sin(e.yaw), bz = -Math.cos(e.yaw);
        pushPlayer(player, bx, bz, W.recoil); kickCamera(cam, bx, bz, CAM.kick, CAM);
      }
      else if (e.what === 'swing') { tally.swings++; sfx.play('swing'); slashT = 0; }
      else if (e.what === 'strike') { if (e.n) sfx.play('strike'); }
      else if (e.what === 'hit') { tally.hits++; if (e.by === 'shot') sfx.play('hit'); }
      else if (e.what === 'kill') { tally.hits++; tally.kills++; sfx.play('kill'); }
    }
    if (combat.swing >= 0) { keepInArena(player, P, A); keepOff(player, P.radius, ground.solids); } // (the cut launches him forward: not out of the map, not into a rock)
    if (!hold.storm) stepStorm(storm, dt, S, stormRng); // (it only blows: no rule of the fight changes)
    if (!CAM.still) followCamera(cam, [player.x, player.z], CAM, dt);
    settleCamera(cam, CAM, dt);
  } else if (flow.state === 'paused' && input.was('pause')) flow.go('playing');
  else if ((flow.state === 'ready' || (flow.state === 'hub' && hub.on)) && !wipe.on && input.was('padPlay')) padStart();
  slidePicture();
  showNow();
  const vdt = flow.state === 'playing' || flow.state === 'hub' ? dt : 0; // (in the hub he stands and breathes)
  playerView?.update(player, combat, vdt, roomOn ? hubView.floorY : ground.heightAt(player.x, player.z));
  if (roomOn) hubView.update(dt);
  fight?.update(enemies, combat, player, vdt);
  if (slashT >= 0) slashT += vdt; // (the crescent goes by the time since the swing began: it outlives the swing)
  slashFx?.set(slashT >= 0 ? slashT / M.time : -1, player.x, ground.heightAt(player.x, player.z), player.z, player.yaw);
  const stopOn = playerView?.stopMotion?.() ?? true; // (the shots and the sand are in stop-motion with him: the same switch)
  shotFx?.update(combat, vdt, mouthNow(), camera, W.fx.stop.on && stopOn);
  // the storm: its sand over the picture, the sun dimmed by it, the wind heard (not in the menus)
  const gust = gustOf(storm.t, S);
  stormView?.update(storm, cam.x, cam.z, gust, S.stop.on && stopOn);
  sun.intensity = R.sun.intensity * (1 - S.dim * storm.k);
  // (TEMPORARY: with no waves yet, the battle's music goes one stage on for every standIn seconds of the fight;
  // when there are waves: sfx.musicStage(the wave's number), and battleT goes)
  if (flow.state === 'playing') { battleT += dt; sfx.musicStage(1 + Math.floor(battleT / CONFIG.audio.music.standIn)); }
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
  hubView?.setSize(w, h);
  if (CAM.still) cam = newCamera(); // (the whole map in the picture, for this window's shape)
  if (slid) { slid = false; camera.clearViewOffset(); slidePicture(); } // (the hub's slid picture, for the new size)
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
  updateWipe(dt); // (on the real clock: the menus', not the game's)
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
  fight = buildFight(N, W, M, ground.heightAt); // (the enemies, the shots, the swing: all made now)
  scene.add(fight.group);
  shotFx = buildShotFx(W, ground.heightAt); // (the gun's shot: its flash, bolt, trail and where it lands - all made now)
  renderer.initTexture(shotFx.sheet);
  scene.add(shotFx.mesh);
  slashFx = buildSlashFx(M); // (the cut's crescent of wind: made now, shrunk to nothing until a cut)
  renderer.initTexture(slashFx.sheet);
  scene.add(slashFx.mesh);
  stormView = buildStorm(S); // (the sandstorm's haze and grains: there from the start, see-through in the calm)
  stormView.setSize(window.innerWidth, window.innerHeight);
  scene.add(stormView.group);
  if (model('hub')) { hubView = buildHub(model('hub'), H); hubView.setSize(window.innerWidth, window.innerHeight); }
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
  // the hub's room the same way, with Roblin standing in it: its lamps make shaders of their own for it and for him
  if (hubView) {
    castShadows(hubView.scene);
    showNow(true);
    playerView.update({ ...player, x: H.stand[0], z: H.stand[1] }, combat, 0, hubView.floorY);
    castShadows(hubView.scene);
    renderer.setRenderTarget(composer.readBuffer);
    try { await (renderer.compileAsync ? renderer.compileAsync(hubView.scene, hubView.camera) : renderer.compile(hubView.scene, hubView.camera)); } catch { /* on first draw instead */ }
    composer.render();
    showNow(false);
    playerView.update(player, combat, 0, ground.heightAt(player.x, player.z));
  }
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
    get fx() { return { ...fight.state, ...shotFx.state, slash: slashFx.state.frame, slashAt: slashFx.state.at, sweep: slashFx.state.frame >= 0, dust: slashFx.state.dust, dustAt: slashFx.state.dustAt, rush: slashFx.state.rush }; },
    get cam() { return { ...cam }; },
    get muzzle() { const v = mouthNow(); return v ? [v.x, v.y, v.z] : null; }, // (the pistol's mouth as drawn)
    get stopMotion() { return playerView.stopMotion?.() ?? null; }, get poses() { return playerView.poses ?? null; },
    get storm() { return { ...storm, drawnAt: stormView.time }; },
    get sounds() { return played.slice(); },
    get tunes() { return tunes.slice(); }, set battleTime(s) { battleT = s; }, get battleTime() { return battleT; }, /* (the tests jump the music's stand-in clock) */ get music() { return { want: sfx.musicWant, now: sfx.musicNow?.name ?? null, loaded: Object.entries(sfx.musicBuf || {}).filter(([n, b]) => Object.keys(b).length === Object.keys(sfx.layersOf(CONFIG.audio.music.tracks[n])).length).map(([n]) => n), level: sfx.musicLevel, stage: sfx.musicStageNow ?? 1, layers: Object.fromEntries(Object.entries(sfx.musicNow?.layers || {}).map(([k, g]) => [k, g.gain.value])), parts: sfx.musicNow?.srcs.length ?? 0, peak: sfx.musicPeak() }; },
    get look() { return looks.look(); },
    // the menus: the slot played and its profile (a copy), the run's mode and numbers, the hub and the wipe
    get slot() { return slot; }, get profile() { return profile && JSON.parse(JSON.stringify(profile)); },
    get run() { return { mode: runMode, gun: Wrun.damage, melee: Mrun.damage }; },
    get hubOn() { return hub.on; }, get wipe() { return wipe.state; }, get slidPicture() { return slid || (roomOn && hubView.slid); },
    // the hub's room: is it what is drawn, its parts and lamps by name, where its floor is under him
    get room() { return hubView && { on: roomOn, roblinIn: playerView.group.parent === hubView.scene, parts: (() => { const n = []; hubView.room.traverse((o) => { if (o.name) n.push(o.name); }); return n; })(), lamps: hubView.lamps.map((l) => ({ name: l.name, shadow: l.castShadow, intensity: l.intensity })), floorY: hubView.floorY }; },
    get hubScene() { return hubView?.scene; }, get hubCamera() { return hubView?.camera; },
    get screen() { return screenState ? { ...screenState } : null; },
    camera, renderer, THREE, composer, // (the flicker test reads the scene's faces with these: tools/lib/find-fights.mjs)
    scene,
    // how many shader programs the renderer has made (play must not add any: no hitch)
    get programs() { return renderer.info.programs?.length ?? -1; },
    // a point on the floor, in page pixels
    groundOnPage(x, z) { return toPage(new THREE.Vector3(x, ground.heightAt(x, z), z).project(camera)); },
    get land() { return { solids: ground.solids.map((s) => ({ ...s })), craters: ground.craters.map((c) => ({ ...c })), drawn: arena.count }; },
    heightAt: (x, z) => ground.heightAt(x, z),
    pointOnPage(x, y, z) { return toPage(new THREE.Vector3(x, y, z).project(viewCamera())); },
    debug: {
      // the camera looking at (x, z) from d m, at once (the flicker test's views)
      view(x, z, d = cam.d) { cam.x = x; cam.z = z; cam.d = d; placeCamera(); },
      // the film clock: on/off; tick(dt): the game moved on by dt s and drawn (a promise)
      film(on) { film.on = on; },
      tick(dt) { film.dt = dt; return new Promise((r) => { film.drawn = r; }); },
      put(x, z) { player.x = x; player.z = z; if (!CAM.still) { cam.x = x; cam.z = z; } },
      // the enemies: none come and none move (hold), all gone (clear), one put at (x, z) with hp
      hold(on) { hold.enemies = on; },
      giveXp(n) { giveXp(n); }, // (XP for the slot's profile now)
      look(n) { looks.setLook(n); }, // (the look over the picture: 0 on, -1 nothing at all - to compare)
      // the weather: a storm begins now (true) or dies down now (false); stormHold: the weather's clock stands
      storm(on) { callStorm(storm, on); },
      stormHold(on) { hold.storm = on; },
      clear() { enemies.list.length = 0; },
      enemy(x, z, hp = N.hp) { const e = { id: enemies.id++, x, z, yaw: 0, hp, flash: 0, vx: 0, vz: 0, dead: -1, phase: 0 }; enemies.list.push(e); return e.id; },
    },
  };
}

boot();
