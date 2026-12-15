// All channel indices are zero-based internally. Signed presets refer to
// the one-based input numbers printed in the joystick setup panel.
const channels = ['roll', 'pitch', 'yaw', 'throttle'];
const lowThrottle = 0.075;
export const presets = { AETR: [1, 2, 4, 3], TAER: [2, 3, 4, 1], pad: [3, -4, 1, -2] };
const clamp = (n, l = -1, r = 1) => Math.min(r, Math.max(l, n));
export const identity = (p) => JSON.stringify([p.id || 'USB', p.axes.length, p.mapping || '']);
export const axis = (n) => ({ index: Math.abs(n) - 1, sign: Math.sign(n), min: -1, max: 1, mid: 0 });
export const preset = (order, dead = 0.03) => ({ dead, axes: presets[order].map(axis) });
export const copy = (c) => ({ dead: c.dead, axes: c.axes.map((a) => ({ ...a })) });
export const zero = (p = null) => ({
  connected: !!p,
  name: p ? p.id || 'USB Joystick' : '',
  ready: false,
  roll: 0,
  pitch: 0,
  yaw: 0,
  throttle: 0
});

export function valid(profile, count) {
  if (
    !Number.isInteger(count) ||
    count < 4 ||
    !Number.isFinite(profile?.dead) ||
    profile.dead < 0 ||
    profile.dead > 0.12 ||
    !Array.isArray(profile.axes) ||
    profile.axes.length !== 4
  )
    return false;
  const seen = new Set();
  for (const a of profile.axes) {
    if (
      !a ||
      !Number.isInteger(a.index) ||
      a.index < 0 ||
      a.index >= count ||
      seen.has(a.index) ||
      (a.sign !== 1 && a.sign !== -1) ||
      ![a.min, a.max, a.mid].every(Number.isFinite) ||
      a.min < -1 ||
      a.max > 1 ||
      a.mid - a.min <= 0.12 ||
      a.max - a.mid <= 0.12
    )
      return false;
    seen.add(a.index);
  }
  return true;
}

// Keep the measured centres and throttle margins specific to the eight-axis
// Pocket. A valid calibration saved by the pilot has priority on every device.
export function resolveProfile(key, count, saved) {
  if (valid(saved, count)) return saved;
  if (count !== 8 || !/radiomaster pocket joystick/i.test(key) || !/1209.*4f54/i.test(key)) return null;
  const profile = preset('AETR', 0.02);
  [0.00537, 0.00049, 0.00147, 0].forEach((mid, i) => (profile.axes[i].mid = mid));
  Object.assign(profile.axes[3], { min: -0.959, max: 0.98828 });
  return profile;
}

export function chooseDevice(devices, preferred, slot, configuring) {
  const selected = preferred
    ? devices.find((q) => q.index === slot && identity(q) === preferred) ||
      devices.find((q) => identity(q) === preferred)
    : devices.find(
        (q) => q.axes.length >= 4 && /radiomaster|edgetx|opentx|frsky|joystick/i.test(q.id)
      ) ||
      devices.find((q) => q.axes.length >= 4) ||
      devices[0];
  if (selected) return selected;
  // Only the setup panel can preview an alternative when the selected device disappears.
  return configuring
    ? devices.find((d) => d.axes.length >= 4 && /radiomaster|edgetx|opentx|1209.*4f54/i.test(d.id)) ||
        null
    : null;
}

export const normalizeAxes = (axes) => Array.from(axes, (n) => (Number.isFinite(n) ? clamp(n) : NaN));
export function read(raw, c) {
  return c.axes.map(({ index, sign, min, max, mid }, k) => {
    const v = raw[index];
    if (!Number.isFinite(v)) return 0;
    if (k === 3) {
      const t = clamp((v - min) / (max - min), 0, 1);
      return sign === 1 ? t : 1 - t;
    }
    const t = clamp((v - mid) / (v < mid ? mid - min : max - mid));
    if (Math.abs(t) <= c.dead) return 0;
    return (sign * Math.sign(t) * (Math.abs(t) - c.dead)) / (1 - c.dead);
  });
}

const available = (raw, profile) => profile.axes.every((a) => Number.isFinite(raw[a.index]));

export function calibrationIssue(profile, raw, output) {
  if (!valid(profile, raw.length)) return 'conflict';
  if (!available(raw, profile)) return 'missing';
  return (output ?? read(raw, profile))[3] > lowThrottle ? 'throttle' : '';
}

// The connection validates the profile once. Returning a non-ready frame
// clears the receiver's latch, including when just one assigned axis disappears.
export function sampleControls(pad, profile, latched) {
  const result = zero(pad);
  if (!pad || !profile || !available(pad.axes, profile)) return result;
  const values = read(pad.axes, profile);
  if (!latched && values[3] > lowThrottle) {
    // The preflight indicator may show the measured throttle while the
    // flight controls themselves remain neutral until a low sample.
    result.previewThrottle = values[3];
    result.lowRequired = true;
    return result;
  }
  channels.forEach((key, i) => (result[key] = values[i]));
  result.ready = true;
  return result;
}

export function beginLearning(draft) {
  return { baseline: [], k: 0, phase: 0, since: null, before: copy(draft) };
}

// The next sample never mutates an earlier state or a saved calibration.
// During the short baseline phase the sample rows themselves are immutable.
export function learn(previous, raw, draft, now) {
  const guide = { ...previous, baseline: previous.baseline?.slice() ?? null };
  const profile = copy(draft);
  const prompt = advance(guide, raw, profile, now);
  return { guide, profile, prompt };
}

// Identify each channel from its first excursion, then measure travel in both
// directions. A second moving channel pauses detection instead of guessing.
function advance(g, raw, c, now) {
  if (g.k >= 4) return '';
  if (raw.length < 4 || !raw.every(Number.isFinite) || (g.base && g.base.length !== raw.length)) {
    if (g.baseline) g.baseline.length = 0;
    g.since = null;
    return 'unstable';
  }
  if (g.baseline) {
    const samples = g.baseline;
    if (
      samples.length &&
      (samples[0].raw.length !== raw.length ||
        raw.some((v, i) => Math.abs(v - samples[0].raw[i]) > 0.049))
    )
      samples.length = 0;
    samples.push({ raw: raw.slice(), now });
    if (samples.length < 5 || now - samples[0].now < 360) return 'baseline';
    g.base = raw.map(
      (_, i) => samples.map((row) => row.raw[i]).sort((a, b) => a - b)[Math.floor(samples.length / 2)]
    );
    g.noise = raw.map((_, i) => Math.max(...samples.map((row) => Math.abs(row.raw[i] - g.base[i]))));
    g.baseline = null;
  }
  const k = g.k,
    throttle = k === 3;
  const delta = raw.map((v, i) => v - g.base[i]);
  function held(condition, id, level = 0) {
    if (!condition) {
      g.since = null;
      return false;
    }
    if (g.since === null || g.candidate !== id || Math.abs(level - g.level) > 0.055) {
      g.since = now;
      g.candidate = id;
      g.level = level;
    }
    return now - g.since >= 210;
  }
  if (g.phase === 0) {
    let best = 0,
      next = 0,
      i = -1;
    delta.forEach((v, j) => {
      const a = Math.abs(v);
      if (a > best) {
        next = best;
        best = a;
        i = j;
      } else if (a > next) next = a;
    });
    const conflict = best > 0.28 && next > best * 0.62;
    const duplicate = best > 0.28 && c.axes.slice(0, k).some((a) => a.index === i);
    const ok = best > (throttle ? 0.86 : 0.43) && !conflict && !duplicate;
    if (held(ok, i, delta[i])) {
      g.index = i;
      g.sign = Math.sign(delta[i]);
      g.high = best;
      g.low = 0;
      g.phase = throttle ? 2 : 1;
      g.since = null;
    } else {
      if (conflict) return 'conflict';
      if (duplicate) return 'duplicate';
      return 'positive';
    }
  }
  const i = g.index,
    t = delta[i] * g.sign;
  g.high = Math.max(g.high, t);
  g.low = Math.min(g.low, t);
  if (g.phase === 1) {
    if (held(t < -0.43, i, t)) {
      g.phase = 2;
      g.since = null;
    } else return 'negative';
  }
  if (!held(Math.abs(t) < 0.062, i, t)) return 'release';
  const a = g.base[i] + g.high * g.sign,
    b = throttle ? g.base[i] : g.base[i] + g.low * g.sign;
  c.axes[k] = {
    index: i,
    sign: g.sign,
    min: clamp(Math.min(a, b)),
    max: clamp(Math.max(a, b)),
    mid: throttle ? (a + b) * 0.5 : g.base[i]
  };
  if (!throttle) {
    const noise = g.noise[i] / Math.min(g.high, -g.low);
    c.dead = Math.min(0.12, Math.max(c.dead, Math.ceil((noise + 0.009) * 100) / 100));
  }
  g.k++;
  g.phase = 0;
  g.since = null;
  return g.k < 4 ? 'positive' : '';
}
