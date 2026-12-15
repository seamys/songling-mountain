import { Box3, DynamicDrawUsage, Frustum, Matrix4 } from 'three';

function swap(attribute, a, b) {
  const { array, itemSize } = attribute;
  let i = a * itemSize,
    j = b * itemSize;
  for (let n = 0; n < itemSize; n++, i++, j++) {
    const value = array[i];
    array[i] = array[j];
    array[j] = value;
  }
}

// A static batch can span both the village and the villa. Keep one draw per
// species, with visible instances first. The tail remains available to shadows
// and to the collision index even if a tree is behind the player.
function prepareBatch(mesh) {
  const { geometry, instanceMatrix, instanceColor, count } = mesh;
  if (!geometry.boundingBox) geometry.computeBoundingBox();
  const transform = new Matrix4();
  const bounds = Array.from({ length: count }, (_, i) => {
    mesh.getMatrixAt(i, transform);
    return new Box3().copy(geometry.boundingBox).applyMatrix4(transform);
  });
  instanceMatrix.setUsage(DynamicDrawUsage);
  instanceColor.setUsage(DynamicDrawUsage);
  mesh.computeBoundingSphere();

  let visibleCount = count;
  mesh.onBeforeRender = () => {
    mesh.count = visibleCount;
  };
  mesh.onAfterRender = () => {
    mesh.count = count;
  };

  return (frustum) => {
    let left = 0,
      right = count - 1,
      changed = false;
    while (left <= right) {
      if (frustum.intersectsBox(bounds[left])) {
        left++;
      } else if (!frustum.intersectsBox(bounds[right])) {
        right--;
      } else {
        const temp = bounds[left];
        bounds[left] = bounds[right];
        bounds[right] = temp;
        swap(instanceMatrix, left, right);
        swap(instanceColor, left, right);
        left++;
        right--;
        changed = true;
      }
    }
    visibleCount = left;
    if (changed) {
      instanceMatrix.needsUpdate = true;
      instanceColor.needsUpdate = true;
    }
  };
}

// Forest children have identity transforms. Work in the root's local space
// so that a translated/rotated forest keeps the same conservative bounds.
export function cullForest(scene, root, meshes) {
  const batches = meshes.map(prepareBatch);
  const frustum = new Frustum();
  const matrix = new Matrix4();
  let previous;
  const before = scene.onBeforeRender;
  // Three uploads instance attributes before the individual mesh callbacks.
  // Prepare here, once for each view (including lake and glass reflections).
  scene.onBeforeRender = function (renderer, current, camera, target) {
    before.call(this, renderer, current, camera, target);
    if (!root.visible) return;
    matrix
      .multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
      .multiply(root.matrixWorld);
    if (previous && matrix.equals(previous)) return;
    previous ??= new Matrix4();
    previous.copy(matrix);
    frustum.setFromProjectionMatrix(matrix, camera.coordinateSystem, camera.reversedDepth);
    for (const update of batches) update(frustum);
  };
}
