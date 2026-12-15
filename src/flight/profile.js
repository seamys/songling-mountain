import { findAircraft } from './aircraft.js';

// The original 5-inch tune is the reference for handling and battery drain.
export const defaults = Object.freeze({
  size: 5,
  cells: 6,
  capacity: 1400,
  tilt: 6,
  fov: 83,
  rate: 534,
  expo: 42
});

export const sizes = [3, 3.5, 5, 7, 7.5, 10];
export const counts = [3, 4, 6, 8];

// The settings panel supplies strings. Reject empty values, booleans and
// malformed storage entries instead of coercing them to zero.
function number(value, fallback) {
  const n = typeof value === 'string' && value.trim() ? Number(value) : value;
  return Number.isFinite(n) ? n : fallback;
}

export function cellCount(value) {
  const n = number(value, defaults.cells);
  return counts.includes(n) ? n : defaults.cells;
}

function range(value, fallback, low, high, step = 1) {
  const n = Math.min(high, Math.max(low, number(value, fallback)));
  return Math.round(n / step) * step || 0;
}

export function normalizeProfile(value) {
  const base = findAircraft(value?.aircraft) ?? defaults;
  const size = number(value?.size, base.size);
  const result = {
    size: sizes.includes(size) ? size : base.size,
    cells: cellCount(value?.cells ?? base.cells),
    capacity: range(value?.capacity, base.capacity, 450, 6000, 50),
    tilt: range(value?.tilt, base.tilt, -20, 55),
    fov: range(value?.fov, base.fov, 65, 115),
    rate: range(value?.rate, base.rate, 200, 1000),
    expo: range(value?.expo, base.expo, 0, 80)
  };
  if (base.id && base.size === result.size && base.cells === result.cells) result.aircraft = base.id;
  return result;
}

// A game approximation of charge depletion and recoverable voltage sag.
// Scale the original 6S curve to the selected number of cells in series.
export function packVoltage(profile, mah, throttle) {
  const capacity = range(profile?.capacity, defaults.capacity, 450, 6000, 50);
  const load = Math.min(1, Math.max(0, number(throttle, 0)));
  const used = Math.max(0, number(mah, 0));
  const voltage = Math.max(19.8, 25.2 - (4.5 * used) / capacity - 1.47 * load);
  return voltage * (cellCount(profile?.cells) / defaults.cells);
}
