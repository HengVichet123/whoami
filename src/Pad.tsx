import { TOUCH } from './touch'
import { Suspense, useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { pad } from './Game'
import { Hotspot } from './Hotspot'
import { Model } from './kit'
import { tv } from './tv'

/* The controller of the game console. It lies on the coffee table; a click takes it into both hands and starts the game on the TV.
   A click on it, or anywhere else, puts it down again. */
const REST = new THREE.Vector3(0.27, 0.394, 1.29), FLAT = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), 2.2)
const HAND = new THREE.Vector3(0, -0.15, -0.42), X = new THREE.Vector3(1, 0, 0), TURN = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI)
export default function Pad({ held, take, drop }: { held: boolean; take: () => void; drop: () => void }) {
  const g = useRef<THREE.Group>(null), k = useRef(0), p = useRef(new THREE.Vector3()), q = useRef(new THREE.Quaternion()), tip = useRef(new THREE.Quaternion())
  useEffect(() => { tv.play5(held) }, [held])
  useFrame(({ camera }, dt) => {
    k.current += ((held ? 1 : 0) - k.current) * (1 - Math.exp(-dt * 7))
    const push = Math.max(0, 1 - (performance.now() - pad.pressed) / 130) // dips a little when the button goes down
    const pc = camera as THREE.PerspectiveCamera
    p.current.copy(HAND); p.current.z *= Math.tan((55 / 360) * Math.PI) / Math.tan((pc.fov / 360) * Math.PI) // the eyes focus on the TV: the hands keep their size
    p.current.y -= push * 0.006; p.current.applyQuaternion(camera.quaternion).add(camera.position)
    q.current.copy(camera.quaternion).multiply(tip.current.setFromAxisAngle(X, 0.72 + push * 0.05)).multiply(TURN)
    g.current!.position.lerpVectors(REST, p.current, k.current); g.current!.quaternion.slerpQuaternions(FLAT, q.current, k.current)
  })
  return (
    <group ref={g}>
      <Hotspot id="game" hint="Play a game" label={[0, 0.12, 0]} act={() => { if (!held) take(); else if (!(TOUCH && pad.busy)) drop() }}>
        <Suspense fallback={null}><Model name="pad" position={[0, 0, -0.05]} rotation={[Math.PI / 2, 0, 0]} /></Suspense>
      </Hotspot>
    </group>
  )
}
