import { Suspense, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF, useTexture } from '@react-three/drei'
import * as THREE from 'three'
import { flow, U } from './rgb'

/* The sign over the bookshelf: letters of thick coloured glass on short pins, two centimetres off the wall, with a light strip hidden behind them.
   The glass keeps its colour in any light, and its edges catch the light of the strip, so the word can always be read. */
const W = 2.1, H = 1.05 // the light on the wall; the word itself is half as wide
export default function Sign() {
  return <Suspense fallback={null}><Letters /></Suspense>
}
function Letters() {
  const { scene } = useGLTF(`${import.meta.env.BASE_URL}room3d/sign.glb`), map = useTexture(`${import.meta.env.BASE_URL}room3d/sign_glow.jpg`)
  const word = useMemo(() => {
    const o = new THREE.Group()
    // glass is drawn twice: its far sides first, then the near ones
    const glass = [THREE.BackSide, THREE.FrontSide].map((side) => {
      const m = new THREE.MeshPhysicalMaterial({ color: '#ffffff', transparent: true, side, depthWrite: side === THREE.FrontSide, roughness: 0.3, specularIntensity: 0.35 })
      m.onBeforeCompile = (h) => {
        Object.assign(h.uniforms, { uC: U.uC, uT: U.uT, uK: U.uK })
        h.vertexShader = h.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt; varying float vEdge;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = position; vEdge = 1. - abs(normal.z);')
        h.fragmentShader = h.fragmentShader.replace('#include <common>', `#include <common>
          varying vec3 vAt; varying float vEdge; uniform vec3 uC[4]; uniform float uT, uK;
          vec3 tint() { float x = fract(${(0.3).toFixed(2)} + vAt.x / ${W.toFixed(2)} * .45 + uT) * 4.; int i = int(floor(x)); float f = smoothstep(0., 1., fract(x));
            vec3 a = i == 0 ? uC[0] : i == 1 ? uC[1] : i == 2 ? uC[2] : uC[3]; vec3 b = i == 0 ? uC[1] : i == 1 ? uC[2] : i == 2 ? uC[3] : uC[0]; return mix(a, b, f); }`)
          .replace('#include <color_fragment>', `vec3 hue = tint(); diffuseColor.rgb = hue * mix(.62, .9, vEdge); diffuseColor.a = mix(${side === THREE.FrontSide ? '.5' : '.35'}, .92, vEdge);`)
          .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += hue * (vEdge * 1.1 + .16) * (.12 + min(uK, 1.4)) + vec3(1.) * vEdge * .22 * min(uK, 1.);')
      }
      m.customProgramCacheKey = () => `sign${side}`
      return m
    })
    scene.traverse((x) => { const m = x as THREE.Mesh; if (m.isMesh) glass.forEach((mat, k) => { const c = new THREE.Mesh(m.geometry, mat); c.renderOrder = 2 + k; c.castShadow = k === 1; c.raycast = () => {}; o.add(c) }) })
    return o
  }, [scene])
  const geo = useMemo(() => { const p = new THREE.PlaneGeometry(W, H, 24, 1); p.setAttribute('color', new THREE.BufferAttribute(new Float32Array(p.attributes.position.count * 3), 3)); return p }, [])
  const glow = useRef<THREE.MeshBasicMaterial>(null), c = useMemo(() => new THREE.Color(), [])
  useFrame(() => { // the colours run along the word, as on the strips
    const col = geo.attributes.color as THREE.BufferAttribute, x = geo.attributes.position
    for (let i = 0; i < col.count; i++) { flow(0.3 + (x.getX(i) / W) * 0.45, c); col.setXYZ(i, c.r, c.g, c.b) }
    col.needsUpdate = true; glow.current!.opacity = Math.min(1, U.uK.value)
  })
  return (
    <group position={[-2.696, 2.2, 0.35]} rotation={[0, Math.PI / 2, 0]}>
      <mesh geometry={geo} raycast={() => null} renderOrder={1}><meshBasicMaterial ref={glow} map={map} vertexColors transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} /></mesh>
      <primitive object={word} position={[0, 0, 0.046]} />
    </group>
  )
}
