# Art direction

Not set yet: the designer sets it. Every decision of theirs is written here, with its date.

## Agreed

- **2026-12-02 (the designer): not PlayStation 1 style.** "The style won't be PlayStation 1, it will be
  a higher polygon game." The engine's PS1 filter is off (`CONFIG.render.ps1.on: false`).
- **2026-12-02 (the designer): characters similar to Kostarium's.** "We'll be building similar models
  in this game." What those are (seen in `C:\Github Projects\Kostarium\tests\screens\combat_scientist`
  and `scientist`): chunky toy-like figures, every edge rounded, smooth shaded, 32,000-35,000
  triangles; a boxy helmet round a round head; a speckled suit, scratched grey metal; one accent colour
  repeated (teal); mitten hands with a separate thumb; worn and patched. How they are built and what
  the designer approved and rejected on them: `docs/character-modeling.md`.

## Open

- The world, the palette, the mood.
- The player's character and the enemies: concept sheets or references from the designer.
- Triangle budgets (`BUDGETS` in `tools/lib/lowpoly.mjs` are Kostarium's): a wave shooter draws many
  enemies at once.
- The lettering (the stand-in menus use Jersey 10, the last games').
- The UI: the designer designs it (often in Figma). Nothing on screen is designed until then.
- Light: the starter has one soft-shadowed key light, a fill and a little bloom (Kostarium's lab
  numbers). The hub and the arenas will want their own.
- `tools/lib/palette.mjs` holds Kostarium's colours: replace when this game has a palette.
