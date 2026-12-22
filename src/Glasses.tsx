import { Suspense, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { Hotspot } from './Hotspot'
import { TOUCH } from './touch'
import { Zone, type Area } from './Rooms'

/* The AR glasses are a real thing: SyncGlass, the pair from my XR talk (syncglass_render_blender.py, exported as it is). Their front is -z. They lie where the visitor took them off, and a click puts them on; only then the digital things show.
   A spot: which room, how the page names it, the place, and which way they point. */
export const SPOTS: Record<string, { area: Area; name: string; at: [number, number, number]; turn: number }> = {
  desk: { area: 'main', name: 'on the desk', at: [2.03, 0.761, -1.14], turn: 1.95 },
  drawers: { area: 'main', name: 'on the drawers', at: [0.02, 0.653, -2.16], turn: 3.44 },
  shelf: { area: 'main', name: 'on the bookshelf', at: [-2.4, 1.166, 0.35], turn: -1.74 },
  sofa: { area: 'main', name: 'on the sofa', at: [0.56, 0.472, 1.93], turn: -0.24 },
  table: { area: 'main', name: 'on the coffee table', at: [0.17, 0.362, 0.94], turn: 0.94 },
  bed: { area: 'bed', name: 'on the bed', at: [-5.42, 0.588, -0.5], turn: -2.04 },
  toilet: { area: 'bath', name: 'on the toilet', at: [-5.28, 0.686, 1.4], turn: -3.31 },
  counter: { area: 'kitchen', name: 'in the kitchen', at: [5.86, 0.901, 1.42], turn: 1.75 },
}
const FACE = new THREE.Vector3(0, -0.02, -0.03)
export default function Glasses({ on, spot, area, put }: { on: boolean; spot: string; area: Area; put: () => void }) {
  const s = SPOTS[spot], g = useRef<THREE.Group>(null), k = useRef(on ? 1 : 0), lens = useRef<THREE.MeshPhysicalMaterial>(null)
  const t = useMemo(() => ({ p: new THREE.Vector3(), q: new THREE.Quaternion(), p0: new THREE.Vector3(), q0: new THREE.Quaternion(), up: new THREE.Vector3(0, 1, 0) }), [])
  useFrame(({ camera, clock }, dt) => {
    k.current += ((on ? 1 : 0) - k.current) * (1 - Math.exp(-dt * 6))
    const f = k.current, arc = Math.sin(Math.PI * Math.min(1, Math.max(0, f))) * 0.06
    t.p.copy(FACE).applyQuaternion(camera.quaternion).add(camera.position); t.q.copy(camera.quaternion)
    t.p0.set(...s.at); t.q0.setFromAxisAngle(t.up, s.turn)
    g.current!.position.lerpVectors(t.p0, t.p, f).y += arc; g.current!.quaternion.slerpQuaternions(t.q0, t.q, f)
    g.current!.visible = f < 0.93
    if (lens.current) lens.current.emissiveIntensity = 0.55 + 0.45 * Math.sin(clock.elapsedTime * 2.2) // the display in the lenses is awake
  })
  return <Zone shown={s.area === area}><group ref={g}><Hotspot id="glasses" hint="" act={put}><Suspense fallback={null}><Frame lens={lens} worn={on} /></Suspense></Hotspot></group></Zone>
}
function Frame({ lens, worn }: { worn: boolean; lens: React.MutableRefObject<THREE.MeshPhysicalMaterial | null> }) {
  const { scene } = useGLTF(`${import.meta.env.BASE_URL}room3d/glasses.glb`)
  const w = useRef(worn); w.current = worn
  const ray = useMemo(() => function (this: THREE.Mesh, r: THREE.Raycaster, h: THREE.Intersection[]) { if (!w.current) THREE.Mesh.prototype.raycast.call(this, r, h) }, []) // on the face they must not catch the clicks meant for the room
  const obj = useMemo(() => {
    const o = scene.clone(true)
    const glass = new THREE.MeshPhysicalMaterial({ color: '#9fc3cc', transparent: true, opacity: 0.45, roughness: 0.04, emissive: '#2fb4e8', emissiveIntensity: 0.5, side: THREE.DoubleSide, depthWrite: false })
    const parts: Record<string, THREE.Material> = {
      alu: new THREE.MeshPhysicalMaterial({ color: '#f4f5f7', roughness: 0.3, clearcoat: 0.3, clearcoatRoughness: 0.3 }), dark: new THREE.MeshStandardMaterial({ color: '#0f1013', roughness: 0.15 }),
      led: new THREE.MeshBasicMaterial({ color: '#7ff0ff', toneMapped: false }), glass,
    }
    lens.current = glass
    o.traverse((x) => { const m = x as THREE.Mesh; if (!m.isMesh) return; const n = (m.material as THREE.Material).name; m.material = parts[n] ?? parts.alu; m.castShadow = n !== 'glass'; m.raycast = ray })
    return o
  }, [scene, lens, ray])
  return <><primitive object={obj} /><mesh position={[0, 0.03, 0]} raycast={ray}><boxGeometry args={TOUCH ? [0.27, 0.12, 0.27] : [0.19, 0.09, 0.19]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh></> // a wider place to click
}
