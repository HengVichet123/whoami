import { useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { Tube } from './GameLights'
import { Hotspot } from './Hotspot'

/* The low chest of drawers under the window. It stays below the window sill, so the view is free.
   Nine drawers that slide open with a click. */
const W = 2.4, H = 0.64, D = 0.42, C = (W - 0.04) / 3 // the whole chest; C = width of one drawer
const ROWS: [number, number][] = [[0.52, 0.17], [0.34, 0.17], [0.15, 0.19]] // middle height, front height
export default function Drawers() {
  const side = <meshStandardMaterial color="#1f2126" roughness={0.5} metalness={0.25} />
  return (
    <group position={[0.4, 0, -2.31]}>
      {[-1, 1].map((k) => <mesh key={k} position={[k * (W / 2 - 0.01), H / 2, 0]} castShadow><boxGeometry args={[0.02, H, D]} />{side}</mesh>)}
      <RoundedBox args={[W + 0.02, 0.024, D + 0.02]} radius={0.006} position={[0, H, 0]} castShadow receiveShadow>{side}</RoundedBox>
      <mesh position={[0, H / 2, -D / 2 + 0.01]}><boxGeometry args={[W, H, 0.02]} />{side}</mesh>
      <mesh position={[0, 0.02, 0]}><boxGeometry args={[W, 0.03, D - 0.03]} />{side}</mesh>
      <Tube at={[0, H - 0.017, D / 2 + 0.004]} size={[W - 0.01, 0.006, 0.006]} p={0.05} />
      {[-1, 1].map((k) => <mesh key={k} position={[k * (C / 2), H / 2, 0]}><boxGeometry args={[0.02, H - 0.02, D - 0.02]} />{side}</mesh>)}
      {[-1, 0, 1].map((k) => <group key={k} position={[k * C, 0, 0]}>{ROWS.map(([y, h], i) => <Drawer key={i} id={`drawer${k}${i}`} y={y} h={h} />)}</group>)}
    </group>
  )
}
function Drawer({ id, y, h }: { id: string; y: number; h: number }) {
  const [open, setOpen] = useState(false)
  const box = useRef<THREE.Group>(null)
  useFrame((_, dt) => { const g = box.current!; g.position.z += ((open ? 0.26 : 0) - g.position.z) * (1 - Math.exp(-dt * 7)) })
  const inside = <meshStandardMaterial color="#5b5f69" roughness={0.8} />, w = C - 0.05, long = D - 0.06
  return (
    <Hotspot id={id} hint={open ? 'Close the drawer' : 'Open the drawer'} label={[0, y + h / 2 + 0.03, D / 2 + 0.1]} act={() => setOpen((o) => !o)}>
      <group ref={box}>
        <RoundedBox args={[C - 0.012, h, 0.022]} radius={0.004} position={[0, y, D / 2 - 0.008]} castShadow receiveShadow><meshStandardMaterial color="#2d3037" roughness={0.45} metalness={0.2} /></RoundedBox>
        <mesh position={[0, y + h / 2 - 0.045, D / 2 + 0.014]} castShadow><boxGeometry args={[0.22, 0.012, 0.022]} /><meshStandardMaterial color="#8b919c" metalness={0.8} roughness={0.3} /></mesh>
        <mesh position={[0, y - h / 2 + 0.02, 0]} receiveShadow><boxGeometry args={[w, 0.01, long]} />{inside}</mesh>
        {[-1, 1].map((k) => <mesh key={k} position={[k * (w / 2 - 0.006), y - 0.02, 0]}><boxGeometry args={[0.012, h - 0.05, long]} />{inside}</mesh>)}
        <mesh position={[0, y - 0.02, -long / 2]}><boxGeometry args={[w, h - 0.05, 0.012]} />{inside}</mesh>
      </group>
    </Hotspot>
  )
}
