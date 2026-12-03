// The upgrade cards after a wave (src/game/draft.js)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDraft, openDraft, draftDo, stepDraft, draftMods, openTime } from '../src/game/draft.js';
import { CONFIG } from '../src/config.js';

const C = CONFIG.draft, dt = 1 / 60;
const run = (D, s) => { const ev = []; for (let t = 0; t < s; t += dt) ev.push(...stepDraft(D, dt, C)); return ev; };

test('every card offered is a card that exists, with words and a picture', () => {
  assert.ok(C.offer.length === 3);
  for (const id of C.offer) { const k = C.cards[id]; assert.ok(k && k.title && k.text.length && k.tag && k.art && k.cat, id); }
});

test('it opens, waits for a choice, shows the pick and goes', () => {
  const D = createDraft();
  assert.equal(openDraft(D, C), true);
  assert.equal(openDraft(D, C), false, 'not twice');
  assert.deepEqual(D.cards, C.offer);
  assert.equal(draftDo(D, 'pick', 0), false, 'nothing can be picked while the crate opens');
  assert.deepEqual(run(D, openTime(C) + 0.1).map((e) => e.what), ['ready']);
  assert.equal(D.state, 'choose');
  assert.deepEqual(run(D, 5), [], 'it waits as long as it takes');
  assert.equal(draftDo(D, 'pick'), false, 'nothing in focus: nothing picked');
  assert.equal(draftDo(D, 'point', 2), true);
  assert.equal(draftDo(D, 'pick'), true);
  assert.equal(D.state, 'picked');
  assert.equal(draftDo(D, 'pick', 0), false, 'only one');
  const ev = run(D, C.time.picked + C.time.away + 0.1);
  assert.deepEqual(ev, [{ what: 'away' }, { what: 'done', id: C.offer[2] }]);
  assert.equal(D.state, 'none');
  assert.deepEqual(D.taken, { [C.offer[2]]: 1 });
});

test('the keys turn from card to card and stop at the ends', () => {
  const D = createDraft();
  openDraft(D, C); run(D, openTime(C) + 0.1);
  assert.equal(draftDo(D, 'turn', 1), true);
  assert.equal(D.focus, 1, 'from none: the middle one');
  assert.equal(draftDo(D, 'turn', 1), true);
  assert.equal(draftDo(D, 'turn', 1), false, 'no further than the last');
  assert.equal(D.focus, 2);
  draftDo(D, 'turn', -1); draftDo(D, 'turn', -1);
  assert.equal(D.focus, 0);
  assert.equal(draftDo(D, 'turn', -1), false);
  assert.equal(draftDo(D, 'point', -1), true, 'the mouse off every card');
  assert.equal(D.focus, -1);
});

test('what is taken lasts and adds up over the run', () => {
  const D = createDraft(), gun = C.offer.find((id) => C.cards[id].mods.gun), guard = C.offer.find((id) => C.cards[id].mods.guard);
  assert.deepEqual(draftMods(D.taken, C), { gun: 0, hurt: 1 });
  for (const id of [gun, gun, guard]) { openDraft(D, C); run(D, openTime(C) + 0.1); draftDo(D, 'pick', C.offer.indexOf(id)); run(D, 3); }
  const m = draftMods(D.taken, C);
  assert.ok(Math.abs(m.gun - 2 * C.cards[gun].mods.gun) < 1e-9);
  assert.ok(Math.abs(m.hurt - (1 - C.cards[guard].mods.guard)) < 1e-9);
  assert.ok(m.hurt > 0 && m.hurt < 1);
});
