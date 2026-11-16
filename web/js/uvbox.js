// BoxGeometry with world-scaled UVs (1 texture repeat per `tile` metres) so long walls/slabs don't stretch their texture.
// sx = width (x), sy = depth (map y), sz = height.
import * as THREE from 'three';
export function uvBox(sx, sy, sz, tile = 2) {
  const g = new THREE.BoxGeometry(sx, sz, sy), uv = g.attributes.uv;
  const dims = [[sy, sz], [sy, sz], [sx, sy], [sx, sy], [sx, sz], [sx, sz]];   // +x,-x,+y,-y,+z,-z faces (three axes)
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, uv.getX(i) * dims[f][0] / tile, uv.getY(i) * dims[f][1] / tile); }
  return g;
}
