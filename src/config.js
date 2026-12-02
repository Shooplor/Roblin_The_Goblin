// ALL of the game's tuning numbers (camera, movement, the test floor, the look, the sound) in one place,
// each with a comment on what it does. Game code has no "magic" numbers: it reads them from here.
// (Everything here is a STARTER value from the engine, to tune with the designer by playing.)
export const CONFIG = {
  title: 'Roblin the Goblin', // working name, from the folder (the designer names the game)
  // the version: bumped with every build (0.0.0.N); shown on the start panel and in the pause menu
  meta: { version: '0.0.0.8' },

  // ---------------------------------------------------------------- the picture
  render: {
    maxPixelRatio: 1.5,
    fov: 16,                 // a long lens from far off: near and far things almost the same size (the first Diablo has no perspective at all)
    near: 0.5,
    far: 200,
    fogColor: 0x3a1c16,      // the dusty air far off, round the map
    fogDensity: 0.0022,      // (thin: the camera stands far off, over the whole map)
    exposure: 1.0,
    samples: 4,              // smooth edges (antialiasing): 0 = off
    // the glow round what is brighter than white: strength, how far it spreads, from how bright up
    bloom: { on: true, strength: 0.32, radius: 0.5, threshold: 1.25 },
    // The PS1 filter of the earlier games (src/render/retro.js, ps1.js). OFF: this game is not PS1 style
    // (the designer, 2026-12-02: "the style won't be PlayStation 1, it will be a higher polygon game").
    // The code stays (the decals' and overlays' depth helpers live in ps1.js); nothing here is tuned.
    ps1: { on: false, fogScale: 1.0, fogColor: 0x141416, vertexSnap: 1, affine: true, lines: 320, scanlines: 0.18, aberration: { center: 0.15, edge: 0.45 } },
    hemiSky: 0xf2d9c4, hemiGround: 0x8a4a34, hemiIntensity: 1.1, // soft light from above, and off the floor
    // the main light and its shadows: from above and a little from the left of the picture, so a figure's
    // shadow falls to its right (seen, not hidden behind it)
    sun: { color: 0xfff4e2, intensity: 2.3, from: [2, 19, 14] },
    // a fill from the other side, without shadows
    fill: { color: 0xeef0ff, intensity: 0.9, from: [13, 9, 2] },
    // shadows round what the camera looks at (area: metres each way; a camera that stands still gets the
    // whole map instead). soft: soft edges (radius: how soft)
    shadows: { on: true, size: 2048, area: 17, bias: -0.0004, normalBias: 0.03, soft: true, radius: 3 },
  },

  // ---------------------------------------------------------------- the camera
  // Looks down at 45 degrees (the designer, 2026-12-02: "a 45 degrees camera"), across the map's corner
  // (the map a diamond, 32 m: the designer's pick, picture 1), CLOSE on Roblin (the designer, V0.0.0.3:
  // "zoomed in a lot more ... much more close and personal") - so close that the whole map no longer
  // fits, and it goes with him again. (V0.0.0.2 stood still over the whole map: still: true, frameMap.)
  // yaw: turned round the floor (degrees; 45 = looks across the corner, 0 = straight up the floor);
  // pitch: how far down it looks. still: true = it stands as near as it can with the whole map in the
  // picture, whatever the window's shape; around: metres round the map kept in the picture too;
  // headroom: how tall a thing on the far edge may be and still show whole (m).
  // With still: false it follows the player instead: distance: metres from the point it looks at;
  // follow: how quickly it goes after him (bigger = quicker).
  // (distance 54 with the long lens, render.fov 16: about 15 m of floor from the picture's top to its
  // bottom, he about a ninth of its height. Bigger = further off. V0.0.0.3 had 44: the designer asked
  // for "a little bit more zoomed out".)
  // kick: metres the picture is thrown back by each shot, away from where he fires (the designer,
  // V0.0.0.6: yes to a camera kick; the sizes are the programmer's); kickMost: the furthest the kicks may
  // add up to (m); kickStop: how quickly it comes back (bigger = quicker). (V0.0.0.7 had 0.14 and 0.3: the
  // designer, "much less" - the shot is to be felt in his animation, not in a shaking camera.)
  camera: { yaw: 45, pitch: 45, still: false, around: 1.5, headroom: 2.4, distance: 54, follow: 5, kick: 0.05, kickMost: 0.1, kickStop: 16 },

  // ---------------------------------------------------------------- the map (a STAND-IN, made in code)
  // One static map on a desolate red planet (the designer, 2026-12-02): rocks round its edges stop the
  // player going further. size: [x, z] metres he can walk; tile: metres a tile of the ground's texture;
  // ground: metres of ground drawn past the edge. rocks: n how many, size [from, to] metres, band: how
  // deep the belt of rocks is past the edge (m), seed picks them. (32 m: the programmer's guess for a
  // camera that shows all of it - the bigger the map, the smaller he is on the screen.)
  arena: { size: [32, 32], tile: 4, ground: 40, colors: { floor: 0xb5553a, rock: 0x8a3f2c, rockDark: 0x5e2a20 },
    rocks: { n: 190, size: [1.2, 3.8], band: 7, seed: 4 } },

  // ---------------------------------------------------------------- the player (a STAND-IN figure of blocks)
  // speed: the run, m/s; radius: the room it takes (kept that far off the walls); turn: how quickly it
  // turns to where it aims or goes (bigger = quicker); start: [x, z].
  // twist: the most the legs may be turned away from the upper body, degrees (the two halves never come
  // apart: src/game/player.js); legTurn: how quickly the legs turn.
  player: {
    speed: 5, radius: 0.45, turn: 14, start: [0, 0], coat: 0x5a8a4a,
    // pushStop: how quickly a shove along the floor (his gun's kick: weapon.recoil) dies away (bigger = a
    // shorter slide: he slides recoil / pushStop metres for each shot)
    pushStop: 14,
    twist: 55, legTurn: 12,
    // walk and run (carried over from Kostarium: a light push of the stick walks, a full push runs;
    // src/game/gait.js). walk: m/s; walkUpTo / runFrom: up to which push (0..1) it walks, from which it
    // runs; accel / stop: how fast it gets up to speed and how fast it stops; stride: metres gone in one
    // round of two steps (for a model's walk and run clips, so its feet don't slide).
    walk: 1.6, walkUpTo: 0.55, runFrom: 0.9, accel: 10, stop: 18,
    // (Roblin's clips: 0.78 m a round walking and 2.0 m running, 0.62 and 1.4 m backwards, as built 1.25 m
    // tall - times scale)
    stride: { walk: 1.12, run: 2.88 }, strideBack: { walk: 0.89, run: 2.02 },
    // Roblin's model (src/world/roblinView.js). scale: he is built 1.25 m tall and drawn this much bigger,
    // as tall as the stand-in the camera was set for (1.8 m: the programmer's choice, not the designer's).
    scale: 1.44,
    // view: how his clips are mixed. blend: how quickly one melts into another (bigger = quicker); shotIn:
    // the same for a shot's kick coming over the rest (so quick that a single shot kicks whole); cutIn /
    // cutOut: the same for the machete's cut coming over the rest and leaving; grab / put: the parts of the
    // cut's clip (0..1) between which the machete is in his hand; cutAt: a moment of it with the machete
    // surely in his hand; metal: the most "metal" a material may be (there is no sky to mirror: more goes black).
    view: { blend: 12, shotIn: 90, cutIn: 40, cutOut: 14, grab: 0.158, put: 0.842, cutAt: 0.45, metal: 0.35 },
  },
  // the controller (a PS5 DualSense or any other). dead: how much of the stick's way does not count (a
  // stick never rests at exactly 0); aimDead: the same for the right stick, which aims.
  pad: { dead: 0.15, aimDead: 0.3 },

  // ---------------------------------------------------------------- the two attacks (FIRST GUESSES: src/game/combat.js)
  // The gun, on a button HELD (R2 / the left mouse button). rate: shots a second; speed: m/s; range: how
  // far a shot flies (m); damage: per shot; radius: the shot's own size (m); muzzle: how far in front of
  // him it leaves the gun (m), height: how high (m); knock: how hard it pushes what it hits (m/s);
  // color / length / width: the shot as drawn; flash: seconds the muzzle flash shows. recoil: how hard each
  // shot shoves HIM back along the floor (m/s; the designer, V0.0.0.6: yes to a push back - 0.45 with
  // player.pushStop 14 is about 3 cm a shot, 0.2 m/s while the gun is held: the programmer's numbers;
  // V0.0.0.7 had 1.2, the designer: "much less").
  weapon: { rate: 7, speed: 38, range: 26, damage: 1, radius: 0.12, muzzle: 0.8, height: 0.9, knock: 1.5, color: 0x9dff5a, length: 1.3, width: 0.14, flash: 0.05, recoil: 0.45 },
  // The melee swing, on a button PRESS (R1 / the right mouse button / Space). range: how far it reaches
  // (m); arc: how wide, degrees; damage; time: how long the swing lasts (s); hitAt: when in it the blow
  // lands (s) - 0.6 and 0.25 since V0.0.0.5: the whole of Roblin's draw, cut and sheathe, the blow in the middle of
  // the cut (0.32 and 0.1 before; the programmer's numbers); rest: seconds before the next may start; knock: how hard it throws what it hits (m/s).
  melee: { range: 2.4, arc: 130, damage: 3, time: 0.6, hitAt: 0.25, rest: 0.08, knock: 9, color: 0xfff1c2 },

  // ---------------------------------------------------------------- the enemies (STAND-INS: src/game/enemies.js)
  // They come in from every side at the player and stop when they reach him. They do not hurt him yet
  // (health and the waves are not designed). max: how many at once; first / every: seconds until the
  // first, and between one and the next; speed m/s; radius: its size; stop: how near the player it
  // stops (m, from its edge); hp; turn: how quickly it turns; steps: its walk, cycles a second;
  // outside: how far past the map's edge it appears (m); flash: seconds it shows white when hit;
  // knockStop: how quickly a knock dies away; fall: seconds its death takes; rounds: how many times a
  // frame a crowd is pushed apart (more = less squeezing together).
  enemies: { max: 28, first: 1.5, every: 0.9, speed: 2.6, radius: 0.5, stop: 0.55, hp: 3, turn: 8, steps: 1.8, outside: 9, flash: 0.1, knockStop: 7, fall: 0.3, rounds: 4, seed: 12, colors: { body: 0x6b4a78, head: 0xd8c8a0, flash: 0xffffff } },

  // ---------------------------------------------------------------- the models
  // .glb models loaded at boot (src/render/models.js): { name: { glb, texture, textures: {...} } }.
  // Each is built by a script in tools/ (assets/models/README.md).
  models: { roblin: { glb: 'assets/models/roblin.glb', texture: 'assets/models/roblin_cloth.png' } },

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
