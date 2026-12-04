# Concept

One page: what the game is. Only what the designer has said goes under "Agreed"; everything else is a
question until they answer it. Write each decision here with its date.

## Agreed (the designer, 2026-12-02)

**The game.** A twin stick shooter with a 45-degree camera. **Roblin**, a goblin, is the main
character: sci-fi goblins going round the galaxy, with an almost **Warhammer 40k** feel. It happens on
a **desolate red planet like Mars**. Maybe other planets later; for now this one.

**The map.** One **static map**, Roblin in its middle. Round its edges stand Mars-looking stones, rocks
and the **debris of earlier battles**, which stop the player going further that way.

**The fight.** Enemies come **from all sides**, in **waves**. Surviving **wave 10** beats the basic
**Story mode** and unlocks **Endless mode**.

**The loop.** Hub -> battle -> death -> hub.
- In the **hub** the character stands, and there he is upgraded.
- In the **battle** he fights the waves until he dies.
- Back in the hub the player **sees how much experience was earned**. Experience gives **skill
  points**; skill points buy **permanent upgrades**: passive ones ("+3% damage") and active ones (the
  ability to **dash**). Once bought, an upgrade is there for good.

**The two attacks.**
- **Ranged**, on a button **held**: no press per shot. It goes where the right stick (or the mouse) aims.
- **Melee**, on a button **press**, for when enemies are near - and it swings all the same when nobody
  is near enough to hit.

**The body.** The legs move one way while he shoots another, but the upper body must not come apart
from the lower: both halves have to make sense together. (In the prototype: the legs are never turned
more than `CONFIG.player.twist` degrees from the chest; going away from where he aims he walks
backwards. `src/game/player.js`.)

**The camera** is close on Roblin, "close and personal" with him and the enemies (2026-12-02, after
trying it standing still over the whole map: too far off). The map is a diamond in the picture, 32 m.

**Controls.** A PlayStation 5 controller is supported (and the mouse and keys).

**The look** (`ART_DIRECTION.md`): 2D renderings of 3D models mixed with real 3D, as in the first
Diablo; stop-motion animation; a dirty shader over it all. One step at a time: the main character's
model first, in a session of its own.

## Built so far: the first prototype (V0.0.0.3)

To feel the movement and the two attacks. Everything in it is a stand-in and every number a first
guess (`src/config.js`):
- Move: left stick / W A S D (a light push walks, a full push runs). Aim: right stick / the mouse.
- Gun: **R2** held / left mouse button held. Melee: **R1** / right mouse button / Space.
  Pause: Options / Esc. Start: X.
- Stand-in enemies walk in from every side and gather round him. (Then they could not hurt him. **Since
  V0.0.0.44:** real waves, bites, no health bar but a breaking screen with blue blood on it, a death with the
  camera going in, the run's XP given in the ship, a wave bar that empties with the kills - CLAUDE.md, Decisions.)

**The weather** (the designer, 2026-12-02; in the game since V0.0.0.10): sandstorms that come in waves,
partly hide the fight and are mostly flavour: grains of red sand, 2D wind. They change no rule.

## Built since: the ship and the way down (V0.0.0.30, 2026-12-03)

The designer's words: "When we start the game we should be able to move our goblin through his ship and interact on
E with the environment."

- **The hub is his ship, walked through.** He walks (the battle's keys / the left stick) with **a cup of hot
  coffee** in place of the pistol, 2D steam over it.
- **Spots that work on E** (the controller: Square), each with its prompt hung in the room:
  - **the chair - "E - Travel"**: the camera goes in to the window; **four planets**, only the Mars-like one can
    be picked, three are grey ("so that we tease more planets"); then the mode (Story / Endless); the camera comes
    back, **light-travel** in the window; then **a green light at the exit door flashes**;
  - **the door - "E - Teleport to surface"** (once she is there): **an old TV turning off, then on** over the
    planet, **a green 3D + 2D effect** of him teleporting down, then **"WAVE 1" at the top centre**;
  - **the hammock - "E - Sleep"**: first-person eyelids close to black, and open. "In the future we will add
    positive and negative effects from sleeping";
  - **the repair table - "E - Upgrades"**: the upgrades.
- **Enemies burst out of the ground** and leave holes: "a nicely animated 3D burst with a realistic-looking deep
  hole leaving a crater-like shape. Don't make the holes too big, the enemies will be small bug-like creatures."
  Anywhere on the map, never close to him, and the holes stay (the designer's answers).
- The hub's NEW BATTLE and BACK buttons are gone (the designer's answer): the chair and the door are the way in,
  Esc -> Quit to menu the way out.

Since V0.0.0.31 the planets are shown **one at a time**: the planet turning on the left, its **name and a few
sentences** on the right, A / D to the others. The names and sentences in the game are stand-ins
(`CONFIG.hub.travel.planets.list`): **the designer writes each planet's lore.**

Open on it: the planets' names, lore and looks; what sleeping does; whether the ship stays where she flew to when he comes
back from a battle; which thing in the room stands for which upgrade; the bugs themselves.

## Open (ask, propose, then build)

- **The sandstorms:** how often, how long, how much they hide (all first guesses: `CONFIG.storm`); whether
  they should come with certain waves, and whether they should ever change the fight (enemies that lose
  him, shots blown off).
- **How big the map is and how it lies in the picture** (across its corner as a diamond, or straight
  on, shaped like the screen: the bigger the map, the smaller Roblin), and whether enemies climb in over the rocks, come through gaps, or drop in.
- **Health and dying:** shown by the screen breaking and blue blood on it, then the camera goes in and he dies
  (the designer, 2026-12-03; built). Still open: how much he can take (10 bites now), whether health ever comes back.
- **The waves:** built with the programmer's numbers (a wave ends when its last enemy is dead; 3.5 s between).
  Still open: their sizes, what happens between waves, more enemy kinds, a boss on wave 10?
- **Experience:** now both (2 a kill, 15 a wave survived: the programmer's), given as he dies or wins.
  Still open: the numbers, and whether quitting a run gives any (now: none).
- **The hub:** a place to walk round, or one screen with the character in it? What it shows.
- **The upgrades:** the list, their prices, a tree or a flat list.
- **The attacks' feel:** the gun's rate and range, whether shooting slows him, whether he can move
  during a swing, a combo; walk and run by the stick's push (carried over from Kostarium) or one speed.
- **The buttons** (R2, R1 are guesses), and the dash's when it is unlocked.
- One player only?

## Upgrade cards after a wave (in the game since V0.0.0.55: PLACEHOLDERS)

After every wave that is followed by another a scrap crate opens and three cards fly out; one is taken and lasts
for this run (the rules: `src/game/draft.js`; the art direction: `art-reference/card-concepts/`). What is in the game is
the concept picture's three, the same every wave: HOT SHOT (+20% gun damage), CHITIN GUARD (15% less damage),
SCRAP DASH (nothing yet). **Open, the designer's:** the real list of cards and what each does; how the three
offered are drawn (rarity? no repeats?); the dash; whether the fight should stand still; a way to skip or
re-roll; how these run upgrades sit beside the ship's permanent ones.
