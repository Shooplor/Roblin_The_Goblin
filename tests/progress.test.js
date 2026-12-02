import test from 'node:test';
import assert from 'node:assert/strict';
import { newProfile, readProfile, levelNeed, addXp, skillProblem, buySkill, modsOf, PROFILE_VERSION } from '../src/game/progress.js';
import { createFlow } from '../src/game/flow.js';

const C = { progress: { xp: { level: 100, step: 50, points: 1 }, skills: {
  a: { cost: 1, mods: { gun: 0.03 } }, b: { cost: 1, needs: ['a'], mods: { gun: 0.03 } }, c: { cost: 2, mods: { melee: 0.05 } } } } };

test('a new profile starts at level 1 with nothing', () => {
  const p = newProfile();
  assert.deepEqual([p.level, p.xp, p.points, p.skills.length, p.version], [1, 0, 0, 0, PROFILE_VERSION]);
});
test('a stored profile comes back; a broken or old one does not', () => {
  const p = newProfile();
  assert.equal(readProfile(JSON.stringify(p)).level, 1);
  assert.equal(readProfile('{nonsense'), null);
  assert.equal(readProfile(null), null);
  assert.equal(readProfile(JSON.stringify({ ...p, version: 0 })), null);
});
test('each level takes more XP than the last', () => {
  assert.equal(levelNeed(C, 1), 100);
  assert.equal(levelNeed(C, 3), 200);
});
test('XP carries over levels, a skill point each', () => {
  const p = newProfile();
  const got = addXp(C, p, 260); // 100 for level 2, 150 for level 3, 10 left
  assert.deepEqual([p.level, p.xp, p.points, got.levels], [3, 10, 2, 2]);
});
test('an upgrade is bought for points, once, and after the one it needs', () => {
  const p = newProfile();
  assert.equal(skillProblem(C, p, 'a'), 'points');
  assert.equal(skillProblem(C, p, 'b'), 'needs');
  assert.equal(skillProblem(C, p, 'zzz'), 'none');
  p.points = 2;
  assert.equal(buySkill(C, p, 'b'), false);
  assert.equal(buySkill(C, p, 'a'), true);
  assert.equal(skillProblem(C, p, 'a'), 'owned');
  assert.equal(buySkill(C, p, 'b'), true);
  assert.equal(p.points, 0);
  assert.equal(buySkill(C, p, 'c'), false);
});
test('the bought upgrades sum into a run\'s numbers', () => {
  const m = modsOf(C, ['a', 'b', 'c']);
  assert.ok(Math.abs(m.gun - 0.06) < 1e-9);
  assert.equal(m.melee, 0.05);
  assert.deepEqual(modsOf(C, []), {});
});
test('the flow: splash -> hub -> battle -> hub -> splash', () => {
  const f = createFlow('loading');
  for (const s of ['ready', 'hub', 'playing', 'paused', 'hub', 'playing', 'hub', 'ready']) f.go(s);
  assert.throws(() => f.go('paused'));
});
