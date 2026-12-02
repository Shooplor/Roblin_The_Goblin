// Tiny scripted-sequence runner used by cinematics and animations.
// A sequence is a list of steps; each step has a duration and an update(t, k)
// callback where t is 0..1 progress. Steps can also be instant `call` steps.

export class Sequence {
  constructor(steps, { onDone } = {}) {
    this.steps = steps;
    this.index = 0;
    this.time = 0;
    this.done = steps.length === 0;
    this.onDone = onDone;
    this._started = false;
  }

  update(dt) {
    while (!this.done) {
      const step = this.steps[this.index];
      if (!this._started) {
        this._started = true;
        step.start?.();
      }
      if (step.until) {
        // open-ended step: runs until its condition is true
        this.time += dt;
        step.update?.(0, 0);
        if (!step.until()) return;
        step.end?.();
        this.time = 0;
        this._started = false;
        this.index++;
        if (this.index >= this.steps.length) { this.done = true; this.onDone?.(); }
        return;
      }
      const dur = step.duration ?? 0;
      this.time += dt;
      const t = dur > 0 ? Math.min(this.time / dur, 1) : 1;
      step.update?.(step.ease ? step.ease(t) : t, t);
      if (t < 1) return;
      step.end?.();
      dt = dur > 0 ? this.time - dur : 0;
      this.time = 0;
      this._started = false;
      this.index++;
      if (this.index >= this.steps.length) {
        this.done = true;
        this.onDone?.();
      }
      if (dt <= 0) return;
    }
  }

  skip() {
    // Run remaining steps to completion instantly (open-ended steps are ended too).
    for (const st of this.steps) if (st.until) st.until = () => true;
    while (!this.done) this.update(1e6);
  }
}

export const wait = (duration) => ({ duration });
export const call = (fn) => ({ duration: 0, start: fn });
export const until = (cond, update) => ({ until: cond, update });
