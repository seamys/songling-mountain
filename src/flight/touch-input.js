// Both virtual sticks return to center. The same ANGL/ACRO curves and
// neutral thrust as keyboard input apply; USB calibration stays independent.
export function stickInput(x, z) {
  const distance = Math.hypot(x, z);
  if (distance < 0.085) return { x: 0, z: 0 };
  const scale = Math.min(1, (distance - 0.085) / 0.915) / distance;
  return { x: x * scale, z: z * scale };
}

export function touchInput(el) {
  const coarse = window.matchMedia('(any-pointer: coarse)');
  const input = { pitch: 0, roll: 0, throttle: 0, yaw: 0 };
  function attach(node, xKey, zKey) {
    let pointer = null,
      centerX,
      centerZ,
      radius;
    const nub = node.querySelector('i');
    function move(e) {
      if (e.pointerId !== pointer) return;
      const { x, z } = stickInput((e.clientX - centerX) / radius, (centerZ - e.clientY) / radius);
      input[xKey] = x;
      input[zKey] = z;
      nub.style.transform = 'translate(' + radius * x + 'px,' + -radius * z + 'px)';
    }
    function reset(e) {
      if (e && pointer !== e.pointerId) return;
      pointer = null;
      input[xKey] = input[zKey] = 0;
      nub.style.transform = '';
    }
    node.onpointerdown = (e) => {
      if (pointer !== null || e.button !== 0) return;
      pointer = e.pointerId;
      node.setPointerCapture(pointer);
      const box = node.getBoundingClientRect();
      radius = box.width * 0.36;
      centerX = box.x + box.width * 0.5;
      centerZ = box.y + box.height * 0.5;
      move(e);
    };
    node.onpointermove = move;
    node.onpointercancel = node.onpointerup = node.onlostpointercapture = reset;
    return reset;
  }
  const left = attach(el('f-left'), 'yaw', 'throttle');
  const right = attach(el('f-right'), 'roll', 'pitch');
  return {
    input,
    get enabled() {
      return coarse.matches;
    },
    clear() {
      left();
      right();
    }
  };
}
