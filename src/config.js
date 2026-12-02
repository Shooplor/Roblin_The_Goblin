// ALL of the game's tuning numbers (camera, movement, the test floor, the look, the sound) in one place,
// each with a comment on what it does. Game code has no "magic" numbers: it reads them from here.
// (Everything here is a STARTER value from the engine, to tune with the designer by playing.)
export const CONFIG = {
  title: 'Roblin the Goblin', // working name, from the folder (the designer names the game)
  // the version: bumped with every build (0.0.0.N); shown on the start panel and in the pause menu
  meta: { version: '0.0.0.0' },

  // ---------------------------------------------------------------- the picture
  render: {
    maxPixelRatio: 1.5,
    fov: 40,                 // narrow: the camera stands high and looks down
    near: 0.5,
    far: 200,
    fogColor: 0x262b3d,      // what is seen round the floor
    fogDensity: 0.003,
    exposure: 1.0,
    samples: 4,              // smooth edges (antialiasing): 0 = off
    // the glow round what is brighter than white: strength, how far it spreads, from how bright up
    bloom: { on: true, strength: 0.32, radius: 0.5, threshold: 1.25 },
    // The PS1 filter of the earlier games (src/render/retro.js, ps1.js). OFF: this game is not PS1 style
    // (the designer, 2026-12-02: "the style won't be PlayStation 1, it will be a higher polygon game").
    // The code stays (the decals' and overlays' depth helpers live in ps1.js); nothing here is tuned.
    ps1: { on: false, fogScale: 1.0, fogColor: 0x141416, vertexSnap: 1, affine: true, lines: 320, scanlines: 0.18, aberration: { center: 0.15, edge: 0.45 } },
    hemiSky: 0xf7f2e6, hemiGround: 0x9c9482, hemiIntensity: 1.25, // soft light from above, and off the floor
    // the main light and its shadows: from above and a little from the left of the picture, so a figure's
    // shadow falls to its right (seen, not hidden behind it)
    sun: { color: 0xfff4e2, intensity: 2.3, from: [2, 19, 14] },
    // a fill from the other side, without shadows
    fill: { color: 0xeef0ff, intensity: 0.9, from: [13, 9, 2] },
    // shadows round what the camera looks at (area: metres each way). soft: soft edges (radius: how soft)
    shadows: { on: true, size: 2048, area: 17, bias: -0.0004, normalBias: 0.03, soft: true, radius: 3 },
  },

  // ---------------------------------------------------------------- the camera
  // Looks down at 45 degrees and follows the player (the designer, 2026-12-02: "a 45 degrees camera").
  // yaw: turned round the floor (degrees; 45 = looks across the corner, 0 = straight up the floor);
  // pitch: how far down it looks; distance: metres from the point it looks at; follow: how quickly it
  // goes after the player (bigger = quicker).
  camera: { yaw: 45, pitch: 45, distance: 22, follow: 5 },

  // ---------------------------------------------------------------- the test floor (a STAND-IN)
  // An empty floor to walk on until the game has a place of its own (the hub, an arena: docs/concept.md).
  // size: [x, z] metres; tile: metres a floor tile; wall: the rim's height and thickness.
  arena: { size: [40, 40], tile: 2, wall: { height: 1, thick: 0.6 }, colors: { floor: 0x8f958c, wall: 0x4a5560 } },

  // ---------------------------------------------------------------- the player (a STAND-IN figure of blocks)
  // speed: the run, m/s; radius: the room it takes (kept that far off the walls); turn: how quickly it
  // turns to where it aims or goes (bigger = quicker); start: [x, z].
  player: {
    speed: 5, radius: 0.45, turn: 14, start: [0, 0], coat: 0x5a8a4a,
    // walk and run (carried over from Kostarium: a light push of the stick walks, a full push runs;
    // src/game/gait.js). walk: m/s; walkUpTo / runFrom: up to which push (0..1) it walks, from which it
    // runs; accel / stop: how fast it gets up to speed and how fast it stops; stride: metres gone in one
    // round of two steps (for a model's walk and run clips, so its feet don't slide).
    walk: 1.6, walkUpTo: 0.55, runFrom: 0.9, accel: 10, stop: 18,
    stride: { walk: 0.9, run: 1.6 },
  },
  // the controller (a PS5 DualSense or any other). dead: how much of the stick's way does not count (a
  // stick never rests at exactly 0); aimDead: the same for the right stick, which aims.
  pad: { dead: 0.15, aimDead: 0.3 },

  // ---------------------------------------------------------------- the models
  // .glb models loaded at boot (src/render/models.js): { name: { glb, texture, textures: {...} } }.
  // Each is built by a script in tools/ (assets/models/README.md). None yet.
  models: {},

  // ---------------------------------------------------------------- letters and the cursor
  letters: { line: 9, lineSmall: 8, family: 'Jersey 10', wait: 4 }, // (src/core/pixelfont.js)
  cursor: { scale: 2, fill: '#ded4b8', edge: '#14140f', target: '#e8402c' }, // the game's cursor, drawn in pixels

  // ---------------------------------------------------------------- the sound
  // masterVolume; music: background music ({ file, gain }; empty = none); gap: one sound of a kind at
  // most every so many seconds.
  audio: { masterVolume: 0.7, music: { file: '', gain: 0.35 }, gap: 0.05 },

  // #debug in the address turns the tests' hooks on (window.__game)
  debug: { allowHash: 'debug' },
};
