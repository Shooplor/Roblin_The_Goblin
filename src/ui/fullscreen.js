// The game over the whole screen from the first click (the designer, 2026-12-02), and Escape kept for the
// game where the browser lets a page have it.
//
// A page may only ask for the whole screen from inside a press of the player's own (a click, a key), so
// this waits for the first one anywhere on the page - the start panel's button too. It asks ONCE: a
// player who leaves the whole screen afterwards stays out (their choice), until the page is loaded again.
//
// Escape: every browser keeps a way out of the whole screen that a page cannot take away. Chrome and Edge
// let a page ask for the key itself (navigator.keyboard.lock): a short press of Escape then goes to the
// game (its pause), and only HOLDING it for about two seconds leaves the whole screen. Firefox and Safari
// have no such thing: there one press of Escape leaves the whole screen and the game never sees it, so
// onLeave lets the game pause itself instead.
export function fullscreenOnFirstClick({ element = document.documentElement, keepEscape = true, onLeave = () => {} } = {}) {
  const state = { asked: false, on: false, escapeKept: false, refused: '' };
  const ask = element.requestFullscreen || element.webkitRequestFullscreen;
  const now = () => document.fullscreenElement || document.webkitFullscreenElement || null;
  // (as the button comes UP, not as it goes down: the page changes size on its way to the whole screen, and a
  // press that went down on the start button before it and came up after it was no click on that button -
  // the game did not start. Found by tools/smoke-fullscreen.mjs)
  const events = ['pointerup', 'click'];
  const stop = () => { for (const e of events) window.removeEventListener(e, first, true); };
  async function first() {
    if (state.asked) return;
    state.asked = true;
    stop();
    if (!ask) { state.refused = 'this browser has no whole screen for a page'; return; }
    try { await ask.call(element, { navigationUI: 'hide' }); }
    catch (err) {
      // refused: the click that follows gets one more go; a frame that forbids it stays refused
      state.refused = String(err && err.message || err);
      if (!state.again) { state.again = true; state.asked = false; window.addEventListener('click', first, { capture: true, once: true }); }
    }
  }
  for (const e of events) window.addEventListener(e, first, true);
  const changed = async () => {
    const was = state.on;
    state.on = !!now();
    if (state.on) {
      state.refused = '';
      if (keepEscape && navigator.keyboard && navigator.keyboard.lock) {
        try { await navigator.keyboard.lock(['Escape']); state.escapeKept = true; } catch { state.escapeKept = false; }
      }
    } else {
      state.escapeKept = false; // (the browser lets the key go by itself with the whole screen)
      if (was) onLeave();
    }
  };
  document.addEventListener('fullscreenchange', changed);
  document.addEventListener('webkitfullscreenchange', changed);
  return state;
}
