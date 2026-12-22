import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { useMemo } from 'react'
import { Hotspot } from './Hotspot'

/* A real button: it goes in when pressed. The icon is an SVG path (24 x 24) printed on it. */
export const D = {
  play: 'M8 4.5v15L20 12z', pause: 'M7 5h3.6v14H7zM13.4 5H17v14h-3.6z', prev: 'M6 5h2.5v14H6zM19 5v14L9.5 12z', next: 'M15.5 5H18v14h-2.5zM5 5v14l9.5-7z',
  minus: 'M5 10.6h14v2.8H5z', plus: 'M10.6 5h2.8v5.6H19v2.8h-5.6V19h-2.8v-5.6H5v-2.8h5.6z', menu: 'M4 5h7v6H4zM13 5h7v6h-7zM4 13h7v6H4zM13 13h7v6h-7z',
  power: 'M10.8 3h2.4v9h-2.4zM7.6 5.6l1.5 1.9a6 6 0 1 0 5.8 0l1.5-1.9a8.4 8.4 0 1 1-8.8 0z', ok: 'M4 5l7 7-7 7zM13 5h2.8v14H13zM18 5h2.8v14H18z',
}
const made: Record<string, THREE.Texture> = {}
function icon(d: string, ink: string) {
  const key = d + ink
  if (!made[key]) {
    const c = document.createElement('canvas'); c.width = c.height = 128
    const g = c.getContext('2d')!; g.scale(128 / 24, 128 / 24); g.fillStyle = ink; g.fill(new Path2D(d))
    made[key] = new THREE.CanvasTexture(c); made[key].colorSpace = THREE.SRGBColorSpace; made[key].anisotropy = 8
  }
  return made[key]
}
export function Button3({ id, hint, d, at, size, act, pad, color = '#3a2e25', ink = '#fbeedd' }: { id: string; hint: string; d: string; at: [number, number, number]; size: [number, number]; act: () => void; pad?: number; color?: string; ink?: string }) {
  const cap = useRef<THREE.Group>(null), pressed = useRef(0)
  const map = useMemo(() => icon(d, ink), [d, ink])
  const [w, h] = size, k = Math.min(w, h), deep = k * 0.22
  useFrame((_, dt) => { pressed.current = Math.max(0, pressed.current - dt * 5); cap.current!.position.z = -deep * 0.6 * Math.sin(pressed.current * Math.PI) })
  return (
    <group position={at}>
      <Hotspot id={id} hint={hint} label={[0, h * 0.5 + k * 0.45, deep]} act={() => { pressed.current = 1; act() }}>
        {pad && <mesh position={[0, 0, deep]}><planeGeometry args={[pad, pad * 1.5]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>}{/* easier to hit than it looks */}
        <group ref={cap}>
          <RoundedBox args={[w, h, deep * 2]} radius={deep * 0.7} castShadow><meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.4} roughness={0.5} /></RoundedBox>
          <mesh position={[0, 0, deep + 0.0004]}><planeGeometry args={[k * 0.62, k * 0.62]} /><meshBasicMaterial map={map} transparent toneMapped={false} depthWrite={false} /></mesh>
        </group>
      </Hotspot>
    </group>
  )
}
