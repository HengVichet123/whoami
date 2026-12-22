import { Suspense, useContext, useEffect, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Hotspot, last, SpotCtx } from './Hotspot'
import { TOUCH } from './touch'
import { Model } from './kit'
import { tv, useTV } from './tv'

/* The TV's remote. It lies on the coffee table; a click picks it up into the visitor's hand, where the buttons on the model work: see Key.
   A click on the remote itself, or anywhere else, puts it back. `away` = the visitor left the room or does something else, so it goes back too. */
const REST = new THREE.Vector3(0.4, 0.378, 0.98), FLAT = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, -0.95))
const HAND = new THREE.Vector3(0.012, -0.15, -0.5), TILT = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.42, 0.06, 0.03))
export default function Remote({ away }: { away: boolean }) {
  const [held, setHeld] = useState(false), t = useTV()
  useEffect(() => { if (away) setHeld(false) }, [away])
  const g = useRef<THREE.Group>(null), k = useRef(0), p = useRef(new THREE.Vector3()), q = useRef(new THREE.Quaternion())
  const { narrow } = useContext(SpotCtx)
  useFrame(({ camera }, dt) => {
    k.current += ((held ? 1 : 0) - k.current) * (1 - Math.exp(-dt * 9))
    p.current.copy(HAND); if (TOUCH) { p.current.z *= narrow ? 0.53 : 0.44; p.current.y = narrow ? -0.095 : -0.05; if (!narrow) p.current.x = 0.1 } p.current.z *= Math.tan((55 / 360) * Math.PI) / Math.tan(((camera as THREE.PerspectiveCamera).fov / 360) * Math.PI); p.current.applyQuaternion(camera.quaternion).add(camera.position)
    q.current.copy(camera.quaternion).multiply(TILT)
    g.current!.position.lerpVectors(REST, p.current, k.current)
    g.current!.quaternion.slerpQuaternions(FLAT, q.current, k.current)
  })
  const key = (id: string, hint: string, x: number, y: number, act: () => void, arc?: number) =>
    <Key id={`remote-${id}`} hint={hint} at={[x, y, 0.016]} arc={arc} act={held ? act : () => setHeld(true)} />
  return (
    <group ref={g} onPointerMissed={(e) => { if (held) { last.put = e.timeStamp; setHeld(false) } }}>
      <Hotspot id="remote" hint={held ? '' : 'Pick up the TV remote'} label={held ? [0, -0.085, 0.01] : [0, 0, 0.09]} act={() => { if (!(held && TOUCH)) setHeld((h) => !h) }}>
        <Suspense fallback={null}><Model name="remote" position={[0, -0.095, 0]} /></Suspense>
      </Hotspot>
      {key('power', 'On and off', 0.0145, 0.077, tv.power)}
      {key('menu', t.id ? 'All trailers' : t.tab === 'music' ? 'Trailers' : 'Music', 0, 0.077, tv.menu)}
      {key('prev', 'Back', 0, 0.04, () => tv.step(-1), Math.PI)}
      {key('ok', 'Play or pause', 0, 0.04, tv.ok)}
      {key('next', 'Next', 0, 0.04, () => tv.step(1), 0)}
      {key('up', 'Louder', -0.0145, 0.0105, () => tv.louder(10))}
      {key('down', 'Quieter', -0.0145, -0.006, () => tv.louder(-10))}
    </group>
  )
}

/** The place of one button on the model: a small round one, or with `arc` a quarter of the big ring. It lights up under the pointer and dips when pressed. */
function Key({ id, hint, at, arc, act }: { id: string; hint: string; at: [number, number, number]; arc?: number; act: () => void }) {
  const { active, glasses } = useContext(SpotCtx), mat = useRef<THREE.MeshBasicMaterial>(null), down = useRef(0)
  useFrame((_, dt) => {
    down.current = Math.max(0, down.current - dt * 4)
    mat.current!.color.set(down.current > 0 ? '#000000' : '#8fdcff'); mat.current!.opacity = down.current > 0 ? down.current * 0.6 : active === id && glasses ? 0.45 : 0
  })
  return (
    <group position={at}>
      <Hotspot id={id} hint={hint} label={[0, 0.02, 0.004]} act={() => { down.current = 1; act() }}>
        <mesh>
          {arc === undefined ? <circleGeometry args={[TOUCH ? 0.0083 : 0.0074, 32]} /> : <ringGeometry args={[0.0095, 0.0225, 24, 1, arc - Math.PI / 4, Math.PI / 2]} />}
          <meshBasicMaterial ref={mat} transparent opacity={0} depthWrite={false} toneMapped={false} />
        </mesh>
      </Hotspot>
    </group>
  )
}
