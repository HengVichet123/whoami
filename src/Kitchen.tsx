import { Suspense, useCallback, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { CeilingLights, Tube } from './GameLights'
import { Hotspot } from './Hotspot'
import { Seat } from './Lounge'
import { CeilingLamp, DOORS, DoorWall, Tiles, Water } from './Rooms'
import { Stickers } from './Stickers'
import { Curtains, Model, Switch } from './kit'

/* The kitchen, behind the right wall of the living room: x 3.1..6.3, z -2.6..2.8, as deep as the living room, with its window in the same outside wall. Everything with water and heat stands along the far wall.
   That wall has its own frame (<group> below): x = along the wall (z in the room + S), y up, z = out of the wall. */
type V = [number, number, number]
const WA = 3.8, WB = 5.6 // the window
const S = 0.8
const X0 = 3.1, X1 = 6.3, Z0 = -2.6, Z1 = 2.8
const TOP = 0.9, DEEP = 0.62 // height and depth of the worktop
const enamel = <meshPhysicalMaterial color="#edebe6" roughness={0.3} clearcoat={0.5} />
const gap = <meshStandardMaterial color="#bdbab4" roughness={0.8} /> // the shadow between the cupboards
const front = <meshStandardMaterial color="#e6e3dd" roughness={0.45} />
const white = <meshStandardMaterial color="#e6e3dd" roughness={0.5} />
const oak = <meshStandardMaterial color="#b98d5f" roughness={0.6} />
const steel = <meshStandardMaterial color="#c6cacf" metalness={0.25} roughness={0.35} />
const stone = <meshStandardMaterial color="#dedbd4" roughness={0.28} />
const Box = ({ at, size, r = 0, children }: { at: V; size: V; r?: number; children: React.ReactNode }) =>
  r ? <RoundedBox args={size} radius={r} position={at} castShadow receiveShadow>{children}</RoundedBox> : <mesh position={at} castShadow receiveShadow><boxGeometry args={size} />{children}</mesh>

/* ---------- the fridge: a click opens the upper door ---------- */
const FW = 0.68, FH = 1.8, FD = 0.64, SPLIT = 0.62 // width, height, depth of the body; below SPLIT is the freezer
function Fridge() {
  const [open, setOpen] = useState(false), door = useRef<THREE.Group>(null)
  const lamp = useMemo(() => new THREE.MeshStandardMaterial({ color: '#f4f7fa', roughness: 0.4, emissive: '#e6f1ff', emissiveIntensity: 0 }), [])
  useFrame((_, dt) => { const g = door.current!; g.rotation.y += ((open ? -1.38 : 0) - g.rotation.y) * (1 - Math.exp(-dt * 5)); lamp.emissiveIntensity = Math.min(1, Math.abs(g.rotation.y) * 4) * 0.55 })
  const shell = <meshStandardMaterial color="#e8e6e1" roughness={0.35} />
  const inner = <primitive object={lamp} attach="material" />, H = FH - SPLIT, glass = <meshPhysicalMaterial color="#d6ecf5" transparent opacity={0.35} roughness={0.05} />
  const shelves = [SPLIT + 0.33, SPLIT + 0.62, SPLIT + 0.89]
  return (
    <group>
      {/* the body, hollow above */}
      <Box at={[0, SPLIT / 2 + 0.02, FD / 2]} size={[FW, SPLIT - 0.04, FD]}>{shell}</Box>
      {[-1, 1].map((k) => <Box key={k} at={[k * (FW / 2 - 0.015), SPLIT + H / 2, FD / 2]} size={[0.03, H, FD]}>{shell}</Box>)}
      <Box at={[0, FH - 0.015, FD / 2]} size={[FW, 0.03, FD]}>{shell}</Box>
      <mesh position={[0, SPLIT + H / 2, 0.03]}><boxGeometry args={[FW - 0.06, H - 0.03, 0.02]} />{inner}</mesh>
      {[-1, 1].map((k) => <mesh key={k} position={[k * (FW / 2 - 0.035), SPLIT + H / 2, FD / 2]}><boxGeometry args={[0.012, H - 0.03, FD - 0.03]} />{inner}</mesh>)}
      {[SPLIT + 0.008, FH - 0.036].map((y) => <mesh key={y} position={[0, y, FD / 2]}><boxGeometry args={[FW - 0.06, 0.014, FD - 0.03]} />{inner}</mesh>)}
      {open && <>{/* what is inside is only drawn while the door is open */}
        {shelves.map((y) => <mesh key={y} position={[0, y, FD / 2 - 0.02]}><boxGeometry args={[FW - 0.075, 0.008, FD - 0.12]} />{glass}</mesh>)}
        <mesh position={[0, SPLIT + 0.11, FD / 2 + 0.01]}><boxGeometry args={[FW - 0.09, 0.19, FD - 0.14]} />{glass}</mesh>
        <Suspense fallback={null}>
          <Model name="k_cans" position={[0.03, shelves[0] + 0.004, 0.36]} rotation={[0, 0.1, 0]} />
          <Model name="k_pot" position={[-0.14, shelves[1] + 0.004, 0.34]} scale={0.85} rotation={[0, 0.6, 0]} />
          {([[0.1, 0.4, 0.4], [0.19, 0.36, 1.7], [0.15, 0.28, 3]] as V[]).map(([x, z, r]) => <Model key={x} name="k_apple" position={[x, shelves[1] + 0.004, z]} rotation={[0, r, 0]} />)}
          {([[-0.2, 0.42, 1.4], [-0.1, 0.38, 1.7], [0.01, 0.42, 1.5]] as V[]).map(([x, z, r]) => <Model key={x} name="k_lemon" position={[x, SPLIT + 0.055, z]} rotation={[0, r, 1.45]} />)}
          <Model name="k_onion" position={[0.12, SPLIT + 0.018, 0.42]} /><Model name="k_onion" position={[0.21, SPLIT + 0.018, 0.37]} rotation={[0, 2, 0]} />
          <Model name="k_avo" position={[-0.16, shelves[2] + 0.042, 0.4]} rotation={[0, 0.5, 1.5]} /><Model name="k_avo" position={[-0.03, shelves[2] + 0.042, 0.42]} rotation={[0, 0.9, 1.5]} />
        </Suspense>
        <Box at={[0.17, shelves[2] + 0.04, 0.36]} size={[0.2, 0.07, 0.15]} r={0.012}><meshPhysicalMaterial color="#cfe3ee" transparent opacity={0.55} roughness={0.2} /></Box>
        <Box at={[0.17, shelves[2] + 0.079, 0.36]} size={[0.208, 0.012, 0.158]} r={0.005}><meshStandardMaterial color="#e06b3c" roughness={0.5} /></Box>
      </>}
      {/* freezer drawer */}
      <Box at={[0, SPLIT / 2 + 0.025, FD + 0.027]} size={[FW, SPLIT - 0.06, 0.05]} r={0.012}>{shell}</Box>
      <Box at={[0, SPLIT - 0.07, FD + 0.075]} size={[0.44, 0.016, 0.016]} r={0.007}>{steel}</Box>
      {[-0.2, 0.2].map((x) => <Box key={x} at={[x, SPLIT - 0.07, FD + 0.06]} size={[0.014, 0.014, 0.03]}>{steel}</Box>)}
      <Hotspot id="fridge" hint={open ? 'Close the fridge' : 'Open the fridge'} label={[0, FH + 0.12, FD]} act={() => setOpen((v) => !v)}>
        <group ref={door} position={[-FW / 2, SPLIT, FD + 0.002]}>{/* hinge at the wall side */}
          <Box at={[FW / 2, H / 2, 0.027]} size={[FW, H - 0.006, 0.05]} r={0.012}>{shell}</Box>
          <mesh position={[FW / 2, H / 2, -0.004]}><boxGeometry args={[FW - 0.07, H - 0.08, 0.02]} />{inner}</mesh>
          <Box at={[FW - 0.06, 0.36, 0.085]} size={[0.018, 0.5, 0.018]} r={0.008}>{steel}</Box>
          {[0.14, 0.58].map((y) => <Box key={y} at={[FW - 0.06, y, 0.066]} size={[0.014, 0.014, 0.03]}>{steel}</Box>)}
          {open && [0.12, 0.5, 0.84].map((y, r) => (
            <group key={y} position={[FW / 2, y, -0.065]}>
              <mesh><boxGeometry args={[FW - 0.12, 0.07, 0.1]} />{glass}</mesh>
              {(r === 2 ? [] : [-0.2, -0.1, 0.02, 0.13]).map((x, i) => <Bottle key={x} at={[x, -0.03, 0]} h={r ? 0.2 : 0.27} c={['#3f7d4f', '#c9582b', '#e8c35a', '#5a8fc0', '#7a3b2a', '#d9d4c8', '#4b9a94', '#b03a4a'][i + r * 4]} />)}
            </group>
          ))}
          {/* magnets */}
          <Stickers at={[FW * 0.44, 0.86, 0.0535]} w={0.42} h={0.42} set={[['cat', -0.13, 0.12, 0.085, -0.1], ['note', 0.07, 0.06, 0.15, 0.05], ['fish', -0.12, -0.05, 0.08, 0.15], ['star', 0.15, 0.17, 0.05, 0.2]]} />
        </group>
      </Hotspot>
    </group>
  )
}
const Bottle = ({ at, h, c }: { at: V; h: number; c: string }) => (
  <group position={at}>
    <mesh position={[0, h * 0.33, 0]}><cylinderGeometry args={[0.032, 0.032, h * 0.66, 24]} /><meshPhysicalMaterial color={c} roughness={0.12} clearcoat={0.6} /></mesh>
    <mesh position={[0, h * 0.75, 0]}><cylinderGeometry args={[0.012, 0.032, h * 0.18, 24]} /><meshPhysicalMaterial color={c} roughness={0.12} clearcoat={0.6} /></mesh>
    <mesh position={[0, h * 0.91, 0]}><cylinderGeometry args={[0.014, 0.014, h * 0.16, 20]} /><meshStandardMaterial color="#f0ece2" roughness={0.5} /></mesh>
    <mesh position={[0, h * 0.34, 0]}><cylinderGeometry args={[0.0326, 0.0326, h * 0.28, 24, 1, true]} /><meshStandardMaterial color="#f5f1e6" roughness={0.8} /></mesh>
  </group>
)

/* ---------- sink ---------- */
const SX = 1.72, SW = 0.5, SD = 0.38, SZ = 0.31 // middle, width, depth, distance of its middle from the wall
function Sink() {
  const [run, setRun] = useState(false)
  const neck = useMemo(() => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0, 0], [0, 0.2, 0], [0, 0.29, 0.02], [0, 0.335, 0.085], [0, 0.31, 0.155], [0, 0.25, 0.172]].map((p) => new THREE.Vector3(...(p as V)))), 48, 0.0115, 14), [])
  return (
    <group position={[SX, TOP, SZ]}>
      <Hotspot id="ktap" hint={run ? 'Turn the water off' : 'Turn the water on'} label={[0, 0.46, 0]} act={() => setRun((v) => !v)}>
        <mesh position={[0, -0.17, 0]} receiveShadow><boxGeometry args={[SW, 0.006, SD]} />{steel}</mesh>
        {[-1, 1].map((k) => <mesh key={k} position={[k * SW / 2, -0.088, 0]}><boxGeometry args={[0.006, 0.172, SD]} />{steel}</mesh>)}
        {[-1, 1].map((k) => <mesh key={k} position={[0, -0.088, k * SD / 2]}><boxGeometry args={[SW, 0.172, 0.006]} />{steel}</mesh>)}
        <mesh position={[0, -0.165, 0]}><cylinderGeometry args={[0.036, 0.036, 0.005, 32]} />{enamel}</mesh>
        <group position={[0, 0, -SD / 2 - 0.05]}>
          <mesh geometry={neck} castShadow>{enamel}</mesh>
          <mesh position={[0, 0.02, 0]} castShadow><cylinderGeometry args={[0.02, 0.023, 0.04, 28]} />{enamel}</mesh>
          <mesh position={[0, 0.235, 0.172]}><cylinderGeometry args={[0.0145, 0.0145, 0.05, 24]} />{enamel}</mesh>
          <mesh position={[0.04, 0.05, 0]} rotation={[0, 0, run ? -0.7 : -1.45]}><capsuleGeometry args={[0.006, 0.06, 6, 12]} />{enamel}</mesh>
        </group>
      </Hotspot>
      {run && <Water at={[0, -0.165, -SD / 2 + 0.122]} r={0.005} h={0.37} n={12} speed={2.2} />}
    </group>
  )
}

/* ---------- induction hob: a click turns it on ---------- */
function Hob({ x }: { x: number }) {
  const [hot, setHot] = useState(false), ring = useMemo(() => new THREE.MeshBasicMaterial({ color: '#000', toneMapped: false }), []), k = useRef(0), steam = useRef<THREE.Group>(null)
  const puff = useMemo(() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d')!, r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,.5)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c) }, [])
  useFrame(({ clock }, dt) => {
    k.current += ((hot ? 1 : 0) - k.current) * (1 - Math.exp(-dt * 1.2)); ring.color.setRGB(0.4 + k.current * 0.8, 0.42 - k.current * 0.3, 0.45 - k.current * 0.4)
    steam.current!.children.forEach((s, i) => { const t = (clock.elapsedTime * 0.32 + i / 6) % 1, m = (s as THREE.Sprite).material; s.position.set(Math.sin(i * 2.4 + t * 3) * 0.03, 0.2 + t * 0.34, Math.cos(i * 1.7) * 0.02); s.scale.setScalar(0.07 + t * 0.13); m.opacity = k.current * Math.sin(Math.PI * t) * 0.5 })
  })
  return (
    <group position={[x, TOP, 0.31]}>
      <Hotspot id="hob" hint={hot ? 'Turn the stove off' : 'Turn the stove on'} label={[0, 0.5, 0]} act={() => setHot((v) => !v)}>
        <Box at={[0, 0.003, 0]} size={[0.58, 0.007, 0.5]} r={0.003}><meshPhysicalMaterial color="#eeedea" roughness={0.1} clearcoat={1} /></Box>
        {[-0.14, 0.14].map((q) => [0.105, 0.075].map((r) => <mesh key={`${q}${r}`} position={[q, 0.0072, -0.03]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[r - 0.003, r, 64]} />{q < 0 ? <primitive object={ring} attach="material" /> : <meshBasicMaterial color="#a9adb2" />}</mesh>))}
        {[-0.06, 0, 0.06].map((q) => <mesh key={q} position={[q, 0.0072, 0.21]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[0.006, 20]} /><meshBasicMaterial color={hot ? '#ff5a3a' : '#5a5f68'} toneMapped={false} /></mesh>)}
        <Suspense fallback={null}><Model name="k_pot" position={[-0.14, 0.007, -0.03]} rotation={[0, 0.5, 0]} /><Model name="k_kettle" onReady={whiteKettle} position={[0.15, 0.007, -0.03]} rotation={[0, 2.3, 0]} scale={0.95} /></Suspense>
      </Hotspot>
      <group ref={steam} position={[-0.14, 0, -0.03]}>{Array.from({ length: 6 }, (_, i) => <sprite key={i} raycast={() => {}}><spriteMaterial map={puff} transparent depthWrite={false} opacity={0} /></sprite>)}</group>
    </group>
  )
}

const whiteKettle = (o: THREE.Object3D) => o.traverse((q) => { const m = (q as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined; if (m) { m.metalness = 0; m.metalnessMap = null; m.color.set(m.name.includes('Plastic') ? '#b98d5f' : '#f4f2ed'); m.needsUpdate = true } })
/** a white microwave: door with a window, a small display and a dial */
const Microwave = ({ at }: { at: V }) => (
  <group position={at}>
    <Box at={[0, 0.138, 0]} size={[0.46, 0.256, 0.34]} r={0.014}>{enamel}</Box>
    {[-0.18, 0.18].map((x) => <Box key={x} at={[x, 0.006, 0.05]} size={[0.04, 0.012, 0.18]}>{gap}</Box>)}
    <Box at={[-0.05, 0.138, 0.174]} size={[0.345, 0.236, 0.014]} r={0.006}>{enamel}</Box>
    <Box at={[-0.065, 0.138, 0.1815]} size={[0.25, 0.15, 0.003]} r={0.0014}><meshPhysicalMaterial color="#aeb5ba" roughness={0.08} clearcoat={1} /></Box>
    <Box at={[0.095, 0.138, 0.197]} size={[0.012, 0.17, 0.012]} r={0.005}>{steel}</Box>{[0.07, 0.206].map((y) => <Box key={y} at={[0.095, y, 0.187]} size={[0.01, 0.01, 0.02]}>{steel}</Box>)}
    <Box at={[0.177, 0.205, 0.1715]} size={[0.07, 0.03, 0.004]} r={0.0018}><meshStandardMaterial color="#dfe6ea" emissive="#bfe6f5" emissiveIntensity={0.35} roughness={0.2} /></Box>
    <mesh position={[0.177, 0.12, 0.178]} rotation={[Math.PI / 2, 0, 0]} castShadow><cylinderGeometry args={[0.022, 0.024, 0.018, 40]} />{steel}</mesh>
  </group>
)

/** plates and bowls, turned on the wheel */
const Plates = ({ at, n, r = 0.12, c }: { at: V; n: number; r?: number; c: string }) => {
  const g = useMemo(() => new THREE.LatheGeometry([[0, 0.003], [r * 0.6, 0.003], [r * 0.72, 0.007], [r, 0.017], [r, 0.02], [r * 0.7, 0.0105], [r * 0.58, 0.007], [0, 0.007]].map(([x, y]) => new THREE.Vector2(x, y)), 56), [r])
  return <group position={at}>{Array.from({ length: n }, (_, i) => <mesh key={i} geometry={g} position={[0, i * 0.0085, 0]} castShadow receiveShadow><meshPhysicalMaterial color={c} roughness={0.25} clearcoat={0.6} side={THREE.DoubleSide} /></mesh>)}</group>
}
const Bowls = ({ at, n, c }: { at: V; n: number; c: string }) => {
  const g = useMemo(() => new THREE.LatheGeometry([[0, 0.006], [0.03, 0.006], [0.031, 0], [0.036, 0], [0.037, 0.008], [0.06, 0.03], [0.072, 0.062], [0.069, 0.062], [0.056, 0.032], [0.03, 0.012], [0, 0.011]].map(([x, y]) => new THREE.Vector2(x, y)), 48), [])
  return <group position={at}>{Array.from({ length: n }, (_, i) => <mesh key={i} geometry={g} position={[0, i * 0.02, 0]} castShadow><meshPhysicalMaterial color={c} roughness={0.3} clearcoat={0.5} side={THREE.DoubleSide} /></mesh>)}</group>
}
const Mug = ({ at, c, turn = 0 }: { at: V; c: string; turn?: number }) => (
  <group position={at} rotation={[0, turn, 0]}>
    <mesh position={[0, 0.046, 0]} castShadow><cylinderGeometry args={[0.04, 0.037, 0.092, 40, 1, true]} /><meshPhysicalMaterial color={c} roughness={0.35} clearcoat={0.5} side={THREE.DoubleSide} /></mesh>
    <mesh position={[0, 0.004, 0]}><cylinderGeometry args={[0.037, 0.037, 0.008, 40]} /><meshStandardMaterial color={c} roughness={0.4} /></mesh>
    <mesh position={[0.046, 0.048, 0]}><torusGeometry args={[0.025, 0.006, 12, 32]} /><meshPhysicalMaterial color={c} roughness={0.35} clearcoat={0.5} /></mesh>
  </group>
)

/* ---------- washing machine and dryer, built in under the worktop: a flat white front and one round door. A click starts one: its display and a thin ring in the door light up ---------- */
const turned = (p: [number, number][]) => new THREE.LatheGeometry(p.map(([r, y]) => new THREE.Vector2(r, y)), 128)
function Machine({ x, dry = false }: { x: number; dry?: boolean }) {
  const [run, setRun] = useState(false), v = useRef(0), body = useRef<THREE.Group>(null), name = dry ? 'dryer' : 'washing machine'
  const lit = useMemo(() => new THREE.MeshBasicMaterial({ toneMapped: false }), []), off = useMemo(() => new THREE.Color('#4a525a'), []), glow = useMemo(() => new THREE.Color(dry ? '#ffc890' : '#a9e2ff'), [dry])
  const [frame, pane] = useMemo(() => [turned([[0.172, 0.004], [0.174, 0.016], [0.178, 0.02], [0.212, 0.02], [0.217, 0.0185], [0.219, 0.014], [0.219, 0]]), turned([[0, 0.012], [0.06, 0.0115], [0.12, 0.01], [0.173, 0.007]])], [])
  useFrame(({ clock }, dt) => { v.current += ((run ? 1 : 0) - v.current) * (1 - Math.exp(-dt * 3)); lit.color.lerpColors(off, glow, v.current); body.current!.position.x = x + Math.sin(clock.elapsedTime * 55) * 0.0005 * v.current })
  return (
    <Hotspot id={dry ? 'dryer' : 'washer'} hint={`${run ? 'Stop' : 'Start'} the ${name}`} label={[x, 1.02, 0.6]} act={() => setRun((q) => !q)}>
      <group ref={body} position={[x, 0, 0]}>
        <Box at={[0, 0.437, 0.297]} size={[0.628, 0.85, 0.556]} r={0.008}>{enamel}</Box>
        <mesh position={[0, 0.735, 0.5752]}><planeGeometry args={[0.628, 0.002]} />{gap}</mesh>
        <mesh position={[-0.235, 0.798, 0.582]} rotation={[Math.PI / 2, 0, 0]} castShadow><cylinderGeometry args={[0.024, 0.025, 0.016, 64]} />{steel}</mesh>
        <mesh position={[0.2, 0.798, 0.5755]}><planeGeometry args={[0.11, 0.032]} /><meshStandardMaterial color="#4a525a" roughness={0.25} /></mesh>
        <mesh position={[0.2, 0.798, 0.576]}><planeGeometry args={[0.07, 0.005]} /><primitive object={lit} attach="material" /></mesh>
        <group position={[0, 0.41, 0.575]} rotation={[Math.PI / 2, 0, 0]}>
          <mesh geometry={frame} castShadow><meshPhysicalMaterial color="#cfd3d7" metalness={0.2} roughness={0.28} clearcoat={0.4} side={THREE.DoubleSide} /></mesh>
          <mesh geometry={pane}><meshPhysicalMaterial color="#59636c" roughness={0.08} clearcoat={1} side={THREE.DoubleSide} /></mesh>
          <mesh position={[0, 0.0105, 0]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[0.158, 0.161, 128]} /><primitive object={lit} attach="material" /></mesh>
        </group>
      </group>
    </Hotspot>
  )
}

/* ---------- the second line of cupboards, along the wall to the living room, next to the light switch. Frame: x = towards the window, z = out of the wall ---------- */
const A = -1.15, B = 0.72, N = 3
const SecondLine = () => (
  <group position={[X0 + 0.004, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
    <Box at={[(A + B) / 2, 0.05, 0.27]} size={[B - A - 0.02, 0.1, 0.5]}>{gap}</Box>
    <Box at={[(A + B) / 2, 0.47, 0.28]} size={[B - A - 0.04, 0.74, 0.54]}>{gap}</Box>
    {[A + 0.009, B - 0.009].map((x) => <Box key={x} at={[x, 0.435, 0.29]} size={[0.018, 0.87, 0.575]}>{front}</Box>)}
    {Array.from({ length: N }, (_, i) => { const w = (B - A - 0.036) / N, x = A + 0.018 + w * (i + 0.5); return (i === 1 ? [[0.1, 0.35], [0.354, 0.6], [0.604, 0.82]] : [[0.1, 0.82]]).map(([a, b]) => <Box key={`${i}${a}`} at={[x, (a + b) / 2, 0.565]} size={[w - 0.004, b - a, 0.02]} r={0.003}>{front}</Box>) })}
    <Box at={[(A + B) / 2, TOP - 0.015, DEEP / 2]} size={[B - A, 0.03, DEEP]}>{stone}</Box>
    <Tube at={[(A + B) / 2, TOP - 0.035, 0.585]} size={[B - A, 0.006, 0.006]} p={0.7} />
  </group>
)

export default function Kitchen({ on }: { on: boolean }) {
  const paint = <meshStandardMaterial color="#dfdcd5" roughness={0.9} />, cx = (X0 + X1) / 2, cz = (Z0 + Z1) / 2, w = X1 - X0, d = Z1 - Z0, hint = on ? 'Turn the light off' : 'Turn the light on'
  const L = 0.17, R = Z1 + S, HX = 2.72 // worktop from L to R; the hob is at HX
  const still = useCallback((o: THREE.Object3D) => o.traverse((q) => { q.castShadow = false }), [])
  const units: [number, number][] = [[1.45, 2.02], [2.02, 2.42], [2.42, 3.02], [3.02, R]]
  return (
    <group>
      <Tiles at={[cx, 0, cz]} turn={[-Math.PI / 2, 0, 0]} size={[w, d]} tile={[0.6, 0.6]} c="#8b8e94" line="#74777d" rough={0.5} />
      <mesh position={[cx, 2.9, cz]} rotation={[Math.PI / 2, 0, 0]}><planeGeometry args={[w, d]} />{paint}</mesh>
      {/* window side: opening x WA..WB, y 0.95..2.5 */}
      {[[X0, WA], [WB, X1]].map(([a, b]) => <mesh key={a} position={[(a + b) / 2, 1.45, Z0 - 0.05]} receiveShadow><boxGeometry args={[b - a, 2.9, 0.1]} />{paint}</mesh>)}
      <mesh position={[(WA + WB) / 2, 0.475, Z0 - 0.05]} receiveShadow><boxGeometry args={[WB - WA, 0.95, 0.1]} />{paint}</mesh>
      <mesh position={[(WA + WB) / 2, 2.7, Z0 - 0.05]}><boxGeometry args={[WB - WA, 0.4, 0.1]} />{paint}</mesh>
      {[WA, (WA + WB) / 2, WB].map((x) => <mesh key={x} position={[x, 1.725, Z0 - 0.03]}><boxGeometry args={[0.045, 1.55, 0.06]} />{enamel}</mesh>)}
      {[0.95, 2.5].map((y) => <mesh key={y} position={[(WA + WB) / 2, y, Z0 - 0.03]}><boxGeometry args={[WB - WA + 0.04, 0.05, 0.06]} />{enamel}</mesh>)}
      <Box at={[(WA + WB) / 2, 0.93, Z0 + 0.06]} size={[WB - WA + 0.1, 0.035, 0.2]}>{enamel}</Box>
      <group><Curtains id="curtains-kitchen" from={WA - 0.14} to={WB + 0.14} low={0.955} /></group>
      <mesh position={[cx, 1.45, Z1]} rotation={[0, Math.PI, 0]}><planeGeometry args={[w, 2.9]} />{paint}</mesh>
      <mesh position={[X1, 1.45, cz]} rotation={[0, -Math.PI / 2, 0]} receiveShadow><planeGeometry args={[d, 2.9]} />{paint}</mesh>
      <DoorWall x={X0} from={Z0} to={Z1} doors={[DOORS.kitchen.z]} face={1}>{paint}</DoorWall>
      <CeilingLights x={[X0, X1]} z={[Z0, Z1]} closed />
      <Hotspot id="room-kitchen-ceiling" hint={hint} label={[4.6, 2.7, 0.2]}><CeilingLamp on={on} position={[4.6, 2.9, 0.2]} /></Hotspot>
      <Switch id="room-kitchen" hint={hint} on={on} position={[X0 + 0.015, 1.25, 1.36]} turn={Math.PI / 2} label={[X0 + 0.1, 1.5, 1.36]} />

      <group position={[X1, 0, -S]} rotation={[0, -Math.PI / 2, 0]}>
        <group position={[-0.2, 0, 0.02]}><Fridge /></group>
        {/* tiles between the worktop and the cupboards */}
        <Tiles at={[(L + R) / 2, (TOP + 1.52) / 2, 0.004]} turn={[0, 0, 0]} size={[R - L, 1.52 - TOP]} tile={[0.2, 0.1]} c="#ebe8e2" line="#cfccc5" rough={0.18} />
        {/* cupboards below, with a gap for the fingers under the worktop */}
        <Box at={[(1.45 + R) / 2, 0.05, 0.27]} size={[R - 1.45, 0.1, 0.5]}>{gap}</Box>
        <Box at={[(L + 1.45) / 2, 0.44, 0.02]} size={[1.45 - L, 0.86, 0.03]}>{gap}</Box><Box at={[(2.02 + R) / 2, 0.47, 0.28]} size={[R - 2.02, 0.74, 0.54]}>{gap}</Box>
        <Box at={[1.735, 0.38, 0.28]} size={[0.57, 0.56, 0.54]}>{gap}</Box><Box at={[1.735, 0.76, 0.535]} size={[0.57, 0.18, 0.03]}>{gap}</Box>
        {units.map(([a, b], i) => (i === 1 ? [[0.1, 0.35], [0.354, 0.6], [0.604, 0.82]] : i === 2 ? [[0.1, 0.24], [0.244, 0.82]] : [[0.1, 0.82]]).map(([y0, y1]) => (
          <Box key={`${i}${y0}`} at={[(a + b) / 2, (y0 + y1) / 2, 0.565]} size={[b - a - 0.004, y1 - y0, 0.02]} r={0.003}>{front}</Box>
        )))}
        {/* the oven in the middle of its unit */}
        <Box at={[HX, 0.5, 0.577]} size={[0.5, 0.36, 0.006]} r={0.002}><meshPhysicalMaterial color="#c3c8cc" roughness={0.08} clearcoat={1} /></Box>
        <Box at={[HX, 0.735, 0.605]} size={[0.5, 0.014, 0.014]} r={0.006}>{steel}</Box>{[-0.22, 0.22].map((q) => <Box key={q} at={[HX + q, 0.735, 0.59]} size={[0.012, 0.012, 0.03]}>{steel}</Box>)}
        {/* worktop with a hole for the sink */}
        <Box at={[(L + SX - SW / 2) / 2, TOP - 0.015, DEEP / 2]} size={[SX - SW / 2 - L, 0.03, DEEP]}>{stone}</Box>
        <Box at={[(SX + SW / 2 + R) / 2, TOP - 0.015, DEEP / 2]} size={[R - SX - SW / 2, 0.03, DEEP]}>{stone}</Box>
        <Box at={[SX, TOP - 0.015, (SZ - SD / 2) / 2]} size={[SW, 0.03, SZ - SD / 2]}>{stone}</Box>
        <Box at={[SX, TOP - 0.015, (SZ + SD / 2 + DEEP) / 2]} size={[SW, 0.03, DEEP - SZ - SD / 2]}>{stone}</Box>
        <Tube at={[(L + R) / 2, TOP - 0.035, 0.585]} size={[R - L, 0.006, 0.006]} p={0.2} />
        <Machine x={0.494} /><Machine x={1.128} dry />
        <Sink />
        <Hob x={HX} />
        {/* above: open shelves with dishes, then the hood, then a cupboard */}
        {[1.52, 1.87].map((y) => <Box key={y} at={[1.695, y, 0.15]} size={[1.43, 0.03, 0.28]} r={0.004}>{oak}</Box>)}
        <Tube at={[1.695, 1.502, 0.27]} size={[1.41, 0.005, 0.006]} p={0.4} /><Tube at={[1.695, 1.852, 0.27]} size={[1.41, 0.005, 0.006]} p={0.6} />
        <Plates at={[1.17, 1.535, 0.15]} n={6} c="#f4f1ea" /><Plates at={[1.44, 1.535, 0.15]} n={5} r={0.09} c="#6f8ea3" />
        <Bowls at={[1.67, 1.535, 0.14]} n={4} c="#e8e2d5" /><Bowls at={[1.87, 1.535, 0.15]} n={3} c="#33475b" />
        <Mug at={[2.08, 1.535, 0.17]} c="#e07a3f" turn={0.6} /><Mug at={[2.24, 1.535, 0.14]} c="#f1eee6" turn={-0.4} />
        <Suspense fallback={null}><Model name="k_cans" position={[1.33, 1.885, 0.15]} rotation={[0, -0.06, 0]} onReady={still} /><Model name="k_bowl" position={[1.98, 1.885, 0.15]} rotation={[0, 0.8, 0]} scale={0.9} /></Suspense>
        <Box at={[HX, 1.56, 0.22]} size={[0.6, 0.06, 0.42]} r={0.006}>{enamel}</Box><Box at={[HX, 1.93, 0.15]} size={[0.6, 0.68, 0.28]}>{white}</Box>
        <mesh position={[HX, 1.529, 0.24]} rotation={[Math.PI / 2, 0, 0]}><planeGeometry args={[0.34, 0.03]} /><meshBasicMaterial color="#fff1da" toneMapped={false} /></mesh>
        <Box at={[(3.02 + R) / 2, 1.9, 0.16]} size={[R - 3.02, 0.74, 0.32]}>{white}</Box>
        {[[3.02, 3.31], [3.31, R]].map(([a, b]) => <Box key={a} at={[(a + b) / 2, 1.9, 0.331]} size={[b - a - 0.004, 0.75, 0.018]} r={0.003}>{white}</Box>)}
        <Tube at={[(3.02 + R) / 2, 1.524, 0.3]} size={[R - 3.04, 0.005, 0.006]} p={0.9} />
        {/* and one next to the fridge */}
        <Box at={[(L + 0.96) / 2, 1.9, 0.16]} size={[0.96 - L, 0.74, 0.32]}>{white}</Box>
        {[[L, 0.565], [0.565, 0.96]].map(([a, b]) => <Box key={a} at={[(a + b) / 2, 1.9, 0.331]} size={[b - a - 0.004, 0.75, 0.018]} r={0.003}>{white}</Box>)}
        <Tube at={[(L + 0.96) / 2, 1.524, 0.3]} size={[0.96 - L - 0.02, 0.005, 0.006]} p={0.1} />
        {/* on the worktop */}
        <Suspense fallback={null}>
          <Model name="k_board" position={[0.78, TOP, 0.26]} rotation={[0, -0.12, 0]} />
          <Model name="k_avo" position={[0.7, TOP + 0.028, 0.25]} rotation={[0, 0.6, 0]} /><Model name="k_lemon" position={[0.8, TOP + 0.028, 0.23]} rotation={[0, 0.5, 0]} /><Model name="k_lemon" position={[0.87, TOP + 0.028, 0.29]} rotation={[0, 2, 0]} />
        </Suspense>
        <Suspense fallback={null}>
          <Model name="k_board" position={[2.2, TOP, 0.19]} rotation={[0, 0.08, 0]} />
          <Model name="k_croissant" position={[2.16, TOP + 0.027, 0.19]} rotation={[0, 0.5, 0]} /><Model name="k_croissant" position={[2.27, TOP + 0.027, 0.2]} rotation={[0, 1.3, 0]} />
        </Suspense>
        <Microwave at={[3.31, TOP, 0.24]} />
        <Mug at={[1.36, TOP, 0.2]} c="#e07a3f" turn={2.4} />
      </group>

      <SecondLine />
      {/* the table in front of the window, a chair at each end */}
      <group position={[(WA + WB) / 2, 0, -2.12]}>
        <Box at={[0, 0.735, 0]} size={[1.25, 0.03, 0.76]} r={0.008}>{oak}</Box>
        {[-1, 1].map((a) => [-1, 1].map((b) => <mesh key={`${a}${b}`} position={[a * 0.56, 0.36, b * 0.32]} rotation={[b * 0.05, 0, -a * 0.05]} castShadow><cylinderGeometry args={[0.018, 0.012, 0.73, 16]} />{enamel}</mesh>))}
        <Suspense fallback={null}>
          <Model name="k_bowl" position={[-0.12, 0.75, -0.06]} rotation={[0, 0.4, 0]} />
          <Model name="k_apple" position={[-0.15, 0.862, -0.08]} /><Model name="k_apple" position={[-0.085, 0.862, -0.03]} rotation={[0.3, 2, 0]} /><Model name="k_lemon" position={[-0.1, 0.89, -0.11]} rotation={[0.3, 0.4, 1.4]} />
        </Suspense>
        <Mug at={[0.2, 0.75, 0.17]} c="#f1eee6" turn={0.7} />
      </group>
      <Seat position={[5.5, 0, -2.1]} turn={-Math.PI / 2 - 0.1} />
      <Seat position={[3.9, 0, -2.1]} turn={Math.PI / 2 + 0.12} />
    </group>
  )
}
