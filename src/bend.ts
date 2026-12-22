import * as THREE from 'three'
/** A plate w x h (depth d, 0 = only the front) bent around the viewer with radius R: the shape of a curved monitor. */
export function bent(w: number, h: number, d: number, R: number) {
  const g = d ? new THREE.BoxGeometry(w, h, d, 32, 1, 1) : new THREE.PlaneGeometry(w, h, 32, 1)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) { const a = p.getX(i) / R, r = R - p.getZ(i); p.setXYZ(i, r * Math.sin(a), p.getY(i), R - r * Math.cos(a)) }
  g.computeVertexNormals()
  return g
}
