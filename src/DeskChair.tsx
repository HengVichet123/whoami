import { Suspense, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Model } from './kit'

/* The gaming chair. It rolls out of the way when the visitor steps up to the desk, and back when they turn around. [x, z, direction it faces] */
const AT = [1.3, -0.62, 1.1], ASIDE = [0.18, 0.36, 2.2], TUCKED = [1.6, -0.98, 1.45] // tucked: out of the picture when you look at the sofa
export default function DeskChair({ aside, tucked, seated }: { aside: boolean; tucked: boolean; seated: boolean }) {
  const g = useRef<THREE.Group>(null), to = aside ? ASIDE : tucked ? TUCKED : AT, at = useRef([...to])
  useFrame((_, dt) => {
    const [x, z, r] = (at.current = at.current.map((a, i) => a + (to[i] - a) * (1 - Math.exp(-dt * 4))))
    g.current!.position.set(x, 0, z); g.current!.rotation.y = r
  })
  return <group ref={g}><Suspense fallback={null}><Model name="gchair" /></Suspense></group>
}
