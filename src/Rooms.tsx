import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { Reflector } from 'three/examples/jsm/objects/Reflector.js'
import { Hotspot } from './Hotspot'
import { CeilingLights, Lit, Plane, Tube } from './GameLights'
import { Clock } from './Wall'
import Panel from './Panel'
import { Stickers } from './Stickers'
import { Carpet, Cloth, Curtains, Model, mix, ShowerCurtain, Switch, useTiled } from './kit'

/* The other rooms. Both lie behind the left wall of the living room: the bedroom has the same window side, the bathroom is behind it.
   Only the room you are in is drawn. */
type V = [number, number, number]
export type Area = 'main' | 'bed' | 'bath' | 'kitchen'
/** x, z = where the door is; side = on which side of it the living room lies (1 = towards +x) */
export const DOORS = { bed: { x: -2.75, z: -1.75, side: 1, name: 'bedroom' }, bath: { x: -2.75, z: 1.95, side: 1, name: 'bathroom' }, kitchen: { x: 3.05, z: 1.98, side: -1, name: 'kitchen' } }
/** where the bedroom's lamps stand in the sleeping light: strength, reach, place in the loop of colours */
export const SOFT: Record<'bed' | 'bath' | 'kitchen', [V, number, number, number][]> = { // the last number: place in the colour loop; -1 = the warm white light of the mirror, always on
  bed: [[[-6.2, 2.1, -0.9], 2.6, 5.5, 0.1], [[-5.3, 0.45, 0.35], 1.5, 4, 0.45], [[-5.3, 0.45, -2.15], 1.5, 4, 0.8]],
  bath: [[[-3.9, 2.5, 2.1], 2, 5, 0.1], [[-6.0, 2.75, 2.05], 0.9, 4, 0.5], [[-3.9, 1.6, 1.72], 0.8, 3, -1]],
  kitchen: [[[4.5, 2.4, 0.3], 2.8, 6.5, 0.1], [[4.2, 1.3, -1.6], 1.3, 4, 0.5], [[5.62, 1.4, 1.1], 0.9, 3, -1]],
}
/** Both small rooms are built with the shared wall at x = -4.45, then moved here as one block. */
export const MOVE = 1.7
const DW = 0.82, DH = 2.05 // size of a doorway
/** position, strength, reach, colour of the three lamps in each room */
export const AREA_LIGHTS: Record<Area, [V, number, number, string][]> = {
  main: [[[0.15, 2.6, 0.1], 3, 8, '#ffdcab'], [[-1.1, 2.35, 0.4], 4.4, 9, '#ffe4bf'], [[1.5, 2.35, 0.5], 3.3, 8, '#ffe4bf']],
  bed: [[[-4.6, 2.5, -0.7], 6.4, 9, '#ffe4bf'], [[-5.4, 2.4, 0.1], 0.9, 5, '#ffe4bf'], [[-6.5, 1.0, -2.05], 0.9, 3.4, '#ffc98a']],
  bath: [[[-4.4, 2.6, 2.05], 3.6, 7, '#ffe4bf'], [[-3.9, 1.6, 1.72], 0.8, 3, '#ffe4bf'], [[-6.3, 2.4, 2.1], 1.4, 4, '#ffe4bf']],
  kitchen: [[[4.6, 2.6, 0.4], 5.5, 9, '#ffe4bf'], [[5.62, 1.4, 1.1], 0.7, 2.6, '#ffe4bf'], [[4.3, 2.3, -1.4], 1.6, 5, '#ffe4bf']],
}

/** A room that can be hidden. Hidden things must not answer the pointer either (see useOnlyVisible). */
export const Zone = ({ shown, children }: { shown: boolean; children: React.ReactNode }) => <group visible={shown} userData={{ zone: true }}>{children}</group>
export function useOnlyVisible() {
  const setEvents = useThree((s) => s.setEvents)
  useEffect(() => {
    setEvents({ filter: (hits) => hits.filter((h) => { for (let o: THREE.Object3D | null = h.object; o; o = o.parent) if (o.userData.zone && !o.visible) return false; return true }) })
  }, [setEvents])
}

/** a wall along z with doorways in it; face = 1 looks to +x, -1 to -x */
export function DoorWall({ x, from, to, doors, face, h = 2.9, children }: { x: number; from: number; to: number; doors: number[]; face: 1 | -1; h?: number; children: React.ReactNode }) {
  const part = (a: number, b: number, y0: number, k: string) => <mesh key={k} position={[x, (y0 + h) / 2, (a + b) / 2]} rotation={[0, (face * Math.PI) / 2, 0]} receiveShadow><planeGeometry args={[b - a, h - y0]} />{children}</mesh>
  const edges = [from, ...doors.flatMap((d) => [d - DW / 2, d + DW / 2]), to]
  return <>{edges.slice(1).map((b, i) => part(edges[i], b, i % 2 ? DH : 0, String(i)))}</>
}

const metal = <meshStandardMaterial color="#1b1d21" metalness={0.8} roughness={0.3} />
function Frame() {
  const frame = <meshStandardMaterial color="#f3eee6" roughness={0.6} />, sill = <meshStandardMaterial color="#4a4d53" roughness={0.6} />
  return (
    <>
      <mesh position={[0, DH + 0.006, 0]}><boxGeometry args={[0.128, 0.026, DW + 0.038]} />{frame}</mesh>
      {[-1, 1].map((k) => <mesh key={k} position={[0, DH / 2, k * (DW / 2 + 0.006)]}><boxGeometry args={[0.128, DH, 0.026]} />{frame}</mesh>)}
      <mesh position={[0, 0.006, 0]} receiveShadow><boxGeometry args={[0.12, 0.012, DW]} />{sill}</mesh>{/* the sill, so no light comes in below the door */}
    </>
  )
}
const DoorLeaf = () => (
  <>
          <mesh position={[0, DH / 2 + 0.003, -DW / 2 + 0.008]} castShadow receiveShadow><boxGeometry args={[0.04, DH - 0.012, DW - 0.004]} /><meshStandardMaterial color="#efeae2" roughness={0.6} /></mesh>
          {[-1, 1].map((k) => (
            <group key={k}>
              {[0.62, 1.48].map((y, i) => <mesh key={y} position={[k * 0.0205, y, -DW / 2 + 0.008]}><boxGeometry args={[0.004, i ? 0.86 : 0.74, 0.56]} /><meshStandardMaterial color="#e4ded4" roughness={0.65} /></mesh>)}
              <mesh position={[k * 0.032, 1.02, -DW + 0.085]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.02, 0.02, 0.022, 24]} />{metal}</mesh>
              <mesh position={[k * 0.052, 1.02, -DW + 0.135]} rotation={[Math.PI / 2, 0, 0]} castShadow><capsuleGeometry args={[0.009, 0.1, 6, 14]} />{metal}</mesh>
            </group>
          ))}
  </>
)
/** The front door, in the wall behind the sofa (its +x side is the living room). Behind it is a bit of hallway, only there while the door is open. */
export function FrontDoor({ position, turn }: { position: V; turn: number }) {
  const [open, setOpen] = useState(false), [seen, setSeen] = useState(false), leaf = useRef<THREE.Group>(null)
  useFrame((_, dt) => { const g = leaf.current!; g.rotation.y += ((open ? 1.4 : 0) - g.rotation.y) * (1 - Math.exp(-dt * 5)); if (seen !== g.rotation.y > 0.01) setSeen(!seen) })
  const wall = <meshStandardMaterial color="#d9d3c8" emissive="#8a7a62" emissiveIntensity={0.35} roughness={0.9} />
  return (
    <group position={position} rotation={[0, turn, 0]} scale={[1, 1, -1]}>{/* mirrored: the hinges are in the corner of the room, so you see out past the door */}
      <Frame />
      <Hotspot id="door-front" hint={open ? 'Close the front door' : 'Open the front door'} label={[0.15, 1.5, 0]} act={() => setOpen((v) => !v)}>
        <group ref={leaf} position={[0, 0, DW / 2 - 0.008]}>
          <DoorLeaf />
          {[-1, 1].map((k) => <mesh key={k} position={[k * 0.021, 1.56, -DW / 2 + 0.008]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.011, 0.011, 0.012, 24]} />{metal}</mesh>)}{/* peephole */}
          <mesh position={[0.026, 1.17, -DW + 0.085]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.019, 0.019, 0.014, 28]} />{metal}</mesh><mesh position={[0.038, 1.17, -DW + 0.085]}><boxGeometry args={[0.016, 0.03, 0.008]} />{metal}</mesh>{/* lock */}
        </group>
      </Hotspot>
      {seen && (
        <group>
          <mesh position={[-0.75, 0.001, 0]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[1.38, 3.2]} /><meshStandardMaterial color="#77736c" emissive="#3a342a" emissiveIntensity={0.4} roughness={0.8} /></mesh>
          <mesh position={[-0.75, 2.5, 0]} rotation={[Math.PI / 2, 0, 0]}><planeGeometry args={[1.38, 3.2]} />{wall}</mesh>
          <mesh position={[-1.44, 1.25, 0]} rotation={[0, Math.PI / 2, 0]}><planeGeometry args={[3.2, 2.5]} />{wall}</mesh>
          {[-1, 1].map((k) => <mesh key={k} position={[-0.75, 1.25, k * 1.6]} rotation={[0, k > 0 ? Math.PI : 0, 0]}><planeGeometry args={[1.38, 2.5]} />{wall}</mesh>)}
          <mesh position={[-0.75, 2.47, 0]}><boxGeometry args={[0.12, 0.03, 1.1]} /><meshBasicMaterial color="#fff0d8" toneMapped={false} /></mesh>
          {/* the neighbour's door */}
          <group position={[-1.425, 0, -0.35]}><mesh position={[0, 1.02, 0]}><boxGeometry args={[0.03, 2.04, 0.84]} /><meshStandardMaterial color="#5f7486" emissive="#26313b" emissiveIntensity={0.5} roughness={0.6} /></mesh><mesh position={[0.03, 1.02, 0.33]} rotation={[Math.PI / 2, 0, 0]}><capsuleGeometry args={[0.009, 0.1, 6, 14]} />{metal}</mesh></group>
        </group>
      )}
    </group>
  )
}

/** a door between the living room and a small room; it swings away from you. Its +x side is the living room */
export function Door({ id, area, open, go }: { id: 'bed' | 'bath' | 'kitchen'; area: Area; open: boolean; go: () => void }) {
  const { x, z, side, name } = DOORS[id], leaf = useRef<THREE.Group>(null), away = area === 'main' ? 1 : -1
  useFrame((_, dt) => { const g = leaf.current!; g.rotation.y += ((open ? away * 1.45 : 0) - g.rotation.y) * (1 - Math.exp(-dt * 6)) })
  return (
    <group position={[x, 0, z]} rotation={[0, side > 0 ? 0 : Math.PI, 0]}>
      <Frame />
      <Hotspot id={`door-${id}`} hint={area === 'main' ? `Go to the ${name}` : 'Back to the living room'} label={[away * 0.15, 1.5, 0]} act={go}>
        <group ref={leaf} position={[0, 0, DW / 2 - 0.008]}>
          {id === 'bed' && <>
            <Stickers at={[0.0232, 1.46, -DW / 2 + 0.008]} turn={[0, Math.PI / 2, 0]} set={[['cat', -0.14, 0.22, 0.1, 0.12], ['who', 0.09, 0.27, 0.13, -0.06], ['planet', -0.02, 0.07, 0.1, 0.1], ['bolt', 0.17, 0.09, 0.075, -0.2], ['smile', -0.19, 0.02, 0.07, -0.15], ['cube', 0.1, -0.12, 0.08, 0.14], ['pad', -0.1, -0.16, 0.095, -0.12], ['star', 0.2, -0.27, 0.06, 0.25]]} />
            <Stickers at={[-0.0232, 1.5, -DW / 2 + 0.008]} turn={[0, -Math.PI / 2, 0]} set={[['moon', 0.02, 0.18, 0.12, 0.08], ['star', -0.13, 0.25, 0.06, -0.2], ['star', 0.15, 0.06, 0.045, 0.3], ['fish', -0.1, 0.02, 0.085, 0.12], ['heart', 0.12, -0.12, 0.06, -0.14]]} />
          </>}
          <DoorLeaf />
        </group>
      </Hotspot>
    </group>
  )
}

/** a real mirror */
function Mirror({ geo, at, turn }: { geo: THREE.BufferGeometry; at: V; turn: V }) {
  const m = useMemo(() => { const r = new Reflector(geo, { textureWidth: 1024, textureHeight: 1024, color: 0x9aa0a4, clipBias: 0.002 }); r.raycast = () => {}; return r }, [geo])
  useEffect(() => () => m.dispose(), [m])
  return <primitive object={m} position={at} rotation={turn} />
}
const black = <meshStandardMaterial color="#1d1f24" metalness={0.5} roughness={0.4} />
const glow = (on: boolean, c = '#fff1da') => on ? <meshBasicMaterial color={c} toneMapped={false} /> : <meshStandardMaterial color="#e8e4dc" roughness={0.6} />

/** a flat round lamp: black rim, soft white middle */
export function CeilingLamp({ on, position }: { on: boolean; position: V }) {
  return (
    <group position={position}>
      <mesh position={[0, -0.025, 0]}><cylinderGeometry args={[0.36, 0.36, 0.05, 72]} />{black}</mesh>
      <mesh position={[0, -0.05, 0]}><cylinderGeometry args={[0.335, 0.32, 0.012, 72]} />{glow(on)}</mesh>
    </group>
  )
}

/* ---------- bedroom: x -8.7..-4.5, z -2.6..1.2 ---------- */
/** on = the normal lamps; soft = the sleeping light: only the colours of the gaming lights */
export function Bedroom({ day, on, soft }: { day: number; on: boolean; soft: boolean }) {
  const hint = on ? 'Sleeping light' : soft ? 'Everything off' : 'Turn the light on'
  const [nor] = useTiled(['beige_wall_001_nor'], 2, 2)
  const scale = useMemo(() => new THREE.Vector2(0.35, 0.35), [])
  const paint = (c: string) => <meshStandardMaterial color={mix('#8d8a86', c, Math.max(day, on ? 0.75 : 0.3))} roughness={0.95} normalMap={nor} normalScale={scale} />
  const wall = paint('#f1ece4'), frame = <meshStandardMaterial color="#2b2d31" roughness={0.5} metalness={0.3} />
  const glass = useMemo(() => new THREE.PlaneGeometry(0.58, 1.68), [])
  return (
    <group>
      <Carpet at={[-6.6, -0.7]} size={[4.2, 3.8]} />
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[-6.6, 2.9, -0.7]}><planeGeometry args={[4.2, 3.8]} />{wall}</mesh>
      {/* window side: opening x -7.8..-5.4, y 0.95..2.5 */}
      <mesh position={[-8.25, 1.45, -2.6]} receiveShadow><boxGeometry args={[0.9, 2.9, 0.1]} />{wall}</mesh>
      <mesh position={[-4.95, 1.45, -2.6]} receiveShadow><boxGeometry args={[0.9, 2.9, 0.1]} />{wall}</mesh>
      <mesh position={[-6.6, 0.475, -2.6]} receiveShadow><boxGeometry args={[2.4, 0.95, 0.1]} />{wall}</mesh>
      <mesh position={[-6.6, 2.7, -2.6]}><boxGeometry args={[2.4, 0.4, 0.1]} />{wall}</mesh>
      {[-7.8, -6.6, -5.4].map((x) => <mesh key={x} position={[x, 1.725, -2.58]}><boxGeometry args={[0.045, 1.55, 0.06]} />{frame}</mesh>)}
      {[0.95, 2.5].map((y) => <mesh key={y} position={[-6.6, y, -2.58]}><boxGeometry args={[2.44, 0.05, 0.06]} />{frame}</mesh>)}
      <mesh position={[-6.6, 0.93, -2.47]}><boxGeometry args={[2.5, 0.035, 0.26]} /><meshStandardMaterial color="#e8e2d8" /></mesh>
      <Curtains id="curtains-bed" from={-7.98} to={-5.22} low={0.955} />
      {/* the wall behind the bed, the closet side, the door side */}
      <mesh position={[-8.7, 1.45, -0.7]} rotation={[0, Math.PI / 2, 0]} receiveShadow><planeGeometry args={[3.8, 2.9]} />{paint('#56637a')}</mesh>
      <mesh position={[-6.6, 1.45, 1.2]} rotation={[0, Math.PI, 0]} receiveShadow><planeGeometry args={[4.2, 2.9]} />{wall}</mesh>
      <DoorWall x={-4.5} from={-2.6} to={1.2} doors={[DOORS.bed.z]} face={-1}>{wall}</DoorWall>
      <mesh position={[-4.51, 0.04, -0.07]}><boxGeometry args={[0.02, 0.08, 2.5]} /><meshStandardMaterial color="#e4ddd2" /></mesh>
      <Hotspot id="room-bed-ceiling" hint={hint} label={[-6.3, 2.7, -0.7]}><CeilingLamp on={on} position={[-6.3, 2.9, -0.7]} /></Hotspot>
      <Bed on={on} soft={soft} hint={hint} />
      <Closet />
      <CeilingLights x={[-8.7, -4.5]} z={[-2.55, 1.2]} />
      {/* a tall mirror next to the door */}
      <group position={[-4.53, 0, -0.62]}>
        <RoundedBox args={[0.03, 1.8, 0.68]} radius={0.01} position={[0, 1.0, 0]} castShadow>{black}</RoundedBox>
        <Mirror geo={glass} at={[-0.0165, 1.0, 0]} turn={[0, -Math.PI / 2, 0]} />
      </group>
      <Switch id="room-bed" hint={hint} on={on || soft} position={[-4.515, 1.25, -1.14]} turn={-Math.PI / 2} label={[-4.62, 1.5, -1.14]} />
    </group>
  )
}

function Bed({ on, soft, hint }: { on: boolean; soft: boolean; hint: string }) {
  return (
    <group position={[-7.55, 0, -0.9]}>{/* the head is at -x */}
      <Suspense fallback={null}>
        <group position={[0.045, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
          <Model name="bed" tint="#aeb6c4" />
          <Cloth name="bedding" part="duvet" weave="linen" rep={[8, 7]} tint="#f6f4f0" />
          <Cloth name="bedding" part="fold" weave="linen" rep={[8, 7]} tint="#ffffff" />
          {[-1, 1].map((k) => (
            <group key={k}>
              <Cloth name="bedpillow" part="bedpillow" weave="linen" rep={[4, 4]} tint="#8fa3c9" position={[k * 0.375, 0.735, -0.965]} rotation={[1.2, 0, 0]} scale={[1.04, 1.2, 1]} />
              <Cloth name="bedpillow" part="bedpillow" weave="linen" rep={[4, 4]} tint="#f6f4f0" position={[k * 0.375, 0.69, -0.775]} rotation={[0.98, 0, 0]} scale={[1.02, 1.1, 1]} />
            </group>
          ))}
        </group>
      </Suspense>
      <Tube at={[0.05, 0.088, 0.88]} size={[2.1, 0.008, 0.01]} p={0.2} /><Tube at={[0.05, 0.088, -0.88]} size={[2.1, 0.008, 0.01]} p={0.6} />
      <Tube at={[1.17, 0.088, 0]} turn={[0, Math.PI / 2, 0]} size={[1.7, 0.008, 0.01]} p={0.4} />
      <Plane kind="pool" at={[0.1, 0.011, 0]} turn={[-Math.PI / 2, 0, 0]} size={[3.6, 3.3]} p={0.4} />
      <Panel at={[-1.12, 1.83, 0]} turn={Math.PI / 2} awake={on || soft} soft={soft} />
      {/* one bedside table, on the window side: lamp and clock */}
          <group position={[-0.9, 0, -1.21]}>
            <RoundedBox args={[0.4, 0.36, 0.4]} radius={0.015} position={[0, 0.27, 0]} castShadow receiveShadow>{black}</RoundedBox>
            <mesh position={[0.203, 0.27, 0]}><boxGeometry args={[0.006, 0.006, 0.36]} /><meshStandardMaterial color="#6c727d" metalness={0.8} roughness={0.3} /></mesh>
            <Hotspot id="room-bed-lamp" hint={hint} label={[-0.06, 0.74, 0]}>
            <mesh position={[-0.06, 0.46, 0]} castShadow><cylinderGeometry args={[0.055, 0.065, 0.02, 36]} />{black}</mesh>
            <mesh position={[-0.06, 0.56, 0]}><sphereGeometry args={[0.095, 32, 24]} />{glow(on, '#ffd9a3')}</mesh>
            </Hotspot>
          </group>
      <group position={[-0.775, 0.451, -1.17]} rotation={[0, 1.4, 0]} scale={0.46}><Clock position={[0, 0, 0]} /></group>
    </group>
  )
}

/* Four doors that open two and two. Built with the front at +z, then turned to face the window. */
const CW = 2.6, CH = 2.36, CD = 0.6
function Closet() {
  const [open, setOpen] = useState([false, false])
  const wood = <meshStandardMaterial color="#b99a78" roughness={0.75} />, out = <meshStandardMaterial color="#23262c" roughness={0.5} metalness={0.2} />
  const box = (p: V, s: V, m: React.ReactNode, k?: string) => <mesh key={k} position={p} castShadow receiveShadow><boxGeometry args={s} />{m}</mesh>
  return (
    <group position={[-6.62, 0, 0.895]} rotation={[0, Math.PI, 0]}>
      {[-1, 1].map((k) => box([k * (CW / 2 - 0.012), CH / 2, 0], [0.024, CH, CD], out, `s${k}`))}
      {box([0, CH - 0.015, 0], [CW, 0.03, CD], out)}{box([0, 0.04, -0.01], [CW - 0.04, 0.08, CD - 0.04], out)}
      {box([0, CH / 2, -CD / 2 + 0.01], [CW - 0.04, CH - 0.04, 0.012], wood)}{box([0, CH / 2, -0.01], [0.024, CH - 0.06, CD - 0.03], wood)}
      {[-1, 1].map((k, i) => {
        const w = CW / 4 - 0.004, toggle = () => setOpen((o) => o.map((v, j) => (j === i ? !v : v)))
        return (
          <group key={k} position={[(k * CW) / 4, 0, 0]}>
            <Hotspot id={`closet${i}`} hint={open[i] ? 'Close the closet' : 'Open the closet'} label={[0, 1.55, CD / 2 + 0.1]} act={toggle}>
              {[-1, 1].map((s) => <Leaf key={s} s={s as 1 | -1} w={w} to={open[i] ? (s === k ? 1.9 : 1.5) : 0} />)}
              {open[i] && <mesh position={[0, CH / 2, 0.1]} visible={false}><boxGeometry args={[CW / 2 - 0.05, CH - 0.1, 0.3]} /></mesh>}
            </Hotspot>
            {box([0, CH - 0.33, -0.02], [CW / 2 - 0.03, 0.02, CD - 0.06], wood)}
            <mesh position={[0, CH - 0.346, 0.2]}><boxGeometry args={[CW / 2 - 0.1, 0.008, 0.014]} />{glow(open[i])}</mesh>
            <Inside open={open[i]}>{k < 0 ? <Hanging /> : <Folded />}</Inside>
          </group>
        )
      })}
    </group>
  )
}
function Leaf({ s, w, to }: { s: 1 | -1; w: number; to: number }) {
  const g = useRef<THREE.Group>(null)
  useFrame((_, dt) => { g.current!.rotation.y += (s * to - g.current!.rotation.y) * (1 - Math.exp(-dt * 5)) })
  return (
    <group ref={g} position={[s * w, 0, CD / 2 + 0.002]}>
      <RoundedBox args={[w - 0.004, CH - 0.04, 0.022]} radius={0.004} position={[(-s * w) / 2, CH / 2, 0.011]} castShadow receiveShadow><meshStandardMaterial color="#2d3037" roughness={0.45} metalness={0.2} /></RoundedBox>
      <Tube at={[-s * (w - 0.045), 1.12, 0.026]} turn={[0, 0, Math.PI / 2]} size={[0.62, 0.012, 0.01]} p={0.3 + s * 0.1} />
    </group>
  )
}
/** what is behind the doors is only drawn while they are open */
function Inside({ open, children }: { open: boolean; children: React.ReactNode }) {
  const [seen, setSeen] = useState(open)
  useEffect(() => { if (open) { setSeen(true); return } const t = setTimeout(() => setSeen(false), 1500); return () => clearTimeout(t) }, [open])
  return <group visible={seen}><Suspense fallback={null}>{children}</Suspense></group>
}
const RAIL: [string, string | undefined, number, number][] = [['shirts', '#f1efea', -0.52, 0.82], ['shirts', '#3a4a6e', -0.34, 0.82], ['tee', '#23262d', -0.2, 0.86], ['tee', '#e8e4da', -0.09, 0.86], ['shirts', '#8fa6cf', 0.05, 0.82], ['tee', '#5f7f6b', 0.19, 0.86], ['tee', '#8a3b3f', 0.29, 0.86], ['jeans', undefined, 0.41, 0.92], ['jeans', '#6f7480', 0.52, 0.92]] // model, colour, place, size
const TALL: Record<string, number> = { shirts: 0.78, tee: 0.8, jeans: 1.02 }
function Hanging() {
  const y = CH - 0.45, steel = <meshStandardMaterial color="#9aa0aa" metalness={0.8} roughness={0.3} />
  return (
    <group position={[0, 0, -0.02]}>
      <mesh position={[0, y, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.012, 0.012, CW / 2 - 0.03, 20]} />{steel}</mesh>
      {RAIL.map(([name, tint, x, s], i) => {
        const pants = name === 'jeans', top = pants ? y - 0.075 : y + 0.018
        return (
          <group key={i} position={[x, 0, 0]} rotation={[0, Math.PI / 2 + Math.sin(i * 5) * 0.08, 0]}>
            <Model name={name} tint={tint} position={[0, top - TALL[name] * s, 0]} scale={[s, s, pants ? s * 0.42 : s]} />
            {pants && <><mesh position={[0, y - 0.07, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.004, 0.004, 0.36, 12]} />{steel}</mesh><mesh position={[0, y - 0.035, 0]}><cylinderGeometry args={[0.002, 0.002, 0.07, 10]} />{steel}</mesh><mesh position={[0, y, 0]}><torusGeometry args={[0.015, 0.002, 8, 24]} />{steel}</mesh>
              {[-1, 1].map((k) => <mesh key={k} position={[k * 0.13, y - 0.08, 0]}><boxGeometry args={[0.02, 0.035, 0.03]} />{steel}</mesh>)}</>}
          </group>
        )
      })}
      {/* shoes on the floor of the closet */}
      <Model name="shoes1" position={[-0.3, 0.08, 0.07]} scale={1.1} /><Model name="shoes2" position={[0.12, 0.08, 0.06]} scale={0.95} />
    </group>
  )
}
function Folded() {
  const piles: [number, number, string[]][] = [[-0.3, 1.52, ['#5f7fd6', '#d9dde6', '#2c3342']], [0.28, 1.52, ['#e6dcc8', '#8f97a8']], [-0.3, 1.06, ['#1d1f24', '#4a5365', '#6b7486', '#39414f']], [0.28, 1.06, ['#8a3b3f', '#f0efeb', '#7f94b8']]]
  return (
    <group position={[0, 0, -0.02]}>
      {[1.5, 1.04, 0.58].map((y) => <mesh key={y} position={[0, y, 0]} castShadow receiveShadow><boxGeometry args={[CW / 2 - 0.03, 0.02, CD - 0.06]} /><meshStandardMaterial color="#b99a78" roughness={0.75} /></mesh>)}
      {piles.map(([x, y, cs], i) => cs.map((c, j) => <Model key={`${i}${j}`} name="towel" tint={c} position={[x + Math.sin(i * 3 + j * 2) * 0.01, y - 0.01 + j * 0.062, 0.04]} rotation={[0, Math.sin(i * 5 + j * 3) * 0.05, 0]} scale={[1 + Math.sin(j * 4 + i) * 0.04, 0.6, 1 + Math.sin(j * 7 + i) * 0.04]} />))}
      {[0, 1].map((i) => <group key={i} position={[0, 0.2 + i * 0.245, 0.23]}><RoundedBox args={[CW / 2 - 0.05, 0.232, 0.02]} radius={0.004} receiveShadow><meshStandardMaterial color="#c6a985" roughness={0.7} /></RoundedBox><mesh position={[0, 0.06, 0.016]}><boxGeometry args={[0.2, 0.01, 0.016]} />{black}</mesh></group>)}
      {/* blankets on top */}
      {([[-0.3, '#d8cfbf', 0], [-0.3, '#3f5687', 1], [0.27, '#6b7486', 0]] as const).map(([x, c, j]) => <Model key={c} name="towel" tint={c} position={[x, CH - 0.32 + j * 0.11, 0.02]} scale={[1.4, 1.05, 1.3]} />)}
    </group>
  )
}

/* ---------- bathroom: x -8.7..-4.5, z 1.3..2.8 (as wide as the bedroom; ends in line with the living room) ---------- */
/** a tiled surface; tile = size of one tile in metres */
export function Tiles({ at, turn, size, tile, c, line, rough = 0.28 }: { at: V; turn: V; size: [number, number]; tile: [number, number]; c: string; line: string; rough?: number }) {
  const map = useMemo(() => {
    const cv = document.createElement('canvas'); cv.width = cv.height = 512
    const g = cv.getContext('2d')!; g.fillStyle = line; g.fillRect(0, 0, 512, 512)
    let s = 5
    const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280)
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = `#${new THREE.Color(c).multiplyScalar(0.94 + rnd() * 0.12).getHexString()}`; g.fillRect(i * 128 + 1.5, j * 128 + 1.5, 125, 125) }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.repeat.set(size[0] / tile[0] / 4, size[1] / tile[1] / 4)
    return t
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return <mesh position={at} rotation={turn} receiveShadow><planeGeometry args={size} /><meshStandardMaterial map={map} roughness={rough} /></mesh>
}
const SHUT = 1.6
/** the sink, the toilet and the shower are drawn for a wall at x = -7.3; this puts them against the wall at z = 1.3. x = where, z = their middle in the drawing */
const onWall = (x: number, z: number): V => [x + z, 0, 8.6]

/** The bathtub. Its tap fills it; another click lets the water out. */
const TW = 0.74, TL = 1.48, TH = 0.56
const oval = (w: number, l: number, r: number) => { const s = new THREE.Shape(), a = w / 2, b = l / 2; s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.quadraticCurveTo(a, -b, a, -b + r); s.lineTo(a, b - r); s.quadraticCurveTo(a, b, a - r, b); s.lineTo(-a + r, b); s.quadraticCurveTo(-a, b, -a, b - r); s.lineTo(-a, -b + r); s.quadraticCurveTo(-a, -b, -a + r, -b); return s }
function Tub() {
  const [run, setRun] = useState(false), [low, setLow] = useState(true), level = useRef(0), water = useRef<THREE.Mesh>(null)
  const [body, floor, top] = useMemo(() => {
    const s = oval(TW - 0.02, TL - 0.02, 0.03); s.holes.push(oval(TW - 0.15, TL - 0.17, 0.2))
    return [new THREE.ExtrudeGeometry(s, { depth: TH - 0.02, bevelSize: 0.01, bevelThickness: 0.01, bevelSegments: 4, curveSegments: 24 }).rotateX(-Math.PI / 2).translate(0, 0.01, 0), new THREE.ShapeGeometry(oval(TW - 0.13, TL - 0.15, 0.2), 24).rotateX(-Math.PI / 2), new THREE.ShapeGeometry(oval(TW - 0.16, TL - 0.18, 0.2), 24).rotateX(-Math.PI / 2)]
  }, [])
  const china = <meshPhysicalMaterial color="#fbfbfa" roughness={0.14} clearcoat={0.8} />, metal = <meshStandardMaterial color="#17181b" metalness={0.7} roughness={0.3} />
  useFrame(({ clock }, dt) => {
    level.current = THREE.MathUtils.clamp(level.current + (run ? dt / 9 : -dt / 5), 0, 1)
    const w = water.current!; w.visible = level.current > 0.01; w.position.y = 0.135 + level.current * 0.31 + Math.sin(clock.elapsedTime * 2) * 0.0012
    if (low !== level.current < 1) setLow(!low)
  })
  return (
    <group position={[-8.32, 0, 2.05]}>
      <Hotspot id="bathtub" hint={run ? 'Let the water out' : 'Fill the bathtub'} label={[0.1, 0.95, 0.1]} act={() => setRun((v) => !v)}>
        <mesh geometry={body} castShadow receiveShadow>{china}</mesh>
        <mesh geometry={floor} position={[0, 0.12, 0]} receiveShadow>{china}</mesh>
        <mesh position={[0, 0.123, -0.5]}><cylinderGeometry args={[0.026, 0.026, 0.006, 32]} />{metal}</mesh>
        <mesh position={[0, 0.74, -0.66]} rotation={[Math.PI / 2, 0, 0]} castShadow><cylinderGeometry args={[0.017, 0.017, 0.18, 24]} />{metal}</mesh>
        <mesh position={[0, 0.722, -0.578]}><cylinderGeometry args={[0.015, 0.015, 0.04, 24]} />{metal}</mesh>
        <mesh position={[0.1, 0.74, -0.725]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.025, 0.025, 0.05, 28]} />{metal}</mesh>
      </Hotspot>
      <mesh ref={water} geometry={top} visible={false} raycast={() => {}}><meshPhysicalMaterial color="#8fcfe6" transparent opacity={0.55} roughness={0.04} clearcoat={1} /></mesh>
      {run && low && <Water at={[0, 0.14, -0.578]} r={0.008} h={0.57} n={14} speed={2.4} />}
    </group>
  )
}
export function Bathroom({ on }: { on: boolean }) {
  const white = <meshStandardMaterial color="#fafafa" roughness={0.12} />, metal = <meshStandardMaterial color="#17181b" metalness={0.7} roughness={0.3} />
  const round = useMemo(() => new THREE.CircleGeometry(0.37, 72), [])
  const basin = useMemo(() => new THREE.LatheGeometry([[0, 0.012], [0.09, 0.014], [0.15, 0.04], [0.178, 0.105], [0.188, 0.112], [0.192, 0.104], [0.165, 0.035], [0.1, 0], [0, 0]].map(([x, y]) => new THREE.Vector2(x, y)), 64), [])
  const [tap, setTap] = useState(false), [rain, setRain] = useState(false), [lid, setLid] = useState(false)
  const cover = useRef<THREE.Object3D | null>(null)
  const findLid = useCallback((o: THREE.Object3D) => { // the lid is open in the model; hang it on its hinge so it can close
    o.traverse((q) => { // clean white ceramic instead of the worn picture on the model
      const x = q as THREE.Mesh
      if (x.isMesh) x.material = /Handle|Mount/.test(x.name) ? new THREE.MeshStandardMaterial({ color: '#d5dae0', metalness: 0.9, roughness: 0.18 }) : new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05 })
    })
    const m = o.getObjectByName('ToiletSeatCover_Toilet_0'); if (!m || m.parent?.name === 'hinge') return
    const h = new THREE.Group(); h.name = 'hinge'; h.position.set(0, 0.376, -0.088); m.parent!.add(h); h.add(m); m.position.sub(h.position); h.rotation.x = SHUT; cover.current = h
  }, [])
  useFrame((_, dt) => { const h = cover.current; if (h) h.rotation.x += ((lid ? 0 : SHUT) - h.rotation.x) * (1 - Math.exp(-dt * 6)) })
  return (
    <group>
      <Tiles at={[-6.6, 0, 2.05]} turn={[-Math.PI / 2, 0, 0]} size={[4.2, 1.5]} tile={[0.4, 0.4]} c="#5b6069" line="#474b53" rough={0.45} />
      <mesh position={[-6.6, 2.9, 2.05]} rotation={[Math.PI / 2, 0, 0]}><planeGeometry args={[4.2, 1.5]} /><meshStandardMaterial color="#f4f2ee" roughness={0.9} /></mesh>
      <Tiles at={[-8.7, 1.45, 2.05]} turn={[0, Math.PI / 2, 0]} size={[1.5, 2.9]} tile={[0.6, 0.3]} c="#3c4350" line="#2c313b" />
      <Tiles at={[-6.6, 1.45, 1.3]} turn={[0, 0, 0]} size={[4.2, 2.9]} tile={[0.6, 0.3]} c="#e9e7e2" line="#cfccc5" />
      <Tiles at={[-6.6, 1.45, 2.8]} turn={[0, Math.PI, 0]} size={[4.2, 2.9]} tile={[0.6, 0.3]} c="#e9e7e2" line="#cfccc5" />
      <DoorWall x={-4.5} from={1.3} to={2.8} doors={[DOORS.bath.z]} face={-1}><meshStandardMaterial color="#e9e6df" roughness={0.9} /></DoorWall>
      {[-5.5, -6.9, -8.2].map((x) => <mesh key={x} position={[x, 2.892, 2.05]} rotation={[Math.PI / 2, 0, 0]}><circleGeometry args={[0.07, 32]} />{glow(on)}</mesh>)}

      <CeilingLights x={[-8.7, -4.5]} z={[1.3, 2.8]} closed />

      <group position={onWall(-5.6, 2.42)} rotation={[0, -Math.PI / 2, 0]}>
      {/* sink, tap and mirror */}
      <RoundedBox args={[0.46, 0.4, 0.94]} radius={0.012} position={[-7.06, 0.57, 2.42]} castShadow receiveShadow><meshStandardMaterial color="#8a6a4c" roughness={0.6} /></RoundedBox>
      {[-1, 1].map((k) => <mesh key={k} position={[-6.826, 0.7, 2.42 + k * 0.235]}><boxGeometry args={[0.012, 0.012, 0.2]} />{metal}</mesh>)}
      <mesh position={[-6.828, 0.57, 2.42]}><boxGeometry args={[0.004, 0.39, 0.005]} /><meshStandardMaterial color="#4d3a29" /></mesh>
      <RoundedBox args={[0.49, 0.03, 0.98]} radius={0.006} position={[-7.055, 0.786, 2.42]} castShadow receiveShadow><meshStandardMaterial color="#1f2126" roughness={0.25} /></RoundedBox>
      <Hotspot id="tap" hint={tap ? 'Turn the water off' : 'Turn the water on'} label={[-6.95, 1.2, 2.42]} act={() => setTap((v) => !v)}>
        <mesh geometry={basin} position={[-7.0, 0.802, 2.42]} castShadow receiveShadow><meshStandardMaterial color="#fafafa" roughness={0.12} side={THREE.DoubleSide} /></mesh>
        <mesh position={[-7.235, 0.94, 2.42]} castShadow><cylinderGeometry args={[0.013, 0.015, 0.28, 24]} />{metal}</mesh>
        <mesh position={[-7.155, 1.075, 2.42]} rotation={[0, 0, Math.PI / 2]} castShadow><cylinderGeometry args={[0.0115, 0.0115, 0.18, 24]} />{metal}</mesh>
        <mesh position={[-7.07, 1.066, 2.42]}><cylinderGeometry args={[0.0115, 0.0115, 0.03, 24]} />{metal}</mesh>
        <mesh position={[-7.235, 1.1, 2.42]} rotation={[0, 0, tap ? 0.5 : 0]}><boxGeometry args={[0.07, 0.01, 0.018]} />{metal}</mesh>
      </Hotspot>
      {tap && <Water at={[-7.07, 0.815, 2.42]} r={0.004} h={0.24} n={10} speed={2.2} />}
      <group position={[-7.285, 1.56, 2.42]} rotation={[0, Math.PI / 2, 0]}>
        <mesh position={[0, 0, 0.004]}><torusGeometry args={[0.383, 0.012, 14, 96]} />{glow(true)}</mesh>
        <mesh position={[0, 0, 0.006]}><circleGeometry args={[0.375, 72]} />{metal}</mesh>
        <Mirror geo={round} at={[0, 0, 0.012]} turn={[0, 0, 0]} />
      </group>
      {/* soap, and a cup with a toothbrush */}
      <mesh position={[-7.08, 0.86, 2.1]} castShadow><cylinderGeometry args={[0.03, 0.03, 0.12, 32]} /><meshStandardMaterial color="#c9773f" roughness={0.35} /></mesh>
      <mesh position={[-7.08, 0.935, 2.1]}><cylinderGeometry args={[0.006, 0.006, 0.04, 14]} />{metal}</mesh><mesh position={[-7.065, 0.957, 2.1]}><boxGeometry args={[0.045, 0.009, 0.013]} />{metal}</mesh>
      <mesh position={[-7.1, 0.845, 2.75]} castShadow><cylinderGeometry args={[0.034, 0.029, 0.088, 32, 1, true]} /><meshStandardMaterial color="#dfe5ec" roughness={0.3} side={THREE.DoubleSide} /></mesh>
      <group position={[-7.1, 0.808, 2.75]} rotation={[0.2, 0, -0.12]}><mesh position={[0, 0.09, 0]}><cylinderGeometry args={[0.004, 0.005, 0.17, 12]} /><meshStandardMaterial color="#3f78c9" roughness={0.4} /></mesh><mesh position={[0.006, 0.168, 0]}><boxGeometry args={[0.012, 0.026, 0.01]} />{white}</mesh></group>

      </group>

      {/* toilet */}
      <group position={onWall(-6.98, 1.66)} rotation={[0, -Math.PI / 2, 0]}>
      <Hotspot id="toilet" hint={lid ? 'Close the lid' : 'Open the lid'} label={[-6.95, 1.12, 1.66]} act={() => setLid((v) => !v)}>
        <Suspense fallback={null}><Model name="toilet" onReady={findLid} position={[-6.975, 0, 1.66]} rotation={[0, Math.PI / 2, 0]} /></Suspense>
      </Hotspot>
      </group>
      <group position={[-6.5, 0.72, 1.33]}>
        <mesh position={[0, 0, 0.055]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.052, 0.052, 0.1, 40]} /><meshStandardMaterial color="#fbfaf7" roughness={1} /></mesh>
        <mesh position={[0, 0, 0.055]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.008, 0.008, 0.14, 16]} />{metal}</mesh>
        <mesh position={[0, -0.075, 0.107]}><planeGeometry args={[0.1, 0.15]} /><meshStandardMaterial color="#fbfaf7" roughness={1} side={THREE.DoubleSide} /></mesh>
      </group>

      {/* the bathtub along the far wall, with the shower over it */}
      <Tub />
      <ShowerCurtain at={[-7.895, 0, 2.8]} long={1.5} low={0.22} high={2.24} />
      <group position={onWall(-8.32, 3.45)} rotation={[0, -Math.PI / 2, 0]}>
      <Hotspot id="shower" hint={rain ? 'Turn the shower off' : 'Turn the shower on'} label={[-7.0, 1.75, 3.35]} act={() => setRain((v) => !v)}>
        <mesh position={[-7.27, 1.55, 3.45]}><cylinderGeometry args={[0.011, 0.011, 1.2, 20]} />{metal}</mesh>
        <mesh position={[-7.06, 2.15, 3.45]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.011, 0.011, 0.44, 20]} />{metal}</mesh>
        <mesh position={[-6.85, 2.12, 3.45]}><cylinderGeometry args={[0.13, 0.13, 0.014, 56]} />{metal}</mesh>
        <mesh position={[-7.25, 1.12, 3.45]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.022, 0.022, 0.24, 24]} />{metal}</mesh>
      </Hotspot>
      {rain && <Water at={[-6.85, 0.15, 3.45]} r={0.115} h={1.96} n={150} speed={3.6} />}
      </group>

      {/* towel, mat */}
      <group position={[-6.95, 1.32, 2.74]} rotation={[0, Math.PI, 0]}>
        <mesh rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.009, 0.009, 0.7, 20]} />{metal}</mesh>
        {[-1, 1].map((k) => <mesh key={k} position={[k * 0.34, 0, -0.03]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.009, 0.009, 0.06, 16]} />{metal}</mesh>)}
        <Suspense fallback={null}><Cloth name="bathtowel" part="bathtowel" weave="terry" rep={[1.4, 3.2]} tint="#7f9ccf" /></Suspense>
      </group>
      <RoundedBox args={[0.8, 0.022, 0.5]} radius={0.01} position={[-5.6, 0.012, 2.1]} receiveShadow><meshStandardMaterial color="#c9d2df" roughness={1} /></RoundedBox>
      <Switch id="room-bath" hint={on ? 'Turn the light off' : 'Turn the light on'} on={on} position={[-4.515, 1.25, 2.56]} turn={-Math.PI / 2} label={[-4.62, 1.5, 2.56]} />
    </group>
  )
}
/** falling water: short bright lines that start again at the top */
export function Water({ at, r, h, n, speed }: { at: V; r: number; h: number; n: number; speed: number }) {
  const geo = useMemo(() => new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3)), [n])
  const drops = useMemo(() => Array.from({ length: n }, () => { const a = Math.random() * 6.283, d = Math.sqrt(Math.random()) * r; return [Math.cos(a) * d, Math.sin(a) * d, Math.random()] }), [n, r])
  useFrame(({ clock }) => {
    const p = geo.attributes.position as THREE.BufferAttribute, len = Math.min(0.12, h * 0.5)
    drops.forEach(([x, z, o], i) => { const y = h * (1 - ((o + (clock.elapsedTime * speed) / h) % 1)); p.setXYZ(i * 2, x, y, z); p.setXYZ(i * 2 + 1, x, Math.min(h, y + len), z) })
    p.needsUpdate = true
  })
  return (
    <group position={at}>
      <lineSegments geometry={geo} frustumCulled={false} raycast={() => {}}><lineBasicMaterial color="#d8efff" transparent opacity={0.6} /></lineSegments>
      {r < 0.01 && <mesh position={[0, h / 2, 0]} raycast={() => {}}><cylinderGeometry args={[r, r * 0.8, h, 16]} /><meshPhysicalMaterial color="#d5ecfa" transparent opacity={0.45} roughness={0.05} /></mesh>}
    </group>
  )
}
