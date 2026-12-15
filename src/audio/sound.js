// Local synthesis in real time. No player input means no AudioContext.
export function createSound() {
  let ac, bus, air, airTone, wind, motor, dry, tread, low, voices, reverb;
  let level = 0.63,
    enabled = true,
    audible = false,
    ambientTimer = 0,
    chirpTimer = 0;
  let driving = false,
    speed = 0,
    resting = false,
    previousSpeed = 0;
  let lastFoot = -2,
    lastDoor = -2,
    lastMotor = -1,
    heel = false;
  const vary = (lo, hi) => lo + (hi - lo) * Math.random();
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const at = () => ac.currentTime;
  const gain = (level, to) => {
    const n = ac.createGain();
    n.gain.value = level;
    n.connect(to);
    return n;
  };
  function filter(kind, hz, q, to) {
    const n = ac.createBiquadFilter();
    n.type = kind;
    n.frequency.value = hz;
    n.Q.value = q;
    n.connect(to);
    return n;
  }
  function tone(kind, hz, to) {
    const n = ac.createOscillator();
    n.type = kind;
    n.frequency.value = hz;
    n.connect(to);
    return n;
  }
  function noise(buffer, to, rate = 1) {
    const n = ac.createBufferSource();
    n.buffer = buffer;
    n.loop = true;
    n.playbackRate.value = rate;
    n.connect(to);
    return n;
  }
  function target(param, value, tau = 0.13) {
    param.setTargetAtTime(value, at(), tau);
  }
  // Independent short FIR room tail and long, loopable air/grit signals.
  function randomBuffer(length, envelope = () => 1, channels = 1) {
    const count = Math.ceil(ac.sampleRate * length);
    const b = ac.createBuffer(channels, count, ac.sampleRate);
    for (let channel = 0; channel < channels; channel++) {
      const out = b.getChannelData(channel);
      for (let i = 0; i < count; i++) out[i] = (2 * Math.random() - 1) * envelope(i / count);
    }
    return b;
  }
  function setup() {
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return false;
    ac = new Context({ latencyHint: 'interactive' });
    bus = gain(0, ac.destination);
    const limiter = ac.createDynamicsCompressor();
    Object.assign(limiter.threshold, { value: -13 });
    limiter.ratio.value = 4;
    limiter.knee.value = 8;
    limiter.release.value = 0.18;
    limiter.connect(bus);
    dry = filter('highpass', 27, 0.62, limiter);
    reverb = ac.createGain();
    reverb.gain.value = 1;
    reverb.connect(dry);
    const tail = ac.createConvolver();
    tail.buffer = randomBuffer(0.32, (t) => (1 - t) ** 4, 2);
    reverb.connect(tail);
    tail.connect(gain(0.068, dry));
    wind = randomBuffer(7.63, undefined, 2);
    low = randomBuffer(2.231);
    // The upper band follows the same slow gust envelope as the fir canopy.
    air = gain(0, dry);
    airTone = filter('lowpass', 506, 0.61, filter('highpass', 88, 0.68, air));
    noise(wind, airTone, 0.814).start();
    noise(wind, filter('bandpass', 1725, 0.81, gain(0.108, air)), 1.039).start();
    // Mostly even harmonics at idle. The engine graph stays allocated while
    // parked, but its gain is zero, avoiding repeated starts on each frame.
    motor = gain(0, dry);
    const hood = filter('lowpass', 286, 0.71, motor);
    voices = [1, 2.013, 3.003, 4.022].map((mult, i) => {
      const v = tone(
        i === 0 ? 'triangle' : 'sine',
        45 * mult,
        gain([0.62, 0.24, 0.104, 0.061][i], hood)
      );
      v.start();
      return { v, mult };
    });
    noise(low, filter('bandpass', 141, 0.95, gain(0.52, motor)), 0.69).start();
    tread = gain(0, dry);
    noise(wind, filter('lowpass', 726, 0.51, tread), 1.17).start();
    document.addEventListener('visibilitychange', synchronize);
    window.addEventListener('pagehide', silence);
    window.addEventListener('pageshow', synchronize);
    return true;
  }
  function silence() {
    clearTimeout(ambientTimer);
    clearTimeout(chirpTimer);
    ambientTimer = chirpTimer = 0;
    audible = false;
    if (!ac || ac.state === 'closed') return;
    bus.gain.cancelScheduledValues(at());
    bus.gain.value = 0;
    if (ac.state === 'running') ac.suspend().catch(() => {});
  }
  function synchronize() {
    if (!ac || ac.state === 'closed') return;
    if (document.hidden || !enabled) {
      silence();
      return;
    }
    if (ac.state !== 'running') ac.resume().catch(() => {});
    if (audible) return;
    audible = true;
    target(bus.gain, level, 0.055);
    gust();
    song(true);
    lastMotor = -1;
    engine(speed, driving);
  }
  function unlock() {
    if (!enabled) return false;
    if (!ac) {
      try {
        if (!setup()) {
          enabled = false;
          return false;
        }
      } catch {
        enabled = false;
        return false;
      }
    }
    synchronize();
    return true;
  }
  function volume(percent) {
    level = (0.7875 * percent) / 100;
    enabled = level > 0;
    if (!enabled) silence();
    else if (ac) {
      synchronize();
      if (audible) target(bus.gain, level, 0.055);
    }
  }
  function toggle() {
    enabled = !enabled;
    if (enabled) unlock();
    else silence();
    return enabled;
  }
  function gust() {
    if (!audible) return;
    target(air.gain, vary(0.036, 0.079) * (resting ? 0.37 : driving ? 0.65 : 1), vary(1.7, 3.4));
    target(airTone.frequency, vary(381, 815), 1.91);
    ambientTimer = setTimeout(gust, vary(2500, 7200));
  }
  // Short grains with a finite release to avoid clicks and dangling sources.
  function transient(time, attack, release, level, to) {
    const n = gain(0, to),
      p = n.gain;
    p.setValueAtTime(0, time);
    p.linearRampToValueAtTime(level, time + attack);
    p.exponentialRampToValueAtTime(0.00001, time + attack + release);
    p.linearRampToValueAtTime(0, time + attack + release + 0.012);
    return n;
  }
  function rustle(time, hz, q, level, len, attack = 0.008, to = dry) {
    const amp = transient(time, attack, len, level, to);
    const n = noise(low, filter('bandpass', hz, q, amp), vary(0.73, 1.22));
    n.start(time, vary(0.02, 1.55));
    n.stop(time + attack + len + 0.02);
  }
  function knock(time, f0, f1, level, len, to = reverb) {
    const n = tone('sine', f0, transient(time, 0.005, len, level, to));
    n.frequency.setValueAtTime(f0, time);
    n.frequency.exponentialRampToValueAtTime(f1, time + len * 0.71);
    n.start(time);
    n.stop(time + len + 0.034);
  }
  function song(initial = false) {
    if (!audible) return;
    if (!initial && !resting && !driving) {
      const count = Math.random() > 0.38 ? 2 : 3,
        base = vary(1190, 1730);
      let onset = at() + 0.016;
      const pan = ac.createStereoPanner ? ac.createStereoPanner() : null;
      if (pan) {
        pan.pan.value = vary(-0.69, 0.69);
        pan.connect(dry);
      }
      for (let i = 0; i < count; i++) {
        const hz = base * vary(0.94, 1.15),
          len = vary(0.119, 0.221);
        const n = tone('sine', hz, transient(onset, 0.038, len, 0.0085 / (i * 0.29 + 1), pan || dry));
        n.frequency.setValueAtTime(hz, onset);
        n.frequency.exponentialRampToValueAtTime(hz * vary(1.08, 1.33), onset + len * 0.26);
        n.frequency.exponentialRampToValueAtTime(hz * 0.859, onset + len * 0.91);
        n.start(onset);
        n.stop(onset + len + 0.064);
        onset += len + vary(0.044, 0.127);
      }
    }
    chirpTimer = setTimeout(() => song(), initial ? vary(6700, 15800) : vary(21400, 53300));
  }
  function step(outdoor = false, run = false) {
    if (!audible || resting || driving) return;
    const t = at() + 0.009;
    if (t - lastFoot < (run ? 0.134 : 0.197)) return;
    lastFoot = t;
    heel = !heel;
    const k = (run ? 1.17 : 0.892) * vary(0.85, 1.12),
      v = vary(0.93, 1.08) * (heel ? 0.973 : 1.031);
    knock(t, (outdoor ? 106 : 127) * v, 58 * v, 0.095 * k, 0.171, outdoor ? dry : reverb);
    if (outdoor) {
      rustle(t, 516 * v, 0.74, 0.214 * k, 0.144);
      rustle(t + 0.049, 1422 * v, 0.88, 0.091 * k, 0.187, 0.025);
      for (let i = 0; i < 6; i++)
        rustle(t + vary(0.026, 0.148), vary(610, 1987), 2.7, 0.075 * k, vary(0.036, 0.085), 0.004);
    } else {
      rustle(t, 548 * v, 0.87, 0.094 * k, 0.126, 0.006, reverb);
      knock(t + 0.024, 212 * v, 173 * v, 0.028 * k, 0.175);
      rustle(t + vary(0.084, 0.123), 960 * v, 0.95, 0.047 * k, 0.139, 0.015, reverb);
    }
  }
  function door(opening = true) {
    if (!audible) return;
    const t = at() + 0.01;
    if (t - lastDoor < 0.116) return;
    lastDoor = t;
    const end = t + (opening ? 0.047 : 0.462);
    knock(
      end,
      opening ? 264 : 146,
      opening ? 151 : 73,
      opening ? 0.051 : 0.112,
      opening ? 0.112 : 0.215
    );
    rustle(end + 0.016, opening ? 1297 : 630, 1.12, 0.19, 0.173, 0.004, reverb);
    knock(end + 0.041, 356, 266, 0.026, 0.079);
    const n = tone('triangle', 154, transient(t + 0.02, 0.129, 0.461, 0.018, reverb)),
      f = vary(122, 169);
    for (let i = 0; i <= 17; i++) {
      const s = i / 17;
      n.frequency.linearRampToValueAtTime(
        f * (1 + 0.31 * (opening ? s : 1 - s) + 0.026 * Math.sin(s * 27)),
        t + 0.02 + s * 0.52
      );
    }
    n.start(t + 0.02);
    n.stop(t + 0.65);
    rustle(t + 0.054, 231, 1.62, 0.157, 0.486, 0.081, reverb);
  }
  function engine(mps = 0, active = false) {
    const change = driving !== !!active;
    driving = !!active;
    speed = Number.isFinite(mps) ? mps : 0;
    if (!audible) return;
    const t = at();
    if (!change && lastMotor >= 0 && (!driving || t - lastMotor < 0.037)) return;
    const v = clamp(Math.abs(speed), 0, 63);
    if (!driving) {
      target(motor.gain, 0, 0.106);
      target(tread.gain, 0, 0.088);
      lastMotor = t;
      previousSpeed = 0;
      return;
    }
    const throttle = clamp((v - previousSpeed) / (maxDt(t, lastMotor) * 4.1), -0.52, 1);
    previousSpeed = v;
    lastMotor = t;
    const ratio = speed < 0 ? 1 : v < 7.2 ? 1 : v < 15 ? 0.69 : v < 25 ? 0.516 : 0.395;
    const hz = clamp(43 + v * ratio * 5.19 + throttle * 7.3, 39, 151);
    for (const { v: osc, mult } of voices)
      target(osc.frequency, hz * mult, throttle > 0 ? 0.134 : 0.237);
    target(motor.gain, resting ? 0 : 0.058 + 0.033 * throttle + 0.031 * clamp(v / 21, 0, 1), 0.117);
    target(tread.gain, resting ? 0 : 0.143 * clamp(v / 24, 0, 1), 0.205);
  }
  function maxDt(t, prev) {
    return clamp(t - prev, 0.03, 0.24);
  }
  function rest(on = true) {
    if (resting === !!on) return;
    resting = !!on;
    if (!audible) return;
    const t = at() + 0.008;
    rustle(t, 543, 0.67, 0.092, 0.54, 0.106);
    rustle(t + 0.136, 1138, 0.89, 0.061, 0.47, 0.096);
    knock(t + 0.207, 94, 64, 0.031, 0.228);
    target(air.gain, on ? 0.018 : 0.052, 0.48);
  }
  let propGain,
    props,
    lastBuzz = -1;
  function rotors(power, running) {
    if (!running) {
      if (propGain) target(propGain.gain, 0, 0.049);
      return;
    }
    if (!audible || at() - lastBuzz < 0.036) return;
    lastBuzz = at();
    if (!propGain) {
      propGain = gain(0, dry);
      const muffled = filter('lowpass', 1650, 0.62, propGain);
      props = [1, 1.036, 1.076, 0.954].map((ratio, i) => {
        const v = tone(i % 2 ? 'sine' : 'triangle', 210, gain(0.24, muffled));
        v.start();
        return { v, ratio };
      });
      noise(wind, filter('bandpass', 480, 0.6, gain(0.84, propGain)), 1.5).start();
    }
    const rpm = 125 + 452 * Math.sqrt(power);
    for (const { v, ratio } of props) target(v.frequency, rpm * ratio, 0.061);
    target(propGain.gain, 0.013 + 0.032 * power, 0.083);
  }
  function race(kind) {
    if (!audible) return;
    const melody = {
      gate: [1050, 1510],
      miss: [370, 240],
      count: [618],
      go: [1240],
      hit: [156, 82],
      finish: [659, 830, 988, 1318]
    }[kind];
    if (!melody) return;
    const t = at() + 0.006;
    melody.forEach((hz, i) =>
      knock(
        t + i * (kind === 'gate' ? 0.056 : 0.12),
        hz,
        hz * 0.996,
        0.12,
        kind === 'finish' ? 0.29 : kind === 'go' ? 0.34 : 0.157,
        dry
      )
    );
  }
  return { unlock, volume, toggle, step, door, engine, rest, rotors, race };
}
