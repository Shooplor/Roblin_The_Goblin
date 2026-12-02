// The mouse's own back button (the designer, 2026-11-27: "many people have a dedicated back button on their
// mouse ... take you one screen backwards"). Button 3 of a pointer event. It never reaches the browser (its
// own "back" would leave the game's page), and it does what the screen's own way back does:
//   - a popup, a slot's menu or the Third Book up: Esc (each of them answers Esc already)
//   - a screen with a BACK button (the slots, the factions, the modes, the settings, the HUB...): that button,
//     the last one shown in the page (the one on top)
//   - else (the battle, the pause menu): Esc - a placing or a menu put away, else the game paused / resumed
// Generic on purpose: a screen that gets a BACK button later works with it as it is.
const BACK = 3;

const shown = (e) => {
  if (!e.isConnected || e.disabled || e.getClientRects().length === 0) return false;
  for (let p = e; p; p = p.parentElement) { const s = getComputedStyle(p); if (s.display === 'none' || s.visibility === 'hidden' || p.hidden) return false; }
  return true;
};
const esc = () => {
  for (const type of ['keydown', 'keyup']) document.dispatchEvent(new KeyboardEvent(type, { code: 'Escape', key: 'Escape', bubbles: true, cancelable: true }));
};
// one screen back, now
export function goBack() {
  const popup = document.querySelector('.sp-pop:not([hidden]), .sp-ctx');
  if (document.body.classList.contains('bookOpen') || (popup && shown(popup))) { esc(); return 'esc'; }
  const backs = [...document.querySelectorAll('button')].filter((b) => b.textContent.trim().toUpperCase() === 'BACK' && shown(b));
  const b = backs.at(-1);
  if (b) { b.click(); return b.id || 'back'; }
  esc();
  return 'esc';
}
// listen for it (once, at boot)
export function installBackButton() {
  const stop = (e) => { if (e.button === BACK) { e.preventDefault(); e.stopPropagation(); } };
  window.addEventListener('pointerdown', (e) => { if (e.button === BACK) { stop(e); goBack(); } }, true);
  for (const type of ['pointerup', 'mousedown', 'mouseup', 'auxclick']) window.addEventListener(type, stop, true);
}
