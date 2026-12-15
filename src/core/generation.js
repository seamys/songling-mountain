// World revision 1. These initial states preserve the original layout.
// Each layer starts afresh so adding a prop never shifts trees or other rooms.
export const seeds = Object.freeze({
  height: 8729,
  rock: 934,
  gravel: 1990,
  grove: 9168203,
  branch: 192,
  timberline: 72109,
  summit: 234875,
  villa: 4794,
  trim: 79931,
  kitchen: 35583,
  lounge: 10938,
  suite: 3197,
  details: 672821,
  roadside: 871220,
  settlement: 713905,
  shoreline: 593841,
  undergrowth: 197815,
  sawmill: 416676,
  canopy: 384722,
  regatta: 531866
});
export function rng(i) {
  return () => (i = (Math.imul(i, 1664525) + 1013904223) >>> 0) / 4294967296;
}
export function stream(layer, cellX = 0, cellZ = 0) {
  if (!Object.hasOwn(seeds, layer)) throw new RangeError('Unknown world layer: ' + layer);
  if (!Number.isInteger(cellX) || !Number.isInteger(cellZ))
    throw new RangeError('Expected integer grid coordinates');
  return rng(seeds[layer] ^ Math.imul(cellX, 0x9e3779b1) ^ Math.imul(cellZ, 0x85ebca6b));
}
