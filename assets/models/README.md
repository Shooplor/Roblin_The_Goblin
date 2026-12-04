# Models

Every model is a `.glb` with its pictures (PNG) next to it, built by a script in `tools/build-*.mjs`.
Game code finds parts and clips by name: don't rename them without changing the code too.

For each model write here: its builder and how to run it, which way it faces and how tall it is, its
pictures and materials, its parts (joints) as a tree, its clips (looped or once, how long, for what speed).

## roblin.glb - the player (in the game since V0.0.0.5)

- **Built by** `node tools/build-roblin.mjs --game` (without `--game`: a study in `tests/screens/roblin/model/`;
  pictures of it: `node tools/render-study.mjs roblin 1.25 [--gif] [--clips]`). After the designer's sheets
  `art-reference/character-concepts/roblin-sci-fi-jeans-v2.png` and `roblin-starter-sidearm-views-v1.png`; every
  decision of theirs on it is in `ART_DIRECTION.md`.
- **Faces +Z, stands on y = 0, 1.25 m tall** (the game draws him `CONFIG.player.scale` times bigger). About
  198,000 triangles, 8.5 MB (1.6 MB slimmed and packed in the single-file build).
- **Picture:** `roblin_cloth.png` (the vest's weave; material `cloth`). Everything else is painted on the
  corners. One mesh per material, named `roblin_<material>`: skin, cloth, leather, metal, eye, glow, blood,
  knife, knifegrip, gun, gungrip, guncell. **In the game they are ONE object** (`baked`, one material): baked
  together at boot by `src/render/oneSkin.js`; the old meshes' names live on as its `parts` (which corners were
  whose). The file and the studies keep the twelve.
- **Joints** (41): `root` > `pelvis` > `spine` > `chest` > `neck` > `head` > `ear_l`, `ear_r`; `chest` >
  `shoulder_l` > `elbow_l` > `wrist_l` > `grip_l`, `fingers_l` > `fingertips_l`, `thumb_l` > `thumbtip_l`
  (and `_r`); `pelvis` > `hip_l` > `knee_l` > `ankle_l` (and `_r`). **On `root`, so they can leave the
  body:** `gun` (the pistol, in his LEFT hand), `knife` (the machete, in its sheath on his right hip) > `knife_1` > `knife_2` > `knife_3` (the blade's own, from the
  guard to the point: the cut's clip grows the blade at `knife_1` and bends it along all three),
  `stain` and `blood_1..5` (the blue blood of his death, shrunk to nothing until then).
- **Clips** (whole body, 30 keys a second): `idle` (loop), `walk` (loop, 0.78 m a round of two steps),
  `run` (loop, 2.0 m), `walk_back` (0.62 m), `run_back` (1.4 m), `shoot` (one shot, 1/7 s), `melee`
  (0.95 s: he plunges forward onto his front foot as he draws the machete, cuts once across his front - the blade
  bigger and bent back behind its movement - comes back and sheathes it), `hit` (0.4 s), `death` (2 s: to
  his knees, on his face, the pistol falls, he spits blood); `stance` and `rig_test` are for the study.
- **How the game plays them** (`src/world/roblinView.js`): the leg joints take the gait, the rest take the
  gait's upper part or a shot or the cut over it (the cut takes the legs too), then the spine and chest are turned to the aim; the
  `gun` and `knife` joints are carried by code (their tracks in the clips are not used, except - later -
  in `death`). `hit` (over his upper body) and `death` (the whole clip, the pistol's and the blood's joints too) are played since V0.0.0.44. **The pistol is drawn bigger than
  built** (`CONFIG.player.view.gunScale`, 1.7 since V0.0.0.39: the `gun` joint scaled, so it grows from its grip;
  the file keeps the built size) - after changing it, `tools/smoke-combat.mjs` prints where its mouth is for
  `CONFIG.weapon.muzzle / side / height`.

## The hub's room: `hub.glb` (`tools/build-hub.mjs --game`)

Roblin's home in the wreck (the designer's concept, "Home among the scrap"), shown behind the hub's screen by
`src/world/hubView.js`. Built in the game's metres: x right, y up, z towards the camera; the floor near y = 0;
about 14.5 m wide and 11.7 m deep; 90,924 triangles. Nothing moves: no joints of its own, no clips.

- **Parts, by name** (each a node under the root `hub`, standing at the origin, its corners in the room's
  metres): `base`, `floor`, `marks` (boot prints, puddles, the worn line), `hull`, `cables`, `cockpit`, `chair`,
  `workbench`, `cable_drum`, `wall_lamp`, `engine`, `hammock`, `locker`, `camp` (the stove, the pot, the rug),
  `door`, `crates`, `scrap_bin`. The game finds them by these names (an upgrade may one day live on one).
- **Four materials, by name** - the model holds no pictures, the game gives each its own:
  the first (cloth and painted walls: corner colours over `hub_cloth.png`, a repeating weave), `plain` (corner
  colours only), `metal` (corner colours over `hub_metal.png`, a repeating grain; `hub_metal_rough.png` says how
  rough - green - and how metallic - blue), `decal` (the painted pictures in the lower half of `hub_texture.png`:
  hazard stripes, drawings, screens, the window's sky, the rug; what glows is in `hub_glow.png`, the same sheet,
  black where nothing shines).
- **The lamps** are not in the model: the builder writes them to `src/world/hubLights.data.js` (name, where,
  colour, how strong, how far, whether it casts shadows): `bench_lamp`, `wall_lamp`, `door_lamp`, `engine_vent`,
  `engine_lamp`, `stove`, `screens`, `window`, `room`.
- Without `--game` the builder writes a study (at Roblin's built size, pictures inside the model) to
  `tests/screens/hub/model/`; its pictures: `NUM=156 SHOTS=10_whole,11_cameras,12_left_back,13_right_front node
  tools/render-study.mjs hub 1 --gif`.

## The ship from outside: `ship.glb` (`tools/build-ship.mjs --game`; in the game since V0.0.0.32)

Seen on the splash only (`src/world/splashView.js`): far off in space, then the camera flies in through her
cockpit window. 101,662 triangles, 4.1 MB; her pictures beside her (`ship_texture.png` the painted pictures,
`ship_cloth.png`, `ship_metal.png`, `ship_metal_rough.png` the repeating weave and grain - the hub's way). Built
standing on the ground: x to her left, y up, her nose to +z; her middle is about (0, 4.6, -1). The study's flags:
`--ramp-down`, `--legs-down` (in the game the ramp is closed and the legs folded: she floats).
- **Parts by name:** hull, plates, ribs, window_frame, window (real see-through glass), cockpit (the room behind
  the pane: the chair, the board, the screens - what the fly-in ends in), nose, roof, pipes, pod, cargo, rags,
  engine_l, engine_r, door, ramp, leg_fl, leg_fr, leg_bl, leg_br.
- **Materials by name:** matte, metal, plain, decal, glass. No clips: she floats by code.
- The fly-in's end is given in HER OWN model's measures (`CONFIG.splash.enter.into / at`): **change the cockpit,
  check them** (straight on, the camera ends inside the pilot's headrest).

## gnawer.glb - the Gem Gnawer, the first enemy (`tools/build-gnawer.mjs --game`; in the game since V0.0.0.41)

The designer's concept: `art-reference/enemy-concepts/gem-gnawer-organic-v2.png`. A bug of **rigid, flat-faced parts**
(sharp edges, against Roblin's smoothness): **2,272 triangles, 40 parts on 41 joints**, one picture
(`gnawer_texture.png`, 512 px: a speckle tile for the shell, the belly's own painting in its lower half). Colour
is per corner. Faces +Z, left is +X, stands on y = 0; about 1.4 m from hooks to tail and 0.5 m high as built
(the game draws it at `CONFIG.enemies.view.scale`).

- **Materials:** `chitin` (everything hard), `belly` (the one smooth part; it glows - in the game the glow is
  added by `src/render/horde.js`, the file's own is off with `--game`).
- **Joints:** `gnawer` (root) > `body` > `abdomen` (the belly, `shell_3..5`), `shell_1`, `shell_2`,
  `head` (> `jaw_l`, `jaw_r`, `feeler_l_1` > `feeler_l_2`, `feeler_r_1` > `feeler_r_2`, `feeler2_l`,
  `feeler2_r`), `claw_l_1` > `_2` > `_3` and `claw_r_...`, `leg_l1_1` > `_2` > `_3` ... `leg_r3_...`
  (three legs a side). Every part is one mesh on its joint; no rest turns.
- **Clips** (24 poses a second with `--game`): `walk` (0.36 s, a loop; one round covers 0.6 m), `attack`
  (0.75 s, the blow at 0.34 s, feet planted), `death` (1.1 s: thrown onto its back, the legs curl), `emerge`
  (0.9 s: hooks first, hauls itself out, ends standing; its body crosses the ground up to 0.56 m from the middle).
  Every limb is solved to its tip; the builder prints the lowest point and the biggest joint turn per clip.
- **In the game it is NOT drawn from its parts:** `bakeHorde` (`src/render/horde.js`) puts the 40 parts into
  one mesh and every clip into a table of poses at boot; all copies are one draw (`src/world/gnawerView.js`).
  **Renaming a clip breaks the game** (`walk`, `attack`, `death`, `emerge` are asked for by name); the
  parts' names do not matter to it, their number and order are read from the file.
- The study: `node tools/build-gnawer.mjs`, `SHOTS=g1_turn,g2_close,g3_game node tools/render-study.mjs gnawer 1
  --gif`, `node tools/render-study.mjs gnawer 1 --clips`.

## gem.glb - the gems the Gnawers drop (`tools/build-gem.mjs --game`; in the game since V0.0.0.43)

Five uneven crystals, **parts `gem_a` (stub), `gem_b` (shard), `gem_c` (twin), `gem_d` (cluster), `gem_e`
(broken)**: 74 / 64 / 130 / 196 / 138 triangles, 0.28-0.46 m high, flat faces. Each stands on y = 0 over its own
middle; no joints, no clips. One material, `gem`; its picture (`gem_texture.png`: one strip from deep green to
pale green; amber until V0.0.0.45) is both its colour and its light - every corner picks its place on the strip, each face's middle
brighter than its corners. Seeded: the same five every build. The game makes one instanced mesh a shape, turned
about its middle (`src/world/gemView.js`). The study's pictures: `node tools/build-gem.mjs` then
`node tools/render-study.mjs gem 1 --gif`.

## card.glb - the upgrade card (`tools/build-card.mjs --game`; in the game since V0.0.0.55)

The designer's direction: `art-reference/card-concepts/art-direction-and-prompts-v1.txt`. ONE model for every card: 1 wide,
1.4 high, its middle at the origin, its front to +z. Root `card`; under it `card_back`, `card_frame`, `card_print`,
`card_art`, `card_badge`, `card_tag`, `card_glow` (the amber edge, shown in focus), `card_check` (the tick, its joint
at the bottom's middle). Materials: `card` (the painted steel, back and tape: `card_texture.jpg`), `print` (ONE
picture over the whole front - title, words, the badge's and the tag's colours; u = x + 0.5, v = (0.7 - y) / 1.4;
the game paints it on a canvas from `CONFIG.draft.cards`), `art` (the illustration's window, 4:3, its own 0..1
picture: `assets/cards/<name>.jpg`), `glow`. Clips: `deal` 0.6 s (not used by the game: the crate deals them),
`focus` 0.25 s (at 0 s: the card at rest, glow and tick away), `hover` 1.6 s (a loop, from focus's end), `choose`
0.5 s, `drop` 0.45 s. The glow and the tick are hidden by a scale of 0.001 inside the clips; at rest both show.

## crate.glb - the scrap crate the cards come out of (`tools/build-crate.mjs --game`; in the game since V0.0.0.55)

The designer's concept: `art-reference/card-concepts/scrap-card-crate-v2-emblem.png`. 2.2 wide, 1.6 deep, 1.75 high (in
card widths), standing on y = 0, its front to +z. Root `crate`; `crate_body`, `crate_lid` (its joint is the hinge),
`crate_light` (on the lid, material `glow`), `crate_latch`, and three empty joints `slot_0`, `slot_1`, `slot_2` - **a
card is hung on each** (the game: `src/world/draftView.js`). Materials `crate` (`crate_texture.jpg`), `glow`. One
clip, `release` 1.75 s: the latch falls, the lid swings back, the slots rise out one after the other and fan into
a row (x -1.3 / 0 / 1.3, y 3.2, z 0.75), turning the cards' faces to the front.

## Made in code, not in a file (V0.0.0.30)

Small things the walkable ship needed, built at boot (no `.glb`, no builder to run):
- **the autosave's floppy disc** (V0.0.0.32) - `disc` in `src/ui/floppy.js` (`CONFIG.floppy`), on a small canvas of its own;
- **the coffee cup** in Roblin's left hand in his ship - `buildCup` in `src/world/roblinView.js` (`CONFIG.hub.cup`);
  the pistol's parts (`roblin_gun`, `roblin_gungrip`, `roblin_guncell`: the last faces of the baked object, left undrawn) are hidden while he holds it, and his left
  arm is bent to it in code (`shoulder_l`, `elbow_l`, `grip_l` - **renaming these breaks it**);
- **the door's green lamp** (`door_signal`), **the four planets** (`planet0..3`) and **the window's sheet**
  (`windowSheet`: the light-travel, the planet she arrives over) - `src/world/shipView.js`, standing in the hub's
  room by the numbers in `CONFIG.hub.signal` / `.travel` (read off the room's builder: move the door or the window
  there, move them here);
- **the holes** the enemies break out of (pit, rim, clods) - `src/fx/burstFx.js`; **the teleport's beam** -
  `src/fx/teleportFx.js`.

## What the game asked of the main character (kept for the record; the model above answers it)

A PROPOSAL from how the prototype moves him (`src/game/player.js`, the stand-in in
`src/world/playerView.js`); settle it with the designer.

- **Faces +Z, stands on y = 0.** The stand-in is 1.8 m tall; the game does not depend on his height.
- **Two halves that the game turns separately, on one root:**
  - a **lower** part (hips, legs) turned to where he walks;
  - an **upper** part (chest, head, arms, the gun, the melee weapon) turned to where he aims.
  The game never turns them more than `CONFIG.player.twist` degrees apart (55 now), so the waist needs
  to look right twisted that far each way - a belt, a waist joint or a soft middle that hides the turn.
  Going away from where he aims he **walks backwards** (the game plays the walk the other way round
  unless the model brings its own backwards clips).
- **Clips for the lower half:** idle, walk, run (loops; the game needs the metres gone in one round of
  two steps for each, `CONFIG.player.stride`, so the feet don't slide). Sideways steps would help: at
  the twist's limit he is stepping across his own facing.
- **Clips for the upper half, playable over any of the lower ones:** holding the gun out and aiming
  (a loop), a shot's kick (short, 7 shots a second now), the melee swing (0.32 s now, the blow landing
  at 0.1 s), later: hit, die, dash.
- **Named points:** where a shot leaves the gun (`muzzle`), and the melee weapon's tip (for a trail).
- If he is drawn as **rendered sprites** instead (the Diablo way), the same split holds: a lower and an
  upper picture, each rendered for its own directions.
