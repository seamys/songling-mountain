// Only calibrated axes drive the menu. A held stick on entry or reconnect
// must return to neutral before it can edit a value or confirm a choice.
export class TuneNav {
  centered = false;
  hold = '';
  percent = 0;
  repeating = false;
  #direction = '';
  #since = 0;
  #next = 0;

  #release() {
    this.#direction = this.hold = '';
    this.percent = 0;
    this.repeating = false;
  }

  reset() {
    this.centered = false;
    this.#release();
  }

  step(sample, now) {
    if (!sample?.ready || ![sample.pitch, sample.roll, sample.yaw, now].every(Number.isFinite)) {
      return this.reset();
    }
    const { pitch, roll, yaw } = sample;
    const p = Math.abs(pitch),
      r = Math.abs(roll),
      y = Math.abs(yaw);
    if (Math.max(p, r, y) < 0.25) {
      this.centered = true;
      this.#release();
      return;
    }
    if (!this.centered) return;

    // A diagonal or a partial yaw must never save a draft.
    if (y >= 0.85 && p < 0.25 && r < 0.25) {
      const action = yaw > 0 ? 'save' : 'cancel';
      if (action !== this.hold) {
        this.#release();
        this.hold = action;
        this.#since = now;
      }
      this.percent = Math.floor((now - this.#since) / 5);
      if (this.percent >= 100) {
        this.reset();
        return action;
      }
      return;
    }

    let direction;
    if (y < 0.25 && r < 0.4 && p > 0.4) direction = pitch > 0 ? 'previous' : 'next';
    if (y < 0.25 && p < 0.4 && r > 0.4) direction = roll > 0 ? 'more' : 'less';
    if (!direction) {
      this.#release();
      return;
    }
    if (direction !== this.#direction) {
      this.#release();
      // Engage at 60% and release at 40% to avoid rapid steps from jitter.
      if (Math.max(p, r) < 0.6) return;
      this.#direction = direction;
      this.#next = now + 450;
      return direction;
    }
    if (now < this.#next) return;
    this.repeating = true;
    this.#next = now + (p > r ? 200 : 95);
    return direction;
  }
}
