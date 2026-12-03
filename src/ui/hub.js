// Roblin's HUB: the make of Gaia's Stand's (src/ui/hub.js there, the designer's of 2026-11-27, laid out
// after StarCraft 2's co-op screen), brought over 2026-12-02 as the base the designer restyles. The world
// in focus on the right (Roblin standing on the map); on the left, everything at once - nothing behind a
// click:
//
//   the plate (top left): his name, LEVEL N, the XP bar, the skill points to spend
//   UPGRADES: every upgrade as a tile (bought for points, kept for good) - a click buys it
//   a tile under the cursor: its name and text in a box beside the column
// Since the ship can be walked (the designer, 2026-12-03) the plate is always up, the UPGRADES only while he is
// at his repair table (E there; their own BACK, E or Esc puts them away), and there is no NEW BATTLE and no BACK:
// the way into a battle is the chair and then the door, the way to the splash is Esc -> Quit to menu.
// Sizes at 2000 x 1125 (--u), as the splash's.
// Left in Gaia's Stand, being that game's own: the cards and their draft, the level rewards' diamonds
// over the HQ, the upgrades' portraits.
import { CONFIG } from '../config.js';
import { levelNeed, skillProblem } from '../game/progress.js';

const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
// an upgrade's number in a few letters
const WHAT = { gun: 'GUN', melee: 'CUT' };
function skillTag(S) {
  const [k, v] = Object.entries(S.mods || {})[0] || [];
  return k ? `+${Math.round(v * 100)}% ${WHAT[k] || k.toUpperCase()}` : '';
}

export class Hub {
  // h: { onUpgradesBack(), onBuySkill(id) -> true if bought, onClick(), onDeny(), onHover(),
  //      onRise() / onLevel() (the XP show's sounds) }
  constructor(h) {
    this.h = h;
    this.root = el('div', 'hub');
    this.root.id = 'hubUi';
    this.root.hidden = true;
    this.side = el('div', 'hub-side');
    this.plate = el('div', 'hub-plate');
    this.ups = el('div', 'hub-sec ups');
    // the first time in the ship: the keys, in the plate's place (the designer's yellow squares and black strips)
    this.hints = el('div', 'hub-hints', '<div class="hint" data-k="move"><span class="wkeys kb"><i class="wk">W</i><i class="wk">S</i><i class="wk">A</i><i class="wk">D</i></span><span class="wkeys pd"><i class="wk stick"></i></span><b class="wb">to move</b></div>'
      + '<div class="hint" data-k="use"><span class="wkeys kb"><i class="wk">E</i></span><span class="wkeys pd"><i class="wk sq"></i></span><b class="wb">to interact</b></div>');
    this.hints.hidden = true;
    this.side.append(this.hints, this.plate, this.ups);
    this.tip = el('div', 'hub-tip');
    this.tip.hidden = true;
    this.ups.hidden = true;
    this.root.append(this.side, this.tip);
    document.getElementById('game').append(this.root);
  }
  btn(label, cls, fn, id) {
    const b = el('button', cls, label);
    b.type = 'button'; if (id) b.id = id;
    b.addEventListener('click', (e) => { this.h.onClick?.(); e.currentTarget.blur(); fn(); });
    return b;
  }
  // THE FIRST TIME IN THE SHIP: need - { move, use } what he has still to be told (null or neither: nothing, the
  // plate is up); pad - a controller is in his hands (its stick and its square in place of the letters). A thing
  // done shrinks away; with the last one gone the plate comes.
  teach(need, pad) {
    const move = !!need?.move, use = !!need?.use, key = (move ? 'm' : '') + (use ? 'u' : '') + (pad ? 'p' : '');
    if (key === this.taughtKey) return;
    const was = this.taughtKey; this.taughtKey = key;
    const on = move || use;
    this.hints.hidden = !on; this.plate.hidden = on;
    this.hints.classList.toggle('pad', !!pad);
    this.hints.querySelector('[data-k=move]').classList.toggle('done', !move);
    this.hints.querySelector('[data-k=use]').classList.toggle('done', !use);
    if (!on && was != null && /[mu]/.test(was)) { this.plate.classList.remove('in'); void this.plate.offsetWidth; this.plate.classList.add('in'); }
  }
  get teaching() { return this.hints.hidden ? null : { move: !this.hints.querySelector('[data-k=move]').classList.contains('done'), use: !this.hints.querySelector('[data-k=use]').classList.contains('done'), pad: this.hints.classList.contains('pad') }; } // (the tests)
  get on() { return !this.root.hidden; }
  show(profile) { this.p = profile; this.root.hidden = false; this.tip.hidden = true; this.fill(); }
  // the upgrades up (at the repair table) or put away
  get upgradesOn() { return this.on && !this.ups.hidden; }
  upgrades(on) { if (this.ups.hidden === !on) return; this.ups.hidden = !on; this.tip.hidden = true; if (on) this.fill(); }
  hide() { this.root.hidden = true; this.tip.hidden = true; cancelAnimationFrame(this.anim); }
  // a tile under the cursor: its box beside the column, level with it
  hover(tile, name, text, foot) {
    tile.addEventListener('pointerenter', () => {
      this.h.onHover?.();
      this.tip.innerHTML = `<div class="nm">${name}</div><div class="tx">${text}</div><div class="ft">${foot()}</div>`;
      this.tip.hidden = false;
      const r = tile.getBoundingClientRect(), s = this.ups.getBoundingClientRect(), g = this.root.getBoundingClientRect();
      // (under the box, below its card)
      this.tip.style.left = Math.round(r.left - g.left) + 'px';
      this.tip.style.top = Math.round(s.bottom - g.top + 2) + 'px';
    });
    tile.addEventListener('pointerleave', () => { this.tip.hidden = true; });
  }
  // the plate: his name, level, XP bar and skill points (each a yellow shard: .sp-ic) - from `v` (the
  // profile, or the numbers the XP show is passing through)
  plateOf(v) {
    const need = levelNeed(CONFIG, v.level), xp = Math.floor(v.xp);
    this.shown = { level: v.level, xp: v.xp, need, points: v.points }; // (what the plate in the picture draws: src/world/plateView.js)
    // (the wacky yellow, 2026-12-03: the level on a yellow square over the name's black strip; the XP a black strip
    // filling with yellow, its words written twice - white on the black, black on the yellow; the points' number on
    // a yellow square at the end of their strip)
    const words = `${xp} / ${need} XP`;
    this.plate.innerHTML = `<div class="who"><div class="lv"><span>LEVEL</span> <b>${v.level}</b></div><div class="nm">ROBLIN</div></div>`
      + `<div class="xp"><span>${words}</span><i style="width:${Math.min(100, (v.xp / need) * 100).toFixed(1)}%"><span aria-hidden="true">${words}</span></i></div>`
      + `<div class="pts${v.points ? ' on' : ''}"><span class="wd"><i class="sp-ic"></i>SKILL POINTS</span> <b>${v.points}</b></div>`;
  }
  // XP gained: the XP bar fills from where it was (from: { level, xp, points }) to the profile's now, a
  // level at a time - the rising sound with each fill, the level-up's flash and sound at each level, its
  // skill point added with a flash. h.onRise() / h.onLevel() play the sounds. Times: CONFIG.look.hub.gain.
  celebrate(from) {
    const p = this.p, T = CONFIG.look.hub.gain, cur = { ...from };
    if (!from || (from.level === p.level && from.xp === p.xp)) return;
    cancelAnimationFrame(this.anim);
    const steps = [];
    for (let lv = from.level; lv < p.level; lv++) steps.push({ to: levelNeed(CONFIG, lv), up: true });
    steps.push({ to: p.xp, up: false });
    let i = 0, t0 = null, start = cur.xp;
    this.plateOf(cur);
    const tick = (ms) => {
      const now = ms / 1000;
      if (t0 == null) { t0 = now + T.delay; }
      if (now < t0) { this.anim = requestAnimationFrame(tick); return; }
      const st = steps[i];
      if (!st) { this.fill(); return; }
      if (st.started == null) { this.plate.classList.remove('flash'); st.started = now; if (st.to > start) this.h.onRise?.(); }
      const k = Math.min(1, (now - st.started) / T.fill);
      // (the bar rises in poses, like everything in the game: shown as it was at its last twelfth of a second)
      const kp = k >= 1 ? 1 : Math.floor((now - st.started) * T.fps + 1e-4) / T.fps / T.fill;
      cur.xp = start + (st.to - start) * (1 - Math.pow(1 - kp, 2));
      this.plateOf(cur);
      if (k >= 1) {
        if (st.up) {
          cur.level++; cur.points += CONFIG.progress.xp.points; cur.xp = 0; start = 0;
          this.plateOf(cur);
          this.h.onLevel?.();
          for (const q of ['.lv', '.pts', '.xp']) { const e = this.plate.querySelector(q); e?.classList.add('up'); }
          this.plate.classList.remove('flash'); void this.plate.offsetWidth; this.plate.classList.add('flash');
          t0 = now + T.pause;
        } else start = cur.xp;
        i++;
      }
      this.anim = requestAnimationFrame(tick);
    };
    this.anim = requestAnimationFrame(tick);
  }
  // the whole column from the profile
  fill() {
    const p = this.p;
    this.plateOf(p);
    const U = this.ups;
    U.replaceChildren(el('h3', '', 'UPGRADES'));
    const grid = el('div', 'skills');
    for (const [sid, S] of Object.entries(CONFIG.progress.skills)) {
      const why = skillProblem(CONFIG, p, sid), b = el('button', 'skill' + (why === 'owned' ? ' owned' : why ? ' off' : ' can'));
      b.type = 'button'; b.id = 'skill-' + sid;
      // (its picture: an empty frame until the designer paints the upgrades' icons)
      // (the card: a sheet of cut paper - .pp - with the picture and what it gives; its price on a tab at its corner, or OWNED
      // slapped across it. Its name is in the box under the cards: at this size it cannot be read on the card)
      b.append(el('span', 'pp', `<i class="pic"></i><span class="tag">${skillTag(S)}</span>`), why === 'owned' ? el('span', 'own', 'OWNED') : el('span', 'cost', '<i></i>'.repeat(S.cost)));
      const needs = (S.needs || []).map((n) => CONFIG.progress.skills[n].name).join(', ');
      this.hover(b, S.name.toUpperCase(), S.text + (needs ? ` <i>Needs: ${needs}.</i>` : ''), () => (skillProblem(CONFIG, this.p, sid) === 'owned' ? '<b class="ok">OWNED</b>' : `<b>${S.cost} SKILL ${S.cost > 1 ? 'POINTS' : 'POINT'}</b>`));
      b.addEventListener('click', (e) => { e.currentTarget.blur(); if (skillProblem(CONFIG, this.p, sid)) { this.h.onDeny?.(); return; } if (this.h.onBuySkill(sid)) { this.fill(); this.flash('skill-' + sid); } });
      grid.append(b);
    }
    const back = this.btn('Q', 'ups-back', () => this.h.onUpgradesBack?.(), 'hubUpgradesBack');
    back.addEventListener('pointerenter', () => this.h.onHover?.());
    U.append(grid, el('p', 'note', 'One skill point a level. Kept for good.'), back);
  }
  // a bought upgrade flashes
  flash(id) { this.flashed = { id, at: performance.now() }; const e = document.getElementById(id); if (!e) return; e.classList.remove('flash'); void e.offsetWidth; e.classList.add('flash'); }
}
