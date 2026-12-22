import { Hotspot } from './Hotspot'
import { Suspense } from 'react'
import { RoundedBox } from '@react-three/drei'
import { Lit, Plane, Tube } from './GameLights'
import { Clock } from './Wall'
import Cat from './Cat'
import Games from './Games'
import GlassBox from './GlassBox'
import { Cloth, Model } from './kit'

/* The modern pieces: the sofa, the round glass chess table with its stool, the low table, the bean bag, and the shelves beside the TV. */
type V = [number, number, number]
const black = <meshStandardMaterial color="#1d1f24" metalness={0.5} roughness={0.4} />

/** Three seats, the last one long enough to stretch out on. Looks towards -z when turned by PI; the back is at -z. */
export function Sofa({ position, turn, seated, sit }: { position: V; turn: number; seated: boolean; sit: () => void }) {
  const W = 2.4, F = 0.52, L = 1.16, X = 0.41 // F = front of the short seats, L = front of the long one, X = where the long one starts
  return (
    <group position={position} rotation={[0, turn, 0]}>
      <Hotspot id="sofa" hint="" act={seated ? () => {} : sit}>
      <Suspense fallback={null}>
        <group position={[0, 0, 0.35]}>
          <Model name="sofa" tint="#c3cad8" />
          <Cloth name="sofathrow" part="sofathrow" weave="knit" rep={[3, 4.2]} tint="#e9e2d4" />
        </group>
        <Model name="pillow_navy" position={[-0.79, 0.516, -0.012]} rotation={[-0.3, 0.16, 0]} />
        <Model name="pillow_leather" position={[-0.52, 0.524, 0.145]} rotation={[-0.42, -0.05, 0]} scale={0.88} />
        <Model name="pillow_cream" position={[0.8, 0.53, -0.044]} rotation={[-0.3, -0.14, 0]} />
      </Suspense>
      </Hotspot>
      <Tube at={[(X - W / 2) / 2, 0.112, F - 0.05]} size={[W / 2 + X - 0.16, 0.007, 0.01]} p={0.4} />
      <Tube at={[(X + W / 2) / 2, 0.112, L - 0.05]} size={[W / 2 - X - 0.14, 0.007, 0.01]} p={0.7} />
      <Tube at={[X + 0.05, 0.112, (F + L) / 2 - 0.05]} turn={[0, Math.PI / 2, 0]} size={[L - F, 0.007, 0.01]} p={0.55} />
      <Cat position={[-0.01, 0.485, 0.06]} />
      <Plane kind="pool" at={[0, 0.014, F + 0.14]} turn={[-Math.PI / 2, 0, 0]} size={[3.2, 1.9]} p={0.4} />
    </group>
  )
}

/** a low round table on a rug, with a game controller on it */
export function CoffeeTable({ position }: { position: V }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.35, 0]} castShadow receiveShadow><cylinderGeometry args={[0.36, 0.36, 0.022, 72]} />{black}</mesh>
      <mesh position={[0, 0.18, 0]} castShadow><cylinderGeometry args={[0.03, 0.03, 0.33, 24]} />{black}</mesh>
      <mesh position={[0, 0.014, 0]} castShadow><cylinderGeometry args={[0.2, 0.205, 0.018, 56]} />{black}</mesh>
      <Suspense fallback={null}>
        <group position={[-0.17, 0.361, 0.05]} rotation={[0, 0.3, 0]}><Lying id="b34" t={0.04} /></group>
      </Suspense>
    </group>
  )
}

/** somewhere to sit with a book */
export const BeanBag = ({ position }: { position: V }) => <Suspense fallback={null}><Model name="beanbag" tint="#ffffff" position={position} rotation={[0, 1.1, 0]} /></Suspense>

/** a book lying on its back cover; t = how thick it is */
export const Lying = ({ id, t, y = 0, turn = 0 }: { id: string; t: number; y?: number; turn?: number }) => (
  <group position={[0, y + t / 2, 0]} rotation={[0, turn, 0]}><Model name="books" pick={[id]} position={[0.113, 0, 0]} rotation={[0, 0, Math.PI / 2]} /></group>
)

/** One round glass top on one foot; light runs inside the edge of the glass. The top is at height GLASS_H. */
export const GLASS_H = 0.72
export function GlassTable() {
  const r = 0.46, h = GLASS_H
  return (
    <group>
      <mesh position={[0, h - 0.007, 0]} receiveShadow><cylinderGeometry args={[r, r, 0.014, 96]} /><meshPhysicalMaterial color="#9fc4d8" transparent opacity={0.34} roughness={0.06} metalness={0.1} clearcoat={1} depthWrite={false} /></mesh>
      <mesh position={[0, h - 0.007, 0]} rotation={[Math.PI / 2, 0, 0]} raycast={() => null}><torusGeometry args={[r, 0.0042, 10, 128]} /><Lit kind="tube" b={[1, 0]} p={0.3} /></mesh>
      <mesh position={[0, h - 0.022, 0]} castShadow><cylinderGeometry args={[0.13, 0.13, 0.014, 56]} />{black}</mesh>
      <mesh position={[0, h / 2 - 0.01, 0]} castShadow><cylinderGeometry args={[0.032, 0.032, h - 0.04, 36]} />{black}</mesh>
      <mesh position={[0, 0.05, 0]} castShadow><cylinderGeometry args={[0.034, 0.085, 0.07, 48]} />{black}</mesh>
      <mesh position={[0, 0.011, 0]} castShadow receiveShadow><cylinderGeometry args={[0.27, 0.28, 0.02, 72]} />{black}</mesh>
      <mesh position={[0, 0.02, 0]} rotation={[Math.PI / 2, 0, 0]} raycast={() => null}><torusGeometry args={[0.272, 0.003, 8, 96]} /><Lit kind="tube" b={[1, 0]} p={0.6} /></mesh>
    </group>
  )
}
/** the chair at the chess table; its back is at -z */
export const Seat = ({ position, turn }: { position: V; turn: number }) => <Suspense fallback={null}><Model name="chair" tint="#c4cad6" position={position} rotation={[0, turn, 0]} /></Suspense>

/** Two shelves on the wall beside the TV, lit from below; the lower one is thicker, deeper and on steel brackets, for the game console. Built in the desk's frame. */
const TOP2 = 2.24, LOW2 = 1.55 // heights of the two shelves
const steel = <meshStandardMaterial color="#3a3d44" metalness={0.6} roughness={0.4} />
export function Shelves() {
  const board = (y: number, p: number) => (
    <group position={[0, y, 0]}>
      <RoundedBox args={[0.68, 0.026, 0.21]} radius={0.005} castShadow receiveShadow>{black}</RoundedBox>
      <Tube at={[0, -0.015, 0.1]} size={[0.66, 0.005, 0.006]} p={p} />
      <Plane kind="wash" at={[0, -0.2, -0.1]} size={[0.8, 0.38]} b={[0.3, 1]} p={p} />
    </group>
  )
  return (
    <group position={[1.42, 0, -2.385]}>
      {board(TOP2, 0.2)}
      <group position={[0, LOW2, 0.04]}>
        <RoundedBox args={[0.68, 0.045, 0.29]} radius={0.006} castShadow receiveShadow>{black}</RoundedBox>
        <Tube at={[0, -0.0245, 0.138]} size={[0.66, 0.005, 0.006]} p={0.85} />
        <Plane kind="wash" at={[0, -0.21, -0.14]} size={[0.8, 0.38]} b={[0.3, 1]} p={0.85} />
        {[-0.25, 0.25].map((x) => (
          <group key={x} position={[x, -0.0225, 0]}>
            <mesh position={[0, -0.004, -0.01]} castShadow><boxGeometry args={[0.028, 0.008, 0.25]} />{steel}</mesh>
            <mesh position={[0, -0.085, -0.139]} castShadow><boxGeometry args={[0.028, 0.17, 0.008]} />{steel}</mesh>
            <mesh position={[0, -0.075, -0.045]} rotation={[-0.76, 0, 0]} castShadow><boxGeometry args={[0.014, 0.012, 0.205]} />{steel}</mesh>
          </group>
        ))}
        {/* the console in its own box, on the side of the TV; the game rack next to it */}
        <group position={[-0.2, 0.0225, 0]}>
          <GlassBox w={0.25} h={0.455} d={0.29}><Suspense fallback={null}><Model name="ps5" position={[0, 0, 0]} /></Suspense></GlassBox>
        </group>
        <Games position={[0.138, 0.0225, -0.02]} />
      </group>
      <group position={[0, TOP2 + 0.013, 0.01]} scale={1.3}><Clock position={[0, 0, 0]} /></group>
    </group>
  )
}
