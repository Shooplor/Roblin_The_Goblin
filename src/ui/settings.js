// The settings and the pause menu (from Gaia's Stand's src/ui/ui.js, without that game's rows: unit
// replies, scroll speed, potato mode). DOM only: the boxes are in index.html; main.js is told what changed.
//
//   the pause menu: Resume, Settings, Quit to menu, Return to hub (asks first: a second click does it)
//   the settings: music and sound volume (sliders in blocks), full screen (OFF | ON), Back - opened from
//     the pause menu or from the splash, and Back returns to where it was opened from
// What is set is kept in the browser's storage.
import { CONFIG } from '../config.js';

const $ = (id) => document.getElementById(id);
const SETTINGS_KEY = CONFIG.title.toLowerCase().replace(/[^a-z0-9]+/g, '') + '.settings.v1';

export function loadSettings() {
  const defaults = { sfxVolume: CONFIG.audio.masterVolume, musicVolume: CONFIG.audio.masterVolume, fullscreen: true };
  try { return { ...defaults, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}') }; } catch { return defaults; }
}
export function saveSettings(s) {
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(s)); } catch { /* storage unavailable */ }
}

export class Menus {
  // h: { onResume(), onQuit(), onAbandonRun(), onSettings(s), onFullscreen(on), onClick() (a click's sound) }
  constructor(settings, h) {
    this.settings = settings;
    this.h = h;
    this.wire();
  }
  unsureAbandon() { const b = $('btnAbandonRun'); clearTimeout(this.abandonT); b.classList.remove('sure'); b.textContent = 'Return to hub'; }
  wire() {
    // (a clicked button lets go of the focus: Space or Enter must not click it again)
    const click = (id, fn) => $(id).addEventListener('click', (e) => { this.h.onClick?.(); e.currentTarget.blur(); fn(e); });
    click('btnResume', () => this.h.onResume());
    click('btnQuit', () => this.h.onQuit());
    // Return to hub: the run given up. The first click asks (the button turns red), a second within
    // CONFIG.ui.abandonSure s does it
    click('btnAbandonRun', () => {
      const b = $('btnAbandonRun');
      if (!b.classList.contains('sure')) { b.classList.add('sure'); b.textContent = 'Abandon run?'; clearTimeout(this.abandonT); this.abandonT = setTimeout(() => this.unsureAbandon(), CONFIG.ui.abandonSure * 1000); return; }
      this.unsureAbandon(); this.h.onAbandonRun();
    });
    click('btnSettings', () => { $('pauseMain').hidden = true; $('settingsPanel').hidden = false; });
    click('btnSettingsBack', () => {
      $('settingsPanel').hidden = true;
      if (this.settingsFrom === 'ship') { this.settingsFrom = null; $('pause').hidden = true; this.h.onShipSettingsBack?.(); return; }
      if (this.settingsFrom === 'start') { this.settingsFrom = null; $('pause').hidden = true; $('start').hidden = false; return; }
      $('pauseMain').hidden = false;
    });
    const s = this.settings;
    const bind = (id, outId, key, fmt) => {
      const input = $(id), out = $(outId);
      // (the slider's well is filled up to its value: --v, a share of its length)
      const fill = () => input.style.setProperty('--v', `${((input.value - input.min) / (input.max - input.min)) * 100}%`);
      input.value = s[key];
      out.textContent = fmt(s[key]);
      fill();
      input.addEventListener('input', () => { s[key] = parseFloat(input.value); out.textContent = fmt(s[key]); fill(); saveSettings(s); this.h.onSettings(s); });
    };
    bind('setMusic', 'outMusic', 'musicVolume', (v) => `${Math.round(v * 100)}%`);
    bind('setSfx', 'outSfx', 'sfxVolume', (v) => `${Math.round(v * 100)}%`);
    // full screen: the box shows whether it is now, and sets it; the choice is kept (on: the game goes full
    // screen at the first click, next time too)
    const full = $('setFull');
    full.addEventListener('change', () => { s.fullscreen = full.checked; saveSettings(s); this.h.onFullscreen(full.checked); });
  }
  // whether the page is full screen now (the box follows it); denied: the browser would not let it
  fullscreenState(on, denied = false) { $('setFull').checked = on; $('fullNote').textContent = denied ? '(not allowed on this page)' : ''; }
  // is the settings' box up?
  get settingsOpen() { return !$('pause').hidden && !$('settingsPanel').hidden; }
  // the settings over the splash (its Settings button); Back returns to it
  settingsFromStart() { this.settingsFrom = 'start'; $('start').hidden = true; $('pause').hidden = false; $('pauseMain').hidden = true; $('settingsPanel').hidden = false; }
  // the settings at their place in the ship (E at the engine): the box alone; Back (h.onShipSettingsBack) or
  // closeShipSettings() puts it away
  settingsFromShip() { this.settingsFrom = 'ship'; $('pause').hidden = false; $('pauseMain').hidden = true; $('settingsPanel').hidden = false; }
  closeShipSettings() { if (this.settingsFrom !== 'ship') return; this.settingsFrom = null; $('pause').hidden = true; $('settingsPanel').hidden = true; }
  // fromShip: paused in the ship - there is no run to give up, so no "Return to hub"
  showPause(show, fromShip = false) {
    this.settingsFrom = null;
    this.unsureAbandon();
    $('btnAbandonRun').hidden = fromShip;
    $('pause').hidden = !show;
    $('pauseMain').hidden = false;
    $('settingsPanel').hidden = true;
  }
}
