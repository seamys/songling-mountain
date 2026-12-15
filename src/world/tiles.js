import { Box3, BufferAttribute, BufferGeometry, Group, Mesh, Sphere, Vector3 } from 'three';

const worldBounds = new Box3();

class TerrainTile extends Mesh {
  intersectsFrustum(frustum) {
    // The grid gets much coarser at the horizon. A sphere around a long,
    // narrow tile can reach all the way back to the camera.
    return frustum.intersectsBox(
      worldBounds.copy(this.geometry.boundingBox).applyMatrix4(this.matrixWorld)
    );
  }
}

function tileGeometry(attributes, stride, x0, z0, x1, z1) {
  const geometry = new BufferGeometry();
  for (const [key, buffer] of attributes) geometry.setAttribute(key, buffer);

  // Refer to the original vertices even on shared edges. No global index,
  // copied vertices or tile-local normal calculation is needed.
  const Index = z1 * stride + x1 < 65535 ? Uint16Array : Uint32Array;
  const indices = new Index(6 * (x1 - x0) * (z1 - z0));
  let write = 0;
  for (let z = z0; z < z1; z++) {
    let a = z * stride + x0;
    for (let x = x0; x < x1; x++, a++) {
      const b = a + stride;
      // Match PlaneGeometry winding and the diagonal used by road sampling.
      indices[write++] = a;
      indices[write++] = b;
      indices[write++] = a + 1;
      indices[write++] = b;
      indices[write++] = b + 1;
      indices[write++] = a + 1;
    }
  }
  geometry.setIndex(new BufferAttribute(indices, 1));

  // BufferGeometry.computeBoundingBox would scan the entire shared attribute
  // for each tile. Include both boundary rows and all jittered interior points.
  const box = new Box3(),
    vertex = new Vector3();
  for (let z = z0; z <= z1; z++) {
    for (let i = z * stride + x0, end = z * stride + x1; i <= end; i++) {
      box.expandByPoint(vertex.fromBufferAttribute(geometry.attributes.position, i));
    }
  }
  geometry.boundingBox = box;
  geometry.boundingSphere = box.getBoundingSphere(new Sphere());
  return geometry;
}

/** Split a static, row-major square heightfield into independently culled draws. */
export function terrainTiles(geo, mat) {
  const n = Math.sqrt(geo.attributes.position?.count);
  if (!Number.isInteger(n) || n < 2 || geo.attributes.position.itemSize !== 3) {
    throw new RangeError('Terrain needs a square grid of at least 2 × 2 XYZ vertices');
  }
  const ground = new Group();
  ground.name = '高山峡谷';
  const attributes = Object.entries(geo.attributes);
  // The 1466-cell terrain uses 10 × 10 tiles. Splitting by cell count keeps
  // each draw similarly sized despite the nonuniform world-space spacing.
  const divisions = Math.min(10, Math.ceil((n - 1) / 64));
  const cuts = Array.from({ length: divisions + 1 }, (_, i) => Math.round((i * (n - 1)) / divisions));
  for (let z = 0; z < divisions; z++) {
    for (let x = 0; x < divisions; x++) {
      const geometry = tileGeometry(attributes, n, cuts[x], cuts[z], cuts[x + 1], cuts[z + 1]);
      const tile = new TerrainTile(geometry, mat);
      tile.receiveShadow = true;
      tile.matrixAutoUpdate = false;
      ground.add(tile);
    }
  }
  return ground;
}
