// What Roblin says, written out (the designer, 2026-12-03: "there should be a subtitle above the character saying
// 'Mmmm...coffee.'" - the designer records the voices): one line at a time on the black strip of the ship's
// prompts, white Goblin One, rocking a little. DOM and CSS only (src/styles.css: .subt). src/main.js says the
// line, tells it where on the page it hangs (over his head, or low in the middle) and steps its clock.
export class Subtitle {
  constructor(into) {
    this.root = document.createElement('div');
    this.root.className = 'subt'; this.root.hidden = true;
    this.words = document.createElement('b');
    this.root.append(this.words);
    into.append(this.root);
    this.left = 0; this.id = null; this.x = 0; this.y = 0; this.age = 0;
  }
  get state() { return { id: this.left > 0 ? this.id : null, text: this.left > 0 ? this.words.textContent : '', x: this.x, y: this.y }; } // (the tests)
  // drawn in the picture instead (src/world/subtitleView.js): this one only keeps the words, the clock and the place
  inPicture(on) { this.root.style.visibility = on ? 'hidden' : ''; }
  // id: the line's name (its voice's name to come); secs: how long it stands
  say(id, text, secs) {
    this.id = id; this.left = secs; this.age = 0; this.words.textContent = text;
    this.root.hidden = false;
    this.root.classList.remove('in'); void this.root.offsetWidth; this.root.classList.add('in');
  }
  // where it hangs: the page's pixel its lower middle sits on
  at(x, y) { this.x = x; this.y = y; this.root.style.left = x.toFixed(1) + 'px'; this.root.style.top = y.toFixed(1) + 'px'; }
  clear() { this.left = 0; this.id = null; this.root.hidden = true; }
  update(dt) { if (this.left <= 0) return; this.left -= dt; this.age += dt; if (this.left <= 0) this.clear(); }
}
