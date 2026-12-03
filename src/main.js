// Boot and main loop: the renderer, the map, the player (moved with one hand, aimed with the other: a
// twin stick game), his gun and his melee swing, the stand-in enemies that come at him, the 45-degree
// camera that goes with him as far as the edge rocks, the waves, his health and his death, and the game flow
// (src/game/flow.js). Rules live in src/game/ (pure, tested); this file only glues them to the keyboard,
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
import { createCamera, cameraPose, screenAxes, followCamera, frameMap, kickCamera, settleCamera, heldAt, seenPast } from './game/camera.js';
import { createPlayer, movePlayer, pushPlayer, keepInArena, onFloor, yawAlong, yawTo, hurtPlayer, stepHealth, harmOf } from './game/player.js';
import { createWaves, stepWaves, waveShare } from './game/waves.js';
import { createCombat, stepCombat } from './game/combat.js';
import { createEnemies, stepEnemies } from './game/enemies.js';
import { createLoot, dropGem, stepLoot } from './game/loot.js';
import { createDraft, openDraft, draftDo, stepDraft, draftMods } from './game/draft.js';
import { flyAt } from './game/enter.js';
import { createShip, shipDo, stepShip, mayTravel, spotOpen, spotNear, lidsAt, keepOffWalls, shipHeight } from './game/ship.js';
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
import { createMenuLayer } from './ui/menuLayer.js';
import { Sfx } from './audio/sfx.js';
import { buildArena } from './world/arena.js';
import { paintLand } from './world/landPaint.js';
import { buildPlayer } from './world/playerView.js';
import { buildRoblin } from './world/roblinView.js';
import { buildHub } from './world/hubView.js';
import { buildShip } from './world/shipView.js';
import { buildPlate } from './world/plateView.js';
import { buildUpgradesBox } from './world/upgradesView.js';
import { buildWaveBar } from './world/waveBarView.js';
import { buildSplash } from './world/splashView.js';
import { Floppy } from './ui/floppy.js';
import { Subtitle } from './ui/subtitle.js';
import { buildSubtitle } from './world/subtitleView.js';
import { grainTexture } from './world/props.js';
import { buildBurstFx } from './fx/burstFx.js';
import { buildTeleportFx } from './fx/teleportFx.js';
import { ScreenFx } from './ui/screenFx.js';
import { WaveBar } from './ui/waveBar.js';
import { buildScreenBlood } from './fx/screenBlood.js';
import { TravelScreen } from './ui/travelScreen.js';
import { GLASS, GLASS_SIZE } from './ui/travelGlass.data.js';
import { buildShotFx } from './fx/shotFx.js';
import { buildSlashFx } from './fx/slashFx.js';
import { buildFight } from './world/fightView.js';
import { buildGnawers } from './world/gnawerView.js';
import { buildGems } from './world/gemView.js';
import { buildDraft } from './world/draftView.js';
import { createStorm, stepStorm, gustOf, callStorm } from './game/storm.js';
import { buildStorm } from './world/stormView.js';

installPs1(); // patch mesh shaders for the PS1 filter (off: CONFIG.render.ps1), before any material compiles
installStaticMatrices(); // objects that don't move aren't recomputed every frame

const DEBUG = location.hash === '#' + CONFIG.debug.allowHash;
const WV = CONFIG.waves, RUN = CONFIG.run, DR = CONFIG.draft;
const R = CONFIG.render, CAM = CONFIG.camera, H = CONFIG.hub, P = CONFIG.player, A = CONFIG.arena, W = CONFIG.weapon, M = CONFIG.melee, N = CONFIG.enemies, S = CONFIG.storm, LT = CONFIG.loot, TP = CONFIG.teleport, SPL = CONFIG.splash, MUS = CONFIG.audio.music;

// the game's own mouse cursor, everywhere on the page: an arrow, and a hand over what can be worked
const CURSOR = pixelCursors(CONFIG.cursor);
// (since 2026-12-03: a goblin's ear, paler over what can be worked; in a fight the crosshair - CURSOR.aim, set by the flow)
document.documentElement.style.setProperty('--cursor', CURSOR.ear);
document.documentElement.style.setProperty('--cursor-hand', CURSOR.earLit);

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
    if (/^ground/.test(o.name)) o.receiveShadow = true;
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
// THE MENUS, painted into the picture under the look (src/ui/menuLayer.js: the pause menu, the settings, the save slots)
const menuLayer = createMenuLayer(CONFIG.ui.layer);
composer.addPass(menuLayer.pass);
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
const tally = { shots: 0, swings: 0, hits: 0, kills: 0, bites: 0 }; // (what has happened since the run began: the kills earn XP; the tests read the rest)
// the loot: the gems the dying enemies drop (src/game/loot.js; its own dice: the loot must not change who comes
// when), and how they are drawn (src/world/gemView.js; null if their model did not load - then none drop)
let loot = createLoot(), lootRng = createRng(LT.seed), gemView = null;
const dropFrom = (at) => { if (gemView) dropGem(loot, at.x, at.z, LT, A, lootRng, ground.solids); };
// THE WAVES (src/game/waves.js), and HOW THE RUN ENDS: ending { what: 'dead' | 'won', t: s since, off: the picture
// has begun to go off } - null while the fight is on. tvBack: s the ship's picture still takes to come on after it.
// hitFx: a blow just taken, 1 dying away to 0 (the screen's jolt). blood: his blood on the screen (built in boot()).
let waves = createWaves(), ending = null, tvBack = 0, hitFx = 0, blood = null;
// THE UPGRADE CARDS AFTER A WAVE (src/game/draft.js; drawn by src/world/draftView.js - null if the card's or the
// crate's model did not load: then no cards come). draftIn: s until the crate comes (-1: none is due). While the
// draft is up the fight stands still. baseGun: the gun's damage as the run began (the cards taken add to it).
let draft = createDraft(), draftView = null, draftIn = -1, baseGun = W.damage, draftCue = 0; // (draftCue: the knocks heard so far)
const DYING = { ...CAM, distance: CAM.death.distance, follow: CAM.death.rate }; // (the camera going in on him as he dies)
// the aim: the yaw the player should face (null: where it goes), and what gave it last - the mouse
// (it faces the point under the cursor) or the right stick (it faces along the stick, and keeps
// facing there when the stick is let go)
const aim = { by: null, yaw: null };
let shotFx = null; // (the gun's shot as drawn: src/fx/shotFx.js)
let slashFx = null, slashT = -1; // (the cut's crescent of wind: src/fx/slashFx.js; slashT: s since the last swing began)
let arena = null, playerView = null, fight = null, stormView = null; // built in boot()
// THE SPLASH'S PICTURE (the designer, 2026-12-03): the ship far off in space, a scene of its own (src/world/
// splashView.js; null if her model did not load - then the map is the splash's picture and ENTER SHIP goes in at
// once). splashClock: its seconds (her float). entering: ENTER SHIP was pressed - { z: s since, inside: the ship's
// inside has been put up under the black }; null: not, or all over (src/game/enter.js)
let splashView = null, splashClock = 0, entering = null;
let hubView = null; // (the hub's room, a scene of its own: src/world/hubView.js; null if its model did not load - then the map is the hub's picture)
// ROBLIN'S SHIP, walked through (the designer, 2026-12-03; the rules: src/game/ship.js): what the room is doing,
// its clock, the spot he is near, whether a controller is in his hands (the prompts show its square), the planet
// under the cursor, how high the floor is under him (eased up the steps)
let shipView = null, burstFx = null, teleportFx = null, plateView = null, upgradesView = null, waveView = null; // built in boot()
let ship = createShip(), shipClock = 0, nearSpot = null, byPad = false, hubY = 0;
let pausedFrom = 'playing'; // (the pause menu was opened in the fight, or in the ship: 'hub')
const roomAt = [NaN, NaN]; // (where he stood in the ship in the last frame: its shadows follow him)
let stickFlick = 0; // (the left stick pushed left / right at the planets: one push, one planet)
// the ARRIVAL that opens a battle begun at the ship's door: { t: s since the picture began to come back, struck:
// the beam has come down } - until it is over he cannot be moved and no enemy comes. null: none (or over)
let intro = null, beamT = -1; // (beamT: s since the beam struck, -1: no beam)
const cupAt = new THREE.Vector3(), GREEN = new THREE.Color(TP.colour);
// (in the ship he walks, never runs - whatever the stick's push; the room's own walls keep him in, not the map's
// edge; and the room's camera looks straight down its length: up the picture is -z, right is +x)
const PH = { ...P, walk: H.walk.speed, walkUpTo: 2, runFrom: 3 }, ROOM = { size: [80, 80] }, HAXES = { up: [0, -1], right: [1, 0] };
const screenFx = new ScreenFx(canvas);
const waveBar = new WaveBar(document.getElementById('hud'), CONFIG.wave); // (the wave's bar, top centre of the fight)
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
// (the game saves by itself; in the ship its sign shows: the floppy disc turning in the corner)
function writeProfile(sign = true) { if (slot == null || !profile) return; profile.at = Date.now(); store.set(SLOT + slot, JSON.stringify(profile)); if (sign && flow.state === 'hub') floppy.show(); }
// (Endless: open once this slot's Story is won; the key is the TEMPORARY testing switch, for all)
const endlessOpen = () => !!profile?.storyWon || store.get(UNLOCK) === '1';
// a picture of the game now for the slot's card: the middle of the view, the card's shape
function thumbNow() {
  // (the game alone: the menus painted into the picture are left out of it; shaped for the slots' cards since 2026-12-03)
  try {
    menuLayer.pass.enabled = false;
    composer.render();
    const c = document.createElement('canvas'), sw = canvas.width * 0.42, sh = (sw * 200) / 340;
    c.width = 340; c.height = 200;
    c.getContext('2d').drawImage(canvas, (canvas.width - sw) / 2, (canvas.height - sh) / 2, sw, sh, 0, 0, 340, 200);
    return c.toDataURL('image/jpeg', 0.7);
  } catch { return null; } finally { menuLayer.pass.enabled = true; }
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
  onResume: () => flow.go(pausedFrom),
  // Quit to menu: the slot keeps a picture of where he stood; the splash
  onQuit: () => { leaveRun(); slot = null; profile = null; flow.go('ready'); },
  // Return to hub: the run given up
  onAbandonRun: () => { leaveRun(); wipeTo(goHub, 'RETURNING', 'To the hub'); },
  onSettings: applySettings,
  onFullscreen: fullscreen,
  onShipSettingsBack: () => shipDo(ship, 'back'), // (the settings at the engine: their Back)
});
function leaveRun() { if (!profile) return; profile.gems = (profile.gems || 0) + loot.got; loot.got = 0; /* (the gems taken are kept with the save: what they are worth is not designed) */ profile.thumb = thumbNow() || profile.thumb; writeProfile(); }

const splash = new Splash({
  saves: () => SLOTS.map(readSlot),
  onEnter: () => enterPressed(),
  onClick: click, onHover: () => sfx.play('hover'), onDeny: () => sfx.play('deny'),
  // a new game in slot i (an old one in it was asked about first): a fresh profile, then the hub
  onNew: (i) => { slot = i; profile = newProfile(); writeProfile(); goHub(); },
  // a slot opened: its hub
  onLoad: (i) => { const p = readSlot(i); if (!p) { sfx.play('deny'); return; } slot = i; profile = p; goHub(); },
  // a slot picked on the slots' window that comes after ENTER SHIP: the camera flies in, and it is opened - or begun - there
  onSlot: (i) => slotPicked(i),
  // the travel: the planet picked, then a mode - off she goes (the light-travel in the window). Without the
  // room's model there is no ship to fly: straight into the battle
  onMode: (mode) => {
    $('start').hidden = true;
    if (!hubView) { wipeTo(() => startRun(mode), 'DEPLOYING', mode === 'endless' ? 'Endless mode' : 'Story mode'); return; }
    if (shipDo(ship, 'mode', mode)) sfx.play('warp');
  },
  onModeBack: () => { $('start').hidden = true; shipDo(ship, 'back'); },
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
// (the pause menu, the settings and the save slots: painted under the look, worked by the mouse, the keys and a controller)
menuLayer.watch('pause');
splash.slotNav = menuLayer.watch('slots', splash).nav;
splash.byPad = () => byPad;
installBackButton(); // (the mouse's back button: one screen back)
// no browser menu on a right click anywhere in the game (a right click deletes a save slot, and swings)
document.addEventListener('contextmenu', (e) => e.preventDefault());

const hub = new Hub({
  onClick: click, onHover: () => sfx.play('hover'), onDeny: () => sfx.play('deny'),
  onRise: () => sfx.play('rise'), onLevel: () => { sfx.play('levelUp'); plateView?.pop(); },
  onUpgradesBack: () => shipDo(ship, 'back'),
  onBuySkill: (id) => { if (!buySkill(CONFIG, profile, id)) { sfx.play('deny'); return false; } writeProfile(); sfx.play('success'); return true; },
});
// The planets at the window, one at a time, on THE TRAVEL SCREEN projected on it (src/ui/travelScreen.js): turned
// to the last or the next; E on the shown one travels - or, where no course can be set, scans (and fails)
const PLANETS = H.travel.planets.list;
// can a course be set for planet i? The open ones - and the next after each planet whose wave 10 is won (profile.won)
const planetOpen = (i) => !!PLANETS[i]?.open || (profile?.won || []).includes(i - 1);
function turnPlanet(dir) {
  const ok = ship.state === 'planets' && shipDo(ship, 'turn', [dir, PLANETS.length]);
  sfx.play(ok ? 'ui' : 'deny'); travelScreen.press(dir < 0 ? 'prev' : 'next', !ok);
}
// Q (the red Q, the controller's circle): the screen's signal goes and the camera comes back
function quitPlanets() {
  if (ship.state !== 'planets' || !shipDo(ship, 'back')) return;
  travelScreen.press('quit'); travelScreen.close(); sfx.play('travel');
}
function goPlanet() {
  if (ship.state !== 'planets') return;
  const open = planetOpen(ship.planet);
  travelScreen.press('go', !open);
  // ("Error 064 - Scanner malfunctioning", and he says: "Gotta fix that darn scanner first.")
  if (!open) { travelScreen.scan(); sfx.play('deny'); line = { id: 'scan', t: H.travel.screen.scan }; return; }
  if (!shipDo(ship, 'planet', open)) { sfx.play('deny'); return; }
  sfx.play('success'); // (the screen's page swaps for the modes: updateShip)
}
// THE MODES on the same screen (V0.0.0.60): one card in focus, turned with A / D (or the cursor over it); E, a click
// on it or on E - Choose takes it - Endless only once the Story is won (else it shakes and says no); Q back to the
// planets. A controller works it too (its arrows, Square / X, the circle)
const MODES = H.travel.screen.modes.list;
const modeOpen = () => MODES.map((m) => m.id !== 'endless' || endlessOpen());
function turnMode(dir) {
  const ok = ship.state === 'modes' && shipDo(ship, 'turn', [dir, MODES.length]);
  sfx.play(ok ? 'ui' : 'deny'); travelScreen.press(dir < 0 ? 'prev' : 'next', !ok);
}
function focusMode(i) { if (ship.state === 'modes' && i !== ship.modeAt && shipDo(ship, 'turn', [i - ship.modeAt, MODES.length])) sfx.play('hover'); }
function pickMode(i = ship.modeAt) {
  if (ship.state !== 'modes') return;
  if (i !== ship.modeAt) focusMode(i);
  if (!modeOpen()[i]) { travelScreen.press('card', true); travelScreen.press('go', true); sfx.play('deny'); return; }
  if (!shipDo(ship, 'mode', MODES[i].id)) { sfx.play('deny'); return; }
  travelScreen.press('card'); travelScreen.press('go'); travelScreen.close(); sfx.play('warp'); // (off she goes: the light-travel)
}
function modesBack() { if (ship.state === 'modes' && shipDo(ship, 'back')) { travelScreen.press('quit'); sfx.play('ui'); } }
const travelScreen = new TravelScreen(hub.root, PLANETS, H.travel.screen, {
  onPrev: () => (ship.state === 'modes' ? turnMode(-1) : turnPlanet(-1)), onNext: () => (ship.state === 'modes' ? turnMode(1) : turnPlanet(1)),
  onGo: goPlanet, onQuit: () => (ship.state === 'modes' ? modesBack() : quitPlanets()), onHover: () => sfx.play('hover'),
  onFocus: focusMode, onPick: pickMode,
});
// (TEMPORARY, for testing: CONFIG.splash.unlockKey on the modes locks or unlocks Endless, as on the old windows)
document.addEventListener('keydown', (e) => { if (e.code === CONFIG.splash.unlockKey && !e.repeat && flow.state === 'hub' && ship?.state === 'modes') splash.h.onUnlock(); });
// where the window's glass is on the page (the travel screen fills it to its edges): the glass traced on the view at
// the window (src/ui/travelGlass.data.js), each point put once in the room where what it traces is - the frame, the
// lamp at the top, a side screen, the console (a ray from the camera at the window, in the traced picture's shape,
// through a point just outside the glass there: what it meets first sets how deep the point lies; none: the glass's
// own plane) - then projected as the camera sees it now. So the edge stays on them for any shape of window: a wider
// one sees the same rays, a narrower one steps the camera back (src/world/hubView.js) and they shift against each other
const glassPt = new THREE.Vector3();
let glass3d = null;
function glassInRoom() {
  const Z = H.travel.camera, C = H.camera, a = (Z.pitch * Math.PI) / 180, c = hubView.camera.clone();
  c.aspect = GLASS_SIZE[0] / GLASS_SIZE[1];
  const d = Z.distance * Math.max(1, C.aspect / c.aspect); // (as hubView places it)
  c.position.set(Z.target[0], Z.target[1] + Math.sin(a) * d, Z.target[2] + Math.cos(a) * d); c.lookAt(...Z.target);
  c.clearViewOffset(); c.updateProjectionMatrix(); c.updateMatrixWorld();
  const ahead = new THREE.Vector3(); c.getWorldDirection(ahead);
  const sky = hubView.room.getObjectByName('window'), solids = [];
  hubView.room.traverse((o) => { if (!o.isMesh) return; for (let p = o; p; p = p.parent) if (p === sky) return; solids.push(o); });
  const ray = new THREE.Raycaster(), N = GLASS.length, nudge = H.travel.screen.depthNudge, plane = H.travel.window.at[2];
  const rayThrough = (x, y) => new THREE.Vector3((x / GLASS_SIZE[0]) * 2 - 1, 1 - (y / GLASS_SIZE[1]) * 2, 0.5).unproject(c).sub(c.position).normalize();
  // (the outline goes round clockwise on the picture: outward is to the left of the way it goes)
  return GLASS.map(([x, y], i) => {
    const [px, py] = GLASS[(i + N - 1) % N], [nx, ny] = GLASS[(i + 1) % N];
    let ox = ny - py, oy = -(nx - px); const l = Math.hypot(ox, oy) || 1; ox /= l; oy /= l;
    const along = rayThrough(x, y), out = rayThrough(x + ox * nudge, y + oy * nudge);
    ray.set(c.position, out);
    const hit = ray.intersectObjects(solids, false)[0];
    const t = hit ? hit.point.clone().sub(c.position).dot(ahead) / along.dot(ahead) : (plane - c.position.z) / along.z;
    return along.multiplyScalar(t).add(c.position);
  });
}
function glassOnPage() {
  glass3d ??= glassInRoom();
  const w = window.innerWidth, h = window.innerHeight;
  return glass3d.map((v) => { glassPt.copy(v).project(hubView.camera); return [((glassPt.x + 1) / 2) * w, ((1 - glassPt.y) / 2) * h]; });
}
// The hub: Roblin in his ship, a cup of coffee in his hand; his plate over it
function goHub() {
  newRun();
  // (she is where he left her: over the planet she last travelled to - free to go on once its wave 10 is won)
  ship = createShip(profile?.over ?? -1, profile?.mode ?? null, (profile?.won || []).includes(profile?.over));
  PLANETS.forEach((_, i) => shipView?.opened(i, planetOpen(i)));
  nearSpot = null; screenFx.tv(0); screenFx.lids(0);
  if (hubView) { player.x = H.stand[0]; player.z = H.stand[1]; player.yaw = player.legYaw = H.face; hubY = shipHeight(player.x, player.z, H.walk.steps); hubView.zoom(0); }
  // ("Mmmm...coffee." as the ship's inside comes up - later when it comes up from under the splash's black)
  subtitle.clear(); line = hubView ? { id: 'coffee', t: H.lines.coffee.after[entering ? 1 : 0] } : null; walked = 0;
  if (flow.state !== 'hub') flow.go('hub');
  $('start').hidden = true;
  hub.show(profile);
  if (gainFrom) { hub.celebrate(gainFrom); gainFrom = null; }
}
// XP for the slot's profile, shown rising in the hub. A run earns it (endRun below); the TEMPORARY testing key in
// the hub gives some too (CONFIG.splash.xpKey)
function giveXp(n) {
  if (!profile) return;
  gainFrom = { level: profile.level, xp: profile.xp, points: profile.points };
  addXp(CONFIG, profile, n); writeProfile();
  if (hub.on) { hub.show(profile); hub.celebrate(gainFrom); gainFrom = null; }
}
document.addEventListener('keydown', (e) => { if (e.code === CONFIG.splash.xpKey && flow.state === 'hub' && hub.on && !e.repeat) giveXp(CONFIG.splash.xpGift); });
// the modes' windows over the room (the planet was picked; without the room: E in the hub)
function showModes() { $('start').hidden = false; splash.show('mode'); }
// A new battle for the slot's profile, with what its upgrades add (Story: over when wave CONFIG.waves.story is;
// Endless: the waves go on)
// arrive: it was begun at the ship's door - it opens with the picture coming back on and the beam bringing him
function startRun(mode, arrive = false) {
  runMode = mode;
  const mods = modsOf(CONFIG, profile?.skills);
  baseGun = W.damage * (1 + (mods.gun || 0));
  Wrun = { ...W, damage: baseGun };
  Mrun = { ...M, damage: M.damage * (1 + (mods.melee || 0)) };
  newRun();
  if (profile) { profile.games++; writeProfile(false); } // (he is leaving the ship: no floppy over the planet)
  hub.hide();
  intro = arrive ? { t: 0, struck: false } : null;
  if (arrive) playerView?.beam?.(0, 0, 1, GREEN); // (not there yet: the beam brings him)
  flow.go('playing');
}
// (a controller cannot work the menus yet: X on the splash goes straight into the ship - the newest slot's, or a
// new one in the first slot. In the ship it can do everything but choose the mode: its travel is the Story's)
function padStart() { click(); enterPressed(); }
// ENTER SHIP (the designer, 2026-12-03): the camera flies to the ship and in through her cockpit window while the
// music comes nearer, the picture goes black at the window, the ship's inside is put up under the black, and the
// black lifts slowly (src/game/enter.js). The one save is opened - or begun - as he comes in, and saved there.
// (The tests go in at once, their waits are timed to it, unless window.__fly; so does a game without her model.)
const enterDark = document.createElement('div');
enterDark.id = 'enterDark';
$('game').append(enterDark);
const floppy = new Floppy($('game'), CONFIG.floppy);
// What Roblin says, as a subtitle (src/ui/subtitle.js; CONFIG.hub.lines - the designer's words; the voices are to
// come: play each line's sound in sayNow). line: the one waiting to be said { id, t: s still to wait }
const subtitle = new Subtitle($('game'));
let subView = null; // (it drawn in the room's picture: built in boot())
let line = null, walked = 0; // (walked: m he has walked in the ship while the first time's keys are up)
function sayNow(id) { const L = H.lines[id]; subtitle.say(id, L.text, L.time); }
// THE SAVE SLOTS ARE BACK (the designer, 2026-12-03: "Return the save slots in the game right before the camera zooms in
// to the ship you choose the slot there"): ENTER SHIP puts up the slots' window (src/ui/splash.js, painted by
// src/ui/menuLayer.js); a slot picked - empty: a new game in it; saved: that game - the camera flies in. (The tests go
// straight in with the old one save, CONFIG.splash.save, unless window.__slots.)
let pickedSlot = null;
function enterShip() { slot = pickedSlot ?? SPL.save; profile = readSlot(slot) || newProfile(); goHub(); writeProfile(); }
function enterPressed() {
  if (entering || flow.state !== 'ready') return;
  if (DEBUG && !window.__slots) { pickedSlot = SPL.save; flyIn(); return; }
  splash.show('slots');
}
function slotPicked(i) {
  if (entering || flow.state !== 'ready') return;
  pickedSlot = i; splash.away();
  flyIn();
}
function flyIn() {
  if (!splashView || (DEBUG && !window.__fly)) { enterShip(); return; }
  entering = { z: 0, inside: false };
  sfx.play('travel');
}
const NOT_FLYING = flyAt(null, SPL.enter, 1);
function updateEnter(dt) {
  let f = NOT_FLYING;
  if (entering) {
    entering.z += dt;
    f = flyAt(entering.z, SPL.enter, splashView.dist);
    // the camera's flight in poses (the designer, 2026-12-03: "The zoom in of the camera going towards the ship is
    // not with stop motion it is too smooth"): where it is and where it looks are held, 12 a second (T: smooth); the
    // black and the music stay smooth. Posed on the splash's own clock, so it steps in the same frames as the ship and
    // the sky (from the press's own clock their poses would fall between each other's)
    if (stopNow()) {
      const now = splashClock + (spaceOn ? dt : 0);
      entering.at ??= now - entering.z; // (when it was pressed, on that clock: once, so a held pose stays exactly still)
      const z = Math.max(0, held(now) - entering.at);
      const h = flyAt(z, SPL.enter, splashView.dist);
      f = { ...f, e: h.e, look: h.look };
    }
    if (!entering.inside && f.inside) { entering.inside = true; enterShip(); }
    else if (!entering.inside) {
      splash.fade(f.menu);
      sfx.music(MUS.where.ready, MUS.far + (1 - MUS.far) * f.music); sfx.musicFar(1 - f.music); // (the music comes nearer)
    }
    enterDark.style.opacity = String(f.dark);
    if (f.over) { entering = null; enterDark.style.opacity = '0'; }
  }
  if (spaceOn) { splashClock += dt; splashView.update(splashClock, f, stopNow() ? P.view.stop.fps : 0); }
}

// The whole screen from the first click (the designer, 2026-12-02; src/ui/fullscreen.js) - if the settings'
// box says so (it does until it is turned off). Leaving it in the middle of a fight pauses: where the browser
// keeps Escape for itself, that press never reaches the game. (The tests keep their window, except the one
// that asks: ?fullscreen.) The settings' box shows whether the game is on the whole screen now, and a click
// on it asks for it or leaves it; a page in a frame that doesn't allow it just stays as it is.
const screenState = CONFIG.screen.full && settings.fullscreen && (!DEBUG || location.search.includes('fullscreen'))
  ? fullscreenOnFirstClick({ keepEscape: CONFIG.screen.keepEscape, onLeave: () => { input.pressed.delete('Escape'); if (flow.state === 'playing') { pausedFrom = 'playing'; flow.go('paused'); sfx.play('pause'); } } })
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
// (what: 'space' - the splash's ship in space; 'room' - the ship's inside; 'map' - the planet)
let roomOn = false, spaceOn = false, shown = 'map';
const inShip = () => flow.state === 'hub' || (flow.state === 'paused' && pausedFrom === 'hub');
function showNow(what = splashView && flow.state === 'ready' ? 'space' : hubView && inShip() ? 'room' : 'map') {
  if (what === shown) return;
  shown = what;
  const room = what === 'room', V = what === 'space' ? splashView : room ? hubView : null;
  spaceOn = what === 'space';
  if (room !== roomOn) {
    roomOn = room;
    playerView.holding?.(room ? 'cup' : 'gun'); // (a cup of coffee in his ship, the pistol on the planet)
    (room ? hubView.scene : scene).add(playerView.group);
  }
  worldPass.scene = V ? V.scene : scene; worldPass.camera = V ? V.camera : camera;
  renderer.toneMappingExposure = spaceOn ? SPL.exposure : room ? H.exposure : R.exposure;
  if (bloom) Object.assign(bloom, spaceOn ? SPL.bloom : room ? H.bloom : { strength: R.bloom.strength, radius: R.bloom.radius, threshold: R.bloom.threshold });
  looks.setOutdoors(what === 'map' ? 1 : 0);
}
const viewCamera = () => (roomOn ? hubView.camera : camera);
// in the hub the picture is slid to the right, so Roblin stands clear of the column on the left (without the
// room's model: the map's picture; the room's camera slides its own - CONFIG.hub.camera.shift)
let slid = false;
function slidePicture() {
  const want = !hubView && inShip();
  if (want === slid) return;
  slid = want;
  const w = window.innerWidth, h = window.innerHeight;
  if (want) camera.setViewOffset(w, h, -w * CONFIG.look.hub.shift, 0, w, h); else camera.clearViewOffset();
}
flow.onChange((to) => {
  const overShip = to === 'paused' && pausedFrom === 'hub'; // (the pause menu over the ship)
  // (the music of where he is now: the hub's, the battle's - quieter under the pause menu - or none)
  // (on the splash the hub's track is far off: quiet and dull - it comes nearer with the fly-in)
  sfx.music(overShip ? MUS.where.hub : MUS.where[to] || null, to === 'paused' ? MUS.paused : to === 'ready' ? MUS.far : 1);
  sfx.musicFar(to === 'ready' ? 1 : 0);
  $('start').hidden = to !== 'ready';
  document.documentElement.style.setProperty('--cursor', to === 'playing' ? CURSOR.aim : CURSOR.ear); // (the mouse aims in a fight)
  if (to === 'ready') { splash.show('menu'); splash.fade(1); entering = null; enterDark.style.opacity = '0'; screenFx.tv(0); screenFx.lids(0); canvas.style.cursor = ''; }
  if (to !== 'hub' && !overShip) { hub.hide(); travelScreen.hide(); subtitle.clear(); line = null; hubView?.shake(0, 0, 0); hub.root.style.transform = ''; }
  if (to === 'hub' || to === 'ready') { draft = createDraft(); draftIn = -1; } // (a run left with the cards up: they go with it)
  menus.showPause(to === 'paused', overShip);
  $('hud').hidden = !(to === 'playing' || (to === 'paused' && !overShip));
});
function newRun() {
  sfx.musicStage(1); // (every battle's music starts bare: its stage is the wave's number)
  waves = createWaves(runMode); ending = null; hitFx = 0; waveBar.hide(); blood?.clear();
  draft = createDraft(); draftIn = -1; canvas.style.cursor = ''; // (what the cards gave was for the last run)
  player = createPlayer(P); cam = newCamera(); aim.by = null; aim.yaw = null;
  combat = createCombat(); enemies = createEnemies(N); rng = createRng(N.seed);
  tally.shots = tally.swings = tally.hits = tally.kills = tally.bites = 0;
  loot = createLoot(); lootRng = createRng(LT.seed);
  stormRng = createRng(S.seed); storm = createStorm(S, stormRng);
  intro = null; beamT = -1; slashT = -1; playerView?.beam?.(1, 1, 0);
}
// What a wave tells (src/game/waves.js): one begins - its bar pops up full, the horn, the music a stage on; its
// last enemy is dead; the Story is won
function onWave(e) {
  if (e.what === 'wave') { waveBar.wave(e.n); sfx.play('wave'); sfx.musicStage(e.n); }
  else if (e.what === 'cleared') {
    waveBar.done(); sfx.play('cleared');
    // (the cards come after every wave that is followed by another; the tests' games only when they ask: window.__draft)
    if (draftView && waves.state !== 'won' && (!DEBUG || window.__draft)) draftIn = DR.after;
  }
  else if (e.what === 'won') { waveBar.done(CONFIG.wave.won); ending = { what: 'won', t: 0, off: false }; }
}
// A blow lands on him (the designer, 2026-12-03: no health bar - "the screen getting damaged like a broken crt
// monitor and some blue blood stains on it the more the character gets hurt"): more blood on the glass, the screen
// jolts and stays more broken; the last one kills him
function hurtHim(dmg) {
  const what = hurtPlayer(player, dmg * draftMods(draft.taken, DR).hurt, P); // (the cards taken this run take their share off)
  if (!what) return;
  tally.bites++; hitFx = 1; blood?.splat(harmOf(player, P));
  sfx.play(what === 'dead' ? 'death' : 'hurt');
  if (what === 'dead') ending = { what: 'dead', t: 0, off: false };
}
// The run's end: he is dead ("in the end a zoom in of the camera and the death animation playing" - the camera is
// update()'s, the animation his view's) or the Story is won. After RUN.dead / RUN.won s the picture goes off like
// the old TV, and under the dark he is back in his ship with the XP the run earned.
function updateEnding(dt) {
  if (!ending) return;
  ending.t += dt;
  const wait = ending.what === 'dead' ? RUN.dead : RUN.won;
  if (!ending.off && ending.t >= wait) { ending.off = true; sfx.play('tvOff'); }
  screenFx.tv((held(ending.t) - wait) / TP.off);
  if (ending.t >= wait + TP.off + TP.dark) endRun();
}
function endRun() {
  const won = ending?.what === 'won';
  if (profile) {
    gainFrom = { level: profile.level, xp: profile.xp, points: profile.points };
    addXp(CONFIG, profile, tally.kills * CONFIG.progress.xp.kill + waves.cleared * CONFIG.progress.xp.wave);
    if (won) {
      profile.storyWon = true; // (Endless is open from now on)
      if (profile.over >= 0 && !(profile.won ||= []).includes(profile.over)) profile.won.push(profile.over); // (this planet is won: the next opens, she may travel on)
    }
    profile.gems = (profile.gems || 0) + loot.got; loot.got = 0; // (the gems taken are kept, as in leaveRun)
  }
  goHub();
  tvBack = RUN.back; screenFx.tv(1); sfx.play('tvOn'); // (the ship's picture comes on: updateShip)
  writeProfile();
}

// ------------------------------------------------------------------ the ship
// One frame of Roblin in his ship: he walks, the spot he is near shows its prompt, E works it; the travel, the
// sleep, the upgrades and the teleport as src/game/ship.js orders them. (Only while the flow is in 'hub'.)
function updateShip(dt) {
  shipClock += dt;
  if (tvBack > 0) { tvBack = Math.max(0, tvBack - dt); if (!hubView) screenFx.tv(tvBack / RUN.back); } // (back from a run: the picture comes on)
  // without the room's model there is no ship: E (or the controller's X) opens the modes, as New Battle did
  if (!hubView) { if ((input.was('use') || input.was('padPlay')) && $('start').hidden && !wipe.on) { click(); showModes(); } return; }

  if (line && (line.t -= dt) <= 0) { sayNow(line.id); line = null; }
  subtitle.update(dt);
  // the first time in the ship (kept in his save): the keys stand in the plate's place until he has used them
  const taught = profile ? (profile.taught ||= { move: false, use: false }) : null;
  const was = ship.state;
  if (was === 'walk') {
    const [x, y] = input.stick(CONFIG.pad.dead), x0 = player.x, z0 = player.z;
    if (movePlayer(player, x, y, null, dt, PH, ROOM, HAXES)) sfx.play('step');
    keepOffWalls(player, H.walk.radius, H.walk.walls);
    if (taught && !taught.move && (walked += Math.hypot(player.x - x0, player.z - z0)) >= H.teach.moved) { taught.move = true; writeProfile(false); }
    const near = spotNear(player, H.spots, (id) => spotOpen(ship, id));
    if (near && near !== nearSpot) sfx.play('near');
    nearSpot = near;
    if (input.was('use')) {
      if (near && shipDo(ship, 'use', near)) {
        shipView.used(); sfx.play('use');
        if (taught && !taught.use) { taught.use = true; writeProfile(false); }
        if (near === 'hammock') sfx.play('sleep');
        else if (near === 'chair') sfx.play('travel');
        else if (near === 'door') { sfx.play('tvOff'); hub.hide(); }
        else if (near === 'engine') menus.settingsFromShip(); // (the settings' place in the ship)
      } else if (near === 'chair' && !mayTravel(ship)) { shipView.used(); line = null; sayNow('stay'); } // ("Naah, I'm already where the money is.")
      else if (!near) sfx.play('deny');
    } else if (input.was('pause')) { pausedFrom = 'hub'; flow.go('paused'); sfx.play('pause'); return; }
  } else {
    movePlayer(player, 0, 0, null, dt, PH, ROOM, HAXES); // (he comes to a stand)
    if (was === 'upgrades' && (input.was('use') || input.was('back'))) { shipDo(ship, 'back'); sfx.play('ui'); }
    else if (was === 'settings' && input.was('back')) { shipDo(ship, 'back'); menus.closeShipSettings(); sfx.play('ui'); }
    else if (was === 'planets') {
      // one planet at a time on the travel screen: A / D (the arrows, a flick of the left stick) to the last and the
      // next; E / Square / X / Enter travels to it (or scans); Q / the circle closes it (NOT Esc: it would drop the
      // designer out of the whole screen)
      const ax = input.pads[0]?.axes[0] || 0, flick = Math.abs(ax) > 0.6 ? Math.sign(ax) : 0;
      const dir = (input.was('next') ? 1 : 0) - (input.was('prev') ? 1 : 0) || (flick !== stickFlick ? flick : 0);
      stickFlick = flick;
      if (input.pressed.has('KeyQ') || input.pressed.has('Pad1')) quitPlanets();
      else if (dir) turnPlanet(dir);
      else if (input.was('use') || input.pressed.has('Pad0') || input.pressed.has('Enter')) goPlanet();
    }
    else if (was === 'modes') {
      // the modes, on the same screen: A / D (the arrows, a flick of the left stick) the card in focus; E / Square /
      // X / Enter takes it; Q / the circle back to the planets
      const ax = input.pads[0]?.axes[0] || 0, flick = Math.abs(ax) > 0.6 ? Math.sign(ax) : 0;
      const dir = (input.was('next') ? 1 : 0) - (input.was('prev') ? 1 : 0) || (flick !== stickFlick ? flick : 0);
      stickFlick = flick;
      if (input.pressed.has('KeyQ') || input.pressed.has('Pad1')) modesBack();
      else if (dir) turnMode(dir);
      else if (input.was('use') || input.pressed.has('Pad0') || input.pressed.has('Enter')) pickMode();
    }
  }
  for (const e of stepShip(ship, dt, H.travel, H.sleep, TP)) {
    if (e.what === 'arrived') { sfx.play('arrive'); if (profile) { profile.over = ship.over; profile.mode = ship.mode; ship.free = (profile.won || []).includes(ship.over); writeProfile(); } } // (she stays there: kept; back over a won one she may go on)
    else if (e.what === 'atWindow') line = { id: 'travel', t: H.lines.travel.after };
    else if (e.what === 'dark') { startRun(ship.mode || 'story', true); return; } // (under the dark: the planet)
  }
  if (ship.state !== 'walk') nearSpot = null;
  // the travel screen: up while the planets are chosen (its signal going as Q closes it), the hub's plate away meanwhile
  if (ship.state === 'planets' || ship.state === 'modes') travelScreen.place(glassOnPage(), window.innerWidth, window.innerHeight);
  if (ship.state === 'planets') travelScreen.show(ship.planet, byPad, planetOpen(ship.planet));
  else if (ship.state === 'modes') travelScreen.showModes(ship.modeAt, byPad, modeOpen(), PLANETS[ship.planet].name);
  else if (ship.state !== 'fromWindow') travelScreen.hide();
  travelScreen.update(dt, stopNow() ? P.view.stop.fps : 0);
  hub.side.classList.toggle('away', ship.state === 'planets' || ship.state === 'modes' || travelScreen.on);
  hub.upgrades(ship.state === 'upgrades');
  hub.teach(taught && { move: !taught.move, use: !taught.use }, byPad);
  hubView.zoom(ship.zoom);
  screenFx.lids(ship.state === 'sleep' ? lidsAt(held(ship.t), H.sleep) : 0); // (in poses, like everything: held)
  screenFx.tv(ship.state === 'tvOff' ? held(ship.t) / TP.off : tvBack > 0 ? held(tvBack) / RUN.back : 0);
  // (asleep, the music sinks; awake, it comes back)
  sfx.music(CONFIG.audio.music.where.hub, ship.state === 'sleep' ? H.sleep.music : 1);
  // up the steps to the cockpit and down again, eased
  hubY += (shipHeight(player.x, player.z, H.walk.steps) - hubY) * Math.min(1, dt * H.walk.climb);
}
// what the room's added parts are told each frame (src/world/shipView.js)
const roomNow = { near: null, pad: false, picking: false, sel: 0, hot: -1, warp: 0, there: 0, arrived: false, cupAt: null, time: 0 };
function drawShip(dt) {
  const T = H.travel, sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const going = ship.warp >= 0 && !ship.arrived;
  roomNow.near = flow.state === 'hub' ? nearSpot : null; roomNow.pad = byPad;
  roomNow.picking = false; roomNow.hot = -1; roomNow.sel = ship.planet; // (the 3D planets are not shown: the travel screen is)
  // the light-travel comes up, rushes, and thins out as the planet comes into the window
  roomNow.warp = going ? sm(0, 0.5, ship.warp) * (1 - sm(T.warp - 0.7, T.warp, ship.warp)) : 0;
  roomNow.there = ship.arrived ? 1 : going ? sm(T.warp - 0.7, T.warp, ship.warp) : 0;
  roomNow.arrived = ship.arrived; roomNow.time = shipClock; roomNow.stop = stopNow(); roomNow.fps = P.view.stop.fps;
  roomNow.cupAt = playerView.cupTop && playerView.holding() === 'cup' ? playerView.cupTop(cupAt) : null;
  shipView.update(roomNow, dt);
  // the hub's plate, drawn in the room under the look (src/world/plateView.js); the HTML one only lays it out
  // the light-travel shakes the whole picture - the room through its camera, the hub's plate with it
  const K = T.shake, a = roomNow.warp * K.size, ph = shipClock * Math.PI * 2 * K.fast, hgt = window.innerHeight;
  const sx = (a * (Math.sin(ph) + 0.5 * Math.sin(ph * 1.73 + 1.1))) / 1.5, sy = (a * (Math.sin(ph * 1.31 + 2.2) + 0.5 * Math.sin(ph * 0.57 + 0.3))) / 1.5;
  hubView.shake(sx, sy, roomNow.warp * K.roll * Math.sin(ph * 0.81 + 4));
  hub.root.style.transform = a ? `translate(${(-sx * hgt).toFixed(1)}px, ${(sy * hgt).toFixed(1)}px)` : '';
  // the hub's plate and the upgrades' box, drawn in the room under the look (src/world/plateView.js, upgradesView.js):
  // hung on THIS frame's camera, after its shake (hung before it, the plate jumped about in the light-travel - the
  // designer: "moved like crazy"), and shifted with the picture as the HTML is
  plateView?.update(hub.on && !hub.plate.hidden && !hub.side.classList.contains('away') && !document.body.classList.contains('noUi'), hub.shown || { level: 1, xp: 0, need: 100, points: 0 }, dt, window.innerWidth, window.innerHeight, roomNow.stop, a ? -sx * hgt : 0, a ? sy * hgt : 0);
  upgradesView?.update(hub.upgradesOn && !document.body.classList.contains('noUi'), dt, window.innerWidth, window.innerHeight, roomNow.stop);
  // the subtitle: over his head - or, at the window (he is out of the picture there), low in the middle
  if (subtitle.state.id === 'coffee' || subtitle.state.id === 'stay') { head.set(player.x, hubY + H.lines.over, player.z).project(hubView.camera); subtitle.at(((head.x + 1) / 2) * window.innerWidth, ((1 - head.y) / 2) * hgt); }
  else if (subtitle.state.id && travelScreen.on) subtitle.at(...travelScreen.toPage(...H.travel.screen.say)); // (low over the console)
  else if (subtitle.state.id) subtitle.at(window.innerWidth / 2, hgt * 0.93);
  // ... drawn in the picture, under the look and in poses (src/world/subtitleView.js); over the travel screen (HTML
  // itself) the HTML one stands
  const sub = subtitle.state, inPic = !!subView && !travelScreen.on;
  subtitle.inPicture(inPic);
  subView?.update(inPic && !document.body.classList.contains('noUi'), sub.text, sub.x, sub.y, subtitle.age, dt, window.innerWidth, hgt, roomNow.stop ? P.view.stop.fps : 0);
}
const head = new THREE.Vector3();
// STOP-MOTION, everywhere (the designer, 2026-12-03: "apply it everywhere where it makes sense"): what moves by
// itself is posed P.view.stop.fps times a second and held between - one switch for all of it (T). held(t): a
// clock stepped to those poses. NOT held: where he and the enemies stand, and every camera (a held place under a
// smooth camera stutters) - except the splash's fly-in to the ship, held since V0.0.0.52 (the designer: "too smooth").
const NO_DRAFT = { state: 'none' };
const stopNow = () => playerView?.stopMotion?.() ?? true;
const held = (t) => (stopNow() ? Math.floor(t * P.view.stop.fps + 1e-4) / P.view.stop.fps : t);
// The ARRIVAL: the picture comes back on over the planet, the green beam strikes where he will stand and brings
// him, the green leaves him - then the fight is his and wave 1 begins. Returns true while it lasts.
function updateIntro(dt) {
  if (!intro) return false;
  if (intro.t === 0) sfx.play('tvOn');
  intro.t += dt;
  screenFx.tv(1 - held(intro.t) / TP.on);
  if (!intro.struck && intro.t >= TP.beamAt) { intro.struck = true; sfx.play('teleport'); screenFx.flash(TP.colour, TP.flash); }
  if (intro.t >= TP.done) {
    intro = null; screenFx.tv(0);
    return false;
  }
  return true;
}
// (the beam and how it draws him, each frame of a battle: also after the arrival, while the last sparks die)
function drawArrival(dt) {
  if (intro) beamT = intro.t - TP.beamAt; else if (beamT >= 0) beamT += dt;
  if (beamT > TP.glow + 1) beamT = -1;
  const here = flow.state === 'playing' || (flow.state === 'paused' && pausedFrom !== 'hub');
  const t = here && (intro || beamT >= 0) ? beamT : -1;
  teleportFx?.update(t, player.x, ground.heightAt(player.x, player.z), player.z, camera);
  if (!playerView?.beam || roomOn) return;
  if (intro || t >= 0) { const b = teleportFx.body(held(intro ? beamT : t)); playerView.beam(b.wide, b.tall, b.glow, GREEN); } else playerView.beam(1, 1, 0);
}

// THE UPGRADE CARDS (src/game/draft.js): the crate comes DR.after s after a wave's last death; while it is up the
// fight stands still and the mouse, the keys or the controller choose one of its three cards. Returns true while
// the fight must wait.
function updateDraft(dt) {
  if (!draftView) return false;
  if (draft.state === 'none') {
    if (draftIn < 0 || ending || player.dead >= 0) { draftIn = -1; return false; }
    draftIn -= dt;
    if (draftIn > 0) return false;
    draftIn = -1; openDraft(draft, DR); sfx.play('crate'); draftCue = 0;
  }
  if (input.was('pause')) { pausedFrom = 'playing'; flow.go('paused'); sfx.play('pause'); return true; }
  // the mouse points (only when it moves: the keys' choice stays otherwise); A / D and the arrows turn; a click on
  // a card, or E / Enter / the controller's button on the one in focus, takes it
  const under = input.cursor.inside ? draftView.hitAt(input.cursor.x, input.cursor.y) : -1;
  if (input.cursor.moved && draftDo(draft, 'point', under) && under >= 0) sfx.play('hover');
  for (const [act, dir] of [['prev', -1], ['next', 1]]) if (input.was(act)) sfx.play(draftDo(draft, 'turn', dir) ? 'hover' : 'deny');
  const clicked = input.pressed.has('Mouse0');
  if (clicked ? under >= 0 && draftDo(draft, 'pick', under) : (input.was('use') || input.was('pick')) && draftDo(draft, 'pick')) {
    sfx.play('card');
    Wrun = { ...Wrun, damage: baseGun * (1 + draftMods(draft.taken, DR).gun) }; // (what it gives counts from now on)
  }
  canvas.style.cursor = draft.state === 'choose' && draft.focus >= 0 && draft.focus === under ? 'var(--cursor-hand)' : CURSOR.ear; // (no aiming at the cards)
  // (heard: each knock from inside, then the burst)
  if (draft.state === 'opening') { const O = DR.view.open; while (draftCue <= O.bumps && draft.t >= DR.time.come + draftCue * O.each) { sfx.play(draftCue < O.bumps ? 'knock' : 'crateBurst'); draftCue++; } }
  for (const e of stepDraft(draft, dt, DR)) {
    if (e.what === 'ready') sfx.play('cards');
    else if (e.what === 'done') canvas.style.cursor = '';
  }
  return draft.state !== 'none';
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
  // (whose hands: a controller's button or stick, or a key / the mouse - prompts and hints show that one's keys)
  if ([...input.pressed].some((c) => c.startsWith('Pad')) || input.pads.some((g) => Math.hypot(g.axes[0] || 0, g.axes[1] || 0) > 0.5)) byPad = true;
  else if (input.pressed.size || input.cursor.moved) byPad = false;
  // a menu that is up (the pause menu, the settings, the save slots) takes the menu keys first
  menuLayer.keys(input, (n) => sfx.play(n));
  if (input.was('toggleUi')) document.body.classList.toggle('noUi');
  if (input.was('stopMotion') && playerView?.stopMotion) { playerView.stopMotion(!playerView.stopMotion()); sfx.play('ui'); }
  if (flow.state === 'hub') updateShip(dt);
  else if (flow.state === 'playing' && updateIntro(dt)) { /* the arrival: nothing is his to move yet, and nothing comes */ }
  else if (flow.state === 'playing' && updateDraft(dt)) { /* the cards after a wave: the fight stands still until one is chosen */ }
  else if (flow.state === 'playing') {
    const alive = !(player.dead >= 0); // (dead: nothing is his to do any more - the run's end plays)
    if (!ending && input.was('pause')) { pausedFrom = 'playing'; flow.go('paused'); sfx.play('pause'); }
    const [x, y] = alive ? input.stick(CONFIG.pad.dead) : [0, 0];
    if (movePlayer(player, x, y, alive ? readAim() : null, dt, P, A, axes)) sfx.play('step'); // (a footstep as a foot lands)
    stepHealth(player, dt);
    keepOff(player, P.radius, ground.solids); // (the larger rocks and the great rib cages are in his way)
    // the waves: how many come, and when the next begins (the tests' held enemies: no wave goes on)
    if (!hold.enemies && !ending) for (const e of stepWaves(waves, enemies, dt, WV)) onWave(e);
    if (hold.enemies) enemies.next = 1; // (the tests: none come, and those there stand - but the dead still fall)
    // (each breaks out of the ground: heard; one that has reached him bites; a dead one's belly bursts: its gem pops out of it)
    for (const e of stepEnemies(enemies, player, dt, hold.enemies ? STILL : N, A, rng, ground.solids)) { if (e.what === 'spawn') { if (e.hole) sfx.play('burst'); } else if (e.what === 'bite') hurtHim(e.dmg); else if (e.what === 'pop') { sfx.play('pop'); gemView?.on(e); dropFrom(e); } }
    // the two attacks: the gun while its button is held, the swing on its button's press
    for (const e of stepCombat(combat, player, enemies.list, alive && input.is('fire'), alive && input.was('melee'), dt, Wrun, Mrun, N, ground.solids)) {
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
    // the gems: thrown, landing, coming to him when he is near, taken
    for (const e of stepLoot(loot, player, dt, LT)) { gemView?.on(e); if (e.what === 'take') sfx.play('gem'); }
    if (combat.swing >= 0) { keepInArena(player, P, A); keepOff(player, P.radius, ground.solids); } // (the cut launches him forward: not out of the map, not into a rock)
    if (!hold.storm) stepStorm(storm, dt, S, stormRng); // (it only blows: no rule of the fight changes)
    // the camera goes with him - as far as the edge rocks (heldAt); as he dies it goes in on him
    if (!CAM.still && !hold.camera) followCamera(cam, heldAt([player.x, player.z], CAM, R.fov, camera.aspect, A.size, cam.d), alive ? CAM : DYING, dt);
    settleCamera(cam, CAM, dt);
    updateEnding(dt);
  } else if (flow.state === 'paused' && input.was('pause')) flow.go(pausedFrom);
  else if (flow.state === 'ready' && !wipe.on && !entering && input.was('padPlay')) padStart();
  screenFx.fps = stopNow() ? P.view.stop.fps : 0;
  screenFx.update(dt);
  slidePicture();
  showNow();
  updateEnter(dt);
  floppy.update(dt);
  menuLayer.update(dt, stopNow(), window.innerWidth, window.innerHeight); // (the menus, painted under the look)
  const cardsUp = draft.state !== 'none'; // (the cards are up: the battle's picture stands still behind them)
  waveBar.root.style.visibility = cardsUp ? 'hidden' : ''; // (the designer: "the upper wave bar should disappear when this is happening")
  const vdt = (flow.state === 'playing' && !cardsUp) || flow.state === 'hub' ? dt : 0;
  draftView?.update(roomOn || spaceOn ? NO_DRAFT : draft, flow.state === 'playing' ? dt : 0, stopNow() ? P.view.stop.fps : 0);
  drawArrival(vdt);
  playerView?.update(player, roomOn ? null : combat, vdt, roomOn ? hubY : ground.heightAt(player.x, player.z));
  if (roomOn) { hubView.update(dt, player.x !== roomAt[0] || player.z !== roomAt[1]); roomAt[0] = player.x; roomAt[1] = player.z; drawShip(vdt); }
  const stopOn = stopNow(); looks.setHeld(stopOn); // (the enemies, the shots and the sand are in stop-motion with him: the same switch)
  fight?.update(enemies, combat, player, vdt, stopOn, P.view.stop.fps);
  if (slashT >= 0) slashT += vdt; // (the crescent goes by the time since the swing began: it outlives the swing)
  slashFx?.set(slashT >= 0 ? slashT / M.time : -1, player.x, ground.heightAt(player.x, player.z), player.z, player.yaw);
  shotFx?.update(combat, vdt, mouthNow(), camera, W.fx.stop.on && stopOn);
  gemView?.update(loot, player, vdt, camera, stopOn, P.view.stop.fps); // (the gems, their light paths)
  burstFx?.update(enemies, camera, vdt, stopOn, P.view.stop.fps); // (the holes they break out of, their earth and dust)
  // the storm: its sand over the picture, the sun dimmed by it, the wind heard (not in the menus)
  const gust = gustOf(storm.t, S);
  stormView?.update(storm, cam.x, cam.z, gust, S.stop.on && stopOn);
  sun.intensity = R.sun.intensity * (1 - S.dim * (stormView ? stormView.k : storm.k)); // (the storm's strength as drawn: held with its sand)
  // the wave's bar, and how broken the screen is (only over the planet: in the ship he is whole)
  waveBar.update(waveShare(waves, enemies), vdt, stopOn ? P.view.stop.fps : 0);
  hitFx = Math.max(0, hitFx - vdt / R.looks.harm.hit);
  looks.setHarm(roomOn || spaceOn ? 0 : player.dead >= 0 ? R.looks.harm.dead : harmOf(player, P), roomOn || spaceOn ? 0 : hitFx, N.seed % 97);
  sfx.wind(flow.state === 'playing' && !cardsUp ? storm.k * gust * S.sound : 0);
  placeCamera();
  // the wave's bar, drawn in the battle's picture under the look (src/world/waveBarView.js): hung on this frame's camera
  waveView?.update(!roomOn && !spaceOn && !cardsUp && !document.body.classList.contains('noUi'), vdt, window.innerWidth, window.innerHeight, stopOn);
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
  splashView?.setSize(w, h);
  draftView?.setSize(w, h);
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
const hold = { enemies: false, storm: false, camera: false }, STILL = { ...N, speed: 0 }; // (the tests: no more enemies come, and those there stand still)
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
  // (the bar in the wacky yellow: index.html, .ld-inner in src/styles.css; its letters shown once Goblin One is in)
  const bar = $('ldBar');
  Promise.race([document.fonts?.load('40px "Goblin One"'), new Promise((r) => setTimeout(r, 1500))]).catch(() => {}).then(() => bar.classList.add('lt'));
  const step = async (k) => {
    bar.style.setProperty('--k', k);
    bar.classList.remove('hit'); void bar.offsetWidth; bar.classList.add('hit'); // (a knock at each step, as the wave bar's at a kill)
    await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
  };
  await step(0.1);
  await Promise.all([loadModels(), lettersReady()]);
  await step(0.4);
  // (with more rocks behind the belt wherever the picture can still look: the camera stops at the edge rocks)
  arena = buildArena(A, ground, R.sun.from, CAM.edge && !CAM.still ? seenPast(CAM, R.fov, CAM.edge.widest, A.size) : []);
  scene.add(arena.group);
  // (the ground with its pebbles and loose bones painted into one picture, the things themselves gone: src/world/landPaint.js)
  if (A.paint?.on) arena.painted = paintLand(renderer, arena, A, ground, [hemi, sun, fill], SH);
  // (Roblin's model; the stand-in of blocks only if it did not load)
  playerView = model('roblin') ? buildRoblin(model('roblin'), P, W, M, H.cup) : buildPlayer(P.coat, M, W);
  scene.add(playerView.group);
  // (the enemies: Gem Gnawers, all of them one object; the stand-ins of blocks only if the model did not load)
  fight = (model('gnawer') && buildGnawers(model('gnawer'), N, ground.heightAt)) || buildFight(N, W, M, ground.heightAt);
  scene.add(fight.group);
  shotFx = buildShotFx(W, ground.heightAt); // (the gun's shot: its flash, bolt, trail and where it lands - all made now)
  renderer.initTexture(shotFx.sheet);
  scene.add(shotFx.mesh);
  slashFx = buildSlashFx(M); // (the cut's crescent of wind: made now, shrunk to nothing until a cut)
  renderer.initTexture(slashFx.sheet);
  scene.add(slashFx.mesh);
  // the holes the enemies break out of: the ground is drawn first of all and the pits right after it (they are
  // seen THROUGH it: src/fx/burstFx.js), then everything else
  // (the pebbles with the ground: one lying where a hole opens is then not seen hanging over the pit)
  arena.group.traverse((o) => { if (/^ground/.test(o.name) || /^pebble/.test(o.name)) o.renderOrder = -2; });
  burstFx = buildBurstFx(N, ground.heightAt, grainTexture(A.land?.seed ?? 7), R.sun.from);
  renderer.initTexture(burstFx.sheet);
  scene.add(burstFx.group);
  gemView = model('gem') && buildGems(model('gem'), LT, ground.heightAt); // (the gems: five shapes and their lights, all made now, none showing)
  if (gemView) { renderer.initTexture(gemView.sheet); scene.add(gemView.group); }
  teleportFx = buildTeleportFx(TP); // (the beam that brings him down: made now, nothing of it until then)
  for (const t of teleportFx.textures) renderer.initTexture(t);
  scene.add(teleportFx.group);
  // the upgrade cards and their crate: a scene of its own, drawn over the battle's by a pass right after the world's
  if (model('card') && model('crate')) {
    draftView = buildDraft(model('card'), model('crate'), DR);
    draftView.setSize(window.innerWidth, window.innerHeight);
    for (const t of draftView.textures) renderer.initTexture(t);
    composer.insertPass(draftView.pass, 1);
    draftView.update({ state: 'choose', t: 0, cards: DR.offer, focus: 1, picked: -1 }, 0, 0); // (up, one card lit: compiled and drawn below, behind the cover)
  }
  blood = buildScreenBlood(CONFIG.blood); // (his blood on the screen: its picture made now, empty)
  renderer.initTexture(blood.texture);
  looks.setBlood(blood.texture, CONFIG.blood.see);
  stormView = buildStorm(S); // (the sandstorm's haze and grains: there from the start, see-through in the calm)
  stormView.setSize(window.innerWidth, window.innerHeight);
  scene.add(stormView.group);
  if (model('hub')) { hubView = buildHub(model('hub'), H); hubView.setSize(window.innerWidth, window.innerHeight); shipView = buildShip(hubView, H); if (H.plate.world) { plateView = buildPlate(shipView.group, hubView.camera, H.plate); hub.plate.style.visibility = 'hidden'; } if (H.upgradesBox.world) upgradesView = buildUpgradesBox(hub, shipView.group, hubView.camera, H.upgradesBox); }
  if (CONFIG.wave.view.world) waveView = buildWaveBar(scene, camera, waveBar, CONFIG.wave.view); // (the wave's bar in the battle's picture)
  if (hubView) glass3d = glassInRoom(); // (where the travel screen's glass edge lies in the room: found here, behind the loading cover - it takes about 0.15 s)
  if (shipView) subView = buildSubtitle(shipView.group, hubView.camera, H.lines.view); // (what Roblin says, in the picture)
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
  if (draftView) { try { renderer.compile(draftView.behind, draftView.camera); await (renderer.compileAsync ? renderer.compileAsync(draftView.scene, draftView.camera) : renderer.compile(draftView.scene, draftView.camera)); } catch { /* on first draw instead */ } }
  composer.render(); // (and drawn once: some programs are only finished on first use)
  draftView?.update(draft, 0, 0); // (the crate away again)
  // the hub's room the same way, with Roblin standing in it: its lamps make shaders of their own for it and for him
  if (hubView) {
    castShadows(hubView.scene);
    showNow('room'); // (with the cup in his hand, its steam, the door's light: all as they will be)
    playerView.update({ ...player, x: H.stand[0], z: H.stand[1] }, null, 0, hubView.floorY);
    drawShip(0);
    castShadows(hubView.scene);
    renderer.setRenderTarget(composer.readBuffer);
    try { await (renderer.compileAsync ? renderer.compileAsync(hubView.scene, hubView.camera) : renderer.compile(hubView.scene, hubView.camera)); } catch { /* on first draw instead */ }
    composer.render();
    showNow('map');
    playerView.update(player, combat, 0, ground.heightAt(player.x, player.z));
  }
  // and the splash's ship in space, the same way: her own lights make her own shaders
  if (model('ship')) {
    splashView = buildSplash(model('ship'), SPL, renderer);
    splashView.setSize(window.innerWidth, window.innerHeight);
    showNow('space');
    splashView.update(0, NOT_FLYING);
    renderer.setRenderTarget(composer.readBuffer);
    try { await (renderer.compileAsync ? renderer.compileAsync(splashView.scene, splashView.camera) : renderer.compile(splashView.scene, splashView.camera)); } catch { /* on first draw instead */ }
    composer.render();
    showNow('map');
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
    get menus() { return { ...menuLayer.state, slot, pickedSlot, slots: SLOTS.map((i) => !!readSlot(i)), cursor: document.documentElement.style.getPropertyValue('--cursor').trim() === CURSOR.aim.trim() ? 'aim' : document.documentElement.style.getPropertyValue('--cursor').trim() === CURSOR.ear.trim() ? 'ear' : 'other' }; },
    get player() { return { ...player }; },
    get aim() { return { ...aim }; },
    get combat() { return { shots: combat.shots.length, swing: combat.swing, wait: combat.wait }; },
    get enemies() { return enemies.list.map((e) => ({ ...e })); },
    get tally() { return { ...tally }; },
    get fx() { return { ...fight.state, ...shotFx.state, slash: slashFx.state.frame, slashAt: slashFx.state.at, sweep: slashFx.state.frame >= 0, dust: slashFx.state.dust, dustAt: slashFx.state.dustAt, rush: slashFx.state.rush }; },
    get cam() { return { ...cam }; },
    get muzzle() { const v = mouthNow(); return v ? [v.x, v.y, v.z] : null; }, // (the pistol's mouth as drawn)
    get stopMotion() { return playerView.stopMotion?.() ?? null; }, get poses() { return playerView.poses ?? null; }, get roblinFaces() { return playerView.faces ?? null; },
    get storm() { return { ...storm, drawnAt: stormView.time }; },
    get sounds() { return played.slice(); },
    get tunes() { return tunes.slice(); }, get music() { return { want: sfx.musicWant, now: sfx.musicNow?.name ?? null, loaded: Object.entries(sfx.musicBuf || {}).filter(([n, b]) => Object.keys(b).length === Object.keys(sfx.layersOf(CONFIG.audio.music.tracks[n])).length).map(([n]) => n), level: sfx.musicLevel, stage: sfx.musicStageNow ?? 1, layers: Object.fromEntries(Object.entries(sfx.musicNow?.layers || {}).map(([k, g]) => [k, g.gain.value])), parts: sfx.musicNow?.srcs.length ?? 0, peak: sfx.musicPeak() }; },
    get look() { return looks.look(); },
    // the menus: the slot played and its profile (a copy), the run's mode and numbers, the hub and the wipe
    get slot() { return slot; }, get profile() { return profile && JSON.parse(JSON.stringify(profile)); },
    get run() { return { mode: runMode, gun: Wrun.damage, melee: Mrun.damage }; },
    get hubOn() { return hub.on; }, get upgradesOn() { return hub.upgradesOn; }, get wipe() { return wipe.state; },
    // the ship: what it is doing, the spot he is near, what the room's added parts show, the screen's effects,
    // the arrival, the holes
    get ship() { return { ...ship, near: nearSpot, pad: byPad, y: hubY, screen: travelScreen.state, holding: playerView.holding?.() ?? null, view: shipView?.state ?? null }; },
    get screenFx() { return screenFx.state; }, get subtitle() { return subtitle.state; }, get subtitleView() { return subView?.state ?? null; }, get planetOpen() { return PLANETS.map((_, i) => planetOpen(i)); }, get teaching() { return hub.teaching; }, get upgradesBox() { return upgradesView?.state ?? null; }, get waveView() { return waveView?.state ?? null; }, get plate() { return plateView && { ...plateView.state, html: hub.shown, htmlSeen: getComputedStyle(hub.plate).visibility !== 'hidden' }; },
    // the splash: is the ship in space what is drawn, where the camera is on its way in, how black the picture is; the autosave's floppy
    get splash() { return { on: spaceOn, shown, entering: entering && { ...entering }, dark: Number(enterDark.style.opacity || 0), menu: Number(splash.main.style.opacity || 1), title: { ...splash.signal.state }, view: splashView && { ...splashView.state, dist: splashView.dist } }; },
    get floppy() { return floppy.state; }, get musicFar() { return sfx.musicFarK ?? 0; },
    get splashScene() { return splashView?.scene; }, get splashCamera() { return splashView?.camera; },
    // the waves and their bar; how hurt he is and what the screen shows of it; the run's end
    get waves() { return { ...waves, left: enemies.left ?? null, share: waveShare(waves, enemies) }; }, get waveBar() { return waveBar.state; },
    get harm() { return { hp: player.hp, k: harmOf(player, P), shown: looks.harm(), stains: blood.state.stains, dead: player.dead }; },
    get ending() { return ending ? { ...ending } : null; }, get tvBack() { return tvBack; }, get rocksBehind() { return arena.behind; },
    get intro() { return intro ? { ...intro } : null; }, get beam() { return { t: beamT, ...teleportFx.state, scale: playerView.group.scale.toArray() }; },
    get draft() { return { ...draft, taken: { ...draft.taken }, due: draftIn, mods: draftMods(draft.taken, DR), view: draftView && { ...draftView.state, cards: draftView.cards.map((_, i) => draftView.onPage(i)) } }; },
    get loot() { return { got: loot.got, list: loot.list.map((g) => ({ ...g })), view: gemView?.state ?? null }; },
    get holes() { return enemies.holes.map((h) => ({ ...h })); }, get bursts() { return burstFx.state; },
    planetOnPage(i) { return shipView.planetOnPage(i, window.innerWidth, window.innerHeight); }, get slidPicture() { return slid || (roomOn && hubView.slid); },
    // the hub's room: is it what is drawn, its parts and lamps by name, where its floor is under him
    get room() { return hubView && { on: roomOn, roblinIn: playerView.group.parent === hubView.scene, parts: (() => { const n = []; hubView.room.traverse((o) => { if (o.name) n.push(o.name); }); return n; })(), lamps: hubView.lamps.map((l) => ({ name: l.name, shadow: l.castShadow, intensity: l.intensity })), floorY: hubView.floorY, shadowDraws: hubView.shadowDraws }; },
    get hubScene() { return hubView?.scene; }, get hubCamera() { return hubView?.camera; },
    get screen() { return screenState ? { ...screenState } : null; },
    camera, renderer, THREE, composer, // (the flicker test reads the scene's faces with these: tools/lib/find-fights.mjs)
    scene,
    // how many shader programs the renderer has made (play must not add any: no hitch)
    get programs() { return renderer.info.programs?.length ?? -1; },
    // a point on the floor, in page pixels
    groundOnPage(x, z) { return toPage(new THREE.Vector3(x, ground.heightAt(x, z), z).project(camera)); },
    get land() { return { solids: ground.solids.map((s) => ({ ...s })), craters: ground.craters.map((c) => ({ ...c })), drawn: arena.count, painted: arena.painted ?? null }; },
    heightAt: (x, z) => ground.heightAt(x, z),
    pointOnPage(x, y, z) { return toPage(new THREE.Vector3(x, y, z).project(viewCamera())); },
    debug: {
      // the camera looking at (x, z) from d m, at once (the flicker test's views)
      view(x, z, d = cam.d) { cam.x = x; cam.z = z; cam.d = d; placeCamera(); },
      // the film clock: on/off; tick(dt): the game moved on by dt s and drawn (a promise)
      film(on) { film.on = on; },
      tick(dt) { film.dt = dt; return new Promise((r) => { film.drawn = r; }); },
      put(x, z) { player.x = x; player.z = z; if (!CAM.still) { const at = heldAt([x, z], CAM, R.fov, camera.aspect, A.size, cam.d); cam.x = at[0]; cam.z = at[1]; } },
      // the enemies: none come and none move (hold), all gone (clear), one put at (x, z) with hp
      hold(on) { hold.enemies = on; },
      camHold(on) { hold.camera = on; }, // (the camera stays where view() put it)
      giveXp(n) { giveXp(n); }, // (XP for the slot's profile now)
      titleWrite() { splash.signal.write(); }, // (the splash's name is written in again, now)
      look(n) { looks.setLook(n); }, // (the look over the picture: 0 on, -1 nothing at all - to compare)
      // the weather: a storm begins now (true) or dies down now (false); stormHold: the weather's clock stands
      storm(on) { callStorm(storm, on); },
      stormHold(on) { hold.storm = on; },
      clear() { enemies.list.length = 0; },
      kill(id) { const e = enemies.list.find((q) => q.id === id); if (e && e.dead < 0) { e.hp = 0; e.dead = 0; } }, // (it dies now)
      gem(x, z) { dropFrom({ x, z }); }, // (a gem thrown from there)
      cards() { draftIn = 0.001; }, // (the crate with its cards comes now)
      enemy(x, z, hp = N.hp) { const e = { id: enemies.id++, x, z, yaw: 0, hp, flash: 0, vx: 0, vz: 0, dead: -1, phase: 0, rise: 0, under: false, atk: -1, wait: 0 }; enemies.list.push(e); return e.id; },
      heal() { player.hp = P.hp; player.safe = 0; player.hurt = -1; hitFx = 0; blood?.clear(); }, // (whole again, the glass wiped: the tests)
      hurt(n = 1) { player.safe = 0; hurtHim(n); }, // (a blow on him now, whatever his safe moment)
      // wave n begins now: what is there is gone, the rest before it is over
      wave(n) { enemies.list.length = 0; enemies.left = 0; waves.n = n - 1; waves.state = 'rest'; waves.t = 0; },
      // a battle at once, as the tests that are not about the ship need it (no travel, no arrival)
      battle(mode = 'story') { startRun(mode); },
      // the ship: he is stood at (x, z); she has travelled already (the door works)
      shipPut(x, z) { player.x = x; player.z = z; hubY = shipHeight(x, z, H.walk.steps); },
      shipArrive(mode = 'story') { ship.mode = mode; ship.warp = H.travel.warp; ship.arrived = true; ship.over = ship.to = 0; },
      // planet i's wave 10 is won (as the Story's win does it): the next opens; she may travel on if she is over it
      planetWon(i = 0) { if (!profile) return; if (!(profile.won ||= []).includes(i)) profile.won.push(i); if (ship.over === i) ship.free = true; PLANETS.forEach((_, j) => shipView?.opened(j, planetOpen(j))); },
    },
  };
}

boot();
