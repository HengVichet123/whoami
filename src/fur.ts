import * as THREE from 'three'
/* Fur: the same skin is drawn many times, each layer a little further out, and every layer keeps only the hairs that reach it. */
export const FUR_LAYERS = 32
export type Sdf = (x: number, y: number, z: number) => number

export function furMaterial(comb: [number, number, number], breath: { value: number }) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 })
  m.onBeforeCompile = (s) => {
    s.uniforms.uComb = { value: new THREE.Vector3(...comb) }; s.uniforms.uB = breath
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec3 aRest; attribute float aLen, aBreath; uniform vec3 uComb; uniform float uB; varying float vH; varying vec3 vQ;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vH = float(gl_InstanceID) / ${FUR_LAYERS - 1}.0; vQ = aRest;
      // tufts: neighbouring hairs lean together, a little differently from the next tuft, and are not all the same length
      vec3 w = vec3(sin(aRest.z * 210. + aRest.y * 90.), sin(aRest.x * 190. + aRest.z * 120.), sin(aRest.y * 230. + aRest.x * 100.)), lean = uComb + w * .55;
      float hair = aLen * (.82 + .3 * sin(aRest.x * 150. + w.x * 1.5) * sin(aRest.z * 170. + aRest.y * 130.));
      transformed += normal * aBreath * uB + (normal * (1. - .25 * vH) + (lean - normal * dot(lean, normal)) * 1.25 * vH) * hair * vH;`)
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying float vH; varying vec3 vQ;
      float rnd(vec3 p){ p = fract(p * vec3(.1031, .11369, .13787)); p += dot(p, p.yzx + 19.19); return fract((p.x + p.y) * p.z); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec3 q = vQ * 540.; float r = rnd(floor(q) + 71.), far = smoothstep(.9, 2.2, length(fwidth(q)));
      if (vH > 0.) { if (vH > mix(.25 + r * .75, .6, far)) discard; if (far < .6 && length(fract(q) - .5) > .74 - vH * .46) discard; }
      diffuseColor.rgb *= mix(mix(.36, 1.16, vH) * (.78 + .42 * r), .93, far * .8);`)
  }
  return m
}

/** Turns a soft shape (negative inside) into a mesh (surface nets), with colour, hair length and breathing for every point. */
export function grow(f: Sdf, lo: [number, number, number], hi: [number, number, number], h: number, coat: (p: THREE.Vector3, c: THREE.Color) => void, len: (p: THREE.Vector3) => number, breathe: (p: THREE.Vector3) => number) {
  const n = lo.map((a, i) => Math.ceil((hi[i] - a) / h) + 1), at = (i: number, j: number, k: number) => i + n[0] * (j + n[1] * k)
  const v = new Float32Array(n[0] * n[1] * n[2]), id = new Int32Array(v.length).fill(-1)
  for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) v[at(i, j, k)] = f(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h)
  const pos: number[] = [], idx: number[] = []
  for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) {
    let c = 0, x = 0, y = 0, z = 0
    const edge = (a: number[], b: number[]) => { // where the surface crosses this edge of the cell
      const p = v[at(i + a[0], j + a[1], k + a[2])], q = v[at(i + b[0], j + b[1], k + b[2])]
      if (p < 0 === q < 0) return
      const t = p / (p - q); c++; x += a[0] + (b[0] - a[0]) * t; y += a[1] + (b[1] - a[1]) * t; z += a[2] + (b[2] - a[2]) * t
    }
    for (const u of [0, 1]) for (const w of [0, 1]) { edge([0, u, w], [1, u, w]); edge([u, 0, w], [u, 1, w]); edge([u, w, 0], [u, w, 1]) }
    if (c) { id[at(i, j, k)] = pos.length / 3; pos.push(lo[0] + (i + x / c) * h, lo[1] + (j + y / c) * h, lo[2] + (k + z / c) * h) }
  }
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => { if (flip) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d) }
  for (let k = 1; k < n[2] - 1; k++) for (let j = 1; j < n[1] - 1; j++) for (let i = 1; i < n[0] - 1; i++) {
    const s = v[at(i, j, k)] < 0
    if (s !== v[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], !s)
    if (s !== v[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], !s)
    if (s !== v[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], !s)
  }
  const count = pos.length / 3, nor = new Float32Array(count * 3), col = new Float32Array(count * 3), L = new Float32Array(count), B = new Float32Array(count)
  const p = new THREE.Vector3(), g = new THREE.Vector3(), c = new THREE.Color(), e = h * 0.5
  for (let i = 0; i < count; i++) {
    p.fromArray(pos, i * 3)
    g.set(f(p.x + e, p.y, p.z) - f(p.x - e, p.y, p.z), f(p.x, p.y + e, p.z) - f(p.x, p.y - e, p.z), f(p.x, p.y, p.z + e) - f(p.x, p.y, p.z - e)).normalize().toArray(nor, i * 3)
    coat(p, c); c.toArray(col, i * 3); L[i] = len(p); B[i] = breathe(p)
  }
  const out = new THREE.BufferGeometry(), P = new Float32Array(pos)
  out.setIndex(idx)
  out.setAttribute('position', new THREE.BufferAttribute(P, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); out.setAttribute('aRest', new THREE.BufferAttribute(P.slice(), 3))
  out.setAttribute('color', new THREE.BufferAttribute(col, 3)); out.setAttribute('aLen', new THREE.BufferAttribute(L, 1)); out.setAttribute('aBreath', new THREE.BufferAttribute(B, 1))
  return out
}
