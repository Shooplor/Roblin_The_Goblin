# Working with the designer

What the designer asked for on *I'll Be Working Late*, *Enabled 072*, *Gaia's Stand* and *Kostarium*,
written down so no session has to learn it again. Most of these came after they had to say something
twice. (Carried over 2026-12-02 from those repos' docs and their sessions' memory.)

## How they work

- They are the game designer, UI/UX designer and artist; Claude programs and builds the models and
  animations by script.
- Feedback comes in batches, often written on the phone, with screenshots. Do every item, then report
  item by item. Don't repeat back what they know.
- Plain language. Small fixes just go in; big structural changes are asked first.
- They follow sessions from the Claude phone app (Remote Control): send pictures and builds with
  SendUserFile so they reach the phone.
- Designs may come from Figma: match them, but check sizes (mocks have come out far too big; menus
  ended at about 70-85% of the mock).
- They like information in the game world rather than HUD (a hologram on a watch instead of a counter),
  and misses that are *felt* (a sad sound, things drifting away) rather than old-school blinking.
- **No notices and no popup texts** (Gaia's Stand removed every one): what can't be done is said on
  the spot - a word growing up off the thing, a hologram "shaking its head" with a deny sound.
- They often run several Claude sessions on one project (developer, modeler / animator, UI/UX,
  balance). **Never message another session** unless the designer names it and asks; a session in
  ListAgents may belong to another project. **Only one session pushes** (the one that makes the builds
  and takes the feedback batches); the others say what is ready.
- **Don't invent the game.** When something is not agreed, propose with a short reason and wait. A
  proposal that changes many numbers at once is risky: propose one small step, playtest, then the next.
- They say "save this as a version" before an experiment: commit, tag, and keep its pictures in a
  folder of their own.
- "Put it in the game" has meant "make a playtest build I can play".

## Showing work

- **Every picture or GIF sent to judge carries a number and a short name** burnt into the image
  ("5 · goblin · side"). Number in the order sent, keep the numbers across re-renders, and refer to
  them by number.
- **Animations are shown as GIFs**, never as stills or frame sheets: timing and pops can only be
  judged moving. Capture frames with Playwright on the film clock (`window.__game.debug.film` /
  `tick`), ffmpeg them into a GIF in `tests/screens/` with the label burnt in; a quick one also slowed.
- **To choose between looks, show three numbered variants side by side** instead of asking in words.
- **Sound:** Claude can't hear. Render the game's own sound to a file (OfflineAudioContext) and make a
  video with sound; say plainly it is unheard; check only levels and a spectrogram. Music and sounds
  are made in code first (placeholders); ask what tone the game wants before writing music.
- **Show-them pictures go to `tests/screens/`** (git-ignored). Only real references go to
  `art-reference/`.
- **Models: show first** (render sheet or GIF); wire in, commit or push only when asked. The default
  is "studies first, the game in one batch" (CLAUDE.md).

## Check your own work (they won't say it again)

Before showing anything or handing a build over, look at it yourself from the player's camera, close up:
- **Geometry:** nothing clipping, floating or poking through; no two-boxes-stuck-together props (build
  a real model by script); shapes that match; what must be used is reachable and turned to the player.
- **Textures:** no bland flat fills; every surface has the detail its job needs.
- **Motion:** physically possible, the camera never makes a move that reads as a bug, sounds land on
  the frame the thing happens, effects run to their end.
- **Transitions:** light, fog and colour match where one part hands to the next.
- **Flicker:** run `tools/smoke-flicker.mjs`; fix the whole class.
- After ANY model change, re-render every clip and look close up: new parts clip in old clips.

## Rules they set

- **Fix the whole class.** One reported example means every object of that kind, and say plainly what
  is still not covered.
- **Everything interactable reacts** on hover and again when used, added in the same change as the
  object. A button that lifts under the cursor gets a zone under its foot that keeps it up (otherwise
  it flickers up and down for ever).
- **Scripted events never kill or hurt the player** and never add UI they didn't ask for. Test them end
  to end without cheats. A fix to something shared (the camera, a raycast) is tested everywhere it is
  used.
- **UI is not designed until they design it.** Don't add prompts, HUD or title cards of your own; when
  the player must be told something, raise it and propose an in-world version first.
- **Build it all:** when the agreed design has unbuilt pieces, build them all; don't ask "which
  first?". Still ask before big structural changes the docs don't settle.
- **Keep the repo clean:** they watch the "changed / new files" counter. After a tested, published
  build, commit and push your own files unasked. Never commit another session's work; say what was left
  and why.
- **Their recordings and music** go through a fixed tool each time once a preset exists. Their
  originals stay untouched.

## Builds

- Version `0.0.0.N`, bumped with every build, shown in the game.
- One playtest artifact per game, republished each time; reply "Version N is ready: <link>" with what
  changed and what was / wasn't tested. Before publishing read the artifact's current version: another
  session may have published something newer.
- Browser tests run on their PC (RTX 4060 Ti, installed Edge, `SMOKE_GPU=1`), **one at a time**: three
  at once made the PC hitch while they worked. Long runs in the background.
- The artifact sandbox forbids `fetch()` of `data:` URLs (a build once shipped with every voice line
  silent).
- With several sessions in one checkout: commit only your own lines (build the exact file and put it in
  the index with `git hash-object -w` + `git update-index --cacheinfo`; never a subset of zero-context
  hunks), read the staged diff before committing, and build from a clean export of the committed tree.

## Tools on this PC

ffmpeg (winget Gyan.FFmpeg, under
`%LOCALAPPDATA%\Microsoft\WinGet\Packages\Gyan.FFmpeg_*\ffmpeg-*\bin\ffmpeg.exe`), the installed
Microsoft Edge for Playwright, **no Blender, no Python, no gh**. `npx playwright install` hung here:
use the installed Edge. Edit files with the Edit tool or small node patch files (exact string replace
that throws when the string is missing), never sed with backticks; in Git Bash never `cat > file`
without a heredoc (it waits on stdin for ever).
