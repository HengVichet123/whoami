import { Suspense, useEffect, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html, useTexture } from '@react-three/drei'
import * as THREE from 'three'
import { Plane } from './GameLights'
import { Hotspot } from './Hotspot'
import { useLight } from './Screens'

/* The digital picture over the bed. Add a picture: put the file in public/art and a line here; y = which part of a tall picture shows (0 = bottom, 1 = top).
   A click shows the next one, and after the last one the panel goes off. With the glasses on you can pick. It goes off and on with the light of the room; in the sleeping light only the glow behind it stays. */
const PICS = [
  { file: 'milkyway', name: 'Milky Way', y: 0.5 }, { file: 'glow', name: 'Deep blue', y: 0.5 }, { file: 'city', name: 'City at dusk', y: 0.5 },
  { file: 'aurora', name: 'Northern lights', y: 0.5 }, { file: 'sunset', name: 'Red evening', y: 0.5 }, { file: 'coast', name: 'Coast from space', y: 0.5 },
]
const W = 1.5, H = 0.86
export default function Panel({ at, turn, awake, soft }: { at: [number, number, number]; turn: number; awake: boolean; soft: boolean }) {
  const [i, setI] = useState(0), [on, setOn] = useState(awake), light = useLight('panel', false)
  useEffect(() => setOn(awake), [awake])
  const step = (d: number) => { setOn(true); setI((v) => (v + d + PICS.length) % PICS.length) }
  const click = () => { if (!on) setOn(true); else if (i === PICS.length - 1) { setOn(false); setI(0) } else step(1) }
  return (
    <group position={at} rotation={[0, turn, 0]}>
      {(on || soft) && <Plane kind="halo" at={[0, 0, -0.018]} size={[3.3, 2.1]} b={[W / 2 - 0.05, H / 2 - 0.05]} />}
      <Hotspot id="panel" hint="" act={click}>
        <mesh castShadow><boxGeometry args={[W + 0.03, H + 0.03, 0.028]} /><meshStandardMaterial color="#0c0d10" roughness={0.35} metalness={0.4} /></mesh>
        <mesh position={[0, 0, 0.0145]}><planeGeometry args={[W, H]} /><meshStandardMaterial color="#07080a" roughness={0.18} metalness={0.2} /></mesh>
        <Suspense fallback={null}><Screen i={i} on={on} /></Suspense>
      </Hotspot>
      {light.show && (
        <Html transform position={[W / 2 + 0.36, 0, 0.12]} rotation={[0, 0.12, 0]} distanceFactor={(0.56 * 400) / 210} zIndexRange={[18, 14]}>
          <div className="lit" style={{ width: 210 }} {...light.panel}>
            {PICS.map((p, k) => <button key={p.file} type="button" aria-pressed={on && k === i} onClick={() => { setI(k); setOn(true) }}>{p.name}</button>)}
            <button type="button" aria-pressed={!on} onClick={() => setOn(!on)}>{on ? 'Turn off' : 'Turn on'}</button>
          </div>
        </Html>
      )}
    </group>
  )
}

/** one picture melts into the next */
function Screen({ i, on }: { i: number; on: boolean }) {
  const maps = useTexture(PICS.map((p) => `${import.meta.env.BASE_URL}art/${p.file}.jpg`), (all) => (all as THREE.Texture[]).forEach((t, k) => {
    const a = (t.image as HTMLImageElement).width / (t.image as HTMLImageElement).height, want = W / H // fill the panel, cut what is too much
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8
    if (a < want) { t.repeat.set(1, a / want); t.offset.set(0, (1 - a / want) * PICS[k].y) } else { t.repeat.set(want / a, 1); t.offset.set((1 - want / a) / 2, 0) }
  })) as THREE.Texture[]
  const mats = useRef<(THREE.MeshBasicMaterial | null)[]>([])
  useFrame((_, dt) => mats.current.forEach((m, k) => {
    if (!m) return
    m.opacity += ((on && k === i ? 1 : 0) - m.opacity) * (1 - Math.exp(-dt * 5))
    m.visible = m.opacity > 0.004
  }))
  return <>{maps.map((map, k) => <mesh key={PICS[k].file} position={[0, 0, 0.0155 + k * 0.0003]} renderOrder={3 + k}><planeGeometry args={[W, H]} /><meshBasicMaterial ref={(m) => { mats.current[k] = m }} map={map} transparent opacity={k === 0 && on ? 1 : 0} depthWrite={false} color="#d8d8d8" toneMapped={false} /></mesh>)}</>
}
