// THE WAVE'S BAR (the designer, 2026-12-03: "The wave counter should be a wacky progress bar which is full and then
// depletes as we kill enemies"), at the top centre of the fight, in the wacky yellow of the ship's prompts: the
// wave's number on a yellow square of cut paper, and on its black strip a bar full of yellow that loses a piece
// with every enemy killed. A new wave pops it up big and the bar fills; each kill jolts it, the lost piece white
// for a pose before it is gone; empty, the wave is over. DOM and CSS (src/styles.css: .wbar). src/main.js gives it
// the share left each frame (src/game/waves.js: waveShare); it steps in the stop-motion's poses.
//   hud: the box over the game; K: CONFIG.wave
export class WaveBar {
  constructor(hud, K) {
    this.K = K;
    const root = this.root = document.createElement('div');
    root.className = 'wbar'; root.hidden = true;
    root.innerHTML = '<div class="wbar-n"><span>WAVE</span><b></b></div><div class="wbar-s"><i class="gone"></i><i class="left"></i><em></em></div>';
    root.style.setProperty('--pop', K.pop + 's');
    hud.append(root);
    this.num = root.querySelector('b'); this.left = root.querySelector('.left'); this.gone = root.querySelector('.gone'); this.words = root.querySelector('em');
    this.n = 0; this.share = 0; this.shown = -1; this.ghost = 0; this.ghostT = 0; this.fill = -1; this.fps = 0; this.clock = 0; this.kicks = 0;
  }
  get state() { return { on: !this.root.hidden, n: this.n, share: this.shown, words: this.words.textContent, kicks: this.kicks }; } // (the tests)
  hide() { this.root.hidden = true; this.n = 0; this.shown = -1; this.words.textContent = ''; this.root.classList.remove('pop', 'done'); }
  // wave n begins: it pops up, and the bar fills from empty
  wave(n) {
    this.n = n; this.num.textContent = String(n); this.words.textContent = '';
    this.root.hidden = false; this.root.classList.remove('pop', 'done', 'hit'); void this.root.offsetWidth; this.root.classList.add('pop');
    this.fill = 0; this.share = 1; this.shown = 0; this.ghost = 0; this.paint();
  }
  // the wave is over (words: what stands on the empty strip, if anything)
  done(words = '') { this.words.textContent = words; this.root.classList.add('done'); }
  // share: how much of the wave is left (1 .. 0); dt seconds; fps: the stop-motion's poses a second (0: smooth)
  update(share, dt, fps = 0) {
    if (this.root.hidden) return;
    this.fps = fps; this.clock += dt;
    if (this.fill >= 0) { this.fill += dt / this.K.fill; if (this.fill >= 1) this.fill = -1; }
    const want = this.fill >= 0 ? Math.min(share, this.step(this.fill)) : share;
    // (a piece lost: it stands white for K.ghost s, the whole bar jolts)
    if (this.fill < 0 && want < this.shown - 1e-6) { if (this.ghostT <= 0) this.ghost = this.shown; this.ghostT = this.K.ghost; this.kick(); }
    if (this.ghostT > 0 && (this.ghostT -= dt) <= 0) this.ghost = 0;
    if (want !== this.shown) { this.shown = want; this.paint(); } else if (this.ghost === 0 && this.gone.style.width !== '0%') this.paint();
  }
  step(t) { return this.fps ? Math.floor(t * this.K.fill * this.fps + 1e-4) / (this.K.fill * this.fps) : t; }
  kick() { this.kicks++; const c = this.root.classList; c.remove('hit'); void this.root.offsetWidth; c.add('hit'); }
  paint() { this.left.style.width = (Math.max(0, this.shown) * 100).toFixed(2) + '%'; this.gone.style.width = (Math.max(0, this.ghost) * 100).toFixed(2) + '%'; }
}
