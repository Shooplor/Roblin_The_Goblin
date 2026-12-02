# Building a character: what the Kostarium scientists taught us

Carried over 2026-12-02 from Kostarium (`docs/character-modeling.md` there, and its sessions' memory),
so the first character here does not learn the same things again. The worked examples:
`C:\Github Projects\Kostarium\tools\build-scientist.mjs` and `build-combat-scientist.mjs`; their
pictures: `C:\Github Projects\Kostarium\tests\screens\scientist*`, `combat_scientist*`.

What those characters are: a chunky toy-like figure about 1.6-1.9 m tall, 32,000-35,000 triangles,
smooth shaded, every edge rounded; a boxy helmet round a round head, a speckled suit, scratched grey
metal, one accent colour repeated (teal gloves, boots, straps), mitten hands with a separate thumb;
clips idle, walk, run, hit, die (and a three-blow attack), feet solved onto the floor.

**This game's characters are not designed yet** (`ART_DIRECTION.md`): the taste below is what the
designer approved and rejected *there*. Propose in this direction first, and confirm.

## The designer's taste (what they approved and rejected on Kostarium)

- **A cute toy:** every edge rounded, light colours. Funnier beats correct: a small head, an oversized
  pack, asymmetry (an antenna on one side, a guard on the other), a tool instead of a hand.
- **Hard parts are boxy with soft corners** (helmet, guard); the head inside stays round.
- **Added parts must look attached, not glued on:** a base under them, a strap leading to them, a socket
  where a hose enters, mechanical detail where a tool leaves a cuff.
- **One colour repeats in the accents.** Hard grey parts are metal, scratched and worn "in places".
  Clothes look old: dents, tears, tape, stains.
- **A texture must be noticeable** or it is pointless; but a regular grid "does not look good".
  Speckles won. Offer three numbered variants side by side and let them pick.
- **Simple shapes over detail the game camera cannot see:** hands became mittens (four fingers one
  pad, "not like spaghetti", the thumb separate and visible) after fingers took a third of the model's
  triangles.
- **Rejected:** gathered cloth round the helmet, falling on his back, a cautious-looking run, strong
  shakes.

## Modelling

- **What should read as one body must BE one surface.** Shoulders into the torso (a smooth union), a
  hand with its fingers (`sculpt` in `tools/lib/soft.mjs`). Separate shapes stuck together are noticed
  at once.
- **Two surfaces nearly on top of each other give a ragged edge.** One clearly inside the other, or the
  join covered with a seam.
- **A profile of straight pieces shows as bands** once the rows are dense: read profiles as smooth
  curves.
- **Clamp colours to 0-255 when painting textures:** a value over 1 wrapped into blue blotches.
- **Detail too small for the game camera is not seen:** judge detail in the study, readability from
  the game camera.

## Rig

- **A joint that exists in the tree is not a joint if its bone is too short to see.** Thigh, shin,
  upper arm and forearm with real length; the hip hidden inside the body.
- **Each joint is a ball hidden inside the next part.** Check it does not poke out.
- **Fat limbs collide when bent:** a knee limit, a longer limb, and a look from close up.
- **What spans two moving parts** (a hose from a pack to a helmet) is solved every frame as a chain,
  not attached to one end.

## Animation

- **Feet lead, hips and knees are solved** (IK). With legs swung by angle the body jumped 13 cm a
  step; the designer saw it as "the whole character shakes", and turning amplitudes down did not fix it.
- **Measure, don't trust the picture.** The builder prints the lowest point per clip (nothing sinks,
  nothing floats) and the biggest joint turn in one frame (snaps).
- **Standing a pose on its lowest point is wrong when that point is an appendage** (a tool, a forearm
  lifted the figure off the floor). Ground the body, then solve the limbs to the floor.
- **Every solver has its "cannot reach yet" case.** Without it, it returns nonsense and snaps when a
  solution appears. A blend never starts from a set angle: it starts from where the limb is.
- **A hand that touches something needs its wrist solved too.** Short arms may not reach with a flat
  palm: say so.
- **A baked clip keeps only the kinds of channel its first frame has:** a chained clip once silently
  lost its legs that way. Check a chained clip from the front and the side, not only the game camera.
- **After ANY model change, render every clip again and look close up.** New parts clip in old clips.
  Don't claim something stays connected after looking from far away.
- **Shakes are subtle.** A walk and a run are two clips; a light push of the stick is a walk.

## Flow and tools

- A study in `tests/screens/<name>/`: `node tools/build-<name>.mjs`, then
  `node tools/render-study.mjs <name> [size] [--gif] [--clips]`. Numbered stills, a turn GIF, and clip
  GIFs with three views in a row (front, side, the game camera), the quick ones once more slowed.
- Before sending: a sheet of frames (`ffmpeg ... tile=`) and a look at every frame round the critical
  moment.
- Into the game: `--game` (vertices welded, pictures as files next to the model), metal needs
  something to reflect, the single-file build tested with `SMOKE_GPU=1`.
- **For this game, new:** a wave shooter draws many figures at once. A 33,000-triangle figure is fine
  for the player and maybe a boss; enemies that come in dozens need a budget of their own and
  `src/render/crowd.js`. Settle it with the designer before the first enemy.
