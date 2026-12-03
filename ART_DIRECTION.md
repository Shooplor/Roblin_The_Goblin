# Art direction

The designer sets it. Every decision of theirs is written here, with its date.

## Agreed

- **2026-12-02: not PlayStation 1 style.** "The style won't be PlayStation 1, it will be a higher
  polygon game." The engine's PS1 filter is off (`CONFIG.render.ps1.on: false`).
- **2026-12-02: characters similar to Kostarium's.** "We'll be building similar models in this game."
  Chunky toy-like figures, every edge rounded, smooth shaded (seen in
  `C:\Github Projects\Kostarium\tests\screens\combat_scientist` and `scientist`). How they are built
  and what the designer approved and rejected on them: `docs/character-modeling.md`.
- **2026-12-02: the world.** A desolate red planet like Mars; Mars-looking stones and rocks and the
  debris of earlier battles round the map's edges. Sci-fi goblins, an almost Warhammer 40k feel.
- **2026-12-02: the look the game is after** (the designer's words, in order):
  1. **As in the first Diablo:** the game is really 2D, but made of **2D renderings of 3D models**, so
     it looks 3D. Here a **mix**: some things really 3D, some in that rendered-sprite way.
  2. **Stop-motion animation** on top of that.
  3. **A "nice dirty shader"** over all of it.
  "When all of that comes together ... we're going to have the look." One step at a time.
- **2026-12-02: the main character first**, to nail the style - in **a separate session** (the
  designer's). What the game needs from that model: `assets/models/README.md`.

## Carried in the engine's history, for when these steps come

- Stop motion was tried on Kostarium (`C:\Github Projects\Kostarium\src\core\stopmotion.js`: poses
  taken 12 / 15 / 20 times a second and held; movement across the floor and the camera stay smooth;
  15 and 20 chosen because each pose then lasts a whole number of frames at 60 Hz).
- A filter over the finished picture was tried there too (`src/render\looks.js`: "toon noir").

- **2026-12-02 (the designer): the player is Roblin, after the concept sheet**
  `art-reference/character-concepts/roblin-sci-fi-jeans-v2.png`: a green goblin with leaf ears, a bulb nose and
  a crooked grin, a torn vest, patched dark jeans with knee panels and a hip module with a cyan light,
  heavy black boots. "More high poly than what we're usually doing", with the finish of a painted
  miniature (the designer's screenshot), and a full rig: a head and a torso that turn like real ones,
  a neck, shoulders, elbows, wrists, hips, knees, ankles. The study: `node tools/build-roblin.mjs`
  (shape and rig shown 2026-12-02, waiting for the designer's word).
- **2026-12-02 (the designer), on Roblin's first study: "Model is okay".** Changed from the sheet: the
  bulb nose "is not working for me" - **a green pointy goblin nose**; the torn vest "looks very bad ...
  smished all over" - **a plain vest tucked into the belt, whole round the shoulders** (no tears, no
  ragged hem). The rest "looks fine".
- **2026-12-02 (the designer), second look:** "Shirt looks better, but now his hips look huge": **slim hips,
  a tight belt, legs that come down naturally** (the jeans' waist is as wide as he is, no wider).
- **2026-12-02 (the designer), third look:** "Much better", but the boots clipped the trousers' edge: either
  the trousers go into wider boots or **the trousers go wide over the boots** (built: the second, the
  programmer's pick - the boot's shaft is wholly inside the leg). Approved: "Yep, this is good."
- **2026-12-02 (the designer), the face:** "his mouth is like he's always smiling": **the mouth more closed,
  the teeth visible but not so much, the cheek bones not so stretched on the sides** (built: a narrow,
  nearly closed mouth with four upper teeth peeking over the lip, a narrower jaw and smaller cheeks).
  Approved: "Face is good, go on."
- **2026-12-02 (the designer), the clips:** "the walking and the running are great"; to try **in the game,
  later**: "if we can pass bigger amount of distance with less steps". Asked for and built, waiting for
  the designer: **hit** (taking damage) and **death** ("falling down on his knees and then falling on his
  face forward, holding on his stomach, and the gun falling from his hand next to him"; for it the pistol
  got a joint of its own, `gun`). Then: "make him spit some **blue blood** on the floor from his mouth and
  make a stain on the ground where he spit" (built into the model for the study: five drops and a stain
  on joints of their own; in the game the stain could be a real mark on the ground instead).
- **2026-12-02 (the designer):** the death with the blood: "Yes, this is very good." Next: "improving the walking
  and running animations". Built, waiting for the designer: longer strides (0.78 m a round walking, 2.0 m
  running, from 0.6 and 1.3: fewer steps for the same ground), the hips turning and tipping, heel-to-toe
  feet, a real leap between the run's steps, a bigger arm swing, ears that bounce. `CONFIG.player.stride`
  must be set to these when he goes into the game.
- **2026-12-02 (the designer):** the longer walk and run: "Both better". Built after it, waiting for the
  designer: `walk_back` and `run_back` (he goes away from where he aims; 0.62 m and 1.4 m a round).
  Open: what he swings in the melee attack (nothing on the concept sheet).
- **2026-12-02 (the designer), the melee weapon:** "a 3D knife in a leather sheath, which is always sheathed
  on his right hip but more towards the back, but when he needs to attack, he takes it from the right
  side, does his melee attack, and returns it back to the sheath." Built, waiting for the designer: the
  knife on a joint of its own (`knife`), the sheath on the belt, the clip `melee` (draw, one cut across
  his front, back into the sheath). The programmer's choices, not the designer's: he holds it point down
  (how a hand takes a knife from a hip sheath), the pistol lifts aside during the cut, the clip lasts
  0.95 s (the game's swing is 0.32 s now: to settle when he goes into the game).
- **2026-12-02 (the designer), the knife and the melee:** "Yes this is great just make the knife a lot
  larger almost like a small machete." Built, waiting for the designer: a blade of 31 cm (from 18) that
  widens to a belly, in a sheath that reaches down behind his thigh. Approved: "Yes, go on". After it (the
  programmer's fix, waiting for the designer): the sheath tilted further back, about halfway between
  hanging and lying flat, because hanging down it went through his back leg in the run.
- **2026-12-02 (the designer), the pistol again:** "Before we put him in, let's focus on making a better gun
  3D model with this art direction": `art-reference/character-concepts/roblin-starter-sidearm-views-v1.png`.
  Built after the sheet, waiting for the designer: short and chunky, a box of a body with bevelled edges,
  a dark rounded cap behind, a fat blunt muzzle, two lugs on top, the yellow capsule in a window and three
  slanted slits on its left, a bolted plate on its right, a square guard, a brown trigger, cloth round the
  grip, a bare butt with a bolt. The sheet's top view shows yellow on both sides; built as its side views
  show (capsule on one side, plate on the other). The grip is longer than drawn, to fill his fist.
- **2026-12-02 (the designer):** the new pistol: "Yes, go on". Roblin went into the game with it (V0.0.0.5).
- **2026-12-02, the pistol and the first clips:** the pistol (the concept's "starter sidearm", in his LEFT hand as
  drawn) and the first clips - idle, walk, run, shoot. The programmer's own choices, not the designer's:
  the hands got finger and thumb joints so they can close on a grip; the strides (0.6 m a round walking,
  1.3 m running) are what his short legs reach, shorter than `CONFIG.player.stride`.

- **2026-12-02 (the designer), the land:** "make the ground that we are stepping on uneven. The texture is
  like repeating itself all the time. Make some random rocks here and there, like small pebbles and larger
  rocks, and some holes and some remains of bones or dead body parts that are in the ground ... all in the
  same style that's already established in our game." Built (V0.0.0.9), waiting for the designer's word
  (pictures 60-77, `tests/screens/land/`): rolling red ground with pale dust drifts and darker patches,
  shell craters with scorched bowls, rounded chipped rocks with dust settled on top, pebbles and stones,
  the bones of the fallen lying together (a rib cage or a backbone, a skull, long bones), loose bones and
  skulls, an arm out of the ground and a skull at the foot of some rocks, two great rib cages. All made in
  code, rounded and smooth shaded like the figures. Not built: flesh ("dead body parts" are bones only),
  wreckage and armour ("debris of previous battles"). **The designer: "Keep them solid"** - the larger
  rocks and the great rib cages stay obstacles.

## Open

- Which things are real 3D and which are rendered sprites (the character? enemies? the map?).
- What "dirty" means for the shader: grain, grime, a limited palette, dither?
  **A first answer (the designer, 2026-12-02):** from ten looks tried on the V key, **Scorched** is the starting point
  (heat shimmer, bleached orange light, teal shadows, a glare from the sun's corner); of ten mixes of it the designer chose FILM, toned down, with darker edges and a little chromatic aberration there (V0.0.0.22); the ten were
  (a very light toon shade, a subtle pencil, and others): `src/render/looks.js`, `CLAUDE.md` Decisions V0.0.0.17.
- The palette; the enemies; the hub's look.
- Triangle budgets (`BUDGETS` in `tools/lib/lowpoly.mjs` are Kostarium's): if enemies are rendered
  sprites, their triangle count matters much less.
- The lettering and the UI: the designer designs them. Nothing on screen is designed until then.

## Stand-ins now in the game (not art: made in code to test the controls)

The enemies as a body and a head, the green shots and the swing's arc
(`src/world/fightView.js`), every sound.
