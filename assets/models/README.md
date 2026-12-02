# Models

Every model is a `.glb` with its pictures (PNG) next to it, built by a script in `tools/build-*.mjs`.
Game code finds parts and clips by name: don't rename them without changing the code too.

For each model write here: its builder and how to run it, which way it faces and how tall it is, its
pictures and materials, its parts (joints) as a tree, its clips (looped or once, how long, for what speed).

None yet.

## What the game needs from the main character (Roblin) - for the session building him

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
