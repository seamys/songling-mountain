export const defaults = Object.freeze({
  volume: 80,
  quality: 'balanced',
  sensitivity: 100,
  invert: false,
  first: false,
  tips: true
});
const key = 'songling.preferences.v1';
export const resolution = { smooth: 640000, balanced: 1090000, high: 2073600 };
export function normalizeSettings(source) {
  const next = { ...defaults };
  if (!source || typeof source !== 'object') return next;
  for (const k of ['first', 'tips', 'invert']) if (typeof source[k] === 'boolean') next[k] = source[k];
  for (const [k, min, max] of [
    ['volume', 0, 100],
    ['sensitivity', 30, 200]
  ]) {
    if (Number.isFinite(source[k])) next[k] = Math.min(max, Math.max(min, Math.round(source[k])));
  }
  if (typeof source.quality === 'string' && Object.hasOwn(resolution, source.quality))
    next.quality = source.quality;
  return next;
}
export function preferences() {
  let current = { ...defaults };
  try {
    current = normalizeSettings(JSON.parse(localStorage.getItem(key)));
  } catch {
    /* Private browsing may not offer storage. */
  }
  return {
    get value() {
      return current;
    },
    save(value) {
      current = normalizeSettings(value);
      try {
        localStorage.setItem(key, JSON.stringify(current));
        return true;
      } catch {
        return false;
      }
    }
  };
}
