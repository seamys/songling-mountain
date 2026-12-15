import { courses } from './gates.js';
import { defaults, normalizeProfile } from './profile.js';

// One simulation clock for the stopwatch, notices and start tones. The flight
// adapter supplies controls and plays the cue returned by each step. Pausing,
// calibrating and waiting for the transmitter never advance the quad.
export class Race {
  level = 0;
  phase = 'ready';
  best = 0;
  newBest = false;
  crash = '';
  elapsed = 0;
  count = 0;
  mah = 0;
  #capacity = defaults.capacity;
  #currentScale = 1;
  #lastTone = -1;
  #notice = '';
  #noticeLeft = 0;
  #rc = false;
  #model;
  #course;
  #before;
  #stored;
  #persist;
  #records = new Map();

  constructor({ model, course, stored = () => 0, persist = () => {} }) {
    this.#model = model;
    this.#course = course;
    this.#before = model.position.clone();
    this.#stored = stored;
    this.#persist = persist;
  }

  configure(value) {
    const { size, cells, capacity } = normalizeProfile(value);
    this.#capacity = capacity;
    // Simulate increased power demand on larger frames, the modest mass
    // penalty of a larger pack and lower current at higher pack voltage.
    const load = (size / defaults.size) ** 1.5 * (capacity / defaults.capacity) ** 0.15;
    this.#currentScale = load * (defaults.cells / cells);
  }

  get flying() {
    return this.waiting || this.phase === 'countdown' || this.phase === 'running';
  }
  get waiting() {
    return this.phase === 'waiting';
  }
  get finish() {
    return this.phase === 'finished';
  }
  get notice() {
    return this.#noticeLeft > 0 ? this.#notice : '';
  }
  get track() {
    return this.level < 0 ? null : this.#course.info(this.#model.position, this.#model.rotation);
  }
  bestFor(level) {
    if (!Number.isInteger(level) || level < 0 || level >= courses.length) return 0;
    const time = Number(this.#stored('time.' + level + '.v1', 0));
    // Keep records for this session even if browser storage is unavailable.
    const local = this.#records.get(level) ?? 0;
    return Number.isFinite(time) && time > 0 ? Math.min(local || time, time) : local;
  }

  reset(pad = this.#model.pad) {
    this.phase = 'ready';
    this.crash = '';
    this.newBest = false;
    this.count = this.elapsed = this.mah = this.#noticeLeft = 0;
    this.#model.reset(pad, courses[this.level]?.spawn);
    this.#course.reset(this.level);
    this.best = this.bestFor(this.level);
  }

  select(level) {
    if (!Number.isInteger(level) || level < -1 || level >= courses.length) return false;
    this.level = level;
    // Switching to a race always uses pad 0. Free flight keeps the last pad.
    this.reset(level < 0 ? this.#model.pad : 0);
    return true;
  }

  next() {
    return this.finish && this.select((this.level + 1) % courses.length);
  }

  unload() {
    this.pause();
    this.#course.dispose();
  }

  pause() {
    if (this.flying) this.phase = 'paused';
  }

  start(radio = null) {
    if (this.flying) return '';
    if (radio && (!radio.ready || radio.throttle > 0.08)) {
      return radio.ready || radio.lowRequired ? 'throttle' : 'unavailable';
    }
    if (this.crash || this.finish) this.reset();
    this.#rc = !!radio;
    // Restart an interrupted countdown, but resume a timed run in place.
    this.count = this.level >= 0 && !this.elapsed ? 3 : 0;
    this.#lastTone = -1;
    this.phase = this.#rc ? 'waiting' : this.count ? 'countdown' : 'running';
    return '';
  }

  #show(cue, seconds) {
    this.#notice = cue;
    this.#noticeLeft = seconds;
  }

  #countdown(dt) {
    this.count = Math.max(0, this.count - dt);
    const n = Math.ceil(this.count);
    if (n === this.#lastTone) return '';
    this.#lastTone = n;
    if (n) return 'count';
    this.phase = 'running';
    this.#show('go', 0.58);
    return 'go';
  }

  #complete() {
    this.phase = 'finished';
    this.newBest = !this.best || this.elapsed < this.best;
    if (this.newBest) {
      this.best = this.elapsed;
      this.#records.set(this.level, this.best);
      this.#persist('time.' + this.level + '.v1', this.best);
    }
  }

  step(dt, input) {
    if (!this.flying) return '';
    if (this.waiting) {
      if (input.throttle <= 0.47) return '';
      this.phase = this.count ? 'countdown' : 'running';
    }
    this.#noticeLeft = Math.max(0, this.#noticeLeft - dt);
    if (this.phase === 'countdown') return this.#countdown(dt);

    const model = this.#model;
    this.#before.copy(model.position);
    this.crash = model.step(dt, input, this.#rc);
    this.elapsed += dt;
    const amps = (1.15 + 34 * input.throttle ** 2) * this.#currentScale;
    this.mah = Math.min(this.#capacity, this.mah + (amps * dt) / 3.6);
    // Contact with the world takes precedence over a gate in the same frame.
    if (this.crash) {
      this.phase = 'crashed';
      return '';
    }
    if (this.level < 0) return '';

    const outcome = this.#course.step(this.#before, model.position);
    switch (outcome) {
      case 'hit':
        this.crash = '撞到门框';
        this.phase = 'crashed';
        break;
      case 'gate':
        this.#show(outcome, 0.62);
        break;
      case 'miss':
        this.#show(outcome, 1.2);
        break;
      case 'finish':
        this.#complete();
        break;
    }
    return outcome;
  }
}
