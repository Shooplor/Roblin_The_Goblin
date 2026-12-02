# Roblin the Goblin

A twin stick shooter for the browser with a 45-degree camera, waves of enemies, upgrades and a hub
area (working title). Plain HTML, CSS and JavaScript with Three.js: no build step.

Right now: the clean starter engine (V0.0.0.0) - a test floor, a stand-in figure you move with
W A S D / the left stick and aim with the mouse / the right stick, and the camera following it. The
game itself is not designed yet.

- `CLAUDE.md` - how this project is built and tested (read first)
- `docs/engine.md` - what is in here, and what waits in the earlier games' repos
- `docs/working-with-the-designer.md` - the rules learned on the earlier games
- `docs/character-modeling.md` - how the Kostarium characters were built
- `docs/concept.md` - the game's concept (open)
- `ART_DIRECTION.md` - the look (open)

## Run

```
npm install
npm run serve            then open http://localhost:8123
npm test                 logic tests
npm run tests            logic + browser tests, one at a time, on the graphics card
                         (needs: npm i --no-save playwright@1.56.1)
npm run build:artifact   the single-file build in dist/artifact.html
```
