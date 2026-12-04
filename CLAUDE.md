# CLAUDE.md
- 2026-12-03, V0.0.0.56 (the designer: "Loading bar should be just the loading bar without the percentage rectangle"):
  **THE LOADING BAR HAS NO NUMBER** - only the crooked black strip filling with yellow and LOADING on it; the yellow
  square with the % is gone, and the strip's thick left edge (where the square sat) too. Pictures 343-345
  (`tests/screens/loading/`).

- 2026-12-03, V0.0.0.53 (REPLACED in part by V0.0.0.56 above: no % square; the designer: "This loading is not in our UI/UX style. Make the bar wacky and fillable with our
  yellow color and our font"): **THE LOADING BAR IS IN THE WACKY YELLOW**, made as the wave's bar (`#loading` in
  `index.html`, `.ld-inner` in `src/styles.css`, filled by `step` in `boot()` in `src/main.js`): how far on a yellow
  square of cut paper ("40%"), a crooked black strip filling with yellow, LOADING on it in Goblin One - white on the
  black, black where the yellow has reached; both rock in poses, each step knocks the strip. The letters wait for
  Goblin One (1.5 s at most). Every size and the % square are the programmer's. Pictures 340-342
  (`tests/screens/loading/`); test: `tools/smoke-loading.mjs`. Known: the boot fills it in five jumps (10, 40, 70,
  90, 100), not smoothly; it is HTML (no film or scanlines over it).


Project guide for **Roblin the Goblin** (working name, from the folder: the designer names the game), a
**twin stick shooter** for the browser with a 45-degree camera, waves of enemies, upgrades and a hub
area. The name lives in `CONFIG.title`, `index.html` and `package.json`. Keep it lean: a playable game
beats a perfect document.

This repo started (2026-12-02) as the engine of the designer's RTS *Gaia's Stand*
(`C:\Github Projects\RTS_Starter`, V0.0.0.84) with that game taken out, plus the parts their next game
*Kostarium* (`C:\Github Projects\Kostarium`) had already added to the same engine for a 45-degree
camera, a controller and rounder, higher-polygon models. Before those: *Enabled 072* and *I'll Be
Working Late*. It is a **different game**: nothing of those games' story, characters, levels or art
carries over. What carries over is the engine, the tools and the way of working. Read in this order
before any work:

1. `docs/engine.md`: what is here, what is a stand-in, what was left behind in the old repos and where
   to find it (waves, upgrades, the hub, saves, menus, combat effects: adapt them from there).
2. `docs/working-with-the-designer.md`: the rules learned on the earlier games. They are the
   designer's, not suggestions.
3. `docs/concept.md` (before any gameplay work) and `ART_DIRECTION.md` (before anything visual). Both
   are mostly open questions: fill them in with the designer, and write every new decision into them.
4. `docs/character-modeling.md` before building any character.

## The game

The designer's concept (2026-12-02; `docs/concept.md`): **Roblin**, a sci-fi goblin (an almost
Warhammer 40k feel), stands in the middle of one static map on a desolate red planet; rocks and the
debris of old battles close its edges. Enemies come from all sides in **waves**; wave 10 survived
beats Story mode and unlocks Endless. The loop is **hub -> battle -> death -> hub**: dying brings
experience, experience brings skill points, skill points buy **permanent upgrades** (passive, like
+3% damage; active, like a dash). Two attacks: a **gun on a held button**, a **melee swing on a
press**. The look to come (`ART_DIRECTION.md`): 2D renderings of 3D models mixed with real 3D as in
the first Diablo, stop-motion animation, a dirty shader over it. **Built so far (V0.0.0.1):** the
first prototype - movement, aim, both attacks, enemies (since V0.0.0.44 they come in real waves, bite, and a run ends in his death or a won wave 10: see Decisions; since V0.0.0.30 they break
out of the ground and leave holes); since V0.0.0.30 **the hub is his ship, walked through** (the chair's travel, the
door's teleport, the hammock, the repair table's upgrades: see Decisions); since V0.0.0.5
**Roblin himself** (his model, pistol, machete and clips: `assets/models/README.md`). **Don't invent
the game: ask, propose, build what is agreed.**

## Who does what

- The user is the game designer, UI/UX designer and artist. Claude is the programmer and also builds
  the 3D models and animations (by script, see "3D models"), and **takes care of the music and the sound
  effects** (the designer, 2026-12-02: the designer sends the music; Claude shrinks it, puts it in the game
  and keeps it and the sounds in balance; the sounds are still synthesised stand-ins).
- Reply in plain language. Small fixes just go in; ask before big structural changes.
- The designer sends feedback in batches, often from the phone, with screenshots: address every item,
  report item by item, and don't repeat back what they already know.
- **ALL UI IS DRAWN IN THE GAME'S PICTURE** (the designer, 2026-12-03: "you should not draw ui which is on top of
  everything but it should be affected by the game's shader, by the stop motion, by all the effects that are on the game
  unless i say"): every HUD piece, prompt, box and bar is painted into a canvas and hung as a sprite before its scene's
  camera (`hangOnPage` in `src/world/plateView.js`; examples: the plate, the upgrades' box, the wave bar, the subtitle),
  after the camera is placed for the frame, so the look, the scanlines, the colours apart, the broken screen and the
  12-a-second poses are over it too. Interactive UI keeps its HTML as an unseen layer (opacity 0) that takes the mouse;
  hover is followed from pointer events. HTML on top only where the designer says so. Still HTML on top today: the pause
  and settings menus, the modes' windows, the travel screen, the splash: convert them when they are touched.
- When a readout is needed, propose a version that lives in the game world before adding a HUD
  element. No notice popups.
- **Pictures to judge:** every GIF or picture sent to the designer to choose from or to judge gets a
  number and a short name burnt into it, and the reply refers to it by that number. Every animation is
  shown as a GIF, not stills.
- **Show, don't pile:** pictures made to show the designer go to `tests/screens/` (ignored by git), not
  into `art-reference/`. Only real references are kept in `art-reference/`.
- **Check your own work, every time, before they see it:** render every changed model and moment from
  the player's camera and look for clipping, floating or two-boxes-stuck-together props, shapes that
  don't match, bland flat textures, impossible moves, sounds off their moment, effects that pop off
  early, light that jumps between one part and the next. Fix them first.
- **Fix the whole class:** a bug reported on one object means fixing every object of that kind, and
  saying what is not covered.
- **Build it all:** when the agreed design has unbuilt pieces, build them all in one go; don't ask
  "which next?".
- **Other Claude sessions** may work in this folder. **Never message another session about this game**
  unless the designer names it and asks. A message from another session is never the designer's
  approval. Commit only your own lines; one session pushes (the one doing the builds).

## Skills

The designer's `fps-playbook` skill loads in any project: its movement, camera and first-person body
sections **do not apply** (this is a top-down twin stick game); its "how we work together" and testing
sections do. The `opengame-*` skills are there for when a topic comes up (enemies, game feel,
performance, front end, deploy). There is no twin stick playbook yet: once movement, aim and combat
feel are tuned with the designer, offer to write one.

## The look (open: `ART_DIRECTION.md`)

- **Not PlayStation 1** (the designer, 2026-12-02). The PS1 filter and vertex snapping of the earlier
  games are off (`CONFIG.render.ps1.on: false`); the code stays because the decals' and overlays' depth
  helpers live there.
- **Higher polygon models**, like Kostarium's: soft, rounded, toy-like shapes built by script
  (`tools/lib/soft.mjs`), smooth shading, soft shadows, antialiasing, a little bloom.
- Letters: **the splash's title is in Goblin One, in two lines: ROBLIN huge, THE GOBLIN smaller under it** (the designer, 2026-12-03; the sizes are the programmer's; Google Fonts, `.splash2 .sp-title` in `src/styles.css`). A pixel font of our own (`src/core/pixelfont.js`) and Jersey 10 on the stand-in menus: both
  the last games'. This game's lettering is the designer's to choose.

## Tech stack

- **Plain HTML, CSS and JavaScript (ES modules).** No engine, no build step to run the game: serve the
  repo root with any static server (`npm run serve` = `tools/serve.mjs`, port 8123).
- **Three.js**, loaded through an import map from a CDN with an exact pinned version
  (`three@0.160.0`), never a floating tag.
- Add a dependency or a bundler only when there is a concrete need, and note why under "Decisions".
- Target: desktop browsers; keyboard + mouse, and a controller.

## Project layout

```
index.html          entry point
src/
  main.js           boot, the main loop, the glue between the parts
  config.js         ALL tuning numbers (camera, player, floor, colours, timings)
  core/             math, seeded RNG, timeline (scripted sequences), pixel font
  game/             game logic and state (no DOM, no rendering): flow, the ship he walks through (ship.js), the camera, the player
                    (its two halves), combat (the gun, the melee swing), enemies (their coming, walking and biting), waves (waves.js: how many come when), loot (the gems they drop), draft (draft.js: the upgrade cards after a wave), ground
                    (heights, what stands in the way),
                    gait (walk / run), grid (who is near), paths (A* round obstacles)
  render/           model loader, static-matrix speed-up, a skinned figure baked into one object (oneSkin.js), a figure of rigid parts and its clips baked into one object
                    drawn many times in one draw (horde.js: the enemies), the old game's crowd.js (not used),
                    the PS1 shader (off), the look over the picture (looks.js: Scorched on film, darker edges with the colours apart)
  world/            what is drawn: the ground painted into one picture at boot (landPaint.js); the splash's ship in space (splashView.js, spaceView.js, the wreckage drifting past: wreckView.js), the hub's room (hubView.js; its lamps: hubLights.data.js, written by its builder; what the walkable ship adds - prompts, steam, planets, the window, the door's light: shipView.js), the map (arena.js; its rocks' and bones' shapes: props.js), Roblin (roblinView.js; playerView.js is the stand-in
                    of blocks, used only if his model does not load), the gems they drop and their light paths (gemView.js), the crate and the upgrade cards after a wave (draftView.js), the Gem Gnawers (gnawerView.js; fightView.js is the
                    stand-in enemies, used only if their model does not load)
  fx/               the gun's shot (shotFx.js: flash, bolt, trail, where it lands); the cut's crescent of wind (slashFx.js); the holes the enemies break out of (burstFx.js); his blue blood on the screen (screenBlood.js); the teleport's beam (teleportFx.js); particles, decals and the
                    earlier games' combat effects (not wired)
  input/            keyboard, mouse, controller -> abstract actions
  ui/               the pixel cursor (a goblin's ear; the fight's crosshair); the pause menu, the settings and the save slots painted under the look (menuLayer.js); the travel screen on the cockpit window, the planets and then the modes (travelScreen.js; the glass it fills: travelGlass.data.js); the splash (ENTER SHIP, then the slots' window), the autosave's floppy disc (floppy.js), the hub, the settings and pause menu, the
                    screen transition, the whole picture's effects (screenFx.js: the old TV off and on, the eyelids), the wave's bar that empties with the kills (waveBar.js), what Roblin says as subtitles (subtitle.js), the mouse's back button (the make of Gaia's Stand's: the base to restyle)
  audio/            sound (Web Audio API): the synthesised sounds, the wind, the music and which track plays where
assets/             models, images, sounds, music (assets/music/*.ogg) - lowercase_with_underscores names
docs/               concept.md, engine.md and short design notes
tests/              logic tests; tests/screens/ = pictures (ignored by git)
tools/              model helpers, renders, single-file build, browser tests
art-reference/      reference images only
prototypes/<name>/  throwaway experiments, each with a README
```

## Coding rules

- **Frame-rate independence:** every movement and timer uses delta time (seconds) from
  `requestAnimationFrame`, clamped (max 0.1 s).
- **No magic numbers in gameplay code:** tuning values live in `src/config.js` with a comment on what
  each does.
- **Separate logic from presentation:** `src/game/` must not touch the DOM, canvas or Three.js.
  Rendering and UI read game state; they don't own it.
- **Determinism:** game logic takes a seeded RNG (`src/core/rng.js`), never `Math.random()`.
- **Input goes through actions:** keys map to actions in `src/input/input.js`. Read mouse press /
  release positions from `input.downAt` / `input.upAt`, not from the cursor at frame time.
- **Explicit state machines** for game flow (`src/game/flow.js`: loading -> ready -> hub <-> paused, hub -> playing <-> paused; the ship's own inside 'hub': `src/game/ship.js`) and for complex things (enemy states,
  a run, the hub). List the states and allowed transitions.
- **Clean up Three.js resources** (dispose geometries, materials, textures) when removing objects or
  restarting. Pool what comes and goes often (shots, enemies, effects): nothing made during play.
- **No shader hitches:** anything that first appears in play is drawn once behind the loading screen;
  lights are created at boot and dimmed, never added later (a new light recompiles every shader). The
  smoke test checks that no shader is compiled during play.
- **Nothing half-built on screen:** the loading cover lifts only after frames of the finished scene
  were drawn under it (the smoke test checks this).
- **Everything the player can work reacts** under the cursor and again when used, added in the same
  change as the thing itself.
- Small, readable modules over clever abstractions. Comment the *why*, not the *what*.

## Design docs (keep them short)

`docs/concept.md` - one page. For a bigger mechanic, add a short note in `docs/`: rules, formulas
(with variables), edge cases, tuning knobs (-> `config.js`), and how we'll know it works.

## Workflow

1. **Prototype first.** Test an idea with the smallest playable build (in `prototypes/<name>/` if it's
   an experiment). Decide: keep, change, drop.
2. **Build in small playable steps.** Every commit leaves the game runnable.
3. **Verify before pushing** (see Testing).
4. **Playtest notes** go in `docs/playtest-notes.md`.

## Testing

- **Everything:** `npm run tests` (`tools/run-tests.mjs`): the logic tests, then the browser tests
  **one at a time** (several at once made the designer's PC stutter while they worked; don't raise it
  unasked). It uses the graphics card (`SMOKE_GPU=1`, the installed Microsoft Edge). For a quick check
  name only the tests you touched: `node tools/run-tests.mjs flicker`.
- **Logic tests:** `npm test` (Node's built-in runner). Pure functions in `src/game/` get small tests;
  deterministic, with a seeded RNG.
- **Browser tests** (`tools/smoke*.mjs`) load the game, check for console errors, drive it with keys,
  the mouse and a faked controller and save screenshots to `tests/screens/`. Run them before pushing
  any visible change, add one per new feature, and list each in `tools/run-tests.mjs`. They need
  Playwright, which is not in `package.json`: `npm i --no-save playwright@1.56.1` (don't run
  `npx playwright install`: it hung on this PC). The single-file build is tested too:
  `node tools/smoke.mjs tests/screens/artifact --page artifact.html --root dist` (with `SMOKE_GPU=1`).
- **No flickering surfaces:** `tools/smoke-flicker.mjs` finds faces that lie in one plane or too close
  to keep apart, from a spread of camera views (`VIEWS` in it: add views as the game gets places to
  look from). Fix the class: a thing laid on a surface (a ring, a decal) gets `ps1Overlay` from
  `src/render/ps1.js`; solids that meet go into each other well past the face.
- **Look at the screenshots** before saying a visual change works.
- **Test the way the designer plays:** after having played (a used world, an old save, a lost run and
  a replay), not only from a fresh load; without cheats.
- Feel (movement, aim, timing, juice) can't be automated: it's checked by playing.

## 3D models

- **Models are real `.glb` files** in `assets/models/`, with their pictures as PNG files next to them.
  Every model is written by a script (`tools/build-*.mjs`), none in a modelling program (there is no
  Blender on this PC). To change a model, change its script and run it again.
- **The helpers:** `tools/lib/soft.mjs` (soft, rounded, toy-like shapes: the Kostarium characters'),
  `tools/lib/lowpoly.mjs` (painter, mesh builders, the `.glb` writer, triangle budgets),
  `tools/lib/rig3.mjs` (joints, IK, baked clips), `tools/lib/slim-glb.mjs`. Worked examples of whole
  characters: `C:\Github Projects\Kostarium\tools\build-scientist.mjs` and
  `build-combat-scientist.mjs` (read them before the first character here; their lessons are in
  `docs/character-modeling.md`).
- **Triangle budgets** (`BUDGETS` in `tools/lib/lowpoly.mjs`) are Kostarium's: **not agreed for this
  game.** Its characters came to about 32,000-35,000 triangles each; a wave shooter draws many enemies
  at once, so settle the budgets with the designer before the first enemy (`src/render/crowd.js` draws
  every copy of a model in one draw).
- **Game code finds parts and clips by name.** Write each model's parts, facing and clips into
  `assets/models/README.md`; renaming or re-parenting a part breaks animations.
- **Studies first, the game in one batch** (the designer's default since Gaia's Stand):
  1. **A study, not the game.** The builder writes to `tests/screens/<name>/model/` by default and
     into `assets/models/` only with `--game`.
  2. **Shape first:** numbered stills (front, side, back, three-quarter, close-ups) and a turn GIF
     that includes the game camera's height (`node tools/render-study.mjs <name> [--gif] [--clips]`).
     Wait for the designer.
  3. **Then its animations:** each clip a numbered GIF from the front, the side and the game camera;
     a quick clip also slowed. Wait for the designer.
  4. **Check before showing:** look at the frames; measure the lowest point of every part per clip
     (nothing sinks or floats) and the biggest joint turn per frame (snaps).
  5. **Next model.** Commit the study's tools locally and go on. Keep the list of what is approved
     and waiting, and repeat it in each report.
  6. **One batch into the game**, when the designer says: `--game` builds, the game's side, a browser
     test for each, the full test run once, the notes here, one local commit.
  Small fixes the designer asks for in the game still go straight in.

## Git

- The cloud repository (the designer, 2026-12-02): https://github.com/Shooplor/Roblin_The_Goblin (`origin`;
  before that day it was a local folder only). Push `main` after each commit. Default branch `main`, small working steps, Conventional
  Commits (`feat:`, `fix:`, `refactor:`, `docs:`, `test:`, `chore:`).
- Never commit secrets, `node_modules/` or build output.
- **Keep the repo clean:** after a build is tested and published, commit and push your own files
  without being asked: the designer wants the uncommitted count at zero.

## Versioning and playtest builds

- Playtesting happens in a Claude Artifact: `npm run build:artifact` bundles everything into one HTML
  file (`dist/artifact.html`). The game gets **one** playtest artifact, republished for every build:
  create it with the first build, write its URL here, and always give the designer the link. From a
  new session: read it first, then publish with its `url`.
  **The playtest artifact:** https://claude.ai/artifact/8Xypr1fDQRKmCG2NiZaneh (first build V0.0.0.1,
  2026-12-02; published from `dist/artifact.html`).
- Every new build gets a new version number: bump `CONFIG.meta.version` in `src/config.js` before
  building. Format `0.0.0.N` (four numbers, the designer's). It shows on the start panel and in the
  pause menu.
- The single-file build has a 16 MB limit: models, textures and sounds count (a Kostarium character
  is 1.6 MB).
- The artifact page **forbids `fetch()` of `data:` URLs**: embedded files are unpacked with `atob`
  (`src/render/models.js`, `src/audio/sfx.js`). Test any new kind of embedded file in the published
  page, not only locally.
- The routine: commit locally -> bump the version -> run the tests -> build -> test the build ->
  publish -> send the link ("Version N is ready: <link>", what changed, what was / wasn't tested) ->
  write the version into the line below -> commit and push.
- **Last published:** V0.0.0.62 (2026-12-04 09:53, from `main`). Update this line in the same commit as
  every publish: `npm run sync` compares the game against it.
- **NOTHING IS FIXED UNTIL IT IS IN THE ARTIFACT** (the designer, 2026-12-04: "many times i felt i said
  something to be fixed and it probably got fixed but it never reached the final artifact where i can
  actually see the fix"). Many sessions work in this folder, so:
  1. **One place: `main` on GitHub.** Work done in a side worktree or branch is merged into `main`, pushed,
     and the worktree and branch removed in the same turn. No stashes left behind.
  2. **Every build is made from `main` with everything in it** (pull first), never from a side branch.
  3. **Before telling the designer anything is done, run `npm run sync`** (`tools/sync-check.mjs`): it lists
     what is not committed, not pushed, not merged, stashed, or changed in the game since the last publish.
     A change that is not published yet is reported as **"done here, NOT in the artifact yet"** - never as
     "fixed".

## Decisions

- 2026-12-04, V0.0.0.62 (the designer: "we are quite close to reaching our 16mb limit, can you check how we can optimize further"; "Yes, build it"): **THE BUILD IS 11.9 MB (was 15.4), LOOKING THE SAME.** Only the copy in the build changed (`tools/lib/slim-glb.mjs`, `tools/build-artifact.mjs`; the files in `assets/` are as their builders write them): the models' painted colours and skin weights in a byte each (were 4; the colours alone were 2 MB of the build), the models' PNG pictures as lossy WebP (quality 88, as the portraits), and files that are the same byte for byte (the hub's and the ship's metal, cloth, roughness) stored once. Compared with the game from source: pictures 359-361 (`tests/screens/slim/`; the hub's room 54 dB apart, i.e. the same). Left for when it is needed (asked, not built): meshopt compression of the models (a new tool, about 1-2 MB more), the hub's music at 48 kbit/s (about 0.4 MB), a lighter ship and a lighter Roblin (studies for the designer).

- 2026-12-03, V0.0.0.61 (the designer's batch of that day, item by item):
  (1) **The blood on the screen is see-through and drawn as thrown splats** ("not transparent at all ... how these
  splatters look like is also not good"; `src/fx/screenBlood.js`, `CONFIG.blood`): a ragged body with lumps, spikes
  thrown mostly one way, drops on along them, a fine mist, a run or two; thin in its middle, darker at its rim, a wet
  light; never more than `see` 0.55 solid. (2) **No dead lines on the broken screen** ("Those blue glitchy lines ...
  should be removed"; `src/render/looks.js`): the tears, the colours apart, the snow, the rolling bar stay.
  (3) **SWARMS OUT OF FEW HOLES** ("make much less holes but from those holes a lot of enemies should emerge like a
  swarm of bugs"; `E.nests` in `src/game/enemies.js`, `CONFIG.waves.swarm`, `CONFIG.enemies.swarm`): a hole breaks
  open every `waves.every` s and its whole swarm climbs out of it, one every ~0.16 s, thrown off the hole as they get
  out; the burst's sound only for a new hole. **More at once and faster** ("Enemies should be faster and more of them
  should be on the screen ... now they cant even reach me"): wave 1 is 16 out of 3 holes, 12 at once; wave 10 88 out
  of 6, 66 at once (90 at most); they run 4.1 m/s (2.6), their walk 5.6 rounds a second (the feet slide a hair: at 12
  poses a second a faster walk would be under two poses a round). (4) **The cut has a cooldown** ("now it is too
  powerful"): `melee.rest` 1.1 s after a swing (0.08) - one every 1.5 s at most; nothing shows it yet. (5) **The gems
  shine brighter on a greyer ground** ("i still do not see them, desaturate the color of the background image"):
  the painted ground and the ground past it are drained halfway to grey (`arena.paint.grey` 0.5; the rocks and
  bones that stand up keep their colour); the gems are 1.35 times bigger, glow 1.0 (0.42), the green light under one
  1.7 m and 0.85 strong. (6) **The cursor is a goblin's ear; in a fight a crosshair** (`EAR`, `AIM` in
  `src/ui/cursor.js`, `CONFIG.cursor.ear / aim`): a yellow ear with its inside in orange, its tip the point, paler
  over what can be worked; in the fight (flow 'playing') a crooked yellow-white crosshair; the ear over the cards and
  menus. Picture 352 (`tests/screens/slots/`; `node tools/render-cursors.mjs`). (7) **THE MENUS ARE PAINTED UNDER
  THE LOOK and worked by a controller** ("The settings popup should be made in our wacky style plus something that
  can be used with controller as well"; `src/ui/menuLayer.js`): one page-sized canvas, laid over the picture by a
  pass right after the tone mapping and before the look (`menuLayer.pass`; no bloom, no tone mapping on it), painted
  in poses only while a menu is up; the HTML of `#pause` stays unseen (opacity 0) and takes the mouse, the painting
  reads its layout. The pause menu and the settings: a crooked black sheet on a yellow one, the name on a yellow tab,
  cut-paper buttons, the sliders as crooked strips filling with yellow, OFF / ON as two paper tabs, **the red Q in
  place of BACK**. **Keys** (`keys` there, called first in `update`): up / down (W S, the arrows, the controller's
  arrows, a flick of the stick) row to row; left / right turn a slider or the switch; E / Enter / X / Square work it;
  **Q / the circle go back** (Esc as before). A menu comes up with its first row in focus. (8) **THE SAVE SLOTS ARE
  BACK, AFTER ENTER SHIP** ("Return the save slots ... right before the camera zooms in ... a simple horizontal wacky
  rectangular window with three slot cards ... to delete an existing slot with right click"; `fillSlots` in
  `src/ui/splash.js`, `enterPressed` / `slotPicked` in `src/main.js`): CHOOSE SLOT, three cards in a row - a saved
  one white with SLOT n, its picture (now taken without the menus over it, 340 x 200), its level, its date, LAST
  PLAYED; an empty one grey (START HERE in focus); a click / E / X picks it and the camera flies in; **a right click
  asks (the card turns red: DELETE?), a second right click deletes; anything else keeps it**; Triangle / Delete do the
  same on a controller; the red Q / Q goes back to ENTER SHIP. The tests' games still go straight in with
  `CONFIG.splash.save` unless `window.__slots`. **The programmer's, NOT the designer's:** every number and colour
  above, the ear's and the crosshair's drawings, the words CHOOSE SLOT / DELETE? and the hints, that a delete asks
  twice. Test: `tools/smoke-slots.mjs`. Known: the cut's cooldown is not shown anywhere (a press during it does
  nothing); the splash's name and the subtitles, the first time's keys and the travel screen are still HTML over the
  look; the slider moves in steps of 5% with the keys; the cursor itself is the browser's (not under the look).

- 2026-12-03, V0.0.0.60 (the designer, on the old CHOOSE MODE windows over the window: "do this in the same style as the
  travel screen since this is also part of the same screen. The back should be Q again. The mode cards should be
  selectable with A and D and the skeletons should be in our style. The cards should also be wacky and pixelated as
  everything else that appears on the screen"): **THE MODES ARE A PAGE OF THE TRAVEL SCREEN.** A planet picked, the
  screen stays and its page swaps (the signal stutters), its head NAV-COM // KARRA I // MODE: **two cards of the wacky
  yellow made digital** - STORY and ENDLESS, crooked, a black sheet behind each, riding and rocking in poses; the one in
  focus grows in three poses and gets a white edge, the other dims; **pixel goblin skulls** for how hard (1 and 3, lit
  yellow, rocking; the skill point's goblin head as bone, long ears, slanted eyes); Endless grey with a pixel padlock
  and "Unlocks once you beat Story mode." until the Story is won. **A / D** (the arrows, the controller's arrows, a
  flick of the stick) or **the cursor moving over a card** bring it forward; **E** (Enter, Square, X), a click on it or
  on E - Choose takes it - on locked Endless it shakes and says no; **the red Q** (Q, the circle) goes back to the
  planets; Esc does nothing. Which card is in focus is a rule (`S.modeAt`, `'turn'` in `src/game/ship.js`; the Story
  each time). **A controller can now choose the mode** (it used to go straight to the Story). The old windows
  (`fillMode` in `src/ui/splash.js`) are left only for when the room's model does not load. The words are the old
  windows' stand-ins, now in `CONFIG.hub.travel.screen.modes`; the goblin skull, the layout, the sizes and the
  pictures' hatching are the programmer's. Known: the cards' pictures are still empty hatched frames (the designer's
  to paint); the screen is HTML (the look's film is not over it); TEMPORARY L still locks / unlocks Endless there.
  Pictures 354-356, GIF 357 (`tests/screens/modes-screen/`). Test: `tools/smoke-ship.mjs`, `tools/smoke-menus.mjs`.

- 2026-12-03, V0.0.0.59 (the designer, on the battle's bar: "It should just be a simple bar that says Wave 1 in one row and
  that should be written to the inner part of the bar and the bar should empty as the enemies get killed and it should
  move very slightly and move a bit more on each enemy defeat"; and the rule above, ALL UI IN THE PICTURE): **THE WAVE'S
  BAR IS ONE STRIP IN THE BATTLE'S PICTURE** (`src/world/waveBarView.js`, `CONFIG.wave.view`): a crooked black strip at the
  top centre, full of yellow that empties from the right, WAVE N across it in one row (black on the yellow, white on the
  dark), the piece just lost white a moment; it rides a hair in poses, every kill knocks it down, aside and turned (the
  other way each time) and it settles in 0.28 s; a new wave pops it in. The yellow square with the number is gone. The
  rules stay `src/ui/waveBar.js` (its HTML unseen). **And (the designer: "The Roblin part with the skill points moved like
  crazy when the ship was traveling to light speed. This is a bug"):** the plate was hung on the camera before the
  light-travel shook it, so it jumped by the difference between two frames' shakes; it is now hung after the shake and
  goes with the picture by the few pixels the HTML did. Every number is the programmer's. Pictures 352 (GIF, kills),
  353 (GIF, the light-travel) in `tests/screens/waveworld/`. Test: `tools/smoke-waves.mjs`.

- 2026-12-03, in the builds since V0.0.0.57 (the designer, on V0.0.0.56's cards: "The upper wave bar should disappear when
  this is happening and there should be a big font saying CHOOSE REWARD also affected by the stop motion and crt and
  chromatic abberation effects. What should happen in this animation is that we see that chest and something bumps
  from inside a few times warping the shape of the chest and then it explodes with light and then the cards popup
  out, and all of that should happen much faster"; on GIF 351: "Approved, build it"): **THE CRATE IS KNOCKED FROM
  INSIDE, BURSTS IN LIGHT AND THROWS THE CARDS OUT** (`src/world/draftView.js`, `CONFIG.draft.view.open / flash /
  title`). Three knocks, harder each time - each swells the crate, throws it askew, makes it hop and cracks its lid
  (code on the crate's root and on its `release` clip's time; the model is unchanged); then a flare with rays and
  the whole picture bright for a moment, and the clip's cards part played in 0.41 s. **From the crate to cards that
  can be picked: 1.09 s (was 2.05); it comes 0.6 s after the wave's last death (was 1).** **CHOOSE REWARD** stands
  over the row, painted into a canvas and hung in the cards' own scene (so the look lies over it), landing with the
  cards and rocking in poses. **The wave's bar is away while the cards are up.** Sounds `knock`, `crateBurst`
  (stand-ins). The programmer's: every number, three knocks, the heading's look (Goblin One, the wave bar's yellow,
  a black edge). Known: the warping is the whole crate swelling and leaning - its metal does not dent where it is
  hit; a knock is about two poses at 12 a second. Pictures 347-350, GIF 351 (`tests/screens/draft/`).

- 2026-12-03, V0.0.0.58 (the designer, on the travel screen in the game: "fit all of it in this oval space where the
  window is"; on pictures 328-331: "Make that bluish background to touch the edges of the window, the exact edges"; on
  332-333: "from time to time move the screen a bit to the right and left as a glitch and add a thick bluish stroke on
  the edges that you drew"; on GIF 334: "Approved make it in the game"): **THE TRAVEL SCREEN FILLS THE WINDOW'S GLASS
  TO ITS EXACT EDGES.** The glass was traced by hand on the designer's picture of the view at the window (the game's
  own picture of it matches to a pixel): the frame, and where the lamp at the top, the two side screens and the
  console stand in front of it, theirs (`src/ui/travelGlass.data.js`, 76 points on a 2000 x 1125 picture). At load
  (behind the cover, about 0.15 s) each point is put in the room where what it traces is (a ray from the camera at the
  window through a point just outside the glass: `glassInRoom` in `src/main.js`), then projected as the camera sees it,
  so the edge stays on them for any shape of window (checked at 16:9, 21:9, 16:10 and 4:3). The screen is the page
  cut to that (`place()` in `src/ui/travelScreen.js`), **a thick blue edge** runs along it (glow, band and a bright
  line, half of each outside the glass), and what is on it is laid out as in the mockup
  (`tests/screens/travel-screen/travel-screen-oval-mockup.html`: 1000 x 563 units, the traced picture at half) and
  scaled onto the glass. **Now and then its picture jumps sideways** - 8-24 units for three or four poses, every 1.8-5
  s - and settles; the glass and the blue edge stay (`CONFIG.hub.travel.screen.edge / jolt`). Roblin's line stands low
  over the console. **The programmer's, NOT the designer's:** the blues, the jumps' sizes and times, the tracing
  itself. Known: a new room or a new camera at the window means tracing it again; on a window narrower than 16:10
  the bottom of the glass beside the console (under the traced picture) is a guess; the screen is still HTML (the
  look's film is not over it).

- 2026-12-03, V0.0.0.57 (the designer, on the upgrades' box: "This is drawn on top of everything and the stop motion and
  crt and shader effects do not apply on it ... fix it"): **THE UPGRADES' BOX IS DRAWN IN THE SHIP'S PICTURE, UNDER THE
  LOOK**, as the plate is (V0.0.0.51 below): `src/world/upgradesView.js`, `CONFIG.hub.upgradesBox`. The black and yellow
  sheets, UPGRADES on its tab, the red Q, the cards (to buy, owned, not yet; the goblin heads swelling on the ones to buy;
  OWNED; the amber flash of one just bought) and the card's box under it are painted into two canvases and hung as
  sprites before the room's camera; read and painted 12 times a second at most, only when something changed; both ride
  and rock a hair. **The HTML box stays, unseen (opacity 0): it still takes the mouse and lays everything out** - the
  painting reads each part's place and state from it, so `.hub-sec.ups` / `.hub-tip` in `src/styles.css` and the
  painting must change together. The page-hanging is shared (`hangOnPage` in `src/world/plateView.js`). Every number
  is the programmer's. Test: `tools/smoke-ship.mjs`. Known: the bright yellow and the red Q bloom a little where the
  work lamp is behind them; the card's box's words are wrapped by the painting, so a long text may break differently
  from the HTML's; a controller still cannot buy upgrades. Pictures 341, 342, GIF 343 (`tests/screens/upsworld/`).

- 2026-12-03, V0.0.0.55 (published in the V0.0.0.56 build; the designer, with `art-reference/card-concepts/art-direction-and-prompts-v1.txt`: "the upgrade cards
  that will come on the screen after every wave ... the art that will go inside the card, it should be very easy for
  us to replace it, but the 3D model of the card remains the same"; "in the game these cards should come out of some
  box which is 3D modeled in the same setting"; the card's shape and clips and the crate's shape and opening approved
  as studies; then "Yes, placeholders"): **AFTER EVERY WAVE A SCRAP CRATE OPENS AND THREE UPGRADE CARDS FLY OUT OF
  IT; ONE IS CHOSEN AND LASTS FOR THIS RUN.**
  (1) **The models:** `tools/build-card.mjs --game` -> `assets/models/card.glb` (one model for every card) and
  `tools/build-crate.mjs --game` -> `crate.glb`, their painted pictures beside them as 1024 / 1280 px JPEGs (parts
  and clips: `assets/models/README.md`).
  (2) **A card's art is replaced without touching the model:** its illustration is one picture file, 4:3
  (`assets/cards/<name>.jpg`, named in `CONFIG.models.card.textures`); its title, words, category and tag are text
  in `CONFIG.draft.cards`, painted onto the card's face by the game (`paintPrint` in `src/world/draftView.js`).
  (3) **The rules** are `src/game/draft.js` (pure, `tests/draft.test.js`): none -> opening -> choose -> picked ->
  away -> none. `CONFIG.draft.after` (1 s) after a wave's last death the crate comes; **the fight stands still**
  while it is up (no time limit); the mouse lifts the card it is over, A / D / the arrows / the controller's arrows
  turn from card to card, **a click on a card, or E / Enter / the controller's X or Square on the one in focus,
  takes it**; Esc still pauses. Not after the Story's last wave.
  (4) **Drawn** by `src/world/draftView.js`: a scene of its own with its own camera and lights, drawn over the
  battle's picture by a pass right after the world's (under the bloom and the look), a dark sheet behind it; the
  crate's `release` clip carries the cards (they hang on its `slot_0..2`), then each card plays `focus` / `hover` /
  `choose` / `drop`; all on the held clock (12 poses), the camera smooth. Made at boot, drawn once behind the cover:
  no shader in play. Three synthesised sounds (`crate`, `cards`, `card`).
  **PLACEHOLDERS, the programmer's, NOT the designer's:** the three cards are the concept's and **the same three
  every wave** - **HOT SHOT** +20% gun damage and **CHITIN GUARD** 15% less damage taken work and add up when taken
  again; **SCRAP DASH DOES NOTHING YET** (the dash needs its own design: button, distance, what it does to enemies);
  their illustrations are cut out of the concept picture; that the fight stands still, the 1 s, no time limit, that
  nothing can be skipped, every number in `CONFIG.draft`, the lettering (Black Ops One, Trebuchet), the lights.
  Test: `tools/smoke-draft.mjs` (the tests' other games get no cards unless `window.__draft`). Pictures 342-345,
  GIF 346 (`tests/screens/draft/`). Known / not built: no heading over the cards ("CHOOSE AN UPGRADE" in the
  concept), no amber sparks; the crate simply comes up from below; the machete gets nothing from HOT SHOT; the
  wave's bar (HTML) stays bright over the dimmed picture; the heat's shimmer of the look goes over the cards too;
  a controller's stick does not turn the cards (its arrows do); not tried on a controller by hand.

- 2026-12-03, V0.0.0.52 (the designer: "The zoom in of the camera going towards the ship is not with stop motion it is
  too smooth. Talking about after clicking the enter ship button"): **THE FLY-IN'S CAMERA IS IN STOP-MOTION** - where
  it is and where it looks are held, 12 poses a second (`updateEnter` in `src/main.js`; T makes it smooth again), on
  the splash's own clock so it steps in the same frames as the ship, the sky and the wreckage. The black at the
  window and the music coming nearer stay smooth. This is the one camera held (V0.0.0.42 below left every camera
  smooth). GIF 339 (`tests/screens/flyin2/`). Known: the battle's camera, the ship's zoom to the window and the
  light-travel's shake are still smooth.

- 2026-12-03, V0.0.0.51, and V0.0.0.54 (the designer, on the hub's plate: "the other things ... like to interact with settings or with
  upgrades, they are below the shaders ... So I need you to do the same for this one. But the animation, the wacky
  animation part should be very, very subtle"; on pictures 292-297 of `tests/screens/plateworld/`: "the 0 field is cut
  in half, the cromatic abberation in the edges is too strong", then "Yes, build it"): **THE HUB'S PLATE IS DRAWN IN THE
  SHIP'S PICTURE, UNDER THE LOOK** (`src/world/plateView.js`, `CONFIG.hub.plate`). Its three rows (level + name, XP,
  skill points) are painted into three canvases as `src/styles.css` lays them out and hung as sprites before the room's
  camera at the plate's place on the page: the film, the scanlines, the colours apart and the dark edges lie over it, and
  it shakes with the light-travel through the camera. Each row rides (1.6 page units) and rocks (0.006 rad) by itself,
  posed 12 times a second; the points' row rocks a little more while there is one to spend; a level gained makes the
  level's square hop. The HTML plate (`src/ui/hub.js`) stays as the numbers' truth (`hub.shown`) but is not seen;
  `plate.world: false` brings it back. **The colours apart at the picture's corners are 4 pixels (were 9), in the whole
  game** (the splash's ENTER SHIP too). Every number is the programmer's. Test: `tools/smoke-hub.mjs`. Known: the plate's
  slide-in after the first time's keys is not copied (it simply appears); the corner's darkening makes it dimmer and
  warmer than the HTML plate was.
  **V0.0.0.54 (the designer, on a picture with the place drawn in red: "make the xp bar in the drawn area so that it
  does not overlap with the level 1 rectangle"):** the XP strip is beside the level's square, under the name (440 x 46
  page units, was 540 x 52 under the square), and the skill points come up under them (picture 340). Only the plate in
  the picture moved: the HTML plate's CSS (seen only with `plate.world: false`) keeps the old order.

- 2026-12-03, V0.0.0.50 (the designer, on GIF 333: "This is not an E prompt, it is a button, the whole shape should
  be wacky and yellow saying enter ship and it should not be activated on E but with a click"): **ENTER SHIP IS ONE
  YELLOW BUTTON** - one crooked sheet of yellow cut paper with ENTER SHIP in black Goblin One, a black sheet cut
  crooked behind it (`.sp-btn.eb` in `src/styles.css`); the E square and the black strip are gone. **A click enters;
  E does not** (the controller's X still does). The old screen over it, the idle rocking and the growing in three
  poses under the cursor are as in V0.0.0.49 below. The shape, the black sheet behind and the sizes are the
  programmer's. GIF 337, picture 338 (`tests/screens/enter-button2/`).

- 2026-12-03, V0.0.0.49 (REPLACED in part by V0.0.0.50 above: no E, one yellow sheet; the designer, on the splash: "check why this button has not still been made in our ui style
  ... make it please, also apply the crt, the chromatic abberation, slight stop motion movement of the button when it
  is idle and the stop motion scale when it grows on hover"): **ENTER SHIP IS IN THE WACKY YELLOW.** Why it was not:
  it was still Gaia's Stand's button of V0.0.0.19; the yellow passes since went to the ship, the hub and the bars.
  Now the prompts' sign (`fillMenu` in `src/ui/splash.js`, `.sp-btn.eb` in `src/styles.css`): a yellow square of cut
  paper with **E** on it, a black strip with ENTER SHIP in white, Goblin One, askew. **An old screen over it** (the
  HTML is not under the look, so its row gets an SVG filter of its own, `crtFilter`, `CONFIG.splash.button`): red and
  blue apart, a dark line every 1/240 of the window's height. **Idle** the sign rides and rocks a little, the square
  and the strip by themselves, in poses (about 12 a second); **under the cursor** it grows to 1.16 in three poses and
  gets a white edge (as an upgrade's card), the square rocks twice as fast; pressed it gives. **E enters too** (as
  X does: `padPlay` in `src/input/input.js`), since the sign shows it. Every number is the programmer's; that E is on
  it and works is the programmer's. GIF 333, picture 334 (`tests/screens/enter-button/`). Known: a controller still
  sees E (X enters); the split is the same everywhere on it, not the look's growing-to-the-edges one; Safari's SVG
  filters on HTML are not checked.

- 2026-12-03, V0.0.0.48 (the designer: "This subtitle text that the character says is drawn on top of everything so
  the shader effects and the stop motion stuff does not affect it. Please fix it"): **WHAT ROBLIN SAYS IS DRAWN IN THE
  PICTURE** (`src/world/subtitleView.js`, `CONFIG.hub.lines.view`): the same black strip with white Goblin One,
  painted into one canvas at boot and hung as a sprite just before the room's camera at the subtitle's place, so the
  look's film, scanlines, colours apart and dark edges lie over it; its rocking and pop-in are posed on the held clock
  (12 a second, the T switch). The HTML subtitle (`src/ui/subtitle.js`) stays the truth (words, time, place) and is
  hidden. **Not covered:** over the travel screen (the "travel" and "scan" lines) it stays HTML - the screen is HTML
  itself and its dark sheet would cover a line drawn under it; the other HTML over the picture (the first time's keys,
  the wave's bar, the travel screen, the floppy) is still over the look.

- 2026-12-03, V0.0.0.46 (the designer: "After the first travel, if the player wants to click on E for travel again, the
  character should say. 'Naah, I'm already where the money is.' After wave 10 on planet 1 we will make him be able to
  travel to planet 2"; and "Also build the travel screen within the game that I did with the UI UX session"):
  (1) **THE SHIP STAYS WHERE SHE WENT.** The planet she is over and the mode picked there are kept in the save
  (`profile.over`, `profile.mode`); coming back into the ship (a death, a reload) she is still there - the door works
  at once, no new light-travel (`createShip(over, mode, free)` in `src/game/ship.js`, `goHub` in `src/main.js`).
  **E at the chair while her planet's wave 10 is not won: he says "Naah, I'm already where the money is."** (over his
  head; `CONFIG.hub.lines.stay`) and nothing opens (`mayTravel`). **Wave 10 won** (the Story's win): the planet goes
  into `profile.won`, the chair works again and **the next planet opens** (`planetOpen` in `src/main.js`).
  (2) **THE TRAVEL SCREEN** (`src/ui/travelScreen.js`, `.tscr` in `src/styles.css`, `CONFIG.hub.travel.screen` and
  `.planets.list`) **as in the designer's mockup** (`tests/screens/travel-screen/travel-screen-mockup.html`): laid on
  the cockpit's window as the camera goes in (the window's sheet's corners as the room's camera sees them: `glassOnPage`),
  green and digital - NAV-COM // DESTINATION, grid, scanlines, pixel corners, Silkscreen and Goblin One; the planet a
  small pixel picture turning in a dashed ring, a marker and a line to its name when it is located; a box with
  Located and its coordinates (or No data) and what is known; E - Travel (or E - Scan); A and D with pips; **a red Q
  closes it (Q, the controller's circle; NOT Esc)**; **the signal drops** now and then (a stutter or a while gone,
  under static, sideways), and as it opens and closes. **The planets are the designer's: KARRA I** (its words),
  **BOLE, OGON III, ARRIE V** (nothing located yet). **E - Scan on one: "Error 064 - Scanner malfunctioning"** and he
  says **"Gotta fix that darn scanner first."** (`lines.scan`). Travel goes on to the Story / Endless windows as
  before. The hub's plate is away while it is up. The 3D planets before the window are no longer shown (still built in
  `src/world/shipView.js`). The old card (`planetCard.js`) is gone.
  **The programmer's, NOT the designer's:** that a won planet opens only the next one, and that she may go back to any
  open one; that a planet opened after a win still says No data and "Scan the planet..." over E - Travel (its words are
  the designer's to write); the screen's size on the window (`inset`), where his subtitle stands on it (`say`), when
  he says the scan line (0.35 s); the controller's signs on its keys; that the planet turns at 12 poses a second.
  Known / not built: planet 2 (BOLE) is a stand-in - **its battle is the same map and the same Gnawers as Karra I's**,
  and the window shows the same red planet once she is there; nothing else changes between planets; no sound for the
  signal's drops; the screen is HTML (the look's film is not over it, it does not shake with the picture); Endless
  never wins a planet.

- 2026-12-03, in the game since V0.0.0.44 (built by the UI session, approved by the designer piece by piece on
  pictures 284-288 of `tests/screens/plate/` - that session's numbers, not this list's; "that arrow is not needed we
  can just do it with regular grow of the cards"): **THE HUB'S PLATE AND THE UPGRADES' BOX ARE IN THE WACKY YELLOW**
  (`src/ui/hub.js`, `src/styles.css`). The plate: the level on a yellow square over the name's black strip, the XP a
  black strip filling with yellow, the skill points' number on a yellow square that rocks while there is one to
  spend. **A skill point is a goblin's head** - a yellow silhouette with long ears and slanted eyes (`--gob` in
  `src/styles.css`), on the plate and as an upgrade's price. **The upgrades' box**, 40% smaller: a crooked black
  sheet on a yellow one, cards of cut paper (yellow owned, white to buy, grey not yet); the one under the cursor
  grows, lifts and gets a white edge, the others dim (no arrow); **a red Q closes it, and the Q key** (added to the
  'back' action in `src/input/input.js`: Q also closes the ship's settings box). Known: the cards' names are only
  on the strip under the box (too small on a card); the cards' pictures are still empty striped frames; a
  controller still cannot buy upgrades. **V0.0.0.47** (the designer: "too stuck together"): more room under
  UPGRADES, between the cards and over the note, so the card under the cursor touches nothing (the sizes are the
  programmer's: `.hub-sec.ups`, its `.skills` and `.note`).

- 2026-12-03, V0.0.0.45 (the designer, on V0.0.0.43: "The gems are not visible since their colors is too the same as with
  the environment of the planet. Can you make the gems to be green for example? and their bellies to glow green
  too?"): **THE GEMS AND THE GNAWERS' BELLIES ARE GREEN** (picture 286). The gems' strip of light
  (`RAMP` in `tools/build-gem.mjs`) and the belly's painting (`tools/build-gnawer.mjs`) are repainted from amber
  to green and both models rebuilt with `--game`; the concept's amber is no longer followed. The gems' flat lights
  (the path, the light on the ground, the burst, the flash: `CONFIG.loot.view.tint / bright / cover`) are green
  too, and now COVER what is behind them instead of adding to it. A lesson: green light ADDED to the red ground is
  yellow, and anything brighter than white is pulled warm by the Scorched look - a green light here has to cover
  and stay under white. The greens are the programmer's. Known: the gems' lights no longer bloom; the green is near
  the plasma bolt's and Roblin's own.

- 2026-12-03, V0.0.0.44 (the designer: "Camera should stop following the player after he goes closer to the edges
  because I do not want to show that there is more after the rocks"; "Waves should actually work"; "Enemies should
  damage us with their attacks"; "I do not want a health bar just the screen getting damaged like a broken crt
  monitor and some blue blood stains on it the more the character gets hurt and in the end a zoom in of the camera
  and the death animation playing"; "The wave counter should be a wacky progress bar which is full and then depletes
  as we kill enemies"): **A RUN IS A RUN: waves, bites, a breaking screen, death, back to the ship.**
  (1) **The camera stops at the rocks** (`heldAt`, `pictureOnFloor` in `src/game/camera.js`, `CONFIG.camera.edge`):
  the picture's four corners on the ground may go no further than `show` (5 m) past the map's edge; from there the
  camera stands and he walks on in the picture. One thing wins over it: he must stay in the picture (`keep`: 1.6 m
  from its sides, 5.4 from its top - the wave bar is there - 1.2 from its bottom), so in the diamond's four tips
  the picture goes a little further; **rocks are stood wherever a picture can reach** (`seenPast`, the `behind`
  rocks in `src/world/arena.js`: 316 more, only drawn), so past the belt there are still rocks, not bare sand.
  (2) **The waves** (`src/game/waves.js`, pure, `tests/waves.test.js`; `CONFIG.waves`): rest -> fight -> rest ...
  -> won. Wave n has `8 + 5(n-1)` enemies, `6 + 3(n-1)` at once (60 at most), one every `0.9 - 0.06(n-1)` s (never
  under 0.3); the first comes 1.5 s after the bar, 3.5 s lie between a wave's last death and the next. **Story:
  wave 10 survived is won** (`profile.storyWon`: Endless opens); **Endless** goes on for ever. The battle's music
  takes its stage from the wave's number (the 30 s stand-in clock is gone).
  (3) **The Gnawers bite** (`stepEnemies` in `src/game/enemies.js`, `CONFIG.enemies.attack`): within reach one
  stops and strikes - its `attack` clip, played once from the rules' own clock (`e.atk`), 0.75 s, the blow at
  0.34 s **if he is still in reach then** (walk away in time and it misses), 0.7 s before its next. A bite takes 1
  of his 10 (`CONFIG.player.hp`); 0.5 s after a blow nothing can hurt him (`safe`). His `hit` clip plays over his
  upper body (`src/world/roblinView.js`); a hurt and a death sound.
  (4) **No health bar: the screen breaks** (`src/render/looks.js`, `CONFIG.render.looks.harm`; one more part of the
  look's one shader, no shader made in play): with every blow more torn lines, a picture slipping sideways, the
  colours apart, snow, a rolling dark bar, dead lines (the first at 0.3 of the way), greyer and flickering; a blow
  itself jolts the whole picture for 0.3 s. **Blue blood on the glass** (`src/fx/screenBlood.js`, `CONFIG.blood`:
  one picture painted on with every blow - splats with drops and runs, from the edges inwards - laid over the
  picture under the scanlines). Both are wiped as a new battle begins.
  (5) **The death** (`updateEnding` / `endRun` in `src/main.js`, `CONFIG.camera.death`, `CONFIG.run`): the enemies
  stop mattering, the camera goes in to 27 m (from 54) on him, his `death` clip plays whole (the screen eases to 0.6
  broken so it can be seen), after 3 s the old TV goes off and comes on in the ship. **The run's XP** is given
  there (2 a kill, 15 a wave survived: `CONFIG.progress.xp`) and rises on the hub's plate. A won Story shows
  "SURVIVED" on the bar (a stand-in word) and goes back the same way after 2.6 s.
  (6) **The wave's bar** (`src/ui/waveBar.js`, `.wbar` in `src/styles.css`, `CONFIG.wave`; "WAVE 1" at the top
  centre is gone): the wacky yellow - the wave's number on a yellow square of cut paper, a crooked black strip
  **full of yellow that empties with every kill** (what is left to come + who is alive, of the wave's whole), a
  white piece hanging a moment where the yellow just was, a knock at each kill, posed 12 times a second; it pops
  in anew each wave.
  **The programmer's, NOT the designer's:** every number above; that health does not come back between waves or
  at all; that a bite can be dodged; the XP's worth; the word SURVIVED; that quitting a run from the pause menu
  gives no XP; how far the screen breaks at which health. Test: `tools/smoke-waves.mjs`. Known / not built: only
  the one enemy kind, no boss on wave 10; nothing celebrates the win but the word; in the map's tips the picture
  still shows up to about 8 m past the edge (rocks there); the 316 rocks' cost on a weak PC is not measured; the
  bar is HTML (the broken screen and the blood are not over it); a controller's rumble is not used; Roblin's own
  blue stain from his `death` clip is small at the game's distance.

- 2026-12-03, V0.0.0.43 (the designer: "Make a collectible 3D gem that the enemies will drop when dying. It should glow
  and it should be an un-perfect form so you can create 5 variants that will randomly drop as loot flying with a
  light path from dead enemies"; on GIFs 282-283 and pictures 269-281: "Approved, build drop"; on GIF 284: "it would be better if their bellies
  burst when they die and then from there the gem pops out"): **A DEAD GNAWER'S BELLY BURSTS AND THE GEM POPS OUT
  OF IT.** The burst is a rule (`stepEnemies` in `src/game/enemies.js`: `pop`, 0.6 s after it died, when it lies on
  its back; `bellyOf`: where the belly then is - `CONFIG.enemies.pop`). Drawn: the belly swells to 1.35 times and
  burns brighter for 0.3 s, then hangs torn, flat and dark (one more number a copy in `src/render/horde.js`: the
  glowing part's size - the model and its death clip are unchanged); a flash, a ragged splash and twelve drops of
  light (`src/world/gemView.js`); a wet burst is heard (`pop`). The model: `tools/build-gem.mjs --game` -> `assets/models/gem.glb` (five shapes, parts
  `gem_a .. gem_e`, 64-196 triangles each, flat-faced; their glow is painted: `assets/models/README.md`). The
  rules are `src/game/loot.js` (pure, `tests/loot.test.js`, its own dice): a gem of a random shape leaves the belly
  in an arc (0.6 s), lands 0.8-1.9 m off (inside the map, off the rocks) and lies; within 1.8 m of Roblin it flies
  to him and at 0.5 m it is his. Drawn by `src/world/gemView.js`: one instanced draw a shape, plus one for the
  flat lights - **the light path** (a ribbon along the stretch of arc just flown), a soft light on the ground
  under a lying gem, a flash as it is taken; in stop-motion with the rest. A ping is heard (`gem` in
  `src/audio/sfx.js`). **The programmer's, NOT the designer's:** the amber colour (the crystals in the belly of
  the concept), the size, EVERY gem's worth - **they are only counted** (`loot.got`, added to the save's
  `profile.gems` on leaving the battle; nothing shows the count, nothing is bought with them: to design); that
  every death drops one (`CONFIG.loot.chance`); that they come to him by themselves when he is near; that they
  lie for ever (300 at most, then the oldest goes); every number in `CONFIG.loot`. Test: `tools/smoke-gems.mjs`.
  Known: the kill's own low pop is still heard at the shot, the burst 0.6 s later; a body lying on a slope bursts
  where flat ground would have its belly; a lying gem is small at the game's distance (`loot.view.scale`); a gem casts no shadow; the light on the
  ground under gems is not dimmed by a storm; no sound as one lands.

- 2026-12-03, V0.0.0.42 (the designer: "is the stop motion being applied to everything in the game by default?" -
  "check everywhere and apply it everywhere where it makes sense"): **STOP-MOTION IS THE RULE FOR EVERYTHING THAT
  MOVES BY ITSELF** - 12 poses a second (`CONFIG.player.view.stop.fps`), held between, one switch (T). `held(t)` and
  `stopNow()` in `src/main.js` are the one clock and the one switch: **a new moving thing goes through them.**
  **Put into poses with this build:** the splash's ship floating, its sky (stars, clouds, twinkle), the wreckage
  and the shooting star (`splashView.update(t, f, fps)`); in the ship the planets (turning, sliding, growing), the
  light-travel and the planet in the window, the prompts' coming and flash, the door's lamp (`shipView.update`
  runs its whole picture only when a pose is due: `S.stop`, `S.fps`); the old TV going off and on, the eyelids,
  the teleport's green flash over the picture; Roblin growing out of the beam; a dead Gnawer's sinking and its
  light going out; the storm's dimming of the sun (`stormView.k`); the heat's shimmer of the look (`held` in
  `src/render/looks.js`); in the HTML "WAVE 1", the planets' card, the subtitles' coming, the first time's keys
  going, the level's and skill point's pop (`steps()` per stretch between keyframes: about 12 a second), the XP
  bar's rise (`CONFIG.look.hub.gain.fps`). **Already in poses before:** Roblin, the Gnawers' clips, the shots, the
  holes, the cut's wind and dust, the sand, the teleport's beam, the prompts' rocking, the title, the floppy, the
  film's grain and weave, the room's shadows. **NOT held, on purpose:** where Roblin and the enemies stand (they
  would stutter over the floor) and the steam's place over his cup (it goes with his hand); **every camera** - the
  battle's following and jolt, the fly-in, the zoom to the window, the light-travel's shake (a held picture under
  a moving camera is right, a held camera is a stutter); slow fades to and from black (the fly-in's); the
  loading cover; the mouse's cursor; the buttons' answers to the mouse (already two steps); the splash's unreached
  popups and the screen's transition in blocks; all sound. The HTML's poses are not on the T switch. The steam's
  pictures stay at 8 a second (its sheet is 8 pictures a round). Which of these to hold was the programmer's
  judgement.

- 2026-12-03, V0.0.0.41 (the designer, with the concept `art-reference/enemy-concepts/gem-gnawer-organic-v2.png`: "much much
  lighter than our main character ... a bit more sharper edges so that we really distinguish the smoothness of our
  character compared to these aliens"; the shape and the four clips approved as studies; then "Approved, optimize",
  after "baked as one object also since we can have TONS of these on screen at one time"): **THE GEM GNAWER IS THE
  ENEMY, AND A HORDE OF THEM IS ONE DRAW.** The model: `tools/build-gnawer.mjs --game` -> `assets/models/gnawer.glb`
  (2,272 triangles against Roblin's 197,770; 40 rigid flat-faced parts, 41 joints; clips walk, attack, death,
  emerge: `assets/models/README.md`). **The bake** (`bakeHorde` in `src/render/horde.js`, once at boot): the 40
  parts become ONE mesh, each corner knowing its part; every clip is played through and each part's place at each
  pose written into a small float texture (24 poses a second); every Gnawer on screen is an instance - a
  matrix and four numbers (its pose's row, its hit flash, its glow) - and the graphics card poses the corners. No
  mixer, no joints, nothing per part on the processor. Its shadow is the same one mesh with the same posing.
  `src/world/gnawerView.js` picks each one's clip from the rules' state (`src/game/enemies.js`, unchanged in what
  it decides): coming out of its hole = `emerge`, walking = `walk`, dead = `death` then lying, then sinking away;
  held in stop-motion at Roblin's 12 poses a second (T switches it with his). **Measured (this PC, 1024 x 768, a
  battle): 64 draws with none, 64 draws with 400; 2.10 million triangles a frame with 300, 2.55 with 400; 60 frames
  a second with 300 and with 400** (the screen's limit: how far under it is not known). `CONFIG.enemies.view.most`
  (400) is how many can be on screen. **The programmer's, NOT the designer's:** beside Roblin a Gnawer plays
  `attack` over and over (`view.strike`) - **a picture only, it still cannot hurt him**; they keep the stand-ins'
  2.6 m/s, so the walk is played 2.6 times faster than built (`enemies.steps` 4.33: about three poses a round at
  12 a second - the built walk goes 1.67 m/s); coming out takes 0.9 s (`burst.time`, was 0.6: the clip's length);
  a body lies 2.4 s and sinks in its last 0.5 (`enemies.fall`, `view.corpse`); the glow's strength. The stand-in
  blocks (`src/world/fightView.js`) stay as the fallback if the model does not load. Test:
  `tools/smoke-horde.mjs`. Known / not built: still 28 at once and no waves (the rules); no harm to Roblin; the
  hole's mouth (0.8 m) is narrower than the Gnawer coming out of it in places; the rules push every enemy off
  every other (fine at 400, too slow for thousands: `src/game/grid.js` is there for it); the triangle count grows
  with the horde (a far, lighter Gnawer is the next step if a weaker PC needs it); no sound of their own; the
  frame time on a weaker PC is not measured.

- 2026-12-03, V0.0.0.40 (the designer: "Lighter Roblin first"): **Roblin's shadows are drawn from a LIGHT COPY of
  him** (`bakeSkin` in `src/render/oneSkin.js`, `CONFIG.player.view.shadowCell`). Every shadow drew all 197,770 of
  his faces again - the sun's in a battle, five lamps' in the ship. At boot a second list of faces is made from the
  same corners: corners that share a cube of 3 cm (as built, at rest) and the same joint count as one, faces that
  fall to nothing are dropped - **9,110 faces** are left. The shadows draw that list (`onBeforeShadow` /
  `onAfterShadow` of his one mesh), the picture the whole one; no corner is added, nothing more is drawn, the pistol
  is still put away with the cup. His shadow on the ground and on himself looks the same, also from much nearer
  than the game goes (`tests/screens/shadowlight`). **Measured (a battle without enemies): 0.97 -> 0.78 million
  triangles a frame** (1.30 million before the day's work; 67 draws). The 3 cm is the programmer's. **Him as SEEN is
  still his whole model** (197,770 triangles, the biggest thing in a frame): a lighter one changes how he looks, so
  it is a study for the designer to judge (his builder can sculpt him coarser), not a silent change. Next: the
  frame-time test with a few hundred enemies.

- 2026-12-03, V0.0.0.39 (the designer, with a picture of the ship with five prompts drawn on it: "you need to make that
  prompt look exactly as I have designed and animate it slightly, moving like up and down and a little bit of a
  rotation as well. It should be wacky"; and the rest of that message, quoted below): **THE WACKY YELLOW.**
  (1) **The ship's prompts are the designer's design** (`promptSheets` in `src/world/shipView.js`,
  `CONFIG.hub.prompt`): a yellow square of cut paper with the key on it in black, a black strip with the words in
  white, Goblin One, askew - two sprites (the square over the strip's end), the whole sign riding up and down and
  rocking, the square and the strip also by themselves, posed 12 times a second. **The words are the designer's:
  Travel, Upgrades, Settings, Sleep, To surface.** Still one at a time, over the spot he is near (the picture
  shows all five only to say where each hangs).
  (2) **The settings have their place in the ship: the engine's alcove** (the picture's "E Settings"; spot
  `engine`, state `settings` in `src/game/ship.js`): E there puts the settings' box up (the game is not paused),
  Esc or its Back puts it away. Esc elsewhere in the ship still opens the pause menu.
  (3) **The first time in the ship** ("in the upper left we should just see those wacky yellow rectangles telling
  the player to: W S A D - to move, E - to interact. Because the player has never been in the hub before"): the
  keys stand in the plate's place (`teach` in `src/ui/hub.js`, `.hub-hints` in `src/styles.css`); "to move" goes
  when he has walked 2.5 m, "to interact" when he has worked a spot, then the plate comes; kept in the save
  (`profile.taught`). When each goes is the programmer's. A controller sees a stick and a square.
  (4) **What Roblin says, as subtitles** (`src/ui/subtitle.js`, `CONFIG.hub.lines`; the words are the designer's,
  **the designer records the voices** - each line's name there is its sound's name to come, to be played in
  `sayNow` in `src/main.js`): **"Mmmm...coffee."** over his head as the ship's inside comes up (every time he
  comes into the ship, not only the first); **"Yawhhnnn, misfit profits here we come"** once the camera has gone
  in to the window (low in the middle of the picture: he is out of it there). On the prompts' black strip.
  (5) **The whole picture shakes through the light-travel** ("the whole screen should shake"; `shake` in
  `src/world/hubView.js`, `CONFIG.hub.travel.shake`): the room's camera is shaken and rolled, the hub's plate with
  it, as strong as the light-travel in the window.
  (6) **The pistol is drawn 1.7 times as big** ("scale up the Gun of our character since now it is too small. Also
  watch out ... the birth of origin on the bullets"; `CONFIG.player.view.gunScale`, grown from its grip in
  `src/world/roblinView.js` - the model's file is unchanged) and **the shots' origin moved with its mouth**
  (`CONFIG.weapon.muzzle / side / height` 1.14 / 0.03 / 1.25, measured; `tools/smoke-combat.mjs` checks it).
  Every number is the programmer's. Known: the subtitles and the first time's keys are HTML (the look's film is
  not over them, and the subtitle does not shake); the bigger grip is fatter than his fist was made for; a
  controller cannot work the settings' box; the light-travel's shake has no sound of its own; the planets' card
  and "WAVE 1" are not in the yellow style (not asked).

- 2026-12-03, V0.0.0.38 (the designer: "can't we just have one big static 2D render of the 3D scenery and then lower the
  quality"; "we will do the scenery now so that we get that out of the way"): **THE GROUND IS PAINTED**
  (`src/world/landPaint.js`, `CONFIG.arena.paint`). Once at boot the ground and the small flat things on it - the
  1300 pebbles, the loose bones and ribs - are drawn from straight above, lit and with their shadows, into ONE
  picture (4096 px over 48 m); from then on the ground is that picture on a coarser mesh (a line every 0.3 m, the same
  heights) and those things are not drawn at all. **No file:** the land is made by code from a seed, so its picture
  is made by the game too (nothing added to the build). **What stands up stays real** - rocks, stones, skulls, rib
  cages, arms: he walks behind them - and so does the ground past the picture's edge (`groundFar`, behind the
  belt of rocks). The painted ground is an ordinary lit surface looking straight up, its picture divided by the
  light such a surface gets: it shows what was painted and still takes the real shadows (him, the enemies, the
  rocks) and dims with the sun in a storm. Compared view by view with the real thing (`tests/screens/landpaint`):
  the same at the game's distance; from much nearer than the game goes, pebbles and bones are flatter. **Measured
  (a battle without enemies): 76 -> 67 draws, 1.30 -> 0.97 million triangles a frame**; about 85 MB on the graphics
  card. `paint.on: false` brings everything real back. Every number is the programmer's. What is left in a frame:
  Roblin 198,000 triangles drawn twice (the biggest thing by far: a lighter him for his shadow, or for the game,
  is the next cheap win), the rocks 63,000, the rib cages 51,000. Known: the painted shadows of pebbles do not
  fade in a storm; a hole's pit covers what was painted there; in the land's own tests the names `pebble*`,
  `bone`, `rib` are no longer in the scene (their counts still are: `land.drawn`).

- 2026-12-03, after V0.0.0.37, no build of its own (the designer: "You will be our game optimizator ... check if our
  game still looks at 3D models as separate 47+ objects per model and make them like pre-baked so that it sees always
  only one object instead of many. This will be a game with hordes of enemies on the screen and we can't allow
  ourselves to go below 60fps"; on the check: "Yes to both"): **ROBLIN IS ONE OBJECT.** His file has twelve meshes,
  one per material; at boot `bakeSkin` (`src/render/oneSkin.js`) puts them into one skinned mesh with ONE material -
  what the materials differed in (how rough, how metallic, wrapped in the cloth's picture or not, seen from both
  sides or not, its own glow) is carried by each corner. One draw for him and one per shadow, in place of 12 and 12;
  he looks the same (compared picture by picture). The pistol's faces are last in the list and left undrawn while he
  holds the cup; the teleport's green is one number (`beam`). The file, its builder and the studies keep the twelve.
  **Measured that day in a battle with no enemies (1024 x 768): about 99 draws and 1.3 million triangles a frame
  before** - Roblin 197,770 triangles (six times the 32-35,000 this file speaks of), the ground 139,392, the pebbles
  about 103,000, nearly all of it drawn again for the sun's shadow. **Not built, the plan for the hordes:** each
  enemy kind's clips baked into a texture at the stop-motion's 12 poses a second, every copy drawn in one draw
  (`src/render/crowd.js` is the old game's version of this for figures of rigid parts: nothing uses it yet, and it
  does not do soft skinned figures); a frame-time test with a few hundred enemies; triangle budgets for the enemies
  (to settle with the designer). The ship and the hub's room are still 20 and 17 objects (31 and 33 draws): they are
  not in a battle. **The same change:** the character concepts moved from `output/` to
  `art-reference/character-concepts/` (real references belong there).

- 2026-12-03, V0.0.0.36 (the designer: "On the splash screen Roblin the goblin header text should be animated like
  written through static and like loosing signal from time to time and with some glitches, but not too much"):
  **the splash's name comes in over a bad line** (`src/ui/titleSignal.js`, `CONFIG.splash.title`; drawn by `.sp-title`
  in `src/styles.css` from CSS variables set a pose at a time, 12 a second). It is **written in** from left to
  right, ROBLIN then THE GOBLIN, in 1.9 s, its letters full of static that settles (each time the splash comes
  up); then it stands with a faint static alive in it; every 4-9 s something happens - two times in three **a
  glitch** (a band of a line jumps sideways for 2-4 poses, red and blue apart), one in three **the signal goes**
  (it dims and flickers under static for 5-9 poses, is gone, and is written in again in 0.6 s). Each line is
  letters + a static layer + a band (`line()` there); the name still reads as plain text. Every number is the
  programmer's. `node tools/render-splash-gif.mjs <n> <name> <s> <fps> --title` films it in real time. Known:
  it goes by the wall clock, not the game's; under a glitch the letters stay where they are and the band is a
  second copy over them.
  **V0.0.0.37 (the designer: "A bit more cut-offs and glitches would do it good"):** something happens every
  2.2-5 s (was 4-9), the signal goes in 0.42 of them (was 0.35), a glitch lasts 2-5 poses (was 2-4).

- 2026-12-03, V0.0.0.35 (the designer's order for the splash: "some silhouettes that are blurred in the foreground
  passing by, some destroyed satellites"; "Yes, wreckage next"): **wreckage drifts past in the splash's foreground**
  (`src/world/wreckView.js`, `CONFIG.splash.wreck`): five flat pictures painted in code at boot - a dead satellite,
  a torn solar panel, a bent truss, two chunks of hull - close to the camera and blurred (the nearer the more), each
  sliding slowly across at its own depth and height and tumbling, then coming round again. They hang where they
  are in space: on ENTER SHIP the camera flies on past them. Every shape and number is the programmer's. A lesson:
  a near-black silhouette cannot be seen on a near-black sky - they are a dim blue-grey with a paler rim on the
  sun's side. Known: they move smoothly, not in poses; a browser that cannot blur a canvas drawing gets them drawn
  small and blown up; the truss passes behind the game's name. **With this the designer's list for the splash is
  built** (shapes, colours, textures, space, lights, travelling stars, wreckage).

- 2026-12-03, V0.0.0.34 (the designer, on V0.0.0.33: "Turn off those engine fires, the ship is not traveling anywhere it
  is just floating in space, otherwise after that yea do the stars"): **no fire in the splash ship's engines** (the
  discs, plumes, halos and the stern's light are removed; her lamps, screens and the lit cockpit stay), and **the
  stars travel** (`src/world/spaceView.js`, `CONFIG.splash.space.drift`): the whole sky turns slowly round one axis,
  the clouds and each of the three sizes of star at its own speed (the big near ones fastest, about 15 pixels a
  second on a 720-high picture), so they slide past each other as she drifts. **A shooting star now and then**
  (`space.shoot`: one streak made at boot in `src/world/splashView.js`, every 7-16 s, the same order every time) -
  the programmer's addition, not asked for. Every number is the programmer's. `node tools/render-splash-gif.mjs
  <number> <name>` films the game's own splash on the film clock. Next in the designer's order: blurred wreckage
  (destroyed satellites) passing in the foreground.

- 2026-12-03, V0.0.0.33 (the designer's order for the splash: "then some lights"; "yea go ahead"): **the ship on the splash
  has her lights** (`src/world/splashView.js`, `CONFIG.splash.lights`; all in her own model's measures, all made at
  boot): her lamps, screens and lit slots shine by themselves and bloom (the builder's 'plain' material - its
  glowing colours - drawn 1.9 times brighter); **the cockpit is lit from inside** (a warm point light: the window is
  a bright spot from far off and the camera flies into light); the lamp over the window lights the hull round it;
  **the engines burn** - a disc of fire in each hollow, a plume trailing 9 m behind, a soft halo round the nozzle
  (flat pictures painted in code, added to the light), one orange light on her stern, wavering in 12 poses a
  second. Every number is the programmer's. Known: from the splash's view only one engine's fire shows (the other
  is behind her); 3.2 times brighter the teal screens washed out to white. Next in the designer's order: stars
  travelling in the background, then blurred wreckage passing in the foreground.

- 2026-12-03, V0.0.0.32 (the designer, with the ship's concept `art-reference/environment-concepts/roblin-ship-exterior-v1.png`
  and step by step on its studies: "this ship will be viewed only on the splash screen, and there will be a button
  like enter ship, and then the camera will rapidly zoom in ... through the cockpit"; "The space in the background
  should be a bit darker. The music can barely be heard because it is coming at a distance ... the ship at a
  distance ... only one button that says enter ship ... as the zoom in happens music volume increases ... when we are
  at the window a fade to black and then from that black we fade into the interior"; "the Leave we do not need and
  for now we do not even need the save slots, just some autosave 3D floppy disc turning in the lower right part of
  the screen every time the game autosaves and that is when we're in the hub"; on GIF 238: "The slower speed one is
  better, put that into the game"): **THE SPLASH IS THE SHIP IN SPACE, and the way in is a flight through her
  cockpit window.**
  (1) **The picture** is a scene of its own (`src/world/splashView.js`, made at boot and drawn once behind the
  loading cover): a dark sky painted on the graphics card (`src/world/spaceView.js`: nebula, three sizes of stars),
  **Roblin's ship** (`tools/build-ship.mjs --game` -> `assets/models/ship.glb`, 101,662 triangles; her parts:
  `assets/models/README.md`) far off (about 115 m) under the game's name, floating by slow sines. `showNow()` in
  `src/main.js` now draws one of three: 'space', 'room', 'map'.
  (2) **ONE button: ENTER SHIP** (`src/ui/splash.js`). No Leave; **no save slots for now** - there is ONE save
  (`CONFIG.splash.save`: the old first slot), opened or begun as he comes in; the slots' and popups' code stays in
  `splash.js`, unreached. **The settings get a place in the ship** (the designer: "We will find a space for them
  in the ship") - until then: Esc in the ship.
  (3) **The fly-in** (`src/game/enter.js`, pure, `tests/enter.test.js`; `CONFIG.splash.enter`): 5.2 s to the
  cockpit (the study's four-times-slower one), the name and button gone in 0.7 s, **black between 15 and 4.5 m
  before the end** (the window fills the picture, then the pane), the ship's inside put up under the black
  (`enterShip`), 0.6 s of black, then **the black lifts over 4 s**. The camera ends beside the pilot's chair.
  (4) **The music** (`CONFIG.audio.music.far / muffle`, `Sfx.musicFar`): on the splash the hub's track is far off -
  0.16 of it and dulled (only what is under 650 Hz) - it comes nearer with the camera and is full and clear in the
  ship. (It still begins with the first click, as a browser allows: if that click is ENTER SHIP, it begins there.)
  (5) **The autosave's sign** (`src/ui/floppy.js`, `CONFIG.floppy`): a 3D floppy disc made in code, on a small
  canvas of its own in the lower right corner, turning for 2.6 s whenever the game saves **in the ship** (coming
  in, XP gained, an upgrade bought); never over the planet.
  Every number is the programmer's. Test: `tools/smoke-splash.mjs` (the other tests go in at once: `window.__fly`
  asks for the real flight). Known / not built: no lights on the ship yet (her lamps, engines and cockpit do not
  glow), no travelling stars, no wreckage passing in the foreground (the designer's next steps); no red planet in
  the picture (it does not fit this far view; undecided); the look's film and scanlines lie over the splash; the
  ship is not in the flicker test; a controller's X also enters; he can already be walked under the lifting black.

- 2026-12-03, V0.0.0.31 (the designer, on the four planets in a row: "This screen can be further zoomed in and we can
  see one planet at a time and the screen should show A and D prompts to select other planets. This would allow us
  to add some lore written in for each planet. Like show the planet on the left as a 3D model rotating and on the
  right the name of the planet with a larger header font and a few sentences with a body text"): **the planets are
  shown ONE AT A TIME.** The camera goes closer to the window (`CONFIG.hub.travel.camera`); the shown planet turns
  on the left, large (`travel.planets.show / radius`; the others slide off and shrink to nothing: `shipView.js`);
  on the right its **name in the header's letters (Black Ops One) and a few sentences** (`src/ui/planetCard.js`,
  `.pcard` in `src/styles.css`), with **E - TRAVEL** or **LOCKED** under them; under the planet **A and D** and
  "1 / 4" (a controller: its arrows and a square). A / D, the arrow keys, the controller's arrows or a flick of the
  left stick turn to the last and the next (no further than the ends: the key shakes); E / Enter / Square / X, a
  click on the planet or on the button travels; on a locked one it shakes and says no. Every key shown is a button
  for the mouse too. Which planet is shown is a rule (`S.planet`, `'turn'` in `src/game/ship.js`); the chair
  always begins at the first. **The names and texts are STAND-INS** (`travel.planets.list`: "THE RED PLANET" with
  words from the concept, three "UNCHARTED"): **the designer writes them** - change them there, one entry a
  planet. The layout, sizes and numbers are the programmer's. Known: the locked planets are very dark; a controller
  still cannot choose the mode; the card is HTML, so the look's film and scanlines are not over it.
  **The same build (the designer: "some shadow flickering on the main character when I was walking through the
  ship"):** the room's lamps drew their shadows again only 12 times a second (right while he only stood); walking,
  he stood half in the shadow of where he had just been. **While he walks they are drawn every frame**
  (`hubView.update(dt, moved)`), 12 a second while he stands. A lesson: a held (stop-motion) redraw is only right
  for what is itself held - his place is not. Not seen by the designer yet; if it still flickers, the next
  suspects are the shadows' bias and his held pose against his smooth place.

- 2026-12-03, V0.0.0.30 (the designer: "When we start the game we should be able to move our goblin through his ship and
  interact on E with the environment ... instead of holding a GUN he can hold a cup of coffee that is hot with a 2D
  steam animation"; the four answers of that day: the hub's buttons removed, Square is the controller's E, holes
  anywhere and they stay, straight into the build): **the hub is ROBLIN'S SHIP, walked through, and the way into a
  battle goes through it.** The rules are `src/game/ship.js` (pure, `tests/ship.test.js`; the room's states and
  their ways are listed there and pointed to from `src/game/flow.js`), what is drawn is `src/world/shipView.js`
  (added to the hub's room), the glue `updateShip` / `drawShip` in `src/main.js`; every number is in
  `CONFIG.hub.walk / spots / prompt / cup / travel / sleep / signal`, `CONFIG.teleport`, `CONFIG.enemies.burst`,
  `CONFIG.wave` - all the programmer's.
  (1) **He walks** with the battle's keys and the left stick (never runs; his walk clip), with **a cup of coffee**
  in his left hand in place of the pistol (made in code in `src/world/roblinView.js`, his arm bent to it; `holding`)
  and **2D steam** over it. The hull and the things in the room stop him (`hub.walk.walls`: lines on the floor read
  off the room's builder - **change the room, change them**), the steps lift him to the cockpit's deck (`steps`).
  (2) **Four spots work on E / Square**, each with a prompt hung in the room over it (a picture in the room, not a
  HUD element; the controller's shows a square), popping up when he comes near and flashing when used:
  **the chair "E - TRAVEL"** - the camera goes in to the window, four planets stand before it (only the red one can
  be picked: it lights and grows under the cursor; a grey one shakes and says no), then the Story / Endless
  windows, then the camera comes back and the window shows **the light-travel** (3.6 s), then the red planet, and
  **a green lamp at the door flashes** (a small model made in code and a light made at boot);
  **the door "E - TELEPORT TO SURFACE"** (only once she has arrived) - **the old TV goes off** (the picture falls to
  a line and a dot: `src/ui/screenFx.js`), the battle is made under the dark, **the TV comes on** over the planet,
  **a green beam brings him** (`src/fx/teleportFx.js`: the beam, rings, a 2D flare on the ground and sparks; he
  grows out of it glowing green; a green flash over the picture), then **"WAVE 1" at the top centre** (the splash's
  Goblin One; there are no waves yet, it always reads 1) - only then can he be moved and do the enemies come
  (`intro` in `src/main.js`); **the hammock "E - SLEEP"** - eyelids close to black and open again (nothing else
  yet: the designer will add good and bad effects of sleeping); **the repair table "E - UPGRADES"** - the upgrades'
  box, which is now up only there (E, Esc or its BACK puts it away).
  (3) **NEW BATTLE and BACK are gone.** Esc in the ship opens the pause menu (Settings, Quit to menu; no "Return to
  hub" there); the flow has `hub <-> paused`. The plate (level, XP, points) is always up.
  (4) **The enemies break out of the ground** (`spawnEnemy` / `burstSpot` in `src/game/enemies.js`): anywhere on
  the map, never nearer than 5 m to him, never under a rock; for the first 0.3 s nothing can hit them
  (`hittable`), after 0.6 s they walk. Each leaves **a hole that stays** (60 at most, then the oldest fills up):
  `src/fx/burstFx.js` - a pit going down into the dark (the ground is never cut: the pit is drawn right after the
  ground with the depth test turned round, and only through its ragged mouth), a rim of thrown-up earth like a small
  crater, clods that fly and stay lying, 2D dust. The hole's mouth is 0.8 m across.
  Nothing of all this is made in play (the smoke tests check no shader is compiled). Tests: `tools/smoke-ship.mjs`
  (the whole way with real keys, the mouse and a faked controller), `tools/smoke-burst.mjs`; the other tests get
  into a battle at once with `debug.battle()` (`tools/lib/play.mjs`). **TEMPORARY:** X in the ship still gives XP.
  Known / not built: the ship flies again from nothing every time he comes back to it; a controller cannot choose the
  mode (its travel is the Story's) and cannot buy upgrades; he walks over the holes (they are only drawn); the
  stand-in enemies are much fatter than the holes they come out of (the real ones will be small bugs); the planets
  have no names; nothing but the spots reacts (no sitting in the chair, no lying in the hammock); the prompts', the
  planets' and "WAVE 1"'s looks are stand-ins; in the hub's room he is never run (no run key); without the room's
  model E in the hub opens the modes and a mode starts the battle.

- 2026-12-03, V0.0.0.29 (the designer, on the toned-down placeholder: "This is better but it can start even slower and
  progress slowly as the waves progress"): **the battle's music is in LAYERS that come in stage by stage.**
  `tools/build-battle-music.mjs` now writes eight loops (`assets/music/battle_<layer>.ogg`, 0.76 MB together; the
  one `battle.ogg` is gone), begun in the same instant so they stay in step (`Sfx.music`), and
  `Sfx.musicStage(n)` says which are heard (`CONFIG.audio.music.tracks.battle.stages`, ten of them for the Story's
  ten waves; past the last it stays): 1 a slow kick on every second beat and a dark bass, 2 soft hats, 3-4 the thin
  line coming in, **5 the full pulse** (a kick on every beat, the quick bass), 6 the snare, 7-8 the chord stabs,
  9 the line an octave up, 10 the swell and the roll into each round. A stage's layers come and go over 3 s.
  **There are NO WAVES in the game yet, so a TEMPORARY stand-in drives it: one stage for every 30 s of the fight**
  (`CONFIG.audio.music.standIn`, `battleT` in `src/main.js`) - **when waves exist, give `sfx.musicStage` the wave's
  number and delete the stand-in.** Every battle starts at stage 1. The stages, their mix and the 30 s are the
  programmer's; not heard by Claude (the test checks which layers sound at which stage). The tempo itself does not
  change (128 all the way): the slow start is the half-time kick and the eighths.

- 2026-12-03, V0.0.0.28 (the designer, on the placeholder battle music: "Music is good but maybe TOO tense. Can you tone
  the tension down please?"): **toned down** (`tools/build-battle-music.mjs`): 128 beats a minute (was 140; the loop
  is 30 s), **no half steps any more** - the bass and chords go D minor, B flat, F, C (were D with E flat), the line
  keeps to the scale, the high notes at the end are a fifth apart (were a half step) - and the stabs, the rush of
  noise and the snare roll are quieter. The drums, the pump and the build over 16 bars are as they were. The
  programmer's choices of what to soften; still not heard by Claude.

- 2026-12-03, V0.0.0.27 (the designer: "In-game or in-battle music is not dynamic, is not tense enough. So just please
  create a placeholder music for now that will stay there and delete the music that we're using now"): **the battle's
  music is a PLACEHOLDER made by script** (`node tools/build-battle-music.mjs` -> `assets/music/battle.ogg`; the
  designer's battle track is deleted from the game; the hub's track stays). One loop of 16 bars at 140 beats a minute
  (27 s, 0.3 MB): a kick on every beat, a pumping bass of sixteenths on D with half steps up, hats, a snare from
  bar 5, a restless thin line with an echo, chord stabs from bar 9, a high cluster and a rush of noise into the
  loop's beginning. Every note and number is the programmer's, and **Claude cannot hear it**: it was checked by
  measuring (loudness, the balance of low and high against the hub's track, the loop's length), not by ear. What
  the designer wants of the real one: **dynamic and tense**. Not built: music that changes with the fight (layers
  coming in with the waves or the number of enemies) - the placeholder's parts are made apart from each other in
  the script, so it could be.

- 2026-12-02, V0.0.0.24 (the designer, with the concept `art-reference/environment-concepts/roblin-ship-interior-v1.png`: "I need
  this environment built for our hub screen where we will upgrade the skills of Roblin"; approved in phases - shapes,
  colours, painted detail and wear, lights, "why no shadows?" - then "Yes, into the hub"): **the hub's screen shows
  Roblin's home in the wreck**, with him standing in it, in place of the map. The room is one model
  (`tools/build-hub.mjs --game` -> `assets/models/hub.glb` and five pictures beside it, 90,924 triangles; its parts
  by name in `assets/models/README.md`) in **a scene of its own** (`src/world/hubView.js`, `CONFIG.hub`): its own
  camera (the concept's view), a dim light and the builder's **nine lamps, five casting shadows** - made at boot and
  drawn once behind the loading cover with Roblin in it, so going in and out makes no shader and the battle's shaders
  never meet the lamps. `showNow()` in `src/main.js` swaps what the picture's first pass draws, moves Roblin's
  figure between the two scenes and sets the brightness, the glow's spill and the look (indoors: no shimmering air,
  no sun's glare - `outdoors` in `src/render/looks.js`; the film, the grade and the dark edges stay). The lamps'
  shadows are drawn again 12 times a second (the room stands still, he moves in poses). The hub's menus (the plate,
  the upgrades, NEW BATTLE, BACK) are unchanged over it. The programmer's, NOT the designer's: every number in
  `CONFIG.hub` (the camera's place and lens, the picture slid right past the upgrades' box, where he stands and
  faces, how bright), and that the modes' screen still shows the map. To change the room: its builder, then
  `--game` (it also writes `src/world/hubLights.data.js`). Tests: `tools/smoke-hub.mjs`; the room is in the
  flicker test, judged by real pixels (it was never built for PS1 snapping). Known / not built: the upgrades are
  still the menu's tiles, not things in the room (to agree: which thing in the room stands for which upgrade); no
  steam from the pot, no drip at the engine, nothing in the room moves but him; he only stands (no walking in the
  room); the upgrades' box covers the left end of the workbench's wall; on a window narrower than about 16:10 the
  room steps back and gets smaller; without the room's model the old map picture is the fallback.

- 2026-12-02, V0.0.0.23 (the designer, with Hub_Music.mp3 and In_Battle_Music.mp3: "You will take care of our music
  and sound effects. I know these are too big, take care of that please"): **the game has its music.** The two
  tracks are shrunk to Opus (then `node tools/encode-music.mjs <hub.mp3> <battle.mp3>`; the battle's track was replaced by a
  placeholder in V0.0.0.27 above -> `assets/music/hub.ogg`,
  `battle.ogg`: 9.4 MB -> 2.6 MB, 64 kbit/s; the hub's 4.3 s of silence at its end cut so its loop does not wait;
  the originals stay with the designer, not in the repo). **Which plays where** is `CONFIG.audio.music.where`,
  by the flow's state: the hub's track in the hub (also while a mode is picked), the battle's in the fight -
  from its beginning each battle, at 0.4 of itself under the pause menu - and **the hub's on the splash too** (the
  designer, 2026-12-03: "Yes, on the splash"; it begins with the first click there, as a browser allows, and goes
  on unbroken into the hub). One fades
  out as the next fades in (1.2 s); each goes round and round (`Sfx.music` in `src/audio/sfx.js`; both are
  unpacked from the first click on, off the main thread). The hub's track is mastered 6 dB louder than the
  battle's (-15.6 against -21.8 LUFS): their gains (0.3, 0.6) make them as loud as each other. The settings'
  music slider turns both. Every number is the programmer's. `tools/smoke-music.mjs`
  checks the order and, with a meter on the music's way out, that it is really heard (Claude cannot hear).
  Known: Opus in an .ogg needs Chrome, Edge, Firefox or Safari 18.4+ (an older Safari: no music, the game
  goes on); the two tracks unpacked take about 110 MB of memory; the battle's track ends quietly and begins
  again from its start (no made loop point); the music does not react to the fight or the storms.

- 2026-12-02, V0.0.0.22 (the designer, on the ten mixes of V0.0.0.17: "the film one is going great with our scorched
  one maybe tone the film down a bit. Also some vignette effect in the edges of the screen with some chromatic
  abberation maybe?"): **the look is SCORCHED ON FILM** (`src/render/looks.js`, `CONFIG.render.looks`): over Scorched,
  a lighter film (grain 0.06 from 0.11, the red glow round what is bright 0.6 of what it was, the frame's weave half),
  **the edges of the picture darker** (from 0.4 of the way out, the very corner 0.6 darker) and **the colours coming
  apart towards the edges** (red outwards, blue inwards, 3 pixels of a 720-high picture at the corner, none in the
  middle where the fight is). The nine other mixes, the V key and the name in the corner are gone. The numbers are
  **The same look, 2026-12-03, V0.0.0.25 (the designer: "Both the vignette and the chromatic aberration are not
  noticeable at all"):** the edges darken from 0.25 of the way out and the very corner is 0.8 darker; the colours
  stand 9 pixels apart at the corner (about 4 at the middle of a side). A lesson: an edge effect judged right on a
  still picture blown up is too weak in play - set it so it is plain at the picture's real size.
  **And V0.0.0.26 (the designer: "add some old CRT scanlines in this shader too, but not too strong"):** a dark line
  every 3 pixels of a 720-high picture (240 lines), 0.2 dark, on the screen's own pixels (`looks.lines`).
  the programmer's. Known: the menus (HTML) are not in the look; enemies coming in from the corners are darker
  there (if they are hard to read: `edge.dark`).

- 2026-12-02, V0.0.0.21 (the designer, on V0.0.0.20: "like the melee attack animation, but it can happen even
  faster"): **the whole cut takes 0.4 s** (was 0.6), the blow at 0.167 s, the mini dash between 0.03 and 0.16 s -
  the same 1.2 m (`CONFIG.melee`). The clip is the same, played faster: about five stop-motion poses. The crescent of
  wind now goes by its own clock (`CONFIG.melee.fx.every`, one picture a pose) and outlives the swing by about 0.18 s.
  The programmer's numbers. **Two more 2D pictures with it** (the designer: "the moment where he jumps from. On that
  location, we should see a little bit of dust, and then in the direction in which he plunges ... a little bit 2D wind
  effect"; `src/fx/slashFx.js`, `CONFIG.melee.fx.dust` / `.rush`): **dust** on the ground where he launches from
  (four pictures, puffs thrown wider behind him) and **the wind's lines** along his way (three pictures, at 0.75 m).
  Both stay where they began; he goes on out of them. A lesson: these pictures are not tone-mapped, so a pale tint
  blooms into a white flash in the Scorched light - the dust is a dull sand colour (0xb98258) at 0.8. GIF 113.

- 2026-12-02, V0.0.0.20 (the designer: "we need a new melee attack animation. Roblin should plunge a bit forward and
  pull his knife out and a 2D semi circular effect of the wind where he hit should be visible. Also the 3D model of
  the knife should slightly scale in size and bend when the attack happens ... with that cartoony style"; on GIFs
  110-112: "Yes but he should plunge forward a bit like the attack launched him a bit forward. Not as long as a dash
  but just a mini dash forward"): **the new cut.** (1) **A mini dash**: a rule (`stepCombat`, `CONFIG.melee.lunge`:
  1.2 m along the aim he had as the swing began, between 0.05 and 0.24 s of it, quick at first, done just before the
  blow; kept in the map and off the rocks in `src/main.js`). The blow is struck from where he lands. (2) **The clip**
  (`melee` in `tools/build-roblin.mjs`, the old one's timing): he sinks back, throws himself onto his front foot as
  the machete comes out, cuts, comes back, sheathes it; in the game **the cut takes his legs too**
  (`src/world/roblinView.js`), over the gait. (3) **The blade** has three joints of its own (`knife_1..3`, from the
  guard to the point): the clip grows it to 1.25 times through the cut (from the guard: the handle keeps the hand's
  size) and bends it back behind its own movement (0.62 rad), past straight as the cut stops. (4) **The crescent of
  wind** (`src/fx/slashFx.js`, `CONFIG.melee.fx`): a flat 2D picture, five of them painted in code at boot, one per
  stop-motion pose, level at the blade's height from his right round to his left; it stays in the air where it was
  cut. The stand-in arc is gone from `fightView.js`. Every number is the programmer's. Its study: `node
  tools/render-cut.mjs` (GIFs 110-112, `tests/screens/cut/`). Known: the dash does not stop at an enemy (he may end
  inside one); cutting while he runs, his legs leave the gait for the plunge; from straight in front the blade is
  edge-on; one fast arm turn at the sheath (about 70 degrees in a frame).
  **The same day (the designer: "we will not use anything with the sprites so you may delete all sprites that you
  have created, that was only a test"): the sprite tryout is REMOVED** - `assets/sprites/`, `roblinSprites*.js`,
  `tools/bake-sprites.*`, `tools/smoke-sprites.mjs`, `CONFIG.player.sprites`, the R key and the controller's up
  arrow. Roblin is his 3D model only. (The last commit with it: 11a3b49.)

- 2026-12-02, V0.0.0.19 (the designer: "You will be our UI UX guy ... go to RTS starter and copy stuff from there
  ... the splash screen and some buttons there, the save slots and how they work, the hub area ... just the style of
  the buttons will be different, but the UX will be the same"): **the menus, the save slots and the hub of Gaia's
  Stand are in this game, as the base the designer restyles.** The splash (`src/ui/splash.js`: Survive / Continue /
  New survival / Settings / Leave; three save slots as cards with a picture, a level and a date; START HERE on an
  empty one, an overwrite popup on a taken one, a right click to delete; the popups roll down while everything behind
  them breaks into blocks; Esc and Enter are the safe answer), the settings (`src/ui/settings.js`: music and sound
  sliders in blocks, full screen OFF | ON; from the splash and from the pause menu; kept), the pause menu (Resume,
  Settings, Quit to menu, Return to hub - which asks with a second click), the hub (`src/ui/hub.js`: the plate with
  level, XP bar and skill points, upgrades as tiles with a box beside them, NEW BATTLE, BACK; the XP rising with a
  sound and a flash per level), the two modes' windows (Story, Endless locked until the Story is won), the screen
  transition in blocks (`src/ui/blocksWipe.js`), the mouse's back button (`src/ui/backButton.js`). The flow is now
  **splash -> slot -> hub -> New Battle -> mode -> battle -> hub** (`src/game/flow.js`); a slot holds one profile
  (`src/game/progress.js`, the browser's storage: `roblin-slot-N`). **Stand-ins, the programmer's, NOT the
  designer's:** every word on these screens; the five upgrades (+3% gun / cut damage,
  which do count in the run) and the XP numbers (`CONFIG.progress`); Roblin on the map as the hub's picture, slid
  right. **TEMPORARY testing keys:** X in the hub gives 120 XP (nothing in the game gives XP yet: no death, no
  waves), L on the modes' screen locks / unlocks Endless (`CONFIG.splash`). **Left in Gaia's Stand** (that game's
  own): the title's lettering and glitch, the factions' screen, the cards and their draft, the level rewards, the
  3D padlock's show, the worn look of the boxes (`wear.js`), the menus' music, saving a battle mid-run, the won /
  lost screens. Known: both modes start the same fight (no waves yet); a controller cannot work the menus (X goes
  straight into a Story battle); the world behind a popup and the transition is put into blocks by a CSS filter on
  the picture (the old game did it in its shader) - not measured on a slow PC; in a frame that forbids storage the
  slots last only as long as the page.

- 2026-12-02, V0.0.0.18 (the designer: "apply the stop motion effect also on the plasma bullet and muzzle flash"):
  **the shot is in stop-motion** - the flash, the bolt, its trail, the sparks and where it lands are moved and their
  pictures changed only `CONFIG.weapon.fx.stop.fps` (12, Roblin's) times a second and held between
  (`src/fx/shotFx.js`); T switches it with his. A shot leaving is posed at once, with his kick (so a little more
  than 12 a second while he fires). The rules are untouched: a shot hits when it hits, only its picture waits (at
  most 1/12 s). Known: the held pictures stay where they were on the map while the camera goes on smoothly.

- 2026-12-02 (the designer: "When the first click in the game is registered, the game should go to full screen"):
  **the first click anywhere takes the game to the whole screen** (`src/ui/fullscreen.js`, `CONFIG.screen`; asked as
  the button comes up, so the click still lands on what was under it; asked once). **Escape:** no browser lets a
  page take the way out away. Chrome and Edge give the key to the game while it is on the whole screen
  (`navigator.keyboard.lock`): a short press pauses, HOLDING it about two seconds leaves. Firefox and Safari have
  no such thing: one press leaves, and the game pauses itself (leaving the whole screen in a fight always pauses).
  The tests keep their window; `tools/smoke-fullscreen.mjs` asks with `?fullscreen`. Known: the playtest artifact's
  frame may forbid the whole screen and the key (then nothing happens: play from `npm run serve`); once left, only
  F11 or a reload brings it back.

- (The mixes and the V key are GONE since V0.0.0.22 above: the film mix was chosen.) 2026-12-02, V0.0.0.17 (the designer, on the ten looks of V0.0.0.16: "lets start with 7 - This will be our starting
  point ... try adding a very light toon shader to this, and something else with pencil, but very subtle make 10 more
  choices which will be a mix of 7 with something completely new. These other shaders you can delete"):
  **SCORCHED is the game's look** (`src/render/looks.js`, look 0; the game starts with it): the air shimmering with
  heat, bleached orange light, teal shadows, a glare from the sun's corner. The nine other first looks are deleted.
  **The TRYOUT now: ten mixes, each Scorched plus one thing** - **V** the next, **Shift+V** back, after the last comes
  Scorched alone: 1 Light toon, 2 Pencil, 3 Toon and pencil, 4 Watercolour, 5 Film, 6 Sun shafts and dust,
  7 Sun-blind, 8 Colour ink, 9 Tabletop, 10 Chiselled. Still one pass and one shader (no shader made by switching);
  the mix's number and name stand in the bottom left corner (gone with U). Every number in the mixes and in Scorched
  itself is the programmer's first guess. **When the designer picks: build the chosen mix, remove the rest and the V
  key.** Known: not remembered after a reload; no controller button; the menus (HTML) are not in the look; the lines
  of the toon, pencil and ink are found from the picture's colours only (not from the shapes), so they also follow
  the ground's own patches, and a sandstorm softens them.

- 2026-12-02, V0.0.0.15 (the designer: "Can you apply the stop motion effect to the sandstorm as well?"):
  **the sandstorm is in stop-motion** - its sand (haze, wisps, grains), strength and gusts move only
  `CONFIG.storm.stop.fps` (12, the same as Roblin's) times a second and are held between; T switches it
  with his. The sheet still goes with the camera smoothly, and the wind's sound is not stepped.

- (REPLACED by V0.0.0.17 above: Scorched chosen, the other nine deleted.) 2026-12-02, V0.0.0.16 (the designer: "add 10 different shader effects that would fit our game on the V keyboard key so
  that I can toggle through all of them until I find the one that I like most, and then maybe we'll mix some"):
  **the LOOKS, a TRYOUT** (`src/render/looks.js`, `CONFIG.render.looks`): **V** goes to the next, **Shift+V** back, after
  the last comes none; the game starts with none. 1 Grimdark, 2 Old PC game, 3 Dirty lens, 4 Ink and colour,
  5 Pulp print, 6 Oil paint, 7 Scorched, 8 Battlefield monitor, 9 Tabletop, 10 Engraving. One pass and one shader
  for all (the look is a number given to it), always drawn, after the bloom and the tone mapping: going to the next
  never makes a shader. The number and name of the one that is on stand in the bottom left corner (gone with U),
  so the designer can say which. Every number in them is the programmer's first guess; none is chosen. **When the
  designer picks or mixes: build the chosen look, remove the rest and the V key.** Known: not remembered after a
  reload; no controller button; the menus (HTML) are not in the look; the lines of 4 and 10 are found from the
  picture's colours only (not from the shapes), so a sandstorm softens them.

- 2026-12-02, V0.0.0.14 (the designer: "make all of the rocks a little bit more blocky with a little bit
  more sharper edges, because now they're too smooth"): **every rock is a block with flat sides and sharp
  edges** - the belt round the edge, the larger rocks, the stones and the pebbles (one shape maker,
  `rockGeometry` in `src/world/props.js`: six leaning sides, five corners broken off, each corner lit as its
  own side). Their sizes, places, colours and what stands in the way are unchanged. How blocky is the
  programmer's guess. The bones stay rounded.

- 2026-12-02, V0.0.0.13 (the designer, after playing more: "Sandstorm is too strong, make it more mild it
  obstructs the view too much"): **the storm hides about half as much** - `CONFIG.storm` haze [0.03, 0.26],
  most 0.34 (was 0.66), wisps 0.12, lines 0.05, the sun dimmed 0.15. The grains, the timing and the sound are
  unchanged. A storm is flavour first: it must never get in the way of reading the fight.

- 2026-12-02, V0.0.0.11-12 (the designer: "The player plays with a regular 3D model mode, so not the
  directional sprites ... Add a stop motion effect"; then "toggle between playing with a 3D model and playing
  with a sprite sheet. Toggle it on the R key"; the sheets: "lower it as much as it still looks okay"):
  **the game starts with Roblin's 3D model, in stop-motion.** He is posed `CONFIG.player.view.stop.fps` (12)
  times a second and held between (`src/world/roblinView.js`): his joints and the way he faces. Where he
  stands is NOT held (he would stutter over the floor), and a shot or a cut is posed in the frame it begins.
  (The sprite sheets and their R key: removed in V0.0.0.20.) **T** switches
  the stop-motion. The sheets went into
  the build as WebP at quality 80 (`tools/build-artifact.mjs`: 6.7 -> 1.5 MB, the build 14.2 -> 7.4 MB; 75
  dulled his eye; their see-through outline stays exact). The programmer's choices, NOT the designer's: 12 a
  second, T for the stop-motion, quality 80. Known: his feet slide a little between poses; neither switch is
  remembered after a reload; the stand-in enemies are not in stop-motion.

- 2026-12-02 (the designer, on GIFs 101-106 of three looks: "Look 1, plasma bolt"): **the shot is a green
  plasma bolt, drawn as flat 2D pictures** (`src/fx/shotFx.js`): a star-shaped flash at the pistol's mouth, a
  drop-shaped bolt with a ragged tail and a faint glow under it on the ground, a thin fading line behind it,
  sparks, a ragged ring where it lands. One sheet painted in code at boot, one instanced draw, its pictures
  changing 15 times a second (stop-motion). The stand-in bar, star and bursts are gone from
  `src/world/fightView.js` (it keeps the stand-in enemies and the swing's arc). Every number is the
  programmer's (`CONFIG.weapon.fx`). Not chosen, and removed: a hot yellow slug with smoke (look 2), a fat
  ball of plasma (look 3). Open: the flash does not light Roblin himself (no light may be added in play; one
  made at boot and dimmed would do it), the shot's sound is the old one, never seen in a sandstorm.

- (REMOVED in V0.0.0.20: "that was only a test"; nothing of it is in the repo any more.) 2026-12-02 (the designer: "just a tryout, if we can make rendered 2D images of our goblin character in all
  12 directions, and you put them in the game as 2D sprites from those 3D renders ... this Diablo 1 looking
  style ... keep the movement that we have now"; later that day: the game is played with the model, "not the
  directional sprites"): **Roblin as 2D pictures is a TRYOUT behind a switch** - **T** (the controller's up
  arrow) swaps the model for the pictures and back; the game starts with the model (`CONFIG.player.sprites.on`).
  `node tools/bake-sprites.mjs` renders his model (the game's camera angle, lights and posing code) into
  `assets/sprites/roblin_legs|body|cut.png` and writes `src/world/roblinSprites.data.js`;
  `src/world/roblinSprites.js` shows them. Two pictures, each with its own 12 facings: the legs (the gait's
  8 pictures a round) and the upper body over them (the gait, 3 of a shot's kick, 9 of the cut), so he still
  aims one way and walks another. They stand on a card upright at his feet, so rocks cover him as before; his
  shadow is still the model's (drawn into nothing). Nothing of the rules or his movement changed. Every
  number is the programmer's. **Bake again after his model, clips, the lights or the camera's angle change.**
  Known: 92 MB on the graphics card and 8.6 MB of the single-file build's 16 (14.2 MB with them); the
  pictures do not darken in a sandstorm; an attack's upper body does not lean with the run under it.

- 2026-12-02 (the designer, on V0.0.0.10: "Robin feels great to play, and the Sandstorm feels great as
  well"): **how Roblin plays and the sandstorms are approved as they are** - his size, the swing's timing,
  the shot's kick, shove and jolt, and the storms' strength, timing and look. No longer waiting; change
  them only when asked.

- 2026-12-02 (the designer: "the shots do not exit the gun exactly where they should"): **shots leave the
  pistol's mouth.** Where that is was a guess (0.8 m ahead, 0.9 m up, the middle of his body); now it is
  measured on his model: `CONFIG.weapon.muzzle` 0.96 / `side` 0.04 / `height` 1.15, and
  `tools/smoke-combat.mjs` checks the model and the numbers still agree (rebuild the model: run it). The
  flash and each shot are DRAWN from the mouth as drawn that frame (`roblinView.muzzle`, `mouthNow` in
  `src/main.js`; a shot comes onto its true line over `weapon.merge` metres), and a streak is never
  longer than the way it has flown (its tail reached back through him).

- 2026-12-02, V0.0.0.10 (the designer: "sandstorms that are coming like in waves, which partially affect
  visibility of the player, but they also are more there for flavor, with some nice granular particular
  effects like red sand and some 2D effects of wind"): **the sandstorms.** When one blows is game state
  (`src/game/storm.js`: calm -> rising -> full -> falling -> calm, its own seeded dice so the weather never
  changes who comes when); how it looks is `src/world/stormView.js`: a **haze** (a sheet over the picture,
  fixed to the world: banks of sand rolling with the wind, wisps and thin wind lines - the 2D wind) and
  **grains** (6000 short streaks flying among the things of the world), all moved on the graphics card,
  always drawn and see-through in the calm (no shader made when the first storm comes). The sun dims with
  it; the wind is one long sound turned up and down (`Sfx.wind`). **A storm changes no rule**: enemies
  see him as before. The programmer's choices, NOT the designer's: every number in `CONFIG.storm` (the
  first after 8-12 s of play, then 24-40 s of calm between, 6 s to come, 10-16 s at its height, 7 s to
  go; how much it hides: never more than 0.66 anywhere: `most`), the wind from a new side each storm, it coming from
  the side the wind comes from. Open: whether storms should be tied to the waves once there are waves.

- 2026-12-02 (the designer, on V0.0.0.9: "Keep them solid"): **the larger rocks and the great rib cages
  stay in the way** - he and the enemies go round them, rocks stop shots. Agreed, no longer only the
  programmer's choice. Their number, size and places are still the programmer's.

- 2026-12-02, V0.0.0.9 (the designer: "You will be our environment artist ... make the ground that we are
  stepping on uneven. The texture is like repeating itself all the time. Make some random rocks here and
  there, like small pebbles and larger rocks, and some holes and some remains of bones or dead body parts
  that are in the ground ... in the same style that's already established"): **the land.** The ground is a
  mesh with heights (`src/game/ground.js`: rolls, bumps, craters and pocks; seeded, the same every run),
  coloured corner by corner so nothing repeats; the game's rules stay flat ([x, z]) and **only the views
  lift things to `heightAt`**. Rocks of three sizes, bones, skulls, rib cages, arms: shapes made in code
  at boot (`src/world/props.js`), laid out by `src/world/arena.js`, one draw per kind. The programmer's
  choices, NOT the designer's: **the larger rocks (8) and the great rib cages (2) stand in the way** - he
  and the enemies go round them, rocks stop shots, shots fly through ribs (`keepOff`, `steerRound`; a
  rock he could walk through would clip him); everything else is only drawn and walked over; the holes are
  shallow (0.3 m at most) and change nothing but the picture; every count, size and colour
  (`CONFIG.arena.land`, `.scatter`, `.colors`). The relief is also painted into the ground's colour
  (`land.relief`): seen from above, the real slopes alone hardly show. A lesson: a bad number (NaN) in
  one corner's colour turns the whole picture black through the bloom pass.

- 2026-12-02, V0.0.0.8 (the designer, on V0.0.0.7: "feels good, but it should be toned down ... much less
  ... I was thinking that the animation should be good, not that the camera should shake and things like
  that"): the shove is 0.45 m/s (about 3 cm a shot) and the camera's jolt 0.05 m, never past 0.1. **A shot
  is felt in his animation first**; the camera and the floor only hint at it. The clip's kick is unchanged.

- 2026-12-02, V0.0.0.7 (the designer: "Yes, add both"): **each shot shoves him back on the floor and
  jolts the camera.** The shove is game state (`pushPlayer` in `src/game/player.js`, `CONFIG.weapon.recoil`
  1.2 m/s dying at `CONFIG.player.pushStop` 14: about 9 cm a shot, 0.6 m/s while the gun is held); the
  jolt moves only where the camera stands (`kickCamera` / `settleCamera` in `src/game/camera.js`,
  `CONFIG.camera.kick` 0.14 m, never past `kickMost`). The numbers are the programmer's. Known: his feet
  slide with the shove while he stands (no step back is animated).

- 2026-12-02, V0.0.0.6 (the designer: "much more pushback ... We should be able to feel every shot"): the
  `shoot` clip throws his whole upper body back (the trunk upright, the gun shoulder round, the pistol into
  the elbow with its muzzle up, the free arm out, the ears flat), and the kick comes over the gait at once
  (`CONFIG.player.view.shotIn`), so a single shot kicks whole. The sizes are the programmer's, waiting for
  the designer's word. Only the upper body: the legs keep the gait, he is not moved on the floor.

- 2026-12-02, V0.0.0.5 (the designer: "Yes, go on" after the model, clips, machete and pistol were approved as
  studies): **Roblin is in the game.** One skeleton in two halves (`src/world/roblinView.js`): the legs play
  the gait and face `p.legYaw`, the upper body plays the gait's upper part or a shot or the cut and is
  turned to the aim at the spine and chest. The programmer's numbers that came with it, NOT the
  designer's: he is drawn 1.44 times his built 1.25 m (`CONFIG.player.scale`: as tall as the stand-in the
  camera was set for); the swing lasts 0.6 s with the blow at 0.25 s (`CONFIG.melee`, from 0.32 and 0.1: the
  whole draw, cut and sheathe); the strides are his clips' (`CONFIG.player.stride` / `strideBack`); shots
  leave at his pistol's height (`CONFIG.weapon.height` 0.9). Not wired yet: `hit` and `death` (nothing
  hurts him). A lesson: three's AnimationMixer writes a joint only when its answer changed, so a joint
  turned by code after it must be turned from what the clips last gave, not from what it holds.

- Web stack (HTML/JS, Three.js) chosen over a game engine: no install, testable headlessly, instant to
  share (carried over from the earlier games).
- Dev dependencies: `three@0.160.0` (local copy for tests and bundling) and `esbuild` (bundles the
  single-file build). The repo itself runs with no build step via the import map.
- Placeholders are drawn and synthesised in code; human-made assets replace them.
- Models are loaded from `.glb` with their pictures as PNG files next to them: an image embedded in a
  `.glb` becomes a `blob:` URL, which the artifact's sandbox may refuse.
- 2026-12-02 (the designer): the engine comes from RTS Starter (Gaia's Stand), clean; the game is a
  45-degree camera twin stick shooter with waves, upgrades and a hub; not PS1, higher polygon;
  characters like Kostarium's.
- 2026-12-02, V0.0.0.3 (the designer, on pictures 1-3): the map is **picture 1: a diamond, 32 m**, but
  "zoomed in a lot more ... much more close and personal". So close the whole map cannot fit, so the
  camera **goes with Roblin again** (`CONFIG.camera.still: false`; `distance` 44 with the long lens,
  then 54 in V0.0.0.4 on "a little bit more zoomed out": the programmer's numbers). "Otherwise the prototype is great."
- 2026-12-02, V0.0.0.2 (the designer; replaced by V0.0.0.3): **the camera stands still** over the whole map, it does not
  follow Roblin. `frameMap` in `src/game/camera.js` stands it as near as it can with the whole map in
  the picture, for any window shape (`CONFIG.camera.still`; `false` brings the following camera
  back). The programmer's guesses that came with it, NOT the designer's: a long lens
  (`CONFIG.render.fov` 16: near and far almost the same size, as in the first Diablo), the map shrunk
  from 44 to 32 m so he is not too small, the shadows over the whole map. Open: the map's size and
  whether it is seen across its corner (a diamond) or straight on (pictures 1-3 sent 2026-12-02).
- 2026-12-02 (the programmer's starter values, NOT the designer's - to tune by playing): the camera
  looks 45 degrees down, turned 45 degrees; W A S D / arrows / left stick move,
  the mouse on the floor / right stick aims; a light push of the stick walks, a full push runs; one
  player.
- 2026-12-02, V0.0.0.1 (the designer's concept; the numbers and buttons are the programmer's first
  guesses): the gun on R2 / the left mouse button HELD (7 shots a second, real shots that fly and are
  stopped by the first enemy); the melee swing on R1 / the right mouse button / Space PRESSED (an arc
  of 130 degrees, 2.4 m, it takes over from the gun for 0.32 s); the body in two halves, the legs
  never more than 55 degrees off the chest, walking backwards when he goes away from his aim
  (`legsFor` in `src/game/player.js`); stand-in enemies from all four sides, 28 at most, 3 health,
  no harm to the player. Everything drawn in the fight is one instanced draw per kind, made at boot
  (`src/world/fightView.js`); what is not showing is shrunk to nothing, never hidden (a thing hidden
  at boot is compiled when first shown: a hitch).
- The playtest artifact's frame may not let the page see a controller: if the PS5 controller does
  nothing there, play it from `npm run serve` (http://localhost:8123) and say so.
