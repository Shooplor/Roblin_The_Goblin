# The starter engine

What this repo contains on day one (2026-12-02), where it came from, and what to do with it. It is the
engine of *Gaia's Stand* (`C:\Github Projects\RTS_Starter`, V0.0.0.84) with that game taken out and an
empty starter scene put in: a test floor, a stand-in figure, a 45-degree camera that follows it, and
twin stick controls. Where *Kostarium* (`C:\Github Projects\Kostarium`, V0.0.0.13) had already moved
the same engine on (a follow camera, a controller, walk / run, soft rounded models, smooth shading), its
newer version of the file was taken.

## Run it

```
npm install
npm i --no-save playwright@1.56.1   (for the browser tests; NOT npx playwright install)
npm run serve            then open http://localhost:8123
npm test                 logic tests
npm run tests            logic + browser tests (one at a time, on the graphics card)
npm run build:artifact   single-file build: dist/artifact.html
npm run renders          pictures of the models (tests/screens/renders, labels burnt in)
```

Controls (a first guess): W A S D or the arrows move, the mouse aims (the figure faces the point under
the cursor); on a controller the left stick moves (a light push walks, a full push runs), the right
stick aims, Options pauses, X starts from the start panel. Esc or P pauses, U hides the UI (for
pictures).

## What is here

| Part | Files | State |
|---|---|---|
| The camera | `src/game/camera.js` (+ `tests/camera.test.js`) | 45 degrees down, turned 45 degrees, **close on the player and going with him** (the designer, V0.0.0.3). It can stand still over the whole map instead (`CONFIG.camera.still: true`: `frameMap` fits the map into any window). Numbers in `CONFIG.camera` |
| The player | `src/game/player.js` (+ tests), `src/game/gait.js` (+ tests), `src/world/playerView.js` | **Stand-in figure, real rules.** Moves along the screen's directions; the upper body faces where it aims, the legs where it goes - never more than `CONFIG.player.twist` apart, walking backwards when it goes away from the aim; walk and run melting into each other; kept on the map |
| The map | `src/game/ground.js` (+ `tests/ground.test.js`), `src/world/arena.js`, `src/world/props.js`, `tools/smoke-land.mjs` | **The land (V0.0.0.9), made in code from `CONFIG.arena`, seeded.** Uneven ground (heights only in the views: the rules stay flat), craters, rocks from pebbles to boulders, bones; the larger rocks and the great rib cages stand in the way; the belt of rocks round the edge |
| The sandstorms | `src/game/storm.js` (+ `tests/storm.test.js`), `src/world/stormView.js`, `Sfx.wind`, `tools/smoke-storm.mjs` | **V0.0.0.10.** Storms come and go by themselves; a haze of rolling sand banks and wind lines over the picture, grains of sand flying through the world, the sun dimmed, the wind heard. Seen and heard only: no rule changes. Numbers in `CONFIG.storm` |
| The two attacks | `src/game/combat.js` (+ `tests/combat.test.js`), `src/fx/shotFx.js`, `src/fx/slashFx.js`, `tools/smoke-combat.mjs` | **Prototype (V0.0.0.1).** The gun on a held button (shots that fly, stopped by the first enemy), the melee swing on a press (an arc in front of him). Numbers in `CONFIG.weapon`, `CONFIG.melee` |
| The enemies | `src/game/enemies.js` (+ tests), `src/world/fightView.js` | **Stand-ins.** They come from every side, gather round the player, take hits and die; they do not hurt him. One draw for all of them |
| Input | `src/input/input.js` | Actions and bindings in one table; mouse position on the picture; controller sticks (`stick`, `aimStick`) and buttons (`Pad0`..) |
| Flow | `src/game/flow.js` | loading -> ready (the splash) -> hub -> playing <-> paused, and back to the hub or the splash. Still to add: dead, a run's end |
| Menus, save slots, hub | `src/ui/splash.js`, `hub.js`, `settings.js`, `blocksWipe.js`, `backButton.js`, `src/game/progress.js` (+ `tests/progress.test.js`), `tools/smoke-menus.mjs`, `tools/lib/play.mjs` | **V0.0.0.19: Gaia's Stand's, brought over as the base the designer restyles.** Three save slots (a profile each: level, XP, skill points, upgrades), the hub, the modes, the popups, the settings, the transition. Words, upgrades and XP numbers are stand-ins (`CONFIG.progress`, `CONFIG.splash`) |
| The ship, walked through | `src/game/ship.js` (+ `tests/ship.test.js`), `src/world/shipView.js`, `src/ui/screenFx.js`, `src/fx/teleportFx.js`, `tools/smoke-ship.mjs` | The hub since V0.0.0.30: he walks in the room with a cup of coffee; spots that work on E / Square with prompts hung in the room (travel, teleport, sleep, upgrades); the old TV off and on, the eyelids, the beam, "WAVE 1". `CONFIG.hub.walk` holds the room's walls as lines on the floor: change the room, change them |
| The enemies' way in | `spawnEnemy` in `src/game/enemies.js`, `src/fx/burstFx.js`, `tools/smoke-burst.mjs` | They break out of the ground and leave holes that stay. The pit is drawn through the uncut ground (a depth test turned round, right after the ground: `renderOrder` -2 / -1) |
| The hub's room | `src/world/hubView.js`, `src/world/hubLights.data.js`, `tools/build-hub.mjs`, `tools/smoke-hub.mjs` | Roblin's home in the wreck behind the hub's screen: a scene of its own with nine lamps (five with shadows), drawn in place of the map while the hub is up. Still to add: the upgrades as things in the room, anything that moves in it |
| Grid and paths | `src/game/grid.js` (who is near: fast), `src/game/paths.js` (A* round obstacles) (+ tests) | From Gaia's Stand; for enemies that look for a way and for cheap "who is near me" with many enemies |
| Many figures in one draw | `src/render/oneDraw.js`, `src/render/crowd.js` | From Gaia's Stand (V0.0.0.77): every copy of a model in one draw, each with its own clip. **For the waves.** Not used yet |
| Combat effects | `src/fx/combat.js` | From Gaia's Stand: glowing bolts, muzzle flashes, lights that flare for a moment, blasts with a shockwave, sparks, smoke, marks on the ground - all pooled. **For the shooting.** Not wired yet (its colours and sizes were tuned for that game) |
| Effects | `src/fx/particles.js`, `decals.js`, `lines.js`, `textures.js` | Pooled particles, decals, code-drawn stand-in textures |
| Static matrices | `src/render/staticMatrices.js` | **Keep.** Objects that don't move cost nothing per frame |
| Model loader | `src/render/models.js` | **Keep.** `.glb` + PNG files from `CONFIG.models`; works inside the artifact's sandbox (gzipped models too) |
| PS1 shader | `src/render/retro.js`, `src/render/ps1.js` | **Off** (`CONFIG.render.ps1.on`): this game is not PS1. Kept because `ps1Overlay` / `ps1Underlay` / `ps1Decals` (the depth bias that stops laid-on surfaces flickering) live there |
| The picture | `src/main.js` | Soft shadows that follow the camera, antialiasing, a little bloom, ACES tone mapping; every light made at boot; everything compiled behind the loading cover |
| UI | `index.html`, `src/styles.css`, `src/ui/cursor.js` | **Stand-in look**: start panel, pause, loading bar. The game's own pixel cursor |
| Letters | `src/core/pixelfont.js` | Our own 4 x 6 and 5 x 7 pixel fonts (Latin only), for text in the world |
| Sound | `src/audio/sfx.js` | Synthesised stand-in sounds (ui, hover, deny, step, pause), looping music, a guard on the output at -3 dB; `data:` URLs unpacked with `atob` |
| Helpers | `src/core/` | math, seeded RNG, `Sequence` (scripted steps over time: cinematics, tutorials) |
| Model tools | `tools/lib/soft.mjs`, `lowpoly.mjs`, `rig3.mjs`, `slim-glb.mjs`, `palette.mjs`, `tools/render-study.mjs`, `tools/render-model.mjs`, `tools/model-viewer.html` | **Keep.** Soft rounded shapes (the Kostarium characters'), painter and mesh builders, the `.glb` writer, budgets, joints with IK and baked clips; numbered study pictures and GIFs. `palette.mjs` holds Kostarium's colours: replace with this game's |
| Builds and tests | `tools/build-artifact.mjs`, `tools/run-tests.mjs`, `tools/smoke.mjs`, `tools/smoke-pad.mjs`, `tools/smoke-flicker.mjs` (+ `tools/lib/find-fights.mjs`), `tools/serve.mjs` | Single-file build; the runner (one browser test at a time, on the GPU); the smoke test drives movement, the mouse aim, the camera, pause and checks no shader compiles in play; the pad test fakes a controller; the flicker test looks at the floor from nine views |

## Left behind in the old repos (adapt from there, don't rebuild from memory)

Not copied, because as written they belong to those games (their units, their screens, their art).
When this game needs one, read it there and adapt it.

**Gaia's Stand** (`C:\Github Projects\RTS_Starter`) - the closest to what this game needs:
- **Waves:** `src/game/battle.js` (the rules: phases, wave make-up growing with the wave number, a boss
  wave, Story and Endless modes; pure, seeded, events for the views), `tools/sim-waves.mjs` and
  `tools/sim-balance.mjs` (whole careers played headless to check difficulty), `docs/balance.md`.
- **Upgrades and progress:** `src/game/progress.js` (a profile per save slot, XP and levels, skill
  points, skills with requirements, a hand of cards, a draft of three after a wave, the numbers they
  change summed into `mods`), `docs/progression.md`, `src/world/draftChest.js` + `src/ui/draftFly.js`
  (the draft as a chest that bursts open and throws its cards out).
- **The hub:** `src/ui/hub.js` (the HQ zoomed in, upgrades bought round it, NEW BATTLE), the hub's own
  tune (`HubTune` in `src/audio/music.js`).
- **Saves:** `src/game/save.js` (the whole game as plain data and back, the seeded RNG carrying on),
  three slots and a profile in `src/main.js`.
- **Menus in the designer's make:** the splash with save slots (`src/ui/splash.js`), settings, the worn
  look of every box (`src/ui/wear.js`, `tools/make-hud-wear.mjs`), the screen transition in blocks
  (`src/ui/blocksWipe.js`), the HUD with cards (`src/ui/ui.js`), the title glitch.
- **Won and lost** as a screen without a popup, with a 3D banner and music (`src/world/victory.js`,
  `src/ui/victoryScreen.js`, `EndTune`) - and music made in code for each screen (`src/audio/music.js`).
- **The fight drawn:** hit flashes, corpses, wrecks that burn, health as rings (`src/world/forcesView.js`,
  158 KB: the swarm's part is the pattern for many enemies with clips), the full sound set
  (`src/audio/sfx.js`).
- **Weather:** rain in 3D, storms with lightning, a sun with shadows (`src/world/weather.js`, `rain.js`).
- **Holes in the ground** through the stencil buffer (`src/world/holes.js`).
- **Potato mode** for weak PCs and the **governor** that lowers quality when frames drop (`applyPotato`,
  `govern` in `src/main.js`, `CONFIG.potato`, `CONFIG.perf`).
- **Sound in a video:** `tools/shot-victory.mjs` / `tools/shot-hub-music.mjs` render the game's sound to
  a file (OfflineAudioContext) and make a video with sound: Claude can't hear, so the designer gets a
  video.
- Many model builders (`tools/build-*-v2.mjs`): creatures, vehicles, buildings, props (PS1 style).

**Kostarium** (`C:\Github Projects\Kostarium`):
- **The characters:** `tools/build-scientist.mjs`, `tools/build-combat-scientist.mjs` (soft toy-like
  figures of 32,000-35,000 triangles, speckled cloth, scratched metal, IK-solved walk / run / hit / die
  and a three-blow attack), drawn by `src/world/scientistView.js` (clips blended by speed, metal given a
  room to reflect). **The pattern for this game's characters.**
- **A melee attack chain** (`src/game/attack.js`), its 2D swoosh effects (`src/fx/swoosh.js`).
- **Rooms and doors** (`src/game/lab.js`, `src/world/room.js`, `door.js`): rooms in a grid, sliding
  doors, walls that drop when they would hide the player - maybe for the hub.
- **Looks to try** on a key (`src/render/looks.js`: toon noir) and **stop motion** (`src/core/stopmotion.js`).
- A camera that keeps two players in the picture (`src/game/camera.js`: `followTarget`).

**Enabled 072** (`C:\Github Projects\Enabled_072`) and **I'll Be Working Late** (`C:\Github Projects\Test_game`):
- Clickable objects that react, a CRT terminal, enemies and a wave director in first person
  (`src/enemies/`, `src/game/waveDirector.js`), a level editor, collision (octree), a shop, currency,
  reward cards, NPC dialogue, the desktop build (Tauri), the sound tools (`tools/voice-command.mjs`,
  `tools/age-music.mjs`).

## First steps for the new game

1. ~~Copy the engine, `npm install`, `npm run tests`.~~ (2026-12-02: 26 logic tests and 3 browser tests pass, the single-file build passes)
2. Fill in `docs/concept.md` and `ART_DIRECTION.md` with the designer.
3. The game's name (`CONFIG.title`, `index.html`, `package.json`, CLAUDE.md): "Roblin the Goblin" is the folder's.
4. `git init`, the GitHub repo and the playtest artifact; write their addresses into CLAUDE.md.
5. Tune the camera, movement and aim by playing, with the designer.
6. The player's character (a study first), then shooting, the first enemy, the first wave.
