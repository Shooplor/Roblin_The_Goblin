// The splash and the save slots: the make of Gaia's Stand's (src/ui/splash.js there, the designer's
// design of 2026-11-24), brought over 2026-12-02 as the base the designer restyles. DOM only; main.js
// gives it the saved games and does what is picked. All sizes at a 2000 x 1125 screen, scaled with the
// screen (--u).
//
//   the main menu: ENTER SHIP, alone (the designer, 2026-12-03; before: Survive / Continue, New survival, Settings, Leave)
//   (NOT REACHED now - no save slots for the time being, the game saves by itself:)
//   the slot panel: "CHOOSE MEMORY SLOT" (a new one: an empty slot reads START HERE under the cursor, a
//     taken one asks to be overwritten) or "CHOOSE SURVIVAL" (continue: the newest LAST PLAYED, the empty
//     ones dimmed); its cards: a picture, SLOT N, the skulls, the level, the date; a right click on a
//     saved one: Delete slot
//   the modes, from the hub's New Battle: two windows side by side, Story and Endless (locked until the
//     Story is won), the name hidden while they show
//   the popups (Leave, Overwrite, Delete): they roll down while what is behind them darkens and breaks
//     into blocks, and back; the safe button is the default (Esc, Enter)
// Left in Gaia's Stand, being that game's own: the title's lettering and its glitch, the factions'
// screen, the modes' paintings and the 3D padlock's show when Endless opens, the worn look of the boxes.
import { CONFIG } from '../config.js';
import { TitleSignal, line } from './titleSignal.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
export const SKULL = ['..####..', '.######.', '########', '#..##..#', '#..##..#', '###..###', '.######.', '.#.##.#.'];
const SK = { amber: ['#f0a832', '#ffd58a'], dim: ['#5d5850', '#77716a'] };

// a skull as a canvas, px per its pixel: bone, dark holes in it, a dark edge all round
export function skull(col, px) {
  const g = SKULL, h = g.length, w = g[0].length, c = document.createElement('canvas');
  c.width = (w + 2) * px; c.height = (h + 2) * px;
  const x = c.getContext('2d'), on = (i, j) => g[j]?.[i] === '#';
  const inside = (i, j) => { if (on(i, j)) return false; let l = false, r = false; for (let k = 0; k < i; k++) l ||= on(k, j); for (let k = i + 1; k < w; k++) r ||= on(k, j); return l && r && j > 0; };
  x.fillStyle = 'rgba(0,0,0,0.85)';
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (on(i, j) || inside(i, j)) for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1], [0, 0], [1, 1]]) x.fillRect((i + 1 + a) * px, (j + 1 + b) * px, px, px);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    if (on(i, j)) { x.fillStyle = SK[col][0]; x.fillRect((i + 1) * px, (j + 1) * px, px, px); } else if (inside(i, j)) { x.fillStyle = '#141210'; x.fillRect((i + 1) * px, (j + 1) * px, px, px); }
  }
  x.fillStyle = SK[col][1];
  for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) if (on(i, j)) { x.fillRect((i + 1) * px, (j + 1) * px, px, px); break; }
  return c;
}
// the padlock over a locked mode's picture, px per its pixel: a steel shackle, an amber body, a dark
// keyhole, a dark edge all round (the skulls' make)
const LOCK = ['...######...', '..##....##..', '.##......##.', '.##......##.', '.##......##.', 'BBBBBBBBBBBB', 'BBBBBBBBBBBB', 'BBBBBkkBBBBB', 'BBBBkkkkBBBB', 'BBBBBkkBBBBB', 'BBBBBkkBBBBB', 'BBBBBBBBBBBB', 'BBBBBBBBBBBB'];
function lockIcon(px) {
  const w = LOCK[0].length, h = LOCK.length, c = document.createElement('canvas');
  c.width = (w + 2) * px; c.height = (h + 2) * px; c.className = 'lock';
  const x = c.getContext('2d'), on = (i, j) => LOCK[j]?.[i] && LOCK[j][i] !== '.';
  x.fillStyle = 'rgba(0,0,0,0.9)';
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (on(i, j)) for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1]]) x.fillRect((i + 1 + a) * px, (j + 1 + b) * px, px, px);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const ch = LOCK[j][i];
    if (ch === '.') continue;
    x.fillStyle = ch === '#' ? (i < w / 2 ? '#c8c4b8' : '#8a867c') : ch === 'k' ? '#141210' : j === 5 ? '#ffd58a' : i === 0 || j === h - 1 ? '#a8701e' : '#f0a832';
    x.fillRect((i + 1) * px, (j + 1) * px, px, px);
  }
  return c;
}
// THE SPLASH BUTTON'S OLD SCREEN (the designer, 2026-12-03: "apply the crt, the chromatic abberation"): the HTML is
// not under the look's own lines and colours (they are in the 3D picture), so its row gets an SVG filter of its own -
// red to the left and blue to the right of what is drawn, then a dark line every so many pixels. Made once; its
// sizes follow the window (CONFIG.splash.button).
let crt = null;
function crtFilter(host) {
  const B = CONFIG.splash.button;
  if (!crt) {
    const ns = 'http://www.w3.org/2000/svg';
    crt = document.createElementNS(ns, 'svg');
    crt.setAttribute('aria-hidden', 'true');
    crt.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
    // (each channel apart, red and blue moved, laid back together by 'screen'; then multiplied by a tiled stripe)
    crt.innerHTML = `<filter id="ebCrt" x="-25%" y="-70%" width="150%" height="240%" color-interpolation-filters="sRGB">
      <feColorMatrix in="SourceGraphic" type="matrix" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="r"/>
      <feOffset in="r" result="rs" class="ebR"/>
      <feColorMatrix in="SourceGraphic" type="matrix" values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" result="g"/>
      <feColorMatrix in="SourceGraphic" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" result="b"/>
      <feOffset in="b" result="bs" class="ebB"/>
      <feBlend in="rs" in2="g" mode="screen" result="rg"/>
      <feBlend in="rg" in2="bs" mode="screen" result="rgb"/>
      <feFlood flood-color="#fff" x="0" y="0" width="4" class="ebLt" result="lt"/>
      <feFlood x="0" width="4" class="ebDk" result="dk"/>
      <feMerge x="0" y="0" width="4" class="ebTile" result="tile"><feMergeNode in="lt"/><feMergeNode in="dk"/></feMerge>
      <feTile in="tile" result="lines"/>
      <feComposite in="rgb" in2="lines" operator="arithmetic" k1="1"/>
    </filter>`;
    document.body.append(crt);
    const fit = () => {
      const h = window.innerHeight, u = Math.min(window.innerWidth / 2000, h / 1125);
      const every = Math.max(2, Math.round(h / B.lines.per)), dark = Math.max(1, Math.round(every * B.lines.thick));
      const g = Math.round(255 * (1 - B.lines.dark));
      for (const e of crt.querySelectorAll('.ebLt, .ebTile')) e.setAttribute('height', every);
      const dk = crt.querySelector('.ebDk');
      dk.setAttribute('y', every - dark); dk.setAttribute('height', dark); dk.setAttribute('flood-color', `rgb(${g},${g},${g})`);
      const d = Math.max(1, Math.round(B.split * u));
      crt.querySelector('.ebR').setAttribute('dx', -d);
      crt.querySelector('.ebB').setAttribute('dx', d);
    };
    fit();
    window.addEventListener('resize', fit);
  }
  host.classList.add('crt');
}
// the modes' windows: the mode, its header, skulls lit, what is in it, its button's id
// (STAND-IN words, the programmer's, from docs/concept.md: the designer writes them)
const MODES = [
  ['story', 'STORY MODE', 1, '<p>Roblin stands alone on the red planet. They come from every side, wave after wave.</p><p>Survive <b>10 waves</b> to beat the Story and unlock Endless.</p>', 'btnStart'],
  ['endless', 'ENDLESS MODE', 3, '<p>No last wave. They keep coming, and there are more of them each time.</p><p>Survive as many waves as you can.</p>', 'btnEndless'],
];
const skulls = (lit) => { const d = el('div', 'sk'); for (let k = 0; k < 3; k++) d.append(skull(k < lit ? 'amber' : 'dim', 3)); return d; };
const pad = (n) => String(n).padStart(2, '0');
export function dateText(ms) {
  const d = new Date(ms), h = d.getHours(), h12 = h % 12 || 12;
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${h12}:${pad(d.getMinutes())} ${h < 12 ? 'AM' : 'PM'}`;
}

// a slot's card: kind 'new' (an empty one can be picked: START HERE), 'load' (empty: dimmed, dead),
// 'save' (shown in a popup); last: the LAST PLAYED tag. sv: the slot's profile (src/game/progress.js)
export function card(i, sv, kind, last = false) {
  const c = el('button', 'card');
  c.type = 'button';
  c.dataset.slot = i;
  if (sv) {
    c.classList.add('full');
    // (its picture always under a dark veil: .card.full in styles.css - a bright picture made the letters hard to read)
    if (sv.thumb) c.style.setProperty('--thumb', `url(${sv.thumb})`);
    c.append(el('span', 't', `SLOT ${i + 1}`), skulls(sv.storyWon ? 3 : 1), el('span', 'l l1', `<b>Roblin</b> - <b class="lvl">Level ${sv.level}</b>`), el('span', 'l l2', dateText(sv.at)));
    if (last) c.append(el('span', 'tag', 'LAST PLAYED'));
  } else {
    c.classList.add('empty', kind === 'load' ? 'off' : 'open');
    c.append(el('span', 'e', 'EMPTY'));
    if (kind === 'load') c.disabled = true;
    if (kind === 'new') { c.addEventListener('pointerenter', () => { c.querySelector('.e').textContent = 'START HERE'; }); c.addEventListener('pointerleave', () => { c.querySelector('.e').textContent = 'EMPTY'; }); }
  }
  return c;
}

// the popups' timing: open / close s, the blocks behind at most (px at 2000 x 1125)
const POP = { open: 0.2, close: 0.15, block: 14 };

export class Splash {
  // h: { saves() -> [profile | null] per slot, onNew(slot) (a new game in it), onLoad(slot), onMode(mode) (the
  //      hub's New Battle, a mode picked), onModeBack(), onSettings(), onAbandon() (Leave), onDelete(slot),
  //      endlessOpen(), onUnlock(), onClick() / onHover() / onDeny() (sounds), mosaic(px) (the world behind a
  //      popup, in blocks) }
  constructor(h) {
    this.h = h;
    this.root = $('start');
    this.popupOpen = false;
    this.build();
  }
  build() {
    const R = this.root;
    R.replaceChildren();
    R.className = 'modal splash2';
    this.main = el('div', 'sp-main');
    // the title: the game's working name in the menus' heavy face (a STAND-IN: the designer's lettering goes here)
    this.title = el('h1', 'sp-title');
    this.title.id = 'startTitle';
    // two lines (the designer, 2026-12-03): the first word huge, the rest smaller under it
    const [big, ...rest] = CONFIG.title.toUpperCase().split(' ');
    // (and it comes in over a bad line - written through static, a glitch now and then: src/ui/titleSignal.js)
    const lines = [line('sp-title-big', big), line('sp-title-sub', rest.join(' '))];
    this.title.append(lines[0], ' ', lines[1]);
    this.signal = new TitleSignal(this.title, lines, CONFIG.splash.title, () => !this.root.hidden && !this.title.hidden && this.what === 'menu' && this.main.style.opacity !== '0');
    this.menu = el('div', 'sp-menu');
    this.foot = el('p', 'sp-foot');
    this.foot.id = 'startVersion';
    this.main.append(this.title, this.menu, this.foot);
    this.panel = el('div', 'sp-panel');
    this.panel.hidden = true;
    this.quitNote = el('div', 'sp-panel sp-quit', '<h2>LEAVE</h2><p>Close this tab to leave.</p>');
    const qb = el('button', 'sp-back', 'BACK'); qb.type = 'button'; qb.id = 'btnQuitBack';
    qb.addEventListener('click', () => { this.h.onClick?.(); this.show('menu'); });
    this.quitNote.append(qb);
    this.quitNote.hidden = true;
    // (the popup sits outside what pixelates, with its veil)
    this.veil = el('div', 'sp-veil');
    this.pop = el('div', 'sp-pop');
    this.veil.hidden = this.pop.hidden = true;
    R.append(this.main, this.panel, this.quitNote);
    $('game').append(this.veil, this.pop);
    // (the pixelating filter for the page behind a popup: an SVG filter, its block size set per step)
    if (!$('pxlSvg')) document.body.insertAdjacentHTML('beforeend', '<svg id="pxlSvg" width="0" height="0" style="position:absolute"><filter id="pxl" x="0" y="0" width="100%" height="100%"><feFlood id="pxlF" x="2" y="2" height="1" width="1"/><feComposite id="pxlC" width="5" height="5"/><feTile result="a"/><feComposite in="SourceGraphic" in2="a" operator="in"/><feMorphology id="pxlM" operator="dilate" radius="2.5"/></filter></svg>');
    document.addEventListener('keydown', (e) => {
      // (TEMPORARY, for testing: on the modes' screen, this key locks or unlocks Endless at once)
      if (e.code === CONFIG.splash.unlockKey && !this.popupOpen && !this.root.hidden && !this.panel.hidden && this.panel.classList.contains('modes')) { this.h.onUnlock?.(); this.fillMode(); return; }
      if (this.ctx && e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); this.closeSlotMenu(); return; }
      if (!this.popupOpen) return;
      if (e.code === 'Escape' || e.code === 'Enter' || e.code === 'NumpadEnter') { e.preventDefault(); e.stopPropagation(); this.safe?.(); }
    }, true);
    // (everything that can be worked ticks under the cursor)
    R.addEventListener('pointerover', (e) => { const b = e.target.closest?.('button'); if (b && b !== this.over && !b.disabled) this.h.onHover?.(); this.over = b; });
    this.show('menu');
  }
  // k: how much of the name and the button is left (1 all .. 0 gone: ENTER SHIP was pressed and the camera flies)
  fade(k) { this.main.style.opacity = k >= 1 ? '' : String(k); this.main.style.pointerEvents = k >= 1 ? '' : 'none'; }
  version(v) { this.foot.textContent = `PrintN'Play Games, 2026 V. ${v}`; }
  btn(label, cls, fn, id) {
    const b = el('button', 'sp-btn ' + (cls || ''), label);
    b.type = 'button';
    if (id) b.id = id;
    b.addEventListener('click', (e) => { this.h.onClick?.(); e.currentTarget.blur(); fn(); });
    return b;
  }
  // which screen is up: 'menu', 'slots', 'mode', 'quit'
  // what is shown: 'menu', 'slots' (kind 'new' or 'load'), 'mode' (from the hub: New Battle), 'quit'
  show(what, kind) {
    this.closeSlotMenu();
    this.what = what;
    this.main.hidden = false;
    this.panel.hidden = what === 'menu' || what === 'quit';
    this.panel.classList.remove('modes', 'slotwin');
    if (what === 'slots' && this.slotNav) this.slotNav.i = 0; // (the first card in focus: a controller starts there)
    this.title.hidden = what === 'mode'; // (the windows take its place)
    this.quitNote.hidden = what !== 'quit';
    this.menu.hidden = what !== 'menu';
    if (what === 'menu') { this.fillMenu(); this.signal?.write(); } // (the name is written in again each time the splash comes up)
    if (what === 'slots') this.fillSlots();
    if (what === 'mode') this.fillMode();
  }
  fillMenu() {
    // ONE button (the designer, 2026-12-03): the ship is far off, under her "only one button that says enter
    // ship". No Leave; no save slots for now (the game saves by itself in the ship); the settings get a place
    // inside the ship (for now: Esc there). The slots' and popups' code below stays, unused, for when they come back.
    // In the wacky yellow (the designer, 2026-12-03: "made in our ui style"; then: "This is not an E prompt, it is a
    // button, the whole shape should be wacky and yellow saying enter ship and it should not be activated on E but
    // with a click"): one crooked sheet of yellow cut paper with ENTER SHIP in black, a black sheet behind it - under
    // an old screen's lines and colours apart (crtFilter), rocking a little in poses, growing in poses under the
    // cursor (.sp-btn.eb). A click enters (and the controller's X); E does not.
    const b = this.btn('<span class="eb-in"><span class="eb-s">ENTER SHIP</span></span>', 'eb', () => this.h.onEnter(), 'btnEnter');
    b.setAttribute('aria-label', 'Enter ship');
    this.menu.replaceChildren(b);
    crtFilter(this.menu);
  }
  continue() {
    const saves = this.h.saves(), have = saves.map((s, i) => (s ? i : -1)).filter((i) => i >= 0);
    if (have.length === 1) this.h.onLoad(have[0]); else this.show('slots');
  }
  // THE SLOTS' WINDOW (the designer, 2026-12-03: "Return the save slots ... right before the camera zooms in to the ship
  // you choose the slot there, make a simple horizontal wacky rectangular window with three slot cards there and the
  // ability to choose a slot, to delete an existing slot with right click"): after ENTER SHIP, three cards in a row;
  // a click (E, the controller's X) picks one - empty: a new game in it, saved: that game - and the camera flies in
  // (h.onSlot); a RIGHT CLICK on a saved one asks (it turns red: DELETE?), a second right click deletes it; leaving it
  // or anything else keeps it; the red Q (Q, the circle) goes back to ENTER SHIP. Painted under the look by
  // src/ui/menuLayer.js: this HTML is unseen and only takes the mouse.
  fillSlots() {
    const saves = this.h.saves(), newest = saves.reduce((b, s, i) => (s && (b < 0 || s.at > saves[b].at) ? i : b), -1);
    const P = this.panel;
    P.classList.add('slotwin');
    P.replaceChildren(el('h2', '', 'CHOOSE SLOT'));
    const list = el('div', 'slots');
    saves.forEach((sv, i) => {
      const c = el('button', 'slot', sv ? `SLOT ${i + 1} - LEVEL ${sv.level}` : `SLOT ${i + 1} - EMPTY`);
      c.type = 'button'; c.id = 'slot' + i; c.dataset.slot = i;
      if (sv) { c.classList.add('full'); c.dataset.level = sv.level; c.dataset.date = dateText(sv.at); if (sv.thumb) c.dataset.thumb = sv.thumb; if (i === newest) c.classList.add('last'); }
      c.addEventListener('pointerenter', () => { if (this.slotNav) this.slotNav.i = i; });
      c.addEventListener('pointerleave', () => this.undoom());
      c.addEventListener('click', () => {
        if (c.classList.contains('doom')) { this.undoom(); this.h.onClick?.(); return; } // (asked to delete: a click keeps it)
        this.h.onClick?.(); this.h.onSlot?.(i);
      });
      c.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        if (!sv) { this.h.onDeny?.(); return; }
        if (c.classList.contains('doom')) { this.h.onDelete(i); this.fillSlots(); return; }
        this.undoom(); c.classList.add('doom'); this.h.onDeny?.();
      });
      list.append(c);
    });
    const q = el('button', 'slotq', 'Q'); q.type = 'button'; q.id = 'slotBack';
    q.addEventListener('pointerenter', () => { this.qHot = true; }); q.addEventListener('pointerleave', () => { this.qHot = false; });
    q.addEventListener('click', () => { this.h.onClick?.(); this.qHot = false; this.show('menu'); });
    P.append(list, q);
  }
  undoom() { this.panel.querySelectorAll('.slot.doom').forEach((c) => c.classList.remove('doom')); }
  // a slot picked: the window and the button go (the camera flies; the name fades with it)
  away() { this.panel.hidden = true; this.menu.hidden = true; }
  fillSlotsOld(kind) {
    const saves = this.h.saves(), newest = saves.reduce((b, s, i) => (s && (b < 0 || s.at > saves[b].at) ? i : b), -1);
    const P = this.panel;
    P.replaceChildren(el('h2', '', kind === 'new' ? 'CHOOSE MEMORY SLOT' : 'CHOOSE SURVIVAL'));
    const list = el('div', 'cards');
    saves.forEach((sv, i) => {
      const c = card(i, sv, kind, kind === 'load' && i === newest);
      c.addEventListener('click', () => {
        this.h.onClick?.();
        if (kind === 'load') { if (sv) this.h.onLoad(i); return; }
        if (sv) this.overwrite(i, sv, () => this.h.onNew(i)); else this.h.onNew(i);
      });
      // (a right click on a saved one: its menu - Delete slot)
      if (sv) c.addEventListener('contextmenu', (e) => { e.preventDefault(); this.h.onClick?.(); this.slotMenu(e.clientX, e.clientY, i, sv, kind); });
      list.append(c);
    });
    const back = el('button', 'sp-back', 'BACK'); back.type = 'button'; back.id = 'slotBack';
    back.addEventListener('click', () => { this.h.onClick?.(); this.show('menu'); });
    P.append(list, back);
  }
  // the two modes as two windows side by side, the easier on the left: a header, a picture (an empty
  // frame until the designer paints them), big skulls cutting into its foot, what the mode holds; the
  // whole window is the button and grows under the cursor
  fillMode() {
    const P = this.panel;
    P.classList.add('modes');
    P.replaceChildren();
    const list = el('div', 'mwins');
    for (const [mode, name, lit, text, id] of MODES) {
      const b = el('button', 'mwin');
      b.type = 'button'; b.id = id; b.dataset.mode = mode;
      // Endless is locked until the Story has been won: a big lock where its picture is, the window
      // dimmed and deaf to the cursor, its text saying how to open it
      const locked = mode === 'endless' && !this.h.endlessOpen?.();
      const pic = el('div', 'pic'), sk = el('div', 'sk');
      if (locked) pic.append(lockIcon(10));
      for (let k = 0; k < 3; k++) sk.append(skull(k < lit && !locked ? 'amber' : 'dim', 8));
      b.append(el('span', 'hd', name), pic, sk, el('div', 'tx', locked ? '<p class="lk">Unlocks once you beat Story mode.</p>' : text));
      if (locked) { b.classList.add('locked'); b.setAttribute('aria-disabled', 'true'); }
      b.addEventListener('click', () => {
        if (b.classList.contains('locked')) { this.h.onDeny?.(); return; }
        this.h.onClick?.(); this.h.onMode(mode);
      });
      list.append(b);
    }
    const back = el('button', 'sp-back', 'BACK'); back.type = 'button'; back.id = 'modeBack';
    back.addEventListener('click', () => { this.h.onClick?.(); this.h.onModeBack?.(); }); // (back to the hub)
    P.append(el('h2', 'mhd', 'CHOOSE MODE'), list, back);
  }
  quit() {
    this.popup({ title: 'REALLY WANT<br>TO LEAVE?', note: 'Your progress is saved.', bad: 'LEAVE', good: 'STAY', onBad: () => this.h.onAbandon() });
  }
  // A saved slot's menu at (x, y) page px (a right click on its card): Delete slot - then the popup asking
  // whether to (its card in it); deleted, the slots shown again (none left to continue: the main menu).
  // A click anywhere else, Esc, or a right click elsewhere puts the menu away.
  slotMenu(x, y, i, sv, kind) {
    this.closeSlotMenu();
    const m = el('div', 'sp-ctx'), b = el('button', 'sp-ctx-btn', 'DELETE SLOT');
    b.type = 'button'; b.id = 'slotDelete';
    m.append(b);
    m.style.left = x + 'px'; m.style.top = y + 'px';
    $('game').append(m);
    this.ctx = m;
    b.addEventListener('pointerenter', () => this.h.onHover?.());
    b.addEventListener('click', (e) => {
      e.stopPropagation(); this.h.onClick?.(); this.closeSlotMenu();
      const c = card(i, sv, 'save'); c.disabled = true;
      this.popup({ title: `DELETE SLOT ${i + 1}?`, card: c, note: 'All the progress on this save slot will be lost.', bad: 'DELETE', good: 'BACK', onBad: () => {
        this.h.onDelete?.(i);
        if (kind === 'load' && !this.h.saves().some(Boolean)) this.show('menu'); else this.show('slots', kind);
      } });
    });
    const away = (e) => { if (!m.contains(e.target)) this.closeSlotMenu(); };
    this.ctxAway = away;
    setTimeout(() => { document.addEventListener('pointerdown', away, true); }, 0);
  }
  closeSlotMenu() { if (this.ctx) { this.ctx.remove(); this.ctx = null; document.removeEventListener('pointerdown', this.ctxAway, true); } }
  // the overwrite popup for slot i (its card in it), then go() if it is overwritten
  overwrite(i, sv, go) {
    const c = card(i, sv, 'save');
    c.disabled = true;
    this.popup({ title: `OVERWRITE SLOT ${i + 1}?`, card: c, note: 'Every level and upgrade on it will be lost.', bad: 'OVERWRITE', good: 'BACK', onBad: go });
  }
  // a popup: { title, card, note, bad (the risky button), good (the safe one: Esc, Enter), onBad }
  popup({ title, card: c, note, bad, good, onBad }) {
    const P = this.pop;
    P.replaceChildren(el('div', 'band'), el('h3', '', title));
    if (c) { const box = el('div', 'cardbox'); box.append(c); P.append(box); }
    P.append(el('p', '', note));
    const row = el('div', 'row'), b = el('button', 'pbtn bad', bad), s = el('button', 'pbtn safe', good);
    b.type = s.type = 'button'; b.id = 'popBad'; s.id = 'popSafe';
    if (c) { b.addEventListener('pointerenter', () => c.classList.add('doomed')); b.addEventListener('pointerleave', () => c.classList.remove('doomed')); }
    for (const x of [b, s]) x.addEventListener('pointerenter', () => this.h.onHover?.());
    row.append(b, s);
    P.append(row);
    const close = (then) => { this.h.onClick?.(); this.close(then); };
    // (the risky one: straight on to what it leads to, no rolling back first - as a click on an empty slot goes straight on)
    b.addEventListener('click', () => { this.h.onClick?.(); this.close(onBad, true); });
    s.addEventListener('click', () => close(null));
    this.safe = () => close(null);
    this.open();
  }
  // The popup rolls down while what is behind it darkens and breaks into blocks; it rolls back up on
  // close. Smooth, quick (POP.open / POP.close s). instant: gone at once (Overwrite).
  open() {
    this.popupOpen = true;
    this.veil.hidden = this.pop.hidden = false;
    this.animate(1, POP.open);
  }
  close(then, instant = false) {
    this.popupOpen = false;
    const gone = () => { this.veil.hidden = this.pop.hidden = true; then?.(); };
    if (instant) { cancelAnimationFrame(this.anim); this.set(0); gone(); return; }
    this.animate(0, POP.close, gone);
  }
  // from how far open it is now to `to` (0..1) in `s` s, eased; done() at the end
  animate(to, s, done) {
    cancelAnimationFrame(this.anim);
    const from = this.k ?? 0, t0 = performance.now();
    const tick = (now) => {
      const t = Math.min(1, (now - t0) / 1000 / s), e = 1 - Math.pow(1 - t, 3);
      this.set(from + (to - from) * e);
      if (t < 1) this.anim = requestAnimationFrame(tick); else done?.();
    };
    this.anim = requestAnimationFrame(tick);
  }
  // k (0..1) open: the popup's roll, the veil, the blocks behind it
  set(k) {
    this.k = k;
    const u = Math.min(innerWidth / 2000, innerHeight / 1125), block = POP.block * k * u;
    this.pop.style.clipPath = `inset(0 0 ${(1 - k) * 100}% 0)`;
    this.pop.style.transform = `translateX(-50%) translateY(${(1 - k) * -24 * u}px)`;
    this.veil.style.opacity = String(k);
    this.pixelate(block);
    this.h.mosaic?.(block > 1.5 ? block : 0);
  }
  // the page behind (the splash's name and menu, the pause menu) in blocks of b px; 0: sharp
  pixelate(b, els = [this.root, $('pause'), $('hud')]) {
    const on = b >= 1.5, B = Math.max(1, Math.round(b));
    if (on) { $('pxlF').setAttribute('x', B / 2); $('pxlF').setAttribute('y', B / 2); $('pxlC').setAttribute('width', B); $('pxlC').setAttribute('height', B); $('pxlM').setAttribute('radius', B / 2); }
    for (const e of els) if (e) e.style.filter = on ? 'url(#pxl)' : '';
  }
}
