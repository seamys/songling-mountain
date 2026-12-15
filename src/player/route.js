// Short, collision-tested approaches on the ground plane. Coordinates are metres.
// The caller supplies the same capsule/door checks used during free walking.
const { abs, ceil, cos, hypot, max, min, PI, sin } = Math;
const length = (a, b) => hypot(a[0] - b[0], a[1] - b[1]);
const lerp = (a, b, t) => [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])];

function clear(a, b, walk, margin = 0, gridStep = false) {
  // End points were checked separately. Keep a little shoulder room on either
  // side of shortcuts, tapering that allowance at narrow entrances.
  const dx = b[0] - a[0],
    dz = b[1] - a[1],
    d = hypot(dx, dz);
  const n = max(2, ceil(d / 0.022));
  for (let k = 1; k <= n; k++) {
    const t = k / n,
      x = a[0] + dx * t,
      z = a[1] + dz * t;
    if (k < n && !walk(x, z)) return false;
    // Probe the other two corners of each thin diagonal cell. Testing only the
    // centreline misses a rectangular armrest clipped between successive taps.
    if (!gridStep && dx && dz && (!walk(x - dx / n, z) || !walk(x, z - dz / n))) return false;
    if (margin && d > 1e-6) {
      const r = min(margin / d, t * 0.4, (1 - t) * 0.4);
      if (!walk(x + dz * r, z - dx * r) || !walk(x - dz * r, z + dx * r)) return false;
    }
  }
  return true;
}

// Start from the standing mark, so even an 8 cm strip of free floor between a
// seat and a coffee table always contains a row of nodes at the target depth.
function search(from, to, walk, step) {
  const dx = (from[0] - to[0]) / step,
    dz = (from[1] - to[1]) / step;
  const pad = ceil(2.52 / step),
    w = 2 * pad + ceil(abs(dx)) + 1,
    h = 2 * pad + ceil(abs(dz)) + 1;
  if (w * h > 60000) return null;
  const ox = pad + ceil(max(0, -dx)),
    oz = pad + ceil(max(0, -dz));
  const nx = (i) => to[0] + ((i % w) - ox) * step,
    nz = (i) => to[1] + (Math.floor(i / w) - oz) * step;
  const state = new Uint8Array(w * h),
    prev = new Int32Array(w * h).fill(-1);
  const cost = new Float64Array(w * h).fill(Infinity);
  const heap = [],
    goal = oz * w + ox;
  function open(i) {
    if (i < 0 || i >= state.length) return false;
    if (!state[i]) state[i] = walk(nx(i), nz(i)) ? 2 : 1;
    return state[i] > 1;
  }
  function push(i, g) {
    const item = { i, f: g + hypot(nx(i) - from[0], nz(i) - from[1]) / step };
    let j = heap.length;
    while (j > 0 && heap[(j - 1) >> 1].f > item.f) {
      heap[j] = heap[(j - 1) >> 1];
      j = (j - 1) >> 1;
    }
    heap[j] = item;
  }
  function pop() {
    const top = heap[0],
      last = heap.pop();
    if (heap.length) {
      let j = 0;
      while (2 * j + 1 < heap.length) {
        let child = 2 * j + 1;
        if (child + 1 < heap.length && heap[child + 1].f < heap[child].f) child++;
        if (heap[child].f >= last.f) break;
        heap[j] = heap[child];
        j = child;
      }
      heap[j] = last;
    }
    return top.i;
  }
  cost[goal] = 0;
  push(goal, 0);
  const moves = [1, -1, w, -w, w + 1, w - 1, 1 - w, -1 - w];
  while (heap.length) {
    const i = pop();
    if (state[i] === 3) continue;
    state[i] = 3;
    const x = nx(i),
      z = nz(i);
    if (hypot(x - from[0], z - from[1]) < step * 1.8 && clear(from, [x, z], walk)) {
      const out = [from];
      for (let k = i; k >= 0; k = prev[k]) {
        const p = [nx(k), nz(k)];
        if (length(p, out[out.length - 1]) > 1e-7) out.push(p);
      }
      return out;
    }
    if (i < w || i >= w * (h - 1) || i % w === 0 || i % w === w - 1) continue;
    for (let k = 0; k < moves.length; k++) {
      const j = i + moves[k],
        diagonal = k >= 4;
      let g = cost[i] + (diagonal ? Math.SQRT2 : 1);
      if (state[j] === 3 || g >= cost[j] || !open(j)) continue;
      if (diagonal) {
        const row = k < 6 ? w : -w;
        if (!open(i + row) || !open(j - row)) continue;
      }
      // Cost discourages shoulder scraping and repeated tiny changes of
      // heading. Tight spaces are still reachable if there is no alternative.
      if (!open(j - 1) || !open(j + 1) || !open(j - w) || !open(j + w)) g += 0.34;
      if (prev[i] !== -1 && i - prev[i] !== j - i) g += 0.11;
      if (g >= cost[j] || !clear([x, z], [nx(j), nz(j)], walk, 0, true)) continue;
      prev[j] = i;
      cost[j] = g;
      push(j, g);
    }
  }
  return null;
}

function smoothPath(raw, walk) {
  const corners = [raw[0]];
  const arcClear = (x, z) =>
    walk(x, z) && walk(x + 0.015, z) && walk(x - 0.015, z) && walk(x, z + 0.015) && walk(x, z - 0.015);
  for (let i = 0; i < raw.length - 1; ) {
    let j = raw.length - 1;
    while (j > i + 1 && !clear(raw[i], raw[j], walk, 0.034)) j--;
    corners.push(raw[j]);
    i = j;
  }
  const points = [corners[0]];
  for (let i = 1; i < corners.length - 1; i++) {
    const a = corners[i - 1],
      p = corners[i],
      b = corners[i + 1];
    const incoming = length(a, p),
      outgoing = length(p, b);
    let arc = null;
    // Only cut a corner if every chord of the rounded path is walkable.
    for (let r = min(0.39, 0.43 * incoming, 0.43 * outgoing); r > 0.024; r *= 0.61) {
      const entry = lerp(p, a, r / incoming),
        exit = lerp(p, b, r / outgoing);
      const pts = [entry],
        steps = max(3, ceil((2 * r) / 0.075));
      let ok = arcClear(...entry);
      for (let j = 1; ok && j <= steps; j++) {
        const t = j / steps,
          q = lerp(lerp(entry, p, t), lerp(p, exit, t), t);
        ok = arcClear(...q) && clear(pts[j - 1], q, walk, 0.014);
        pts.push(q);
      }
      if (ok) {
        arc = pts;
        break;
      }
    }
    if (arc) points.push(...arc);
    else points.push(p);
  }
  points.push(corners[corners.length - 1]);
  return points;
}

export function pathTo(x, z, u, v, canWalk) {
  if (![x, z, u, v].every(Number.isFinite) || !canWalk(x, z) || !canWalk(u, v)) return null;
  const a = [x, z],
    b = [u, v];
  if (clear(a, b, canWalk, 0.015)) return [a, b];
  let raw = search(a, b, canWalk, 0.112);
  if (!raw) {
    // A person can already be standing between two chairs in a slot that
    // contains no node even on the fine grid. Retain their exact lateral
    // coordinate while stepping out before turning to the approach point.
    for (const p of [
      [x, v],
      [u, z]
    ]) {
      if (canWalk(...p) && clear(a, p, canWalk) && clear(p, b, canWalk))
        return smoothPath([a, p, b], canWalk);
    }
    raw = search(a, b, canWalk, 0.059);
  }
  return raw ? smoothPath(raw, canWalk) : null;
}

// Mark positions in front of seats or beside a chair tucked under a table.
// Keep facing the cushion's forward direction while taking the final side step.
export function seatRoute(seat, x, z, canWalk) {
  const [name, sx, sz, , facing] = seat,
    yaw = name === '床' ? PI / 2 : facing;
  const ahead = (d) => [sx + d * sin(yaw), sz + d * cos(yaw)];
  let marks;
  switch (name) {
    case '床':
      marks = [[-22.355, 9.06]];
      break;
    case '炉边沙发':
      marks = [ahead(0.535)];
      break;
    case '阅读椅':
      marks = [[-10.506, -1.25]];
      break;
    case '窗边扶手椅':
      marks = [ahead(0.66)];
      break;
    case '换鞋凳':
      marks = [ahead(0.51)];
      break;
    case '露台椅':
      marks = [ahead(0.588)];
      break;
    case '山景长椅':
      marks = [ahead(0.664)];
      break;
    case '书桌椅':
      marks = [
        [sx + 0.631, sz - 0.174],
        [sx - 0.631, sz - 0.174]
      ];
      break;
    case '工作台木椅':
      marks = [
        [sx - 0.565, sz - 0.032],
        [sx + 0.565, sz - 0.032]
      ];
      break;
    case '旋转扶手椅':
      marks = [
        [1.105, 2.018],
        [1.105, 0.767]
      ];
      break;
    case '餐椅': {
      const front = sz > -0.99,
        left = sx < -6.48;
      marks = [
        [-6.485, front ? -0.195 : -1.863],
        [sx + (left ? -0.56 : 0.56), front ? -0.186 : -1.846]
      ];
      break;
    }
    default:
      marks = [ahead(0.54), ahead(0.62)];
  }
  if (name === '餐椅' || name === '书桌椅' || name === '旋转扶手椅' || name === '工作台木椅')
    marks.sort((a, b) => hypot(a[0] - x, a[1] - z) - hypot(b[0] - x, b[1] - z));
  for (const stand of marks) {
    const path = pathTo(x, z, stand[0], stand[1], canWalk);
    if (path) return { path, stand, yaw };
  }
  return null;
}
