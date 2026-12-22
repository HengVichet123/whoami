import { Suspense, useMemo } from 'react'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { Hotspot } from './Hotspot'
import { Lying } from './Lounge'
import land from './land.json'

/* What stands on the low chest under the window, in room coordinates. Low things only, so the window stays free. */
const TOP = 0.653
const metal = <meshStandardMaterial color="#c9a467" metalness={0.85} roughness={0.3} />

/** a small desk globe, with red dots on Phnom Penh and Toyohashi */
function Globe() {
  const map = useMemo(() => {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 512
    const g = c.getContext('2d')!; g.fillStyle = '#1d3a55'; g.fillRect(0, 0, 1024, 512)
    const dot = (lat: number, lon: number, r: number) => {
      const x = ((lon + 180) / 360) * 1024, y = ((90 - lat) / 180) * 512, w = Math.min(60, r / Math.max(0.12, Math.cos((lat * Math.PI) / 180)))
      g.beginPath(); g.ellipse(x, y, w, r, 0, 0, 7); g.fill()
    }
    g.fillStyle = '#e2cfa3'; for (const [a, b] of land as number[][]) dot(a, b, 5)
    g.fillStyle = '#e2483d'; dot(11.56, 104.92, 6); dot(34.77, 137.39, 6)
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8
    return t
  }, [])
  return (
    <Hotspot id="home">
      <group position={[1.05, TOP, -2.2]}>
        <mesh position={[0, 0.008, 0]} castShadow><cylinderGeometry args={[0.055, 0.062, 0.016, 40]} />{metal}</mesh>
        <mesh position={[0, 0.03, 0]} castShadow><cylinderGeometry args={[0.007, 0.011, 0.034, 20]} />{metal}</mesh>
        <group position={[0, 0.142, 0]} rotation={[0, 0, -0.41]}>
          <mesh rotation={[0, 0, Math.PI / 2]} castShadow><torusGeometry args={[0.099, 0.0035, 10, 60, Math.PI]} />{metal}</mesh>
          {[1, -1].map((k) => <mesh key={k} position={[0, k * 0.097, 0]}><cylinderGeometry args={[0.004, 0.004, 0.016, 12]} />{metal}</mesh>)}
          <mesh rotation={[0, (-205 * Math.PI) / 180, 0]} castShadow><sphereGeometry args={[0.089, 48, 32]} /><meshStandardMaterial map={map} roughness={0.45} /></mesh>
        </group>
      </group>
    </Hotspot>
  )
}

/** three books lying down, a ball of wool on top (the cat's) */
function Books() {
  const wool = useMemo(() => Array.from({ length: 16 }, (_, i) => new THREE.Euler(i * 1.9, i * 2.7, i * 0.8)), [])
  return (
    <group position={[0.3, TOP, -2.2]}>
      <Suspense fallback={null}><Lying id="b80" t={0.035} turn={0.05} /><Lying id="b66" t={0.039} y={0.035} turn={-0.1} /><Lying id="b04" t={0.0375} y={0.074} turn={0.14} /></Suspense>
      <group position={[-0.03, 0.111 + 0.04, 0]}>
        <mesh castShadow><sphereGeometry args={[0.038, 28, 20]} /><meshStandardMaterial color="#3f78c9" roughness={1} /></mesh>
        {wool.map((r, i) => <mesh key={i} rotation={r}><torusGeometry args={[0.0385, 0.0022, 6, 44]} /><meshStandardMaterial color={i % 2 ? '#5b93e0' : '#3769b3'} roughness={1} /></mesh>)}
      </group>
    </group>
  )
}

/** a camera, looking into the room */
function Camera() {
  const black = <meshStandardMaterial color="#1b1c1f" roughness={0.75} />, silver = <meshStandardMaterial color="#c3c7cd" metalness={0.75} roughness={0.32} />
  const ring = (r: number, d: number, z: number, m: React.ReactNode) => <mesh position={[0, -0.004, z]} rotation={[Math.PI / 2, 0, 0]} castShadow><cylinderGeometry args={[r, r, d, 40]} />{m}</mesh>
  return (
    <group position={[-0.42, TOP + 0.043, -2.2]} rotation={[0, 0.3, 0]}>
      <RoundedBox args={[0.142, 0.062, 0.042]} radius={0.008} position={[0, -0.012, 0]} castShadow>{black}</RoundedBox>
      <RoundedBox args={[0.142, 0.022, 0.042]} radius={0.007} position={[0, 0.026, 0]} castShadow>{silver}</RoundedBox>
      <RoundedBox args={[0.046, 0.022, 0.036]} radius={0.006} position={[0, 0.044, 0]} castShadow>{silver}</RoundedBox>
      <mesh position={[0.048, 0.041, 0]}><cylinderGeometry args={[0.009, 0.009, 0.01, 24]} />{silver}</mesh>
      <mesh position={[-0.05, 0.041, 0]}><cylinderGeometry args={[0.012, 0.012, 0.009, 24]} />{silver}</mesh>
      {ring(0.031, 0.014, 0.027, silver)}{ring(0.028, 0.026, 0.045, black)}{ring(0.0285, 0.004, 0.05, silver)}
      <mesh position={[0, -0.004, 0.05]} scale={[1, 1, 0.42]}><sphereGeometry args={[0.022, 28, 20]} /><meshStandardMaterial color="#17233f" roughness={0.04} metalness={0.5} /></mesh>
    </group>
  )
}
export default function OnDrawers() { return <><Globe /><Books /><Camera /></> }
