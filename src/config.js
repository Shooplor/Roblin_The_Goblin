// ALL of the game's tuning numbers (camera, movement, the test floor, the look, the sound) in one place,
// each with a comment on what it does. Game code has no "magic" numbers: it reads them from here.
// (Everything here is a STARTER value from the engine, to tune with the designer by playing.)
export const CONFIG = {
  title: 'Roblin the Goblin', // working name, from the folder (the designer names the game)
  // the version: bumped with every build (0.0.0.N); shown on the start panel and in the pause menu
  meta: { version: '0.0.0.60' },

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
    // The LOOK over the finished picture (src/render/looks.js): SCORCHED - the air shimmering with heat, bleached
    // orange light, teal shadows, a glare from the sun's corner (the designer, 2026-12-02: "lets start with 7 - This
    // will be our starting point") - on FILM, with darker edges where the colours come apart ("the film one is going
    // great with our scorched one maybe tone the film down a bit. Also some vignette effect in the edges of the
    // screen with some chromatic abberation maybe?"). The numbers are the programmer's.
    // fps: how often the grain and the weave change (stop-motion, like Roblin).
    // film: grain - how strong the grain (0.11 was the mix the designer saw: "tone it down"); glow - the red glow
    //   round what is bright (1 was that mix); weave - how far the frame wanders, in pixels of a picture 720 high.
    // edge: dark - how much darker the very corner (0..1); from - where the darkening begins, of the way from the
    //   middle to the corner (0..1); apart - how far red and blue stand apart at the corner, in pixels of a picture
    //   720 high (nothing in the middle; it grows with the square of the way out). 9 until 2026-12-03 (the designer,
    //   seeing it over the plate: "the cromatic abberation in the edges is too strong").
    // lines: an old CRT screen's lines (the designer, 2026-12-03: "some old CRT scanlines ... but not too strong") -
    //   every: one dark line every so many pixels of a picture 720 high (3: 240 lines); dark: how dark it is (0..1).
    // (0.6 / 0.4 / 3 were the first: "not noticeable at all", the designer, 2026-12-03.)
    // harm: THE SCREEN BREAKS as he is hurt (the designer, 2026-12-03: "the screen getting damaged like a broken crt
    //   monitor"; every number is the programmer's) - at its worst: tear - how far a torn row jumps sideways, split -
    //   how far the colours come apart everywhere (both in pixels of a picture 720 high); snow - how much static
    //   covers the edges (0..1; less in the middle); bar - how dark the bar rolling up it; grey - how much colour
    //   drains; flicker - how much it dims from pose to pose. hit: s a blow's own jolt of all this lasts. dead: once
    //   he is dead the screen is only this broken (his death is to be SEEN; the blood stays).
    looks: { fps: 12, film: { grain: 0.06, glow: 0.6, weave: 0.5 }, edge: { dark: 0.8, from: 0.25, apart: 4 }, lines: { every: 3, dark: 0.2 },
      harm: { tear: 55, split: 5, snow: 0.3, bar: 0.3, grey: 0.3, flicker: 0.15, hit: 0.3, dead: 0.6 } },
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
  // edge: IT STOPS AT THE EDGE ROCKS (the designer, 2026-12-03: "move the camera until the edge rocks are shown and
  // then dont move it more than that even if the player is moving in that direction"; src/game/camera.js: heldAt) -
  // show: the picture never reaches further than this many metres past the map's edge (the belt of rocks is
  // arena.rocks.band deep); keep: but he stays in the picture - so many metres of floor between him and its
  // [sides, top, bottom] (in the map's corners this wins: more rocks stand where the picture then looks,
  // arena.rocks.past; the top's is the biggest: he and the wave's bar over him must both fit); widest: the widest window (width / height) those rocks are stood for. The programmer's numbers.
  // death: HE DIES, the camera goes in on him (the designer, 2026-12-03: "in the end a zoom in of the camera and the
  // death animation playing") - distance: how near; rate: how quickly (bigger = quicker).
  camera: { yaw: 45, pitch: 45, still: false, around: 1.5, headroom: 2.4, distance: 54, follow: 5, kick: 0.05, kickMost: 0.1, kickStop: 16,
    edge: { show: 5, keep: [1.6, 5.4, 1.2], widest: 2.4 }, death: { distance: 27, rate: 1.6 } },

  // ---------------------------------------------------------------- the map (made in code: src/world/arena.js)
  // One static map on a desolate red planet (the designer, 2026-12-02): rocks round its edges stop the
  // player going further. size: [x, z] metres he can walk; tile: metres a tile of the ground's texture;
  // ground: metres of ground drawn past the edge. rocks: n how many, size [from, to] metres, band: how
  // deep the belt of rocks is past the edge (m), seed picks them. (32 m: the programmer's guess for a
  // camera that shows all of it - the bigger the map, the smaller he is on the screen.)
  // colors: the ground (floor), its drifts of pale dust and of darker ground, the scorched bowl of a
  // crater; rocks from dark to light; bones from clean to stained.
  arena: { size: [32, 32], tile: 5, ground: 40,
    // THE PAINTED GROUND (the designer, 2026-12-03: "can't we just have one big static 2D render of the 3D scenery";
    // src/world/landPaint.js): at boot the ground and the small things lying on it are drawn once from straight
    // above, lit and with their shadows, into one picture, and from then on the ground is that picture on a
    // coarser mesh - the things themselves are no longer drawn. on: false = everything real, as before.
    // size: the picture's side (pixels); reach: metres past the scatter's reach it covers (beyond: the old ground);
    // cell: metres between the painted ground's lines; kinds: what is painted into it (the beginnings of the
    // names in src/world/arena.js - only what lies flat and small: what stands up stays real); shadow: the side
    // of the shadows' picture while it is painted; room: how much brighter than white the picture can hold.
    // grey: how much of the painted ground's colour is drained (the designer, 2026-12-03: "desaturate the color of the
    // background image please so that I can see them better" - the gems; 0.5 is the programmer's)
    paint: { on: true, size: 4096, reach: 3, cell: 0.3, kinds: ['pebble', 'bone', 'rib'], shadow: 4096, room: 2, grey: 0.5 },
    colors: { floor: 0xb5553a, floorPale: 0xd08a5c, floorDark: 0x86382a, scorch: 0x4a2620, rock: 0x8a3f2c, rockDark: 0x5e2a20, bone: 0xe6d9b8, boneDark: 0xa8845e },
    // (past / thick: behind the belt, wherever the picture can still look - the map's corners - more rocks stand,
    // from `front` to `past` metres past the edge, `thick` times as thickly as the belt's back rows: camera.edge)
    rocks: { n: 190, size: [1.2, 3.8], band: 7, seed: 4, past: 20, thick: 2.6, front: 2.6 },
    // THE LAND (the designer, 2026-12-02: uneven ground, rocks, holes, bones; every number here is the
    // programmer's - src/game/ground.js). seed picks it all. roll / bumps: [how high (m, each way), how
    // wide (m)] the ground's long rolls and its small bumps. cell: metres between the ground mesh's
    // lines, out to "fine" metres past the map's edge (wider beyond). relief: the slopes painted into the
    // ground's colour, so they read from above: [how strongly, the most it darkens, the most it lightens]. clear: metres round where he
    // starts with nothing standing; edge: how far from the map's edge what stands is kept; gap: the least
    // room between two things that stand (he and the enemies must get through).
    // craters / pocks (the holes: big bowls and small ones): n how many, radius [from, to] m, depth
    // [from, to] as a part of the radius, rim: the ring thrown up round it, as a part of the radius.
    // rocks: the larger rocks that STAND IN THE WAY (he, the enemies and the shots stop at them): n,
    // radius [from, to] m. ribs: the great rib cages, in the way too (shots fly through): n, length and
    // radius (half its width) m.
    land: { seed: 21, start: [0, 0], clear: 4.5, edge: 2.5, gap: 2.4, cell: 0.16, fine: 2.5,
      roll: [0.24, 9], bumps: [0.05, 1.7], relief: [2.2, 0.5, 0.4],
      craters: { n: 6, radius: [1.3, 2.5], depth: [0.12, 0.17], rim: 0.045 },
      pocks: { n: 20, radius: [0.35, 0.75], depth: [0.13, 0.2], rim: 0.05 },
      rocks: { n: 8, radius: [0.55, 1.0] }, ribs: { n: 2, length: 2.8, radius: 0.72 } },
    // WHAT LIES ON IT (only drawn: nothing here is in anyone's way - src/world/arena.js). reach: metres
    // past the map's edge it is strewn; pebbles / stones: how many, pebble / stone: [from, to] m across;
    // gather: the part of the pebbles that lies round stones, rocks and craters; rockTall: the least a
    // rock that stands is tall (m: over a shot's height). fallen: places where a body's bones lie
    // together; bones / skulls: loose ones; arms: rocks with an arm and a skull at their foot; clear:
    // metres round the middle with no bones; cageDeep / bigRibsDeep: how deep the rib cages lie (m);
    // bigRibs: the great rib cage's pairs, each as a part of land.ribs.radius.
    scatter: { seed: 9, reach: 5, pebbles: 1300, pebble: [0.05, 0.15], stones: 80, stone: [0.2, 0.42], gather: 0.4, rockTall: 1.45,
      fallen: 6, bones: 9, skulls: 3, arms: 4, clear: 2.5, cageDeep: 0.26, bigRibsDeep: 0.3, bigRibs: [0.7, 0.9, 1, 1, 0.94, 0.8, 0.6] } },

  // ---------------------------------------------------------------- the player (a STAND-IN figure of blocks)
  // speed: the run, m/s; radius: the room it takes (kept that far off the walls); turn: how quickly it
  // turns to where it aims or goes (bigger = quicker); start: [x, z].
  // twist: the most the legs may be turned away from the upper body, degrees (the two halves never come
  // apart: src/game/player.js); legTurn: how quickly the legs turn.
  player: {
    speed: 5, radius: 0.45, turn: 14, start: [0, 0], coat: 0x5a8a4a,
    // HIS HEALTH (the designer, 2026-12-03: "Enemies should damage us with their attacks"; no bar shows it - the
    // screen breaks: render.looks.harm, blood). hp: how much he has (a Gnawer's bite takes enemies.attack.damage);
    // safe: s after a blow in which nothing can hurt him. The programmer's numbers. It does not come back in a run.
    hp: 10, safe: 0.5,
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
    // surely in his hand; gunScale: how many times as big as built the pistol is drawn (the designer, 2026-12-03: "scale up
    // the Gun ... now it is too small"; 1.7 is the programmer's - weapon.muzzle / side / height are measured with it); mouthDeep: how deep (m, as built) the front of the pistol counts as its mouth; metal: the most "metal" a material may be (there is no sky to mirror: more goes black).
    // hitIn: how quickly his flinch comes over the rest when a blow lands; dieIn: the same for his death.
    view: { gunScale: 1.7, blend: 12, shotIn: 90, cutIn: 40, cutOut: 14, hitIn: 60, dieIn: 20, grab: 0.158, put: 0.842, cutAt: 0.45, metal: 0.35, mouthDeep: 0.012,
      // shadowCell: his shadows are drawn from a LIGHT copy of him (src/render/oneSkin.js): corners nearer than this
      // (m, as built) are taken as one. Bigger = fewer faces in a shadow, a rougher outline; 0 = his whole model.
      shadowCell: 0.03,
      // stop: the stop-motion of his model (the designer, 2026-12-02: "Add a stop motion effect"): he is posed
      // only fps times a second and held between (24 = a film, 12 = a puppet film, 8 = very jerky);
      // on: it starts that way; T switches it while playing. The number is the programmer's.
      stop: { on: true, fps: 12 } },
  },
  // the controller (a PS5 DualSense or any other). dead: how much of the stick's way does not count (a
  // stick never rests at exactly 0); aimDead: the same for the right stick, which aims.
  pad: { dead: 0.15, aimDead: 0.3 },
  // THE WAVES (the designer: "waves ... Surviving wave 10 beats the basic Story mode and unlocks Endless mode";
  // 2026-12-03: "Waves should actually work"; src/game/waves.js). EVERY number is the programmer's. story: the wave
  // that wins the Story; lead: s from a wave's beginning to its first enemy; rest: s between a wave's last death
  // and the next wave; total: how many come in wave 1, and how many more in each wave after; atOnce: how many are
  // alive at once in wave 1, more each wave, never more than; every: s between two coming in wave 1, less each
  // wave, never less than. (Wave 1: 8 of them, 6 at once; wave 10: 53, 33 at once.)
  // SINCE THE SWARMS (the designer, 2026-12-03: "more of them should be on the screen at one time"; "make much less
  // holes but from those holes a lot of enemies should emerge like a swarm of bugs"): every is now s between two
  // HOLES opening, and swarm how many come out of one hole [wave 1, more each wave, never more than]. (Wave 1: 16 of
  // them out of 3 holes, 12 at once; wave 10: 88 out of 6 holes, 66 at once.) The programmer's numbers.
  waves: { story: 10, lead: 1.2, rest: 3.5, total: [16, 8], atOnce: [12, 6, 90], every: [3.2, 0.15, 1.6], swarm: [6, 1, 16] },
  // THE WAVE'S BAR at the top of the picture (the designer, 2026-12-03: "a wacky progress bar which is full and
  // then depletes as we kill enemies"; src/ui/waveBar.js). pop: s it stands big as a wave begins; fill: s the bar
  // takes to fill then; ghost: s a lost piece stands white before it is gone. won: what stands on it when the
  // Story's last wave is over (A STAND-IN word: the designer's to write).
  wave: { pop: 1.4, fill: 0.5, ghost: 0.17, won: 'SURVIVED',
    // AS DRAWN, in the battle's picture under the look (src/world/waveBarView.js; the designer, 2026-12-03: "a simple
    // bar that says Wave 1 in one row ... written to the inner part of the bar ... move very slightly and move a bit
    // more on each enemy defeat"). world: drawn in the picture (false: the HTML bar is seen); px: canvas pixels a page
    // unit; w, h, edge, text, top: its size, its black edge, its letters, from the picture's top (page units of a
    // 2000 x 1125 page); fps: its poses a second; speed / bob / tilt: its riding (rounds a second, units, rad);
    // knock: a kill - it is pushed down y, aside x (units) and turned (rad), settling in `time` s; pop: a new wave -
    // it comes in `size` bigger, settling in `time` s.
    view: { world: true, px: 2, w: 640, h: 58, edge: 7, text: 30, top: 28, fps: 12, speed: 0.35, bob: 1.6, tilt: 0.005,
      knock: { time: 0.28, y: 7, x: 5, turn: 0.03 }, pop: { size: 0.35, time: 0.45 } } },
  // THE UPGRADE CARDS AFTER A WAVE (the designer, 2026-12-03: "the upgrade cards that will come on the screen after
  // every wave ... these cards should come out of some box"; "Yes, placeholders"; src/game/draft.js, src/world/
  // draftView.js). A crate opens, three cards fly out of it into a row, one is chosen; what it gives lasts for this
  // run. THE CARDS ARE PLACEHOLDERS, the concept's three (output/card-concepts): the designer's to write and to
  // design - and every number here is the programmer's.
  // after: s from a wave's last death to the crate. offer: the cards shown, left to right (the same three every time).
  // cards: cat - its category (the badge's word, sign and colour: view.cats); title, text (its lines), tag; art - its
  // picture (models.card.textures); mods - what it gives: gun (+ share of the gun's damage), guard (the share taken
  // off every blow on him). SCRAP DASH GIVES NOTHING YET: the dash needs its own design.
  // time: come - s the crate takes to arrive; release - its 'release' clip (the crate opens, the cards rise and fan
  // out); picked - s the chosen card has for itself; away - s everything takes to go.
  draft: {
    after: 0.6,
    offer: ['hot_shot', 'chitin_guard', 'scrap_dash'],
    cards: {
      hot_shot: { cat: 'weapon', title: 'HOT SHOT', text: ['+20% weapon damage'], tag: 'PASSIVE', art: 'hot_shot', mods: { gun: 0.2 } },
      chitin_guard: { cat: 'defense', title: 'CHITIN GUARD', text: ['Take 15% less damage'], tag: 'PASSIVE', art: 'chitin_guard', mods: { guard: 0.15 } },
      scrap_dash: { cat: 'ability', title: 'SCRAP DASH', text: ['Dash through enemies', 'Cooldown: 6s'], tag: 'ACTIVE', art: 'scrap_dash', mods: {} },
    },
    // (since V0.0.0.57, the designer: "something bumps from inside a few times warping the shape of the chest and then
    // it explodes with light and then the cards popup out, and all of that should happen much faster": release is now
    // the bumps and the pop together - view.open - not the clip's own 1.75 s)
    time: { come: 0.17, release: 0.92, picked: 0.95, away: 0.3 },
    // HOW IT IS DRAWN (a scene of its own over the battle's picture, under the look). dim: how dark the battle goes
    // behind it. fov: its camera's lens. crate / row: what the camera looks at while the crate opens / once the cards
    // are in their row - at: the point, tall: m of the scene the picture is high there, wide: m that must fit across
    // (a narrow window steps back), pitch: rad it looks down. move: [from, to] s of the opening over which it goes
    // from the one to the other. from: m under its place the crate comes from. bob: an idle card's riding [m, rad, a
    // round's s]. back: how fast a card left by the cursor settles (times the speed it lifted). fall: m/s2 the cards
    // not chosen fall on with. cats: a category's colour. lights: sky, ground, their strength; key: colour, strength,
    // from; rim: the same, from behind. print: the px of a card's printed face (its picture is painted by the game).
    view: {
      dim: 0.78, fov: 26,
      crate: { at: [0, 1.5, 0], tall: 5.2, wide: 4.6, pitch: 0.3 },
      row: { at: [0, 3.2, 0.6], tall: 3.45, wide: 4.4, pitch: 0.1 },
      move: [0.5, 0.86], from: 3.2,
      // THE OPENING (after the crate has come; its parts add up to time.release). bumps: how many times something
      // knocks from inside; each: s a knock takes; bulge: how far a knock swells the crate [sideways, upwards] (the
      // last knock: the first is 0.55 of it); tilt: rad it is thrown askew; hop: m it jumps; crack: how far the lid
      // is thrown open by a knock (s of its clip). pop: s the cards take from the burst to their row; clipFrom: where
      // in the crate's 'release' clip the pop begins (the lid already back).
      // flash: the burst of light - size: m across at its largest; time: s it lasts; sheet: how white the whole
      // picture goes for a moment; colour.
      open: { bumps: 3, each: 0.17, bulge: [0.28, 0.2], tilt: 0.1, hop: 0.16, crack: 0.035, pop: 0.41, clipFrom: 0.52 },
      flash: { size: 15, time: 0.42, sheet: 0.85, colour: 0xffc45a },
      // THE HEADING over the cards (the designer: "a big font saying CHOOSE REWARD"; A STAND-IN for its look: Goblin One
      // in the wave bar's yellow): text; at: where it hangs; tall: m its letters' strip is high; px: its canvas;
      // rock: [rad, m, a round's s] it rocks and rides; pop: s it takes to land.
      title: { text: 'CHOOSE REWARD', at: [0, 4.47, 0.6], tall: 0.8, px: [1400, 220], colour: '#f6e52e', rock: [0.014, 0.02, 2.1], pop: 0.3 },
      bob: [0.022, 0.012, 2.4], back: 2, fall: 9,
      cats: { weapon: '#d98a1e', defense: '#1f9c96', ability: '#6f8a34' },
      lights: { sky: 0xffe2c0, ground: 0x30201c, hemi: 1.25, key: [0xfff0dc, 2.3, [-3, 6, 7]], rim: [0xff8a3a, 1.2, [4, 3, -5]] },
      print: [600, 840],
    },
  },
  // HOW A RUN ENDS (src/main.js). dead: s from his death to the picture going off (his 'death' clip is 2 s) -
  // the camera goes in on him meanwhile (camera.death); won: s from the Story's last wave to the picture going
  // off; back: s the ship's picture takes to come on. Then the ship, and the XP earned (progress.xp).
  run: { dead: 3.0, won: 2.6, back: 0.45 },
  // HIS BLOOD ON THE SCREEN (the designer, 2026-12-03: "some blue blood stains on it the more the character gets
  // hurt"; src/fx/screenBlood.js). size: its picture (pixels); perHit: stains a blow adds [nearly whole, nearly
  // dead]; radius: a stain's size, as a share of the picture's height [from, to] (bigger the worse he is hurt);
  // from / inMost: how far out from the middle they land (1 = the picture's edge) while he is nearly whole, and
  // the nearest the middle they ever come; drops / runs: how many drops are flung from a stain and how many run
  // down the glass [from, to]. The programmer's numbers.
  // see: how solid it lies on the picture at most (the designer, 2026-12-03: "not transparent at all so they affect
  // the view": 1 before); thin: how much thinner its middle is than its edges; spikes: how many are flung out of a splat.
  blood: { size: [1024, 576], seed: 77, perHit: [1, 2], radius: [0.035, 0.07], from: 0.88, inMost: 0.5, drops: [10, 24], runs: [0, 2], spikes: [7, 13], see: 0.55, thin: 0.6,
    colours: { blood: 0x1848e0, dark: 0x0a1c7a, light: 0x3a86ff, shine: 0xc8f4ff } },

  // ---------------------------------------------------------------- the two attacks (FIRST GUESSES: src/game/combat.js)
  // The gun, on a button HELD (R2 / the left mouse button). rate: shots a second; speed: m/s; range: how
  // far a shot flies (m); damage: per shot; radius: the shot's own size (m); muzzle / side / height: where it
  // leaves the gun - metres in front of him, to his left, and up: MEASURED on his model, the pistol's
  // mouth as he holds it out (tools/smoke-combat.mjs checks they still match; V0.0.0.10 and before had
  // 0.8 / 0 / 0.9, the middle of his body: the designer saw the shots leave beside the gun; until V0.0.0.37, with
  // the pistol as small as built: 0.96 / 0.04 / 1.15); merge: over
  // how many metres of its flight a shot drawn from the pistol's mouth as it is at that moment (his step
  // bobs it) comes onto its true line; knock: how hard it pushes what it hits (m/s);
  // recoil: how hard each
  // shot shoves HIM back along the floor (m/s; the designer, V0.0.0.6: yes to a push back - 0.45 with
  // player.pushStop 14 is about 3 cm a shot, 0.2 m/s while the gun is held: the programmer's numbers;
  // V0.0.0.7 had 1.2, the designer: "much less").
  weapon: { rate: 7, speed: 38, range: 26, damage: 1, radius: 0.12, muzzle: 1.14, side: 0.03, height: 1.25, merge: 2.5, knock: 1.5, recoil: 0.45,
    // fx: the shot as drawn (src/fx/shotFx.js) - the PLASMA BOLT the designer chose (2026-12-02, look 1 of GIFs
    // 101-106). Every number is the programmer's. stop: its stop-motion (the designer, 2026-12-02: "apply the stop
    // motion effect also on the plasma bullet and muzzle flash"): all of it is moved and its pictures changed only
    // stop.fps times a second and held between, like Roblin's model (player.view.stop), on and off with his switch
    // (T). fps: how many times a second its pictures change with the stop-motion off;
    // bright: how much brighter than its colour it is drawn (it blooms); tint / sparkTint: its colour and its
    // sparks'; lift: metres its glow lies over the ground. flash: at the pistol's mouth - size (m), life (s), and
    // its light on the ground (ground: m across, groundAlpha: how strong). bolt: len / wide (m). under: the
    // bolt's glow on the ground. trail: a fading line left every `every` m of flight, life (s), len / wide (m),
    // alpha. sparks: how many at the mouth (shot) and where it lands (hit), size (m), speed and up (m/s), fall
    // (m/s2), life (s, the longest). hit: where it lands - size (m), life (s), its light on the ground, and how
    // much bigger on a kill / smaller when it only ran out of range (spent).
    fx: { fps: 15, stop: { on: true, fps: 12 }, bright: 1.6, tint: 0x6dff2e, sparkTint: 0xc8ff8a, lift: 0.04,
      flash: { size: 1.7, life: 0.075, ground: 2.4, groundAlpha: 0.26 }, bolt: { len: 1.7, wide: 0.95 }, under: { size: 1.2, alpha: 0.13 },
      trail: { every: 0.55, life: 0.14, len: 0.9, wide: 0.3, alpha: 0.45 }, sparks: { shot: 3, hit: 7, size: 0.13, speed: 9, up: 2.6, fall: 11, life: 0.38 },
      hit: { size: 1.5, life: 0.13, ground: 2.0, groundAlpha: 0.24, kill: 1.6, spent: 0.55 } } },
  // The melee swing, on a button PRESS (R1 / the right mouse button / Space). range: how far it reaches
  // (m); arc: how wide, degrees; damage; time: how long the swing lasts (s); hitAt: when in it the blow
  // lands (s) - 0.4 and 0.167 since V0.0.0.21 (the designer: "it can happen even faster"; 0.6 and 0.25 before): the
  // whole of Roblin's draw, cut and sheathe, the blow in the middle of the cut (the programmer's numbers); rest: seconds before the next may start; knock: how hard it throws what it hits (m/s).
  // fx: the crescent of wind the cut leaves (src/fx/slashFx.js) - height: m above
  // the ground; ahead: m its middle is in front of him; size: m, half the picture (the crescent's own radius
  // goes from about half of it to 0.8 as it drifts out); from: the part of the swing (0..1) at which its first
  // picture shows; every: s each picture lasts (one pose of the stop-motion's 12 a second) - its five pictures
  // go on after the swing has ended; alpha: how solid; add: how much it adds light rather than covers; tint
  // fx.dust: the dust on the ground where he launches from - at: s into the swing it begins; size: m, half the
  // picture; ahead: m in front of him (-: behind); lift: m above the ground; alpha; tint. fx.rush: the wind's lines
  // along the way he is launched - at; wide / long: m, half the picture; ahead: m its middle is in front of where he
  // started; height: m above the ground; alpha. (All the programmer's numbers.)
  // lunge: the cut launches him forward, a mini dash (the designer, 2026-12-02: "like the attack launched him a bit
  // forward. Not as long as a dash") - dist: m; from / to: s into the swing between which he goes (quick at first,
  // done just before the blow; the programmer's numbers)
  // rest: THE COOLDOWN, s after a swing ends before the next may start (the designer, 2026-12-03: "The melee strike
  // shuld have a cooldown now it is too powerful"; 0.08 before; 1.1 is the programmer's: a swing every 1.5 s at most)
  melee: { range: 2.4, arc: 130, damage: 3, time: 0.4, hitAt: 0.167, rest: 1.1, knock: 9, color: 0xfff1c2, lunge: { dist: 1.2, from: 0.03, to: 0.16 },
    fx: { height: 0.98, ahead: 0.35, size: 2.5, from: 0.4, every: 1 / 12, alpha: 0.85, add: 0.25, tint: 0xfff4e2,
      dust: { at: 0.02, size: 1.25, ahead: -0.25, lift: 0.14, alpha: 0.8, tint: 0xb98258 }, rush: { at: 0.05, wide: 0.75, long: 1.15, ahead: 0.45, height: 0.75, alpha: 0.7 } } },

  // ---------------------------------------------------------------- the enemies (src/game/enemies.js)
  // They come at the player, stop when they reach him and BITE (attack - the designer, 2026-12-03: "Enemies should
  // damage us with their attacks"; the programmer's numbers: time / hitAt - the 'attack' clip's length and the
  // moment of its blow, s; rest - s before it strikes again; near - m past its reach at which it begins; reach - m
  // past its reach at which the blow still lands when it falls; damage - what it takes of player.hp).
  // max / every: how many at once and seconds between one and the next WHEN NO WAVE SAYS (waves: they do);
  // first: seconds until the first; speed m/s; radius: its size; stop: how near the player it
  // stops (m, from its edge); hp; turn: how quickly it turns; steps: its walk, cycles a second;
  // outside: how far past the map's edge it appears (m); flash: seconds it shows white when hit;
  // knockStop: how quickly a knock dies away; fall: seconds its death takes; rounds: how many times a
  // frame a crowd is pushed apart (more = less squeezing together); skirt: how near a rock (m) they
  // begin to go round it.
  // burst: THEY COME OUT OF THE GROUND (the designer, 2026-12-03: "burst out of the ground leaving holes behind
  // them ... a nicely animated 3D burst with a realistic-looking deep hole leaving a crater-like shape ... Don't
  // make the holes too big"; where and how long they stay: the designer's answer of that day - anywhere, and the
  // holes stay). time: s it takes one to climb out; safe: for so long of it nothing can hit it (it is still
  // under the ground); clear: never nearer than this to Roblin (m); edge: m kept from the map's edge; apart: m
  // kept between two holes where there is room; holes: how many stay (then the oldest fills up); close: s a hole
  // takes to fill up. deep: how far under the ground it starts (m); hop: how high it jumps clear of the hole (m).
  // AS DRAWN (src/fx/burstFx.js): hole - the opening's radius (m), pit - how deep the shaft is drawn (m), rim -
  // the ring of thrown-up earth: out to this radius, this high; open: s the ground takes to break open;
  // clods: how many lumps are thrown out (they stay lying), their size [from, to] m, how far they fly [from, to]
  // m, up: m/s, fall: m/s2; dust: puffs, their size (m), life (s), how solid.
  // AS DRAWN, GEM GNAWERS (the designer's concept, model and clips, 2026-12-03; src/world/gnawerView.js, all of them
  // one draw: src/render/horde.js). burst.time is the 'emerge' clip's length; steps = speed / 0.6 m (what one round
  // of its walk covers at its drawn size: the feet do not slide); fall = the 'death' clip (1.1 s) + lying + sinking.
  // view: most - copies that can be drawn at once; bake - poses a second its clips are baked at (shown in
  // stop-motion, player.view.stop.fps); scale - drawn this many times its built size; glow - how strongly the
  // belly's picture is also its light; pop - THE BELLY BURSTS (the rule: pop.at s after it died, when it
  // lies on its back; pop.off: where the belly then is, [to its right, ahead] m - the gem leaves from there): swell - s
  // before that it swells, big - to how many times its size, hot - how much brighter it burns, torn - how much of
  // its depth hangs there afterwards; corpse: glow - what is left of the belly's light, sink / deep - the last s of 'fall' it goes into the ground, and how far (m).
  // EVERY number here is the programmer's.
  enemies: { view: { most: 400, bake: 24, scale: 1, glow: 0.6, pop: { swell: 0.3, big: 1.35, hot: 1.6, torn: 0.22 }, corpse: { glow: 0.1, sink: 0.5, deep: 0.8 } },
    pop: { at: 0.6, off: [-0.24, -0.39] },
    burst: { time: 0.9, safe: 0.3, clear: 5, edge: 2, apart: 1.6, holes: 60, close: 1.2, deep: 1.75, hop: 0.22,
      hole: 0.4, pit: 0.8, rim: [0.95, 0.13], open: 0.14,
      clods: { n: 7, size: [0.07, 0.17], far: [0.65, 1.6], up: [3.2, 5.4], fall: 15 },
      dust: { n: 5, size: 1.1, life: 0.6, alpha: 0.75, tint: 0xb98258 },
      colours: { lip: 0x4a2418, deep: 0x040202, earth: 0x7c3828, dry: 0xc0603f } },
    attack: { time: 0.75, hitAt: 0.34, rest: 0.7, near: 0.15, reach: 0.45, damage: 1 },
    // swarm: out of one hole (since the designer's "like a swarm of bugs", 2026-12-03) - size: how many when no wave
    // says; gap: s between two coming out (about); mouth: how far off the hole's middle they come up (of its radius);
    // spill: m/s they are thrown off the hole as they get out (dying away as a knock does). The programmer's numbers.
    swarm: { size: 6, gap: 0.16, mouth: 0.85, spill: 3.2 },
    // speed: 4.1 since 2026-12-03 (the designer: "Enemies should be faster ... now they cant even reach me"; 2.6 before);
    // steps 5.6: a little slower than the speed asks (6.8: under two poses a round at 12 a second), so the feet slide a hair
    max: 28, first: 1.5, every: 0.9, speed: 4.1, radius: 0.5, stop: 0.55, hp: 3, turn: 10, steps: 5.6, outside: 9, flash: 0.1, knockStop: 7, fall: 2.4, rounds: 4, skirt: 0.3, seed: 12, colors: { body: 0x6b4a78, head: 0xd8c8a0, flash: 0xffffff } },

  // ---------------------------------------------------------------- the loot: gems (src/game/loot.js, src/world/gemView.js)
  // The designer, 2026-12-03: "a collectible 3D gem that the enemies will drop when dying ... 5 variants that will
  // randomly drop as loot flying with a light path from dead enemies". EVERY number is the programmer's.
  // THE RULES: seed - its own dice; chance: of a dying enemy dropping one (1 = every one); kinds: how many shapes;
  // most: how many may lie at once (then the oldest is gone); from: m up in the body it leaves from; throw: it lands
  // this far away [from, to] m; high: m its arc rises over a straight throw; fly: s in the air; edge: m it keeps
  // from the map's edge; radius: m it keeps off rocks; reach: m from Roblin it begins to come to him; take: m at
  // which it is his; pull: it comes at start m/s, gain m/s faster each second, never past most.
  // AS DRAWN: scale - times its built size; hover: m it floats over the ground, bobbing bob m every bobTime s;
  // spin: rad/s it turns lying; tilt: rad it may lean; tumble: rad/s in the air; glow: how strongly its picture is
  // its own light; lit: how much of the sun's light it takes (1 = all: washed out); rough: its surface; land / pulse: s and how much it throbs as it lands; chest: m up it goes
  // to as it comes to him; tint / bright: the colour and strength of the flat lights below; cover: how much they cover what is behind them rather than add to it (1 = all: green stays green on the red ground).
  // trail - THE LIGHT PATH behind a flying gem: len: s of its flight it reaches back, segs: pieces, wide: m,
  // alpha, hot: how white its middle is. under - the light on the ground under a lying gem: size (m), alpha,
  // lift: m over the ground. pop - the flash as it is taken: size (m), life (s), alpha. burst - THE BELLY BURSTING, in
  // light: up - m over the ground it is; flash - its size (m), life (s); ring - the ragged splash's size (m); drops -
  // how many drops of light fly out, at speed [from, to] m/s outwards and rise m/s up, falling at fall m/s2, size
  // [from, to] m, lasting last s; ground - the size (m) of its light on the ground.
  loot: { seed: 4107, chance: 1, kinds: 5, most: 300, from: 0.5, throw: [0.8, 1.9], high: 1.2, fly: 0.6, edge: 1, radius: 0.25, reach: 1.8, take: 0.5,
    pull: { start: 2.5, gain: 40, most: 16 },
    // (since 2026-12-03, the designer: "Diamonds should shine brighter, i still do not see them": scale 1.35 (was 1), glow 1.0
    // (0.42), the light under one 1.7 m and 0.85 (1.0, 0.55) - the programmer's numbers)
    view: { scale: 1.35, hover: 0.14, bob: 0.05, bobTime: 1.8, spin: 1.3, tilt: 0.3, tumble: 11, glow: 1.0, lit: 0.6, rough: 0.34, land: 0.25, pulse: 0.35, chest: 0.9, tint: 0x10e070, bright: 0.95, cover: 1,
      trail: { len: 0.3, segs: 8, wide: 0.22, alpha: 0.9, hot: 0.8 }, under: { size: 1.7, alpha: 0.85, lift: 0.05 }, pop: { size: 1.1, life: 0.2, alpha: 0.9 },
      burst: { up: 0.42, flash: 2.0, life: 0.3, ring: 1.9, drops: 12, speed: [1.6, 4.2], rise: [1.5, 4.5], fall: 13, size: [0.1, 0.22], last: [0.35, 0.7], ground: 2.4 } } },

  // ---------------------------------------------------------------- the sandstorms (src/game/storm.js, src/world/stormView.js)
  // The designer, 2026-12-02: storms that come in waves, partly hide the fight, mostly flavour; grains of
  // red sand and 2D wind. EVERY number is the programmer's. A storm changes no rule: it is only seen and heard.
  // WHEN: first: seconds of play before the first [from, to]; calm: seconds between two; rise / fall:
  // seconds it takes to come and to go; full: seconds at its height; seed picks them and the wind's way.
  // THE WIND: speed m/s; gust: how much stronger and weaker it blows, each way (0..1).
  // THE HAZE (a sheet of blown sand over the whole picture, "height" m up, moving with the wind): haze:
  // how much it hides [in its thin places, in its thick banks] at a storm's height (0 nothing .. 1 all);
  // most: the most any place may ever be hidden, gusts and wisps and all (he must never be lost);
  // wisps / lines: the long wisps and the thin wind lines on top, how strongly; bright: its colours times
  // this (it is not lit); spread: how much sooner the storm is there on the side the wind comes from
  // (0 = everywhere at once); dim: how much of the sun it takes (0..1).
  // THE GRAINS: grains: how many; box: metres round the camera they fill; tall: up to how high (m);
  // streak: seconds of its flight each is drawn as (longer = longer streaks); width: [from, to] pixels;
  // flutter: metres they bob up and down.
  // (V0.0.0.10 had haze [0.1, 0.52], most 0.66, wisps 0.22, lines 0.07, dim 0.3: the designer, "too strong ... it
  // obstructs the view too much" - about half of each since V0.0.0.13.)
  // stop: the stop-motion of the sand (the designer, 2026-12-02: "apply the stop motion effect to the sandstorm
  // as well"): it is moved only fps times a second and held between, like Roblin's model (player.view.stop),
  // and goes on and off with his switch.
  // sound: how loud the wind is at a storm's height.
  storm: { seed: 33, first: [8, 12], calm: [24, 40], rise: 6, full: [10, 16], fall: 7,
    speed: 13, gust: 0.25,
    haze: [0.03, 0.26], most: 0.34, wisps: 0.12, lines: 0.05, height: 5, bright: 1.2, spread: 1.2, dim: 0.15,
    grains: 6000, box: 46, tall: 3.4, streak: 0.017, width: [1.3, 3.2], flutter: 0.12,
    colors: { pale: 0xd08a5c, dark: 0x9a4630, grain: 0xe9ae84, grainDark: 0x8f3f2c },
    stop: { on: true, fps: 12 },
    sound: 0.22 },

  // ---------------------------------------------------------------- the models
  // .glb models loaded at boot (src/render/models.js): { name: { glb, texture, textures: {...} } }.
  // Each is built by a script in tools/ (assets/models/README.md).
  models: {
    roblin: { glb: 'assets/models/roblin.glb', texture: 'assets/models/roblin_cloth.png' },
    // the Gem Gnawer, the first enemy (tools/build-gnawer.mjs --game): 40 rigid parts and four clips, baked into one object at boot
    gnawer: { glb: 'assets/models/gnawer.glb', texture: 'assets/models/gnawer_texture.png' },
    // the gems the Gnawers drop (tools/build-gem.mjs --game): five shapes, parts gem_a .. gem_e
    gem: { glb: 'assets/models/gem.glb', texture: 'assets/models/gem_texture.png' },
    // the upgrade card and the crate it comes out of (tools/build-card.mjs --game, tools/build-crate.mjs --game). The
    // card's textures: each card's illustration (4:3, CONFIG.draft.cards[id].art) - A CARD'S ART IS REPLACED HERE
    card: { glb: 'assets/models/card.glb', texture: 'assets/models/card_texture.jpg', textures: { hot_shot: 'assets/cards/hot_shot.jpg', chitin_guard: 'assets/cards/chitin_guard.jpg', scrap_dash: 'assets/cards/scrap_dash.jpg' } },
    crate: { glb: 'assets/models/crate.glb', texture: 'assets/models/crate_texture.jpg' },
    // the hub's room (tools/build-hub.mjs --game): its sheet of colours and painted pictures, and beside it the cloth's
    // weave, the metal's grain, how rough the metal is, and what glows
    // Roblin's ship from outside, seen on the splash only (tools/build-ship.mjs --game)
    ship: { glb: 'assets/models/ship.glb', texture: 'assets/models/ship_texture.png', textures: { cloth: 'assets/models/ship_cloth.png', metal: 'assets/models/ship_metal.png', rough: 'assets/models/ship_metal_rough.png' } },
    hub: { glb: 'assets/models/hub.glb', texture: 'assets/models/hub_texture.png', textures: { cloth: 'assets/models/hub_cloth.png', metal: 'assets/models/hub_metal.png', rough: 'assets/models/hub_metal_rough.png', glow: 'assets/models/hub_glow.png' } },
  },

  // ---------------------------------------------------------------- the hub's room
  // Roblin's home in the wreck, behind the hub's screen (the designer's concept, 2026-12-02; src/world/hubView.js).
  // The room itself and its nine lamps are the builder's (tools/build-hub.mjs). Every number here is the
  // programmer's. camera: it looks at `target` [x, y, z] from `distance` m, `pitch` degrees down, with a lens of
  // `fov` degrees - the concept's view; a window narrower than `aspect` (width / height) steps back so the room's
  // width stays in; shift / drop: the picture slid right / down by so much of the window (clear of the upgrades'
  // column in the top left). stand: where Roblin stands [x, z]; face: which way (radians; 0 = at the camera).
  // background: what is seen past the hull. ambient, key: the dim light from everywhere and from the front.
  // lamps: the lamps' strength, times the builder's; glow: how strongly screens, lamps and the window shine;
  // metal: how metallic the metal is drawn (there is nothing in here to mirror). exposure, bloom: the picture's
  // brightness and the spill round what glows, while the room is shown (the battle's: render.exposure, .bloom).
  // shadow: from five of the lamps - size: their pictures' side (pixels), radius: how soft, fps: how often they
  // are drawn again while he stands (the room stands still, and he moves in poses); while he walks, every frame.
  hub: {
    camera: { fov: 26, near: 1, far: 120, pitch: 33.2, distance: 27, target: [0.4, 1.0, -0.4], aspect: 1.7, shift: 0.11, drop: 0.012 },
    stand: [0.6, 1.5], face: 0.3,
    background: 0x0d0b10,
    ambient: { sky: 0x8088b8, ground: 0x30242a, intensity: 0.9 },
    key: { color: 0xb8c0ff, intensity: 0.7, from: [2, 4, 5] },
    lamps: 1.1, glow: 1.5, metal: 0.6, exposure: 1.25,
    bloom: { strength: 0.34, radius: 0.55, threshold: 0.9 },
    shadow: { on: true, size: 1024, bias: -0.003, normalBias: 0.025, radius: 4, fps: 12 },

    // THE WALKABLE SHIP (the designer, 2026-12-03: "move our goblin through his ship and interact on E with the
    // environment"; the rules: src/game/ship.js). Every number is the programmer's, read off the room's builder.
    // walk: speed - m/s, his walk (a brisk one: the walk clip, never the run); radius - the room he takes in here
    // (less than in the fight: the camp is a tight corner); climb - how quickly he is lifted up a step (bigger =
    // quicker). walls: [ax, az, bx, bz, r] - lines on the floor he cannot cross, r m thick each way (a == b: a
    // post, a crate). steps: [x, z, half x, half z, yaw, top] - flat boxes he stands on (the floor's plates, the
    // two steps, the cockpit's deck).
    walk: { speed: 2.0, radius: 0.32, climb: 16,
      walls: [
        // the hull, all the way round
        [0, 4.7, 3.0, 4.6, 0.35], [3.0, 4.6, 5.6, 3.7, 0.35], [5.6, 3.7, 6.9, 1.6, 0.35], [6.9, 1.6, 7.1, -0.8, 0.35], [7.1, -0.8, 6.7, -3.0, 0.35], [6.7, -3.0, 6.1, -5.0, 0.35],
        [6.1, -5.0, 4.6, -6.0, 0.35], [4.6, -6.0, 2.6, -6.4, 0.35], [2.6, -6.4, 1.2, -6.9, 0.35], [1.2, -6.9, -1.2, -6.9, 0.35], [-1.2, -6.9, -2.7, -6.3, 0.35], [-2.7, -6.3, -3.2, -4.9, 0.35],
        [-3.2, -4.9, -5.2, -4.6, 0.35], [-5.2, -4.6, -6.9, -3.4, 0.35], [-6.9, -3.4, -7.4, -1.0, 0.35], [-7.4, -1.0, -7.0, 1.6, 0.35], [-7.0, 1.6, -5.4, 3.7, 0.35], [-5.4, 3.7, -2.8, 4.6, 0.35], [-2.8, 4.6, 0, 4.7, 0.35],
        // the cockpit: the hand rails by the steps, the deck's front and sides, the crates by the steps, the ribs' feet, the desk, the chair
        [-1.3, -2.35, -1.3, -3.72, 0.1], [1.3, -2.35, 1.3, -3.72, 0.1], [-2.3, -3.42, -1.3, -3.42, 0.06], [1.3, -3.42, 2.3, -3.42, 0.06], [-2.32, -3.42, -2.32, -6.4, 0.06], [2.32, -3.42, 2.32, -6.4, 0.06],
        [-1.95, -2.85, -1.95, -2.85, 0.42], [2.0, -2.8, 2.0, -2.8, 0.44], [-2.85, -4.15, -2.85, -4.15, 0.5], [2.85, -4.15, 2.85, -4.15, 0.5],
        [-1.5, -6.0, 1.5, -6.0, 0.45], [-1.78, -5.7, -1.78, -4.6, 0.42], [1.78, -5.7, 1.78, -4.6, 0.42], [0, -4.7, 0, -4.7, 0.55],
        // the workbench, its drawers and bucket; the cable drum and the rags
        [-5.67, -2.79, -3.33, -3.31, 0.75], [-2.24, -3.04, -2.24, -3.04, 0.48], [-3.28, -1.94, -3.28, -1.94, 0.27], [-6.05, -1.15, -6.05, -1.15, 0.6], [-5.21, -0.24, -5.21, -0.24, 0.3],
        // the engine's alcove (closed along its arch)
        [3.0, -3.55, 6.5, -3.0, 0.38],
        // the hammock: the low wall behind it, the hammock itself, the locker
        [3.1, 1.35, 3.15, 0.2, 0.2], [3.15, 0.2, 3.7, -0.85, 0.2], [3.7, -0.85, 5.1, -1.5, 0.2], [5.1, -1.5, 6.85, -1.45, 0.2], [3.95, -0.36, 6.3, -0.8, 0.62], [6.12, 0.9, 6.12, 0.9, 0.58],
        // the camp: the crate by the hammock, the stove, the crate with the tin, the crate as a table
        [3.8, 1.55, 3.8, 1.55, 0.4], [5.0, 2.95, 5.0, 2.95, 0.32], [5.72, 2.05, 5.72, 2.05, 0.42], [3.9, 3.45, 3.9, 3.45, 0.4],
      ],
      steps: [
        [-1.5, 0.5, 1.2, 0.9, 0.1, 0.042], [1.3, 1.5, 1.0, 0.8, -0.2, 0.042], [0.2, -1.3, 1.3, 0.7, 0.05, 0.042], [-3.4, 1.8, 0.9, 0.9, 0.3, 0.042], [2.3, -1.9, 0.8, 0.6, -0.1, 0.042],
        [-0.6, 3.1, 1.1, 0.7, 0, 0.042], [2.4, 3.5, 0.9, 0.55, 0.15, 0.042], [-4.9, -0.7, 0.9, 0.8, -0.15, 0.042], [4.6, -2.4, 0.7, 0.5, 0.2, 0.042],
        [0, -2.6, 1.05, 0.32, 0, 0.17], [0, -3.15, 1.05, 0.32, 0, 0.34], [0, -5.0, 2.3, 1.6, 0, 0.5],
      ] },
    // THE SPOTS that work on E / Square (the designer's four). at: [x, z] the point he must be near; near: how
    // near (m); sign: [x, y, z] where its prompt hangs in the room (set so each stands where the designer's picture has it); label: the prompt's words (the designer's, from
    // the picture of 2026-12-03: Travel, Upgrades, Settings, Sleep, To surface). The door works only once the ship
    // has arrived. engine: THE SETTINGS' PLACE in the ship (the designer's picture has them at the engine's alcove).
    spots: {
      chair: { at: [0, -3.95], near: 1.25, sign: [-0.6, 1.6, -4.7], label: 'Travel' },
      hammock: { at: [4.75, 1.0], near: 1.5, sign: [4.05, 1.2, -0.4], label: 'Sleep' },
      bench: { at: [-4.2, -1.95], near: 1.55, sign: [-5.0, 1.7, -2.9], label: 'Upgrades' },
      door: { at: [-2.75, 4.0], near: 1.4, sign: [-3.1, 1.5, 4.3], label: 'To surface' },
      engine: { at: [3.4, -2.4], near: 1.2, sign: [4.55, 1.15, -3.3], label: 'Settings' },
    },
    // the prompt (a picture in the room, not a HUD element; THE DESIGNER'S DESIGN, 2026-12-03: a yellow square with
    // the key in black, a black strip with the words in white, "animate it slightly, moving like up and down and a
    // little bit of a rotation as well. It should be wacky"). tall: the key's sheet square as a share of the
    // picture's height (the yellow itself is 0.76 of it); pop: s it takes to come up; used: s its flash lasts when
    // E is pressed; key / ink / band / words: its colours. THE WOBBLE (the programmer's numbers): fps - poses a
    // second (the game's stop-motion; 0: smooth); speed - rounds a second; bob - how far the whole sign rides up
    // and down, hop - how far the square and the strip hop by themselves (both in sheet pixels: 256 = the key's
    // square); tilt - how far the whole sign rocks, keyTilt / bandTilt - the square and the strip by themselves (rad).
    prompt: { tall: 0.105, pop: 0.16, used: 0.22, key: '#f6e52e', ink: '#0b0a08', band: '#070707', words: '#ffffff',
      fps: 12, speed: 0.85, bob: 14, hop: 7, tilt: 0.05, keyTilt: 0.1, bandTilt: 0.025 },
    // THE PLATE IN THE PICTURE (src/world/plateView.js; the designer, 2026-12-03: under the look like the prompts,
    // "the wacky animation part should be very, very subtle"). world: drawn in the room (false: the HTML plate);
    // px: canvas pixels a page unit; at: the hub's column's top left (page units, as .hub-side); fps: its poses a
    // second; speed: rounds a second of its riding; bob: page units up and down; tilt: rad it rocks; rockPts: the
    // points' row more while there is one to spend; pop: a level gained - its square grows by `size` for `time` s.
    plate: { world: true, px: 2, at: [40, 36], fps: 12, speed: 0.35, bob: 1.6, tilt: 0.006, rockPts: 0.012, pop: { size: 0.12, time: 0.5 } },
    // THE UPGRADES' BOX IN THE PICTURE (src/world/upgradesView.js; the designer, 2026-12-03: "the stop motion and crt and
    // shader effects do not apply on it ... fix it"): world - drawn in the room (false: the HTML box is seen); px, fps,
    // speed, bob, tilt - as the plate's (its riding a hair, page units and rad).
    upgradesBox: { world: true, px: 2, fps: 12, speed: 0.3, bob: 1.4, tilt: 0.004 },
    // THE COFFEE in his hand in place of the pistol (the designer: "a cup of coffee that is hot with a 2D steam
    // animation"). cup: its size (m) and colours; hold: where his left wrist is held, from his left shoulder - m
    // to his left, up, ahead; elbow: which way the elbow points (left, up, ahead); inHand: where the cup's
    // middle is from the grip of his fist (left, up, ahead). steam: wide / tall (m), lift: m over the cup's
    // mouth, fps: how often its picture changes, frames, alpha, tint (a dull grey: white bloomed into a flame).
    cup: { radius: 0.075, tall: 0.15, colour: 0xdacaa4, rim: 0x6a5a48, coffee: 0x2a160c,
      hold: [-0.02, -0.34, 0.33], elbow: [0.5, -0.5, -0.7], inHand: [-0.1, -0.02, 0.02],
      steam: { wide: 0.3, tall: 0.5, lift: 0.04, fps: 8, frames: 8, alpha: 0.5, tint: 0xa8a29a } },
    // TRAVEL (the chair): the camera goes in to the window in `in` s and back in `out` s; warp: s the
    // light-travel lasts in the window. camera: where it looks from at the window (as hub.camera) - close, the
    // window filling the picture. planets: ONE AT A TIME (the designer, 2026-12-03: "we can see one planet at a time
    // and the screen should show A and D prompts to select other planets ... the planet on the left as a 3D model
    // rotating and on the right the name of the planet with a larger header font and a few sentences with a body
    // text"): show - [x, y, z] where the chosen one turns, on the left; radius; slide - m between two as one goes
    // and the next comes; turn - s that takes; spin: turns a second; hover: how much bigger under the cursor;
    // colours: [land, dark, pale] each; grey: how dull the ones that cannot be travelled to are. list: each
    // planet's name, its few sentences and whether it can be travelled to (only the first: "only our Mars-like
    // planet ... 3 more planets that are greyed out"; the next opens when one's wave 10 is won: src/main.js).
    // SINCE V0.0.0.46 THE 3D PLANETS ARE NOT SHOWN: the travel screen is (screen, below); the list is the designer's
    // (the mockup made with the UI session, 2026-12-03): name; text - what is known (null: screen.nothing); at - its
    // coordinates once located (null: "No data"); pix - the travel screen's four colours of it, dark to light.
    // screen: THE TRAVEL SCREEN on the window (src/ui/travelScreen.js). SINCE V0.0.0.58 IT FILLS THE GLASS TO ITS
    // EXACT EDGES (the designer, 2026-12-03, on pictures 330-334: "make that bluish background to touch the edges of
    // the window, the exact edges"; "from time to time move the screen a bit to the right and left as a glitch and
    // add a thick bluish stroke on the edges"; "Approved make it in the game"): cut to the glass traced on the view at
    // the window (src/ui/travelGlass.data.js), laid out on the mockup's picture (1000 x 563 units: the glass's picture
    // at half; tests/screens/travel-screen/travel-screen-oval-mockup.html) and scaled onto the glass as the camera
    // sees it. edge: THE BLUE EDGE along the glass - [width, colour] in those units, half of each falling outside the
    // glass (cut away): glow (and its blur), band, line. jolt: THE PICTURE JUMPS SIDEWAYS now and then (the glass and
    // its edge stay) - first: s before the first, every: [from, to] s between, size: [from, to] units, back: the
    // share that jump back past the middle once before they settle; a pose each, 12 a second. depthNudge: px of the
    // traced picture outside the glass where each point of its edge looks for what it traces (src/main.js).
    // spin: how fast its planet turns; error: s "Error 064" stands; scan:
    // s after it Roblin says his line; drop: THE SIGNAL DROPS - first: s before the first, every: [from, to] s
    // between, long: the share that are long; seq: the screen's look pose by pose (12 a second) as it opens, closes,
    // stutters, is lost a while (0 gone .. 1 there); slip: units it slips sideways; signal: [from, to] % shown; say:
    // where Roblin's subtitle stands while it is up ([x, y] units, its foot: low over the console).
    // The mockups' numbers; scan, the edge's blues and the jolts' sizes and times are the programmer's.
    // window: the sheet over the glass that shows the light-travel and, once there, the planet - at, half sizes.
    // shake: THE WHOLE PICTURE SHAKES through the light-travel (the designer, 2026-12-03: "the whole screen should shake") -
    // size: how far, as a share of the picture's height; roll: rad; fast: shakes a second. The programmer's numbers.
    travel: { in: 0.9, out: 0.9, warp: 3.6, shake: { size: 0.011, roll: 0.006, fast: 17 },
      camera: { target: [0, 3.02, -6.46], distance: 5.4, pitch: 2 },
      planets: { show: [-0.52, 3.0, -6.1], radius: 0.47, slide: 2.4, turn: 0.22, spin: 0.06, hover: 1.07, grey: 0.82,
        list: [
          { name: 'KARRA I', open: true, at: 'X 41 · Y 17', pix: ['#3a0d06', '#a3301a', '#e8632a', '#ffb066'],
            text: "We've located a nest of Bagerisms, a bug-like species that feed on them valuable gems we're after. So instead of mining for decades you just do the good old fashioned genocide and take the gems out of their bellies. Good luck Roblin." },
          { name: 'BOLE', open: false, at: null, text: null, pix: ['#0c1418', '#25343a', '#43585e', '#6f878c'] },
          { name: 'OGON III', open: false, at: null, text: null, pix: ['#120c18', '#2f2638', '#51465c', '#7f7489'] },
          { name: 'ARRIE V', open: false, at: null, text: null, pix: ['#14140c', '#35351f', '#5a5a3a', '#8a8a66'] },
        ],
        colours: [[0xc0542e, 0x6e2a1c, 0xe8a070], [0x4e8a6a, 0x1e4a48, 0xb8e0a8], [0x6a78c8, 0x2a2e6a, 0xd8d8f8], [0xc8b070, 0x6a5430, 0xf4e8c0]] },
      window: { at: [0, 2.85, -6.46], half: [1.93, 1.08] },
      screen: { say: [500, 547], spin: 0.64, error: 3.6, scan: 0.35, nothing: 'Nothing located yet. Scan the planet to look for something worth the trip.',
        drop: { first: 5, every: [3.5, 7.5], long: 0.4 }, slip: 12, signal: [70, 95],
        edge: { glow: [30, 'rgba(40, 90, 230, 0.28)', 12], band: [15, '#2a5fd8'], line: [5, '#6f9dff'] },
        jolt: { first: 1.2, every: [1.8, 5], size: [8, 24], back: 0.5 }, depthNudge: 10,
        // modes: THE MODES ON THE SAME SCREEN (V0.0.0.60; the designer, 2026-12-03: "do this in the same style as the
        // travel screen since this is also part of the same screen. The back should be Q again. The mode cards should
        // be selectable with A and D and the skeletons should be in our style. The cards should also be wacky and
        // pixelated") - after a planet is picked its page swaps for this one (the signal stutters as it does); one
        // card in focus (A / D, the cursor), E or a click takes it, Q back to the planets. list: each mode - id, its
        // card's name, skulls lit (how hard), its words (STAND-IN words, the programmer's, from docs/concept.md: the
        // designer writes them; <b> is the screen's yellow), the words while locked. The layout is the programmer's.
        modes: { list: [
          { id: 'story', name: 'STORY', skulls: 1, text: 'Roblin stands alone on the red planet. They come from every side, wave after wave. Survive <b>10 waves</b> to beat the Story and unlock Endless.' },
          { id: 'endless', name: 'ENDLESS', skulls: 3, text: 'No last wave. They keep coming, and there are more of them each time. Survive as many waves as you can.', locked: 'Unlocks once you beat Story mode.' },
        ] },
        seq: { open: [0.1, 0.5, 0.2, 0.8, 1], close: [0.7, 0.3, 0.5, 0.1, 0], short: [0.5, 0.8, 0.2, 0.9, 1], long: [0.6, 0.25, 0.7, 0.1, 0, 0, 0, 0.3, 0.05, 0.6, 1] } } },
    // WHAT ROBLIN SAYS (the designer's words, 2026-12-03; the designer records the voices - each line's name here is
    // its sound's name to come). A subtitle: text; time - s it stands; after - s before it comes. coffee: over his
    // head as the ship's inside comes up (after: [coming in plainly, through the splash's black lifting]); travel:
    // at the window, once the camera has gone in (low in the middle of the picture: he is out of it there).
    // over: m over his feet the subtitle hangs.
    // view: THE SUBTITLE IN THE PICTURE (src/world/subtitleView.js; the designer, 2026-12-03: it was "drawn on top
    // of everything so the shader effects and the stop motion stuff does not affect it") - px: canvas pixels a page
    // unit; room: its canvas [w, h] in page units (2000 x 1125); size: the letters; pad: [top, sides, bottom];
    // rock: deg - it rocks between, ride - units up and down, time - s a round; pop: as it is said [s, scale, deg]
    // (.subt's old look, posed on the held clock). Over the travel screen (HTML too) it stays the HTML one.
    lines: { over: 2.1,
      view: { px: 2, room: [1500, 150], size: 32, pad: [13, 32, 15], rock: { deg: [-2.5, -0.5], ride: [3, -4], time: 2.3 },
        pop: [[0, 0.3, -8], [0.15, 1.12, 2], [0.25, 1, 0]] },
      coffee: { text: 'Mmmm...coffee.', time: 3.0, after: [0.5, 2.0] },
      travel: { text: 'Yawhhnnn, misfit profits here we come', time: 3.6, after: 0.15 },
      // stay: E at the chair while the planet she is over is not won yet (over his head, at once)
      stay: { text: "Naah, I'm already where the money is.", time: 3.0 },
      // scan: E - Scan on a planet not located yet (the travel screen's "Error 064"; low in the middle: at the window)
      scan: { text: 'Gotta fix that darn scanner first.', time: 3.0 } },
    // THE FIRST TIME IN THE SHIP (the designer, 2026-12-03: "in the upper left we should just see those wacky yellow
    // rectangles telling the player to: W S A D - to move, E - to interact. Because the player has never been in the
    // hub before"): they stand in the plate's place; each goes when he has done it (moved: walked this many metres;
    // E: worked a spot), then the plate comes. Kept in his save. When each goes is the programmer's.
    teach: { moved: 2.5 },
    // SLEEP (the hammock): the eyelids take `close` s to shut, it stays dark `dark` s, they open in `open` s;
    // music: how much of the music is left while he sleeps.
    sleep: { close: 1.7, dark: 1.3, open: 1.0, music: 0.3 },
    // THE DOOR'S LIGHT (on the lock's post): green, flashing once the ship has arrived. at: [x, y, z] its foot;
    // blink: s for one flash and one dark; lamp: its light on the room (candela), reach (m); glow: how bright the
    // glass itself is, lit and unlit.
    signal: { at: [-1.25, 1.5, 4.77], colour: 0x38ff5a, blink: 0.5, lamp: 9, reach: 4.5, glow: [3.2, 0.12] },
  },

  // ---------------------------------------------------------------- the way down to the planet
  // THE TELEPORT (the designer, 2026-12-03: "a sudden 2D effect of old TV turning off and then again old TV turning
  // on and we see the surface of the planet and we have a 3D + 2D green effect of Roblin teleporting to the
  // surface. Then ... in the top center written WAVE 1"). Every number is the programmer's.
  // off: s the picture takes to fall to a line and a dot; dark: s it stays dark (the battle is made ready under
  // it); on: s it takes to come back. Then, counted from the picture coming back: beamAt - s until the beam
  // strikes; land - s the beam takes to bring him (he grows out of it); glow - s his green glow takes to leave
  // him; done - s until he can be moved and "WAVE 1" stands at the top. fps: the effect's stop-motion.
  // beam: its radius and height (m); rings: how many rise up it; sparks: how many; colour; bright: times its
  // colour (it blooms); flash: how strong the green flash over the whole picture is.
  teleport: { off: 0.42, dark: 0.5, on: 0.45, beamAt: 0.5, land: 0.5, glow: 0.9, done: 1.5, fps: 12,
    beam: { radius: 0.62, tall: 11 }, rings: 3, sparks: 26, colour: 0x0cff4c, bright: 1.15, flash: 0.35 },

  // ---------------------------------------------------------------- letters and the cursor
  letters: { line: 9, lineSmall: 8, family: 'Jersey 10', wait: 4 }, // (src/core/pixelfont.js)
  // the game's cursor, drawn in pixels (src/ui/cursor.js). ear: the pointer, a goblin's ear (the designer, 2026-12-03) - its
  // skin, inside and rim's light; lit: the same over what can be worked. aim: the crosshair in a fight. The colours are the programmer's.
  cursor: { scale: 2, fill: '#ded4b8', edge: '#14140f', target: '#e8402c',
    ear: { colors: { fill: '#f6e52e', inner: '#d07a1c', light: '#fff8c8' }, lit: { fill: '#fffbe2', inner: '#f6c02e', light: '#ffffff' } }, aim: { fill: '#fff4b0' } },

  // ---------------------------------------------------------------- the sound
  // masterVolume; gap: one sound of a kind at most every so many seconds.
  // music: assets/music/*.ogg - the hub's is the designer's track (shrunk by tools/encode-music.mjs), the
  // battle's a PLACEHOLDER made by tools/build-battle-music.mjs. tracks: each one's file and gain (the
  // placeholder is 2 dB louder than the hub's track: the gains make them as loud as each other); where: which track is heard in which state of the game (src/game/flow.js; none: silence -
  // the splash has the hub's: the designer, 2026-12-03; it begins with the first click, as a browser allows);
  // fade: seconds for one to go and the next to come; paused: how much of it is left under the pause menu;
  // duck: seconds to get there and back.
  // The battle's track is in LAYERS (loops begun together; loop: each one's length, s) and STAGES: which layers
  // are heard, and how loud, at wave 1, 2, 3 ... (past the last it stays the last) - it starts slow and bare and
  // fills up (the designer, 2026-12-03). stageFade: s for a stage's layers to come and go. The stage is the wave's
  // number (src/main.js).
  audio: {
    masterVolume: 0.7, gap: 0.05,
    music: {
      tracks: {
        hub: { file: 'assets/music/hub.ogg', gain: 0.3 },
        battle: {
          gain: 0.45,
          layers: {
            low: { file: 'assets/music/battle_low.ogg', loop: 15 }, tick: { file: 'assets/music/battle_tick.ogg', loop: 15 },
            line: { file: 'assets/music/battle_line.ogg', loop: 15 }, drive: { file: 'assets/music/battle_drive.ogg', loop: 15 },
            snare: { file: 'assets/music/battle_snare.ogg', loop: 15 }, stabs: { file: 'assets/music/battle_stabs.ogg', loop: 15 },
            high: { file: 'assets/music/battle_high.ogg', loop: 15 }, end: { file: 'assets/music/battle_end.ogg', loop: 30 },
          },
          stages: [
            { low: 1.5 },
            { low: 1.5, tick: 1 },
            { low: 1.4, tick: 1, line: 0.5 },
            { low: 1.3, tick: 1, line: 0.9 },
            { drive: 0.9, tick: 1, line: 1 },
            { drive: 1, snare: 0.7, line: 1 },
            { drive: 1, snare: 1, line: 1, stabs: 0.6 },
            { drive: 1, snare: 1, line: 1, stabs: 1 },
            { drive: 1, snare: 1, line: 1, stabs: 1, high: 0.7 },
            { drive: 1, snare: 1, line: 1, stabs: 1, high: 1, end: 1 },
          ],
        },
      },
      // far: how much of the hub's track is heard on the splash (the designer, 2026-12-03: "the music can barely be
      // heard because it is coming at a distance"; it rises with the fly-in and is full in the ship); muffle: the
      // highest pitch (Hz) that still comes through out there (distance dulls a sound as well as quietening it)
      far: 0.16, muffle: 650,
      where: { ready: 'hub', hub: 'hub', playing: 'battle', paused: 'battle' }, // (paused in the ship: the hub's still - src/main.js)
      fade: 1.2, paused: 0.4, duck: 0.3, stageFade: 3,
    },
  },

  // the whole screen (src/ui/fullscreen.js). full: the first click anywhere on the page takes the game to the
  // whole screen; keepEscape: ask the browser for the Escape key, so a short press pauses and only holding
  // it leaves the whole screen (Chrome and Edge only; elsewhere Escape leaves at once and the game pauses)
  screen: { full: true, keepEscape: true },

  // ---------------------------------------------------------------- the menus, the save slots and the hub
  // (their make and their numbers are Gaia's Stand's, brought over 2026-12-02 as the base the designer
  // restyles: src/ui/splash.js, hub.js, settings.js, blocksWipe.js)
  // slots: how many save slots; unlockKey: (TEMPORARY, for testing) on the modes' screen it locks or
  // unlocks Endless at once; xpKey / xpGift: (TEMPORARY, for testing) in the hub this key gives so much XP
  //
  // THE SPLASH'S PICTURE (the designer, 2026-12-03; src/world/splashView.js, spaceView.js, src/game/enter.js):
  // Roblin's ship far off in dark space under the game's name, one button under her - ENTER SHIP - and the flight
  // in through her cockpit window. Every number is the programmer's.
  // save: the one save's slot (no save slots for now: the game saves by itself in the ship - the floppy below).
  // space: the sky's two colours, the nebula's colours, the direction its band lies across, how strong it and the
  // stars are, how much they twinkle. sun: where the light comes from. light: the sun [colour, strength], the sky
  // [above, below, strength], the rim from behind [colour, strength, from], env: how much the metal mirrors.
  // exposure, bloom: the picture's brightness and glow while the splash shows.
  // ship: how she lies (yaw: her nose turned to the viewer's left; pitch), mid: her middle in her own model (she
  // was built standing on the ground). camera: where it stands and looks (the ship is at 0, 0, 0), its lens.
  // float: she rises and sinks (m, every s), rolls, nods and turns a little (rad, every s), each on its own clock.
  // enter: the fly-in. time: s from the press to inside the cockpit; power: how late it rushes (1 at once, 2 slow
  // at first; it always slows as it comes in); menuOut: s the name and the button take to go; darkFrom / darkBy:
  // metres still to fly at which the picture begins to go black and is black (the window fills the picture at
  // about 14 m; the pane is 3 m from the end); hold: s it stays black; open: s the ship's inside takes to come out
  // of the black ("gradual": the designer); into / at: where in the SHIP'S OWN model the camera ends and looks
  // (beside the pilot's chair: straight on it ends inside the headrest).
  // (The designer, 2026-12-03, on GIF 238 - the study's flight four times slower: "The slower speed one is better".)
  splash: {
    slots: 3, unlockKey: 'KeyL', xpKey: 'KeyX', xpGift: 120, save: 0,
    space: { deep: 0x020308, high: 0x05050e, nebulaA: 0x4a2260, nebulaB: 0x1a4470, dust: 0x7a3420, band: [0.35, 0.9, -0.25], nebula: 0.45, stars: 1.15, twinkle: 0.35,
      // THE STARS TRAVEL (the designer, 2026-12-03): the sky turns slowly round `axis`, the clouds and each of the
      // three sizes of star at its own speed (rad a second: the big near ones fastest), so they slide past each
      // other. shoot: a shooting star now and then - the first after `first` s, then one every [from, to] s; time: s
      // it flies; length, width (m, far off: depth m along the camera's look), travel: how far it goes (m), spread:
      // how far from the middle it may begin [sideways, up], bright (it blooms).
      drift: { axis: [0.25, 1, 0.1], nebula: 0.0012, stars: [0.006, 0.0035, 0.011] },
      shoot: { first: 5, every: [7, 16], time: 0.8, length: 46, width: 1.3, travel: 120, spread: [200, 120], depth: -420, bright: 2.6 } },
    sun: [0.55, 0.5, 0.67],
    light: { sun: [0xfff0dc, 2.8], sky: [0x5a5ab0, 0x2a1414, 0.55], rim: [0x7868d8, 1.1, [-0.7, 0.25, -0.65]], env: 0.3 },
    exposure: 1.05, bloom: { strength: 0.4, radius: 0.6, threshold: 0.8 },
    ship: { yaw: -0.5, pitch: 0.03, mid: [0, 4.6, -1] },
    camera: { pos: [0, 5, 120], look: [0, 4.2, 0], fov: 30, near: 0.1, far: 2000 },
    float: { rise: 0.3, riseEvery: 9, roll: 0.022, rollEvery: 13, nod: 0.014, nodEvery: 11, turn: 0.02, turnEvery: 17 },
    // HER LIGHTS (the designer, 2026-12-03: "then some lights"; all in HER OWN model's measures). glow: how much
    // brighter than their colour her lamps, screens and lit slots are drawn (they bloom). cockpit: the light
    // inside it [x, y, z], its colour, strength and reach (m) - the window is a warm spot from far off and the
    // camera flies into light. nose: the lamp over the window lighting the hull round it. NO fire in her engines
    // (the designer, 2026-12-03: "the ship is not traveling anywhere it is just floating in space").
    lights: {
      glow: 1.9,
      cockpit: { at: [0, 6.3, 4.7], colour: 0xffc88a, intensity: 26, reach: 8 },
      nose: { at: [0, 8.1, 7.6], colour: 0xffb050, intensity: 14, reach: 7 },
    },
    // THE WRECKAGE in the foreground (the designer, 2026-12-02: "some silhouettes that are blurred in the foreground
    // passing by, some destroyed satellites"; src/world/wreckView.js): flat dark pictures near the camera, out of
    // focus. dark: their colour; rim, rimAt: the thin lighter edge on the sun's side and how far it is set off (a
    // share of the picture); alpha: how solid they are. pieces: kind ('satellite' | 'panel' | 'truss' | 'chunk'),
    // size (m), z (where along the camera's look: the camera stands at camera.pos[2], so the nearer to that the
    // nearer and bigger), y (m above or below the camera's own height: its lane across the picture), speed (m a
    // second, + to the right), spin (rad a second), turn (rad it starts at), from (0..1: where on its way it begins),
    // blur (px of its 256 px picture: the nearer, the more).
    wreck: {
      dark: '#171a26', rim: '#8f7682', rimAt: [0.02, -0.02], alpha: 0.97,
      pieces: [
        { kind: 'satellite', size: 5.5, z: 100, y: -3.3, speed: 0.38, spin: 0.045, turn: 0.4, from: 0.12, blur: 5 },
        { kind: 'panel', size: 2.6, z: 111, y: 1.55, speed: -0.3, spin: -0.1, turn: 1.0, from: 0.2, blur: 10 },
        { kind: 'truss', size: 7, z: 88, y: 6.4, speed: 0.55, spin: 0.03, turn: -0.3, from: 0.55, blur: 3 },
        { kind: 'chunk', size: 1.3, z: 113.5, y: -1.25, speed: 0.2, spin: 0.18, turn: 2.0, from: 0.7, blur: 13 },
        { kind: 'chunk', size: 3, z: 78, y: -7.5, speed: -0.6, spin: -0.07, turn: 0.8, from: 0.4, blur: 2.5 },
      ],
    },
    // THE NAME over a bad line (the designer, 2026-12-03: "animated like written through static and like loosing
    // signal from time to time and with some glitches, but not too much"; src/ui/titleSignal.js). fps: its poses a
    // second; intro: s it takes to be written in when the splash comes up; rewrite: s after the signal went; lead:
    // how far the static runs ahead of the letters (% of the line); writing: how strong the static is while it is
    // written; static: how strong it stays in the standing letters; every: s between two happenings [from, to];
    // glitch: how many poses it lasts [from, to], shift: how far a band jumps (px at a 2000 px wide screen); loss:
    // share - how many of the happenings are the signal going (the rest are glitches), poses it lasts, dim: how
    // much of the name is left while it flickers [least, most], static: how strong the static is then.
    title: { fps: 12, intro: 1.9, rewrite: 0.6, lead: 16, writing: 0.95, static: 0.1, every: [2.2, 5], glitch: { poses: [2, 5], shift: 26 }, loss: { share: 0.42, poses: [5, 9], dim: [0.25, 0.85], static: 0.7 } },
    // ENTER SHIP's old screen (the designer, 2026-12-03: "apply the crt, the chromatic abberation"; crtFilter in
    // src/ui/splash.js): lines - per: how many dark lines down the whole window's height (240: the look's own), thick:
    // how much of a line's pitch is dark (0..1), dark: how dark (0..1); split: how far red and blue stand apart (px at a
    // 2000 px wide screen). Its poses (the rocking, the growing under the cursor) are in src/styles.css (.sp-btn.eb).
    button: { lines: { per: 240, thick: 0.34, dark: 0.32 }, split: 3 },
    enter: { time: 5.2, power: 1.7, menuOut: 0.7, darkFrom: 15, darkBy: 4.5, hold: 0.6, open: 4.0, into: [0.95, 5.35, 4.3], at: [1.2, 5.15, 3.6] },
  },
  // THE AUTOSAVE'S SIGN (the designer, 2026-12-03; src/ui/floppy.js): a 3D floppy disc in the lower right corner,
  // turning, whenever the game saves in the ship. time: s it shows; turns: how often it goes round in that;
  // from, tilt: how it is turned as it comes (rad); pop: the share of its time it takes to come and to go; fps:
  // its poses a second (Roblin's); pixels: its picture's size; colours. Its place and size: .floppy in styles.css.
  floppy: { time: 2.6, turns: 1.5, from: -0.5, tilt: 0.22, pop: 0.16, fps: 12, pixels: 256, colours: { body: 0x3a5aa8, steel: 0xc4c8d0, dark: 0x14161c, label: 0xe8e2d0, ink: 0x6a6258, stripe: 0xe0a22c, rim: 0x7868d8 } },
  // the progress (src/game/progress.js). xp: `level` XP for the first level, `step` more for each after
  // it, `points` skill points a level; kill / wave: XP A RUN EARNS, for each enemy killed and each wave survived -
  // given in the ship when the run is over, by his death or by winning (STAND-INS, the programmer's). skills: the hub's upgrades - STAND-INS, the programmer's, so that
  // the hub has something to buy (the designer's own example, "+3% damage"): cost in skill points, needs
  // (the upgrades to own first), mods (the share each adds: gun - a shot's damage, melee - the cut's)
  progress: {
    xp: { level: 100, step: 50, points: 1, kill: 2, wave: 15 },
    skills: {
      gun1: { name: 'Hot plasma', text: 'The pistol\'s shots do 3% more damage.', cost: 1, mods: { gun: 0.03 } },
      gun2: { name: 'Hot plasma II', text: 'The pistol\'s shots do another 3% more damage.', cost: 1, needs: ['gun1'], mods: { gun: 0.03 } },
      gun3: { name: 'Hot plasma III', text: 'The pistol\'s shots do another 3% more damage.', cost: 2, needs: ['gun2'], mods: { gun: 0.03 } },
      melee1: { name: 'Keen edge', text: 'The machete\'s cut does 3% more damage.', cost: 1, mods: { melee: 0.03 } },
      melee2: { name: 'Keen edge II', text: 'The machete\'s cut does another 3% more damage.', cost: 1, needs: ['melee1'], mods: { melee: 0.03 } },
    },
  },
  // layer: THE MENUS PAINTED UNDER THE LOOK (src/ui/menuLayer.js: the pause menu, the settings, the save slots) - fps:
  // poses a second they are painted in; most: the canvas's pixels a page pixel, at most. The programmer's numbers.
  ui: { abandonSure: 4, layer: { fps: 12, most: 1.5 } }, // Return to hub asks first: a second click within so many seconds gives the run up
  look: {
    // the screen transition into a battle and back to the hub (src/ui/blocksWipe.js): the screen into blocks of up
    // to `block` px (at 2000 px wide) and darkened by `dim` over `pixel` s; black squares, `across` to the screen's
    // width, sweep in from the top left from `sweepAt` s, each popping up in `pop` of the sweep (and `jitter` of it
    // by chance) - black at `close` s; it stays black `hold` s and at least `frames` frames (the new screen drawn
    // under it), then sweeps away in `open` s. The words: `size` / `sub` px at 1920 x 1080, faded over `words` s.
    wipe: { pixel: 0.45, sweepAt: 0.22, close: 0.75, hold: 0.35, frames: 4, open: 0.5, block: 24, dim: 0.45, across: 20, pop: 0.13, jitter: 0.12,
      ink: '#0c0b09', words: 0.1, size: 92, sub: 52, colour: '#f0a828', subColour: '#c9b98f' },
    // the hub: gain - the XP's show back from a battle: delay s before it starts, fill s for each fill of the
    // bar, pause s after each level up; shift: the picture slid right by this share of its width, so Roblin
    // stands clear of the column on the left
    hub: { gain: { delay: 0.7, fill: 1.0, pause: 0.75, fps: 12 }, shift: 0.22 }, // (gain.fps: the XP bar rises in so many poses a second)
  },

  // #debug in the address turns the tests' hooks on (window.__game)
  debug: { allowHash: 'debug' },
};
