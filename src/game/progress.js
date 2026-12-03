// Roblin's progress (from Gaia's Stand's src/game/progress.js, without that game's factions, cards and
// draft): a profile per save slot - its level, XP, skill points and the upgrades bought in the hub.
// Pure: no DOM; the numbers and the upgrades themselves are in CONFIG.progress.
//
// A profile: { version, level, xp, points, skills: [ids], storyWon, games, at (when last written, ms),
// over (the planet the ship is over: undefined - she has not travelled), mode (the mode picked there), won ([the
// planets whose wave 10 is won]),
// thumb (a small picture for its slot's card, or null) }.

export const PROFILE_VERSION = 1;

export function newProfile() {
  return { version: PROFILE_VERSION, level: 1, xp: 0, points: 0, skills: [], storyWon: false, games: 0, at: Date.now(), thumb: null };
}
// a slot's stored text back as a profile; null if it is empty, broken or of another version
export function readProfile(text) {
  try { const p = JSON.parse(text || 'null'); return p && p.version === PROFILE_VERSION ? p : null; } catch { return null; }
}

// ---------------------------------------------------------------- XP and levels
// the XP level `level` takes to reach the next
export const levelNeed = (C, level) => C.progress.xp.level + C.progress.xp.step * (level - 1);
// XP added to a profile (changed in place): the levels and points it gained
export function addXp(C, p, xp) {
  p.xp += Math.max(0, xp);
  let levels = 0;
  while (p.xp >= levelNeed(C, p.level)) { p.xp -= levelNeed(C, p.level); p.level++; levels++; p.points += C.progress.xp.points; }
  return { xp, levels, points: levels * C.progress.xp.points };
}

// ---------------------------------------------------------------- the hub's upgrades
// why upgrade `id` can't be bought now: null (it can), 'owned', 'needs' (the one before it first), 'points', 'none'
export function skillProblem(C, p, id) {
  const S = C.progress.skills[id];
  if (!S) return 'none';
  if (p.skills.includes(id)) return 'owned';
  if ((S.needs || []).some((n) => !p.skills.includes(n))) return 'needs';
  if (p.points < S.cost) return 'points';
  return null;
}
export function buySkill(C, p, id) {
  if (skillProblem(C, p, id)) return false;
  p.points -= C.progress.skills[id].cost;
  p.skills.push(id);
  return true;
}
// a run's numbers: every share the bought upgrades add, summed by what they change ({ gun: 0.06, melee: 0.03 })
export function modsOf(C, skills = []) {
  const m = {};
  for (const id of skills) for (const [k, v] of Object.entries(C.progress.skills[id]?.mods || {})) m[k] = (m[k] || 0) + v;
  return m;
}
