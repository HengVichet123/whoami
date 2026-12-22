import { useMemo } from 'react'
import * as THREE from 'three'
import { Lit, Tube } from './GameLights'

/* The gaming desk: a black carbon top that curves in where you sit, light along that curve, and angled metal legs.
   Built in the desk's own frame: the wall behind is z = -2.5, the top is at y = 0.76. */
const W = 1.41, BACK = -2.455, IN = -1.5, OUT = -1.4 // half width; back edge; front edge in the middle and at the ends
const LEG = -0.08 // how far the legs stand out from the drawing below
const Y0 = 0.715, LEG_Z = [-1.56, -2.32]

function carbon() {
  const c = document.createElement('canvas'); c.width = c.height = 64
  const g = c.getContext('2d')!
  for (let x = 0; x < 4; x++) for (let y = 0; y < 4; y++) { // a twill weave
    const up = (x + y) % 4 < 2, r = g.createLinearGradient(x * 16, y * 16, up ? x * 16 + 16 : x * 16, up ? y * 16 : y * 16 + 16)
    r.addColorStop(0, up ? '#2b2d33' : '#17181c'); r.addColorStop(0.5, up ? '#363940' : '#1f2025'); r.addColorStop(1, up ? '#2b2d33' : '#17181c')
    g.fillStyle = r; g.fillRect(x * 16, y * 16, 16, 16)
  }
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(22, 22); t.anisotropy = 16; t.colorSpace = THREE.SRGBColorSpace
  return t
}
function make() {
  // seen from above; the shape's y is -z
  const s = new THREE.Shape(), r = 0.06
  s.moveTo(-W, -OUT + r); s.quadraticCurveTo(-W, -OUT, -W + r, -OUT)
  s.lineTo(-0.95, -OUT); s.bezierCurveTo(-0.8, -OUT, -0.76, -IN, -0.6, -IN); s.lineTo(0.6, -IN); s.bezierCurveTo(0.76, -IN, 0.8, -OUT, 0.95, -OUT); s.lineTo(W - r, -OUT)
  s.quadraticCurveTo(W, -OUT, W, -OUT + r); s.lineTo(W, -BACK); s.lineTo(-W, -BACK); s.closePath()
  const top = new THREE.ExtrudeGeometry(s, { depth: 0.033, bevelThickness: 0.006, bevelSize: 0.005, bevelSegments: 3, curveSegments: 24 })
  top.rotateX(-Math.PI / 2); top.translate(0, Y0 + 0.006, 0)
  const y = Y0 - 0.005, v = (x: number, z: number) => new THREE.Vector3(x, y, z - 0.008), path = new THREE.CurvePath<THREE.Vector3>()
  path.add(new THREE.LineCurve3(v(-W + 0.04, OUT), v(-0.95, OUT))); path.add(new THREE.CubicBezierCurve3(v(-0.95, OUT), v(-0.8, OUT), v(-0.76, IN), v(-0.6, IN)))
  path.add(new THREE.LineCurve3(v(-0.6, IN), v(0.6, IN))); path.add(new THREE.CubicBezierCurve3(v(0.6, IN), v(0.76, IN), v(0.8, OUT), v(0.95, OUT))); path.add(new THREE.LineCurve3(v(0.95, OUT), v(W - 0.04, OUT)))
  const strip = new THREE.TubeGeometry(path, 200, 0.006, 8)
  // one leg from the front, right side: it bends in at the knee
  const l = new THREE.Shape()
  l.moveTo(1.4, Y0); l.lineTo(1.26, Y0); l.lineTo(1.06, 0.38); l.lineTo(1.26, 0.03); l.lineTo(1.4, 0.03); l.lineTo(1.19, 0.38); l.closePath()
  const leg = new THREE.ExtrudeGeometry(l, { depth: 0.06, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 2 })
  leg.translate(LEG, 0, -0.03)
  return { top, strip, leg, map: carbon() }
}
export default function Desk() {
  const { top, strip, leg, map } = useMemo(make, [])
  const metal = <meshStandardMaterial color="#2b2e35" metalness={0.45} roughness={0.42} side={THREE.DoubleSide} />
  const lean = (x0: number, y0: number, x1: number, y1: number, p: number) =>
    <Tube at={[(x0 + x1) / 2, (y0 + y1) / 2, LEG_Z[0] + 0.036]} turn={[0, 0, Math.atan2(y1 - y0, x1 - x0)]} size={[Math.hypot(x1 - x0, y1 - y0), 0.008, 0.006]} p={p} run={0.25} />
  return (
    <group>
      <mesh geometry={top} castShadow receiveShadow><meshStandardMaterial map={map} roughness={0.5} metalness={0.15} /></mesh>
      <mesh geometry={strip} raycast={() => null}><Lit kind="tube" p={0.1} b={[1, 0]} /></mesh>
      {[1, -1].map((side) => (
        <group key={side} rotation={[0, side > 0 ? 0 : Math.PI, 0]} position={[0, 0, side > 0 ? 0 : LEG_Z[0] + LEG_Z[1]]}>{/* turned, not mirrored: front and back legs are the same */}
          {LEG_Z.map((z) => <mesh key={z} geometry={leg} position={[0, 0, z]} castShadow receiveShadow>{metal}</mesh>)}
          <mesh position={[1.33 + LEG, 0.02, (LEG_Z[0] + LEG_Z[1]) / 2]} castShadow><boxGeometry args={[0.14, 0.036, 0.92]} />{metal}</mesh>
          <mesh position={[1.33 + LEG, Y0 - 0.018, (LEG_Z[0] + LEG_Z[1]) / 2]}><boxGeometry args={[0.14, 0.03, 0.8]} />{metal}</mesh>
        </group>
      ))}
      {[1, -1].map((s) => <group key={s}>{lean(s * (1.33 + LEG), 0.68, s * (1.125 + LEG), 0.385, 0.2)}{lean(s * (1.125 + LEG), 0.375, s * (1.33 + LEG), 0.05, 0.45)}</group>)}
      {/* the beam that holds both sides, and the cable tray */}
      <mesh position={[0, 0.63, -2.32]} castShadow><boxGeometry args={[2.14, 0.09, 0.05]} />{metal}</mesh>
      <mesh position={[0, 0.655, -2.22]}><boxGeometry args={[1.5, 0.012, 0.16]} />{metal}</mesh>
    </group>
  )
}
