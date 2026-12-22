import { Suspense, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { PerformanceMonitor, RoundedBox, Sparkles } from '@react-three/drei'
import * as THREE from 'three'
import { CHESS, DESK, STORIES } from './stories'
import Hologram, { pose } from './Hologram'
import Skip from './Skip'
import { Carpet, Curtains, drawn, mix, Model, Switch, useCanvasTexture, useTiled } from './kit'
import { AREA_LIGHTS, SOFT, Bathroom, Bedroom, CeilingLamp, Door, DOORS, DoorWall, FrontDoor, MOVE, useOnlyVisible, Zone, type Area } from './Rooms'
import ChessTable from './ChessTable'
import { LightClock } from './light'
import { TV } from './Screens'
import { useMusic } from './music'
import { useTV } from './tv'
import Desk from './Desk'
import Drawers from './Drawers'
import OnDrawers from './OnDrawers'
import CatMug from './CatMug'
import { BeanBag, CoffeeTable, GLASS_H, GlassTable, Seat, Shelves, Sofa } from './Lounge'
import { AskMonitor, Curved, ScreenButton } from './Monitors'
import { Art } from './Wall'
import Sign from './Sign'
import Books from './Books'
import HomeMap, { HomeDisc } from './HomeMap'
import Kitchen from './Kitchen'
import Pad from './Pad'
import Glasses, { SPOTS } from './Glasses'
import { flow } from './rgb'
import DeskChair from './DeskChair'
import { TOUCH } from './touch'
import { finger, Hotspot, spots, last, SpotCtx } from './Hotspot'
import Remote from './Remote'
import { CeilingLights, DeskLights, Engine, FanRing, Lit, Plane, Tube } from './GameLights'
import { rgb, SETS, useRGB } from './rgb'
import { music } from './music'

/* A small 3D room you visit. Every thing in it says something about me: click it, the visitor
   leans in, and its story pops up in 3D (stories.ts = the words, Hologram.tsx = the 3D pieces).
   Light follows the visitor's clock. Units are metres; the window wall is at z = -2.6. */


/* ---------- time of day ---------- */
// 0 = night, 1 = full day, with dawn/dusk in between; from the visitor's clock.
function daylight(h: number) {
  if (h < 5 || h >= 20) return 0
  if (h < 7) return (h - 5) / 2
  if (h < 17) return 1
  return 1 - (h - 17) / 3
}
const hourNow = () => {
  const q = new URLSearchParams(window.location.search).get('hour')
  if (q !== null) return Number(q)
  const d = new Date()
  return d.getHours() + d.getMinutes() / 60
}

/* ---------- hover / select state shared by the scene ---------- */
function Glow() { return null }

/* the monitor: a terminal that answers the name of the site */
function TerminalScreen() {
  return useCanvasTexture(1856, 958, (g) => {
    g.fillStyle = '#0f1720'; g.fillRect(0, 0, 1856, 958)
    g.fillStyle = '#1b2632'; g.fillRect(0, 0, 1856, 60); g.fillRect(1090, 60, 3, 898)
    ;['#ff5f57', '#febc2e', '#28c840'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(36 + i * 36, 30, 11, 0, 7); g.fill() })
    g.font = '500 124px Menlo, "DejaVu Sans Mono", monospace'
    g.fillStyle = '#5cc8ff'; g.fillText('$', 90, 330); g.fillStyle = '#eef4fa'; g.fillText('whoami', 210, 330)
    g.fillStyle = '#9ee6a8'; g.fillText('vichet', 90, 510)
    g.fillStyle = '#5cc8ff'; g.fillText('$', 90, 690); g.fillStyle = '#eef4fa'; g.fillRect(210, 594, 66, 116)
    g.font = '500 46px Menlo, "DejaVu Sans Mono", monospace'
    ;['$ ls ~/apps', 'jmp', 'shift-hours', 'lift-log', '', '$ ls ~/videos', 'computervisionlad', '', '$ ls ~/research', 'missing-parts'].forEach((l, i) => { g.fillStyle = l.startsWith('$') ? '#eef4fa' : '#9ee6a8'; g.fillText(l, 1150, 170 + i * 74) })
  }, [])
}
function CodeScreen() {
  return useCanvasTexture(1280, 952, (g) => {
    g.setTransform(2, 0, 0, 2, 0, 0)
    g.fillStyle = '#16181d'; g.fillRect(0, 0, 640, 476)
    const cols = ['#7aa2f7', '#9ece6a', '#e0af68', '#bb9af7', '#c0caf5']
    let s = 7
    const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280)
    for (let r = 0; r < 18; r++) {
      let x = 24 + (r % 4 === 0 ? 0 : 28 * Math.floor(rnd() * 3))
      for (let k = 0; k < 4 && x < 600; k++) {
        const w = 30 + rnd() * 110
        g.fillStyle = cols[Math.floor(rnd() * cols.length)]; g.globalAlpha = 0.85
        g.fillRect(x, 70 + r * 21, w, 9); x += w + 12
      }
    }
    g.globalAlpha = 1; g.fillStyle = '#c0caf5'; g.font = '500 26px Jost, sans-serif'; g.fillText('github.com/HengVichet123', 24, 40)
  }, [])
}
function BuildingFacade() {
  return useCanvasTexture(128, 256, (g) => {
    g.fillStyle = '#d9dee5'; g.fillRect(0, 0, 128, 256)
    for (let y = 6; y < 256; y += 12) for (let x = 6; x < 128; x += 12) {
      g.fillStyle = (x * 7 + y * 3) % 5 === 0 ? '#9fb6cf' : '#7f96b2'; g.fillRect(x, y, 6, 7)
    }
  }, [])
}
function BuildingWindows() {
  return useCanvasTexture(128, 256, (g) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, 128, 256)
    let s = 3
    const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280)
    for (let y = 6; y < 256; y += 12) for (let x = 6; x < 128; x += 12) {
      if (rnd() < 0.42) { g.fillStyle = rnd() < 0.8 ? '#ffd99a' : '#cfe6ff'; g.fillRect(x, y, 6, 7) }
    }
  }, [])
}

/* ---------- outside ---------- */
function Sky({ day }: { day: number }) {
  const mat = useMemo(() => new THREE.ShaderMaterial({
    uniforms: { top: { value: new THREE.Color() }, bottom: { value: new THREE.Color() } },
    vertexShader: 'varying float vy; void main(){ vy = normalize(position).y; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 bottom; varying float vy; void main(){ float t = smoothstep(-0.05, 0.45, vy); gl_FragColor = vec4(mix(bottom, top, t), 1.0); }',
    side: THREE.BackSide, depthWrite: false,
  }), [])
  const dusk = 1 - Math.abs(day - 0.5) * 2 // peaks mid-transition
  mat.uniforms.top.value = mix('#0b1430', '#4f8fd8', day)
  mat.uniforms.bottom.value = mix('#1c2440', '#cfe4f7', day).lerp(new THREE.Color('#f2a26b'), dusk * 0.55)
  return <mesh material={mat}><sphereGeometry args={[150, 32, 16]} /></mesh>
}

function City({ day }: { day: number }) {
  const winTex = BuildingWindows()
  const dayTex = BuildingFacade()
  const blds = useMemo(() => {
    let s = 11
    const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280)
    const out: { p: [number, number, number]; s: [number, number, number]; c: string }[] = []
    for (let i = 0; i < 70; i++) {
      const z = -14 - rnd() * 70
      const x = (rnd() - 0.5) * (30 + (-z) * 1.1)
      const h = 8 + rnd() * 30 + (rnd() < 0.12 ? 25 : 0)
      const w = 4 + rnd() * 6
      out.push({ p: [x, -28 + h / 2, z], s: [w, h, w * (0.7 + rnd() * 0.6)], c: ['#8a97a8', '#a6b0bd', '#76869b', '#b9c0c8', '#6c7a8e'][Math.floor(rnd() * 5)] })
    }
    return out
  }, [])
  const night = 1 - day
  return (
    <group>
      <mesh position={[0, -28, -50]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[300, 120]} /><meshStandardMaterial color={mix('#1a1f2a', '#7d8794', day)} /></mesh>
      {blds.map((b, i) => (
        <mesh key={i} position={b.p}>
          <boxGeometry args={b.s} />
          {/* by day the facade lights itself (the sun is behind the city); at night only the windows glow */}
          <meshStandardMaterial color={b.c} emissive={day > 0.5 ? b.c : '#ffffff'} emissiveMap={day > 0.5 ? dayTex : winTex} emissiveIntensity={day > 0.5 ? 0.25 + day * 0.55 : 0.15 + night * 1.6} roughness={0.9} />
        </mesh>
      ))}
      <Cars night={night} />
      {night > 0.5 && <mesh position={[-38, 34, -110]}><sphereGeometry args={[3.2, 24, 16]} /><meshBasicMaterial color="#f4f1e6" toneMapped={false} /></mesh>}
      <CloudBank day={day} />
    </group>
  )
}
function Cars({ night }: { night: number }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  const N = 22
  const seeds = useMemo(() => Array.from({ length: N }, (_, i) => ({ off: (i * 37.7) % 120, speed: 4 + ((i * 13) % 7), lane: i % 2 })), [])
  const m = useMemo(() => new THREE.Object3D(), [])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    seeds.forEach((c, i) => {
      const dir = c.lane ? 1 : -1
      const x = (((c.off + t * c.speed) % 120) - 60) * dir
      m.position.set(x, -27.6, -16 - c.lane * 1.4)
      m.updateMatrix()
      ref.current!.setMatrixAt(i, m.matrix)
    })
    ref.current!.instanceMatrix.needsUpdate = true
  })
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, N]}>
      <boxGeometry args={[1.2, 0.5, 0.6]} />
      <meshStandardMaterial color="#ffe2a8" emissive="#ffcf7a" emissiveIntensity={0.3 + night * 2.5} />
    </instancedMesh>
  )
}
function CloudBank({ day }: { day: number }) {
  const g = useRef<THREE.Group>(null)
  const clouds = useMemo(() => Array.from({ length: 7 }, (_, i) => ({ x: -70 + i * 22, y: 14 + (i % 3) * 6, z: -95 - (i % 2) * 10, s: 1 + (i % 3) * 0.4 })), [])
  useFrame((_, dt) => {
    g.current!.children.forEach((c) => { c.position.x += dt * 1.2; if (c.position.x > 80) c.position.x = -80 })
  })
  const col = mix('#5a6380', '#ffffff', day)
  return (
    <group ref={g}>
      {clouds.map((c, i) => (
        <group key={i} position={[c.x, c.y, c.z]} scale={c.s}>
          {[[-4, 0, 0, 4], [0, 1.2, 0, 5], [4.5, 0.2, 0, 3.6], [1.5, -0.8, 1, 3.8]].map(([x, y, z, r], k) => (
            <mesh key={k} position={[x, y, z]} scale={[1.6, 0.8, 1]}><sphereGeometry args={[r, 16, 12]} /><meshBasicMaterial color={col} transparent opacity={0.85} fog={false} /></mesh>
          ))}
        </group>
      ))}
    </group>
  )
}

/* ---------- room ---------- */
const WALL = '#f1ece4'
function Room({ day, lamp }: { day: number; lamp: boolean }) {
  const wallCol = mix('#b9b4ad', WALL, Math.max(day, lamp ? 0.55 : 0.25))
  const [wallNor] = useTiled(['beige_wall_001_nor'], 2, 2)
  const wall = <meshStandardMaterial color={wallCol} roughness={0.95} normalMap={wallNor} normalScale={new THREE.Vector2(0.35, 0.35)} />
  return (
    <group>
      {/* floor, rug, ceiling */}
      <Carpet at={[0.15, 0]} size={[5.7, 5.6]} />
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0.15, 2.9, 0]}><planeGeometry args={[5.7, 5.6]} />{wall}</mesh>
      {/* back wall with a window opening: x -0.9..2.5, y 0.85..2.55 */}
      <mesh position={[-1.8, 1.45, -2.6]} receiveShadow><boxGeometry args={[1.8, 2.9, 0.1]} />{wall}</mesh>
      <mesh position={[2.75, 1.45, -2.6]} receiveShadow><boxGeometry args={[0.5, 2.9, 0.1]} />{wall}</mesh>
      <mesh position={[0.8, 0.425, -2.6]} receiveShadow><boxGeometry args={[3.4, 0.85, 0.1]} />{wall}</mesh>
      <mesh position={[0.8, 2.725, -2.6]}><boxGeometry args={[3.4, 0.35, 0.1]} />{wall}</mesh>
      {/* side walls */}
      {/* left wall, with the doors to the bedroom and the bathroom */}
      <DoorWall x={-2.7} from={-2.6} to={2.8} doors={[DOORS.bed.z, DOORS.bath.z]} face={1}>{wall}</DoorWall>
      <DoorWall x={3} from={-2.6} to={2.8} doors={[DOORS.kitchen.z]} face={-1}>{wall}</DoorWall>
      {/* wall behind the visitor */}
      <group rotation={[0, Math.PI / 2, 0]}><DoorWall x={-2.8} from={-2.7} to={3} doors={[-2.1]} face={1}>{wall}</DoorWall></group>
      {/* skirting */}
      <mesh position={[0.15, 0.04, -2.54]}><boxGeometry args={[5.7, 0.08, 0.02]} /><meshStandardMaterial color="#e4ddd2" /></mesh>
    </group>
  )
}

function WindowFrame() {
  const frame = <meshStandardMaterial color="#2b2d31" roughness={0.5} metalness={0.3} />
  return (
    <Hotspot id="window">
      <group position={[0.8, 1.7, -2.6]}>
        {/* glass: catches the pointer, barely visible */}
        <mesh><planeGeometry args={[3.4, 1.7]} /><meshPhysicalMaterial color="#cfe6ff" transparent opacity={0.06} roughness={0.05} /><Glow /></mesh>
        {[[-1.7, 0, 0.05, 1.7], [1.7, 0, 0.05, 1.7], [0, 0, 0.035, 1.7]].map(([x, y, w, h], i) => (
          <mesh key={i} position={[x, y, 0.02]}><boxGeometry args={[w, h, 0.06]} />{frame}</mesh>
        ))}
        {[[0, 0.85], [0, -0.85], [0, 0.12]].map(([x, y], i) => (
          <mesh key={i} position={[x, y, 0.02]}><boxGeometry args={[3.4, i === 2 ? 0.03 : 0.05, 0.06]} />{frame}</mesh>
        ))}
        {/* sill */}
        <mesh position={[0, -0.88, 0.14]}><boxGeometry args={[3.5, 0.04, 0.3]} /><meshStandardMaterial color="#e8e2d8" /></mesh>
      </group>
    </Hotspot>
  )
}

function Monitor() {
  const screen = TerminalScreen()
  return (
    <Hotspot id="monitor">
      <group position={[0, 0.76, -2.2]}><Curved w={0.94} h={0.49} y={0.325} map={screen} p={0.35} /></group>
      <Keyboard />
      <RoundedBox args={[0.062, 0.03, 0.105]} radius={0.014} position={[0.29, 0.782, -1.66]} castShadow><meshStandardMaterial color="#17191d" roughness={0.5} /></RoundedBox>
    </Hotspot>
  )
}
function Keyboard() {
  const keys = useRef<THREE.InstancedMesh>(null)
  useEffect(() => {
    const m = new THREE.Matrix4(), c = new THREE.Color()
    for (let i = 0; i < 75; i++) {
      const r = Math.floor(i / 15), k = i % 15
      m.makeTranslation((k - 7) * 0.0245, 0.017, (r - 2) * 0.0245); keys.current!.setMatrixAt(i, m)
      keys.current!.setColorAt(i, c.set(i === 0 ? '#ff6b5e' : r === 4 && k > 3 && k < 10 ? '#5cc8ff' : (r + k) % 7 === 0 ? '#5a616e' : '#34383f'))
    }
    keys.current!.instanceMatrix.needsUpdate = true; keys.current!.instanceColor!.needsUpdate = true
  }, [])
  return (
    <group position={[0, 0.76, -1.66]}>
      <RoundedBox args={[0.88, 0.004, 0.32]} radius={0.002} position={[0.04, 0.002, 0]} receiveShadow><meshStandardMaterial color="#1a1c21" roughness={0.95} /></RoundedBox>
      <group position={[-0.03, 0.004, 0]}>
        <RoundedBox args={[0.39, 0.02, 0.142]} radius={0.007} position={[0, 0.01, 0]} castShadow><meshStandardMaterial color="#101114" roughness={0.5} /></RoundedBox>
        <instancedMesh ref={keys} args={[undefined, undefined, 75]} castShadow><boxGeometry args={[0.0205, 0.012, 0.0205]} /><meshStandardMaterial roughness={0.6} /></instancedMesh>
      </group>
    </group>
  )
}
/* the PC: a dark case with a glass side and slow lit fans */
function Tower() {
  const fans = useRef<THREE.Group>(null)
  useFrame((_, dt) => { fans.current?.children.forEach((f) => { f.children[1].rotation.z -= dt * 5 }) })
  const metal = <meshStandardMaterial color="#17191d" metalness={0.4} roughness={0.5} />
  const fan = (key: number, p: [number, number, number], r: [number, number, number], c: string) => (
    <group key={key} position={p} rotation={r}>
      <FanRing p={key * 0.17} />
      <Plane kind="disc" at={[0, 0, -0.001]} size={[0.112, 0.112]} b={[0.7, 0]} p={key * 0.17} />
      <group>{[0, 1, 2, 3, 4, 5, 6].map((i) => <group key={i} rotation={[0, 0, (i * Math.PI * 2) / 7]}><mesh position={[0, 0.03, 0]} rotation={[0, 0.5, 0.25]}><planeGeometry args={[0.019, 0.042]} /><meshStandardMaterial color="#2c3038" emissive={c} emissiveIntensity={0.25} side={THREE.DoubleSide} /></mesh></group>)}</group>
    </group>
  )
  return (
    <group position={[1.255, 0.76, -1.98]} rotation={[0, 0.06, 0]}>
      {/* case: back, top, bottom, right side, front with an open left side */}
      <mesh position={[0, 0.005, 0]} castShadow><boxGeometry args={[0.22, 0.01, 0.46]} />{metal}</mesh>
      <mesh position={[0, 0.475, 0]} castShadow><boxGeometry args={[0.22, 0.01, 0.46]} />{metal}</mesh>
      <mesh position={[0.105, 0.24, 0]} castShadow><boxGeometry args={[0.01, 0.46, 0.46]} />{metal}</mesh>
      <mesh position={[0, 0.24, -0.225]}><boxGeometry args={[0.22, 0.46, 0.01]} />{metal}</mesh>
      <mesh position={[0, 0.24, 0.215]}><boxGeometry args={[0.22, 0.46, 0.01]} />{metal}</mesh>
      {/* inside */}
      <mesh position={[0.09, 0.27, -0.03]}><boxGeometry args={[0.01, 0.32, 0.32]} /><meshStandardMaterial color="#20302c" roughness={0.7} /></mesh>
      <mesh position={[0.02, 0.19, -0.04]}><boxGeometry args={[0.12, 0.045, 0.3]} /><meshStandardMaterial color="#3a3e46" metalness={0.6} roughness={0.35} /></mesh>
      <mesh position={[-0.041, 0.19, -0.04]}><boxGeometry args={[0.003, 0.008, 0.26]} /><Lit kind="tube" p={0.2} b={[0.6, 0]} /></mesh>
      <mesh position={[0, 0.05, 0]}><boxGeometry args={[0.19, 0.08, 0.42]} />{metal}</mesh>
      {[0, 1].map((i) => <mesh key={i} position={[0.06, 0.34, 0.04 + i * 0.025]}><boxGeometry args={[0.05, 0.12, 0.008]} /><Lit kind="tube" p={0.3 + i * 0.2} b={[0.3, 0]} /></mesh>)}
      <Plane kind="disc" at={[0.083, 0.27, 0]} turn={[0, -Math.PI / 2, 0]} size={[0.5, 0.44]} b={[0.55, 0]} p={0.1} />
      {/* the headphones, laid down on the case */}
      <Suspense fallback={null}><group position={[0, 0.5275, 0.02]} rotation={[0, 0.35, 0]}><Model name="headphones" position={[0, 0, 0.1]} rotation={[-Math.PI / 2, 0, 0]} /></group></Suspense>
      {/* light along the edges of the case */}
      {[-0.107, 0.107].map((x) => <Tube key={x} at={[x, 0.24, 0.222]} size={[0.006, 0.47, 0.006]} p={x} />)}
      <Tube at={[0, 0.482, 0.222]} size={[0.21, 0.006, 0.006]} p={0.4} />
      <Tube at={[-0.109, 0.482, 0]} turn={[0, Math.PI / 2, 0]} size={[0.45, 0.006, 0.006]} p={0.2} />
      <Tube at={[-0.109, 0.004, 0]} turn={[0, Math.PI / 2, 0]} size={[0.45, 0.006, 0.006]} p={0.7} />
      <group ref={fans}>
        {[0.12, 0.25, 0.38].map((y, i) => fan(i, [0, y, 0.2215], [0, 0, 0], ['#5cc8ff', '#7aa2ff', '#b388ff'][i]))}
        {fan(3, [0.07, 0.33, -0.09], [0, -Math.PI / 2, 0], '#5cc8ff')}
      </group>
      <mesh position={[-0.108, 0.24, 0]}><boxGeometry args={[0.004, 0.45, 0.44]} /><meshPhysicalMaterial color="#9fb4d0" transparent opacity={0.14} roughness={0.05} /></mesh>
    </group>
  )
}
const waiting = (story: string | null) => !!story && story !== 'tv'
function DeskDevices({ story, open }: { story: string | null; open: (id: string) => void }) {
  return (
    <>
      <group position={[0.82, 0.76, -2.096]} rotation={[0, -0.26, 0]}><AskMonitor w={0.66} h={0.49} y={0.325} onSee={open} /></group>
    </>
  )
}
/* for checking sizes while building: ?person=1 puts a 1.70 m figure next to the desk */
const PERSON = import.meta.env.DEV && new URLSearchParams(window.location.search).get('person') === '1'
function Person() {
  const m = <meshStandardMaterial color="#e8b48a" roughness={0.8} />
  return (
    <group position={[1.78, 0, -1.9]}>
      <mesh position={[0, 1.585, 0]}><sphereGeometry args={[0.115, 24, 18]} />{m}</mesh>
      <mesh position={[0, 1.13, 0]} scale={[1, 1, 0.6]}><capsuleGeometry args={[0.18, 0.36, 8, 20]} />{m}</mesh>
      {[-1, 1].map((k) => <group key={k}><mesh position={[k * 0.09, 0.44, 0]}><capsuleGeometry args={[0.075, 0.73, 8, 16]} />{m}</mesh><mesh position={[k * 0.235, 1.08, 0]}><capsuleGeometry args={[0.045, 0.56, 8, 16]} />{m}</mesh></group>)}
    </group>
  )
}
function CodeMonitor() {
  const code = CodeScreen()
  return (
    <Hotspot id="laptop">
      <group position={[-0.82, 0.76, -2.096]} rotation={[0, 0.26, 0]}><Curved w={0.66} h={0.49} y={0.325} map={code} p={0} /></group>
    </Hotspot>
  )
}

function Notebooks() {
  return (
    <Hotspot id="notebooks">
      <Suspense fallback={null}>
        <Model name="office_notepads" pick={['office_notepads_a4_stack']} zero position={[1.08, 0.76, -1.59]} rotation={[0, -0.3, 0]} scale={0.9} />
        <Model name="office_notepads" pick={['office_notepads_yellow_pad']} zero position={[1.06, 0.79, -1.55]} rotation={[0, -0.1, 0]} scale={0.9} />
      </Suspense>
    </Hotspot>
  )
}

function Plant() {
  return (
    <Suspense fallback={null}>
      <Model name="potted_plant_04" position={[0.1, 0.84, -2.385]} />
    </Suspense>
  )
}

function Corkboard() {
  const notes: [number, number, string, number][] = [[-0.22, 0.12, '#fff7c2', 0.08], [0.08, 0.16, '#ffffff', -0.05], [0.24, -0.06, '#d8ecff', 0.1], [-0.12, -0.14, '#ffe0e0', -0.1], [0.02, -0.02, '#e7f7dc', 0.03]]
  return (
    <Hotspot id="cork">
      <group position={[-1.85, 1.65, -2.54]}>
        <RoundedBox args={[0.8, 0.6, 0.03]} radius={0.01}><meshStandardMaterial color="#b88b5c" roughness={1} /><Glow /></RoundedBox>
        {notes.map(([x, y, c, r], i) => (
          <mesh key={i} position={[x, y, 0.02]} rotation={[0, 0, r]}><planeGeometry args={[0.16, 0.2]} /><meshStandardMaterial color={c} /></mesh>
        ))}
      </group>
    </Hotspot>
  )
}

function Shelf() {
  return (
    <Hotspot id="shelf">
      <group position={[-2.48, 0, 0.35]} rotation={[0, SHELF_ROT, 0]}>
        <Suspense fallback={null}>
          <Model name="wooden_display_shelves_01" />
        </Suspense>
        <Books />
        <Suspense fallback={null}><ShelfThings /></Suspense>
      </group>
    </Hotspot>
  )
}
/** the things on top of the bookshelf: a camera, a stone cat, a duck (scans, Poly Haven) */
const noStrap = (o: THREE.Object3D) => o.traverse((q) => { const m = (q as THREE.Mesh).material as THREE.Material | undefined; if (m?.name.includes('strap')) q.visible = false })
const ShelfThings = () => (
  <>
    <Model name="o_camera" onReady={noStrap} position={[0, 1.557, -0.38]} rotation={[0, Math.PI / 2 + 0.2, 0]} scale={0.85} />
    <Model name="o_cat" position={[0, 1.557, 0.02]} rotation={[0, Math.PI / 2 + 0.35, 0]} />
    <Model name="o_duck" position={[0, 1.557, 0.36]} rotation={[0, Math.PI / 2 - 0.4, 0]} />
  </>
)
const SHELF_ROT = 0

function RightWall() {
  return (
    <group>
      <Art />
      <FrontDoor position={[-2.1, 0, 2.85]} turn={Math.PI / 2} />
      <mesh position={[-2.1, 0.008, 2.5]} receiveShadow><boxGeometry args={[0.7, 0.014, 0.42]} /><meshStandardMaterial color="#4b4f57" roughness={1} /></mesh>{/* door mat */}
      {/* floor lamp in the corner behind the chess table */}
      <group position={[2.71, 0, 2.54]}>
        <mesh position={[0, 0.75, 0]}><cylinderGeometry args={[0.015, 0.015, 1.5]} /><meshStandardMaterial color="#2d2f33" /></mesh>
        <mesh position={[0, 1.55, 0]}><cylinderGeometry args={[0.16, 0.22, 0.28, 24, 1, true]} /><meshStandardMaterial color="#efe6d6" side={THREE.DoubleSide} emissive="#ffd9a0" emissiveIntensity={0.25} /></mesh>
        <mesh position={[0, 0.01, 0]}><cylinderGeometry args={[0.16, 0.16, 0.02, 24]} /><meshStandardMaterial color="#2d2f33" /></mesh>
      </group>
    </group>
  )
}

/* ---------- light, camera ---------- */
/* the room light: a flat lamp on the ceiling; it and two wall switches turn it on and off */
function RoomLight({ on, shown }: { on: boolean; shown: boolean }) {
  const hint = on ? 'Turn the light off' : 'Turn the light on'
  return (
    <Zone shown={shown}>
      <Hotspot id="room-lamp" hint={hint} label={[0.15, 2.7, 0.1]}><CeilingLamp on={on} position={[0.15, 2.9, 0.1]} /></Hotspot>
      <Switch id="room-left" hint={hint} on={on} position={[-2.685, 1.25, -1.12]} turn={Math.PI / 2} label={[-2.6, 1.5, -1.12]} />
      <Switch id="room-right" hint={hint} on={on} position={[2.985, 1.2, 1.22]} turn={-Math.PI / 2} label={[2.9, 1.45, 1.22]} />
    </Zone>
  )
}
/* the lamps of the room you are in: the same three light sources move from room to room.
   Lights are never added or removed (an unused one is just dark): a different number would rebuild every material and freeze the picture. */
function Lamps({ area, on, day, playing, soft }: { area: Area; on: boolean; day: number; playing: boolean; soft: boolean }) {
  const three = useRef<(THREE.PointLight | null)[]>([])
  const low = SOFT[area === 'main' ? 'bed' : area]
  useFrame(() => { if (soft) three.current.forEach((l, i) => { if (l) { if (low[i][3] < 0) l.color.set('#ffe4bf'); else flow(low[i][3], l.color) } }) }) // the sleeping light: the colours of the gaming lights
  const party = useRGB().i >= 0 && area === 'main'
  return <><pointLight position={[2.45, 1.42, 2.3]} intensity={party ? 1.7 * (1 - day) : 0} distance={3.8} decay={1.5} color="#ffc98a" />{/* the floor lamp: on at night, together with the gaming lights */}{AREA_LIGHTS[area].map(([p, power, reach, color], i) => {
    // in the dark, the third lamp becomes the light of the chess table: soft with the gaming lights, brighter during a game
    const table = i === 2 && area === 'main' && !on && day < 0.5 && (party || playing)
    if (soft) return <pointLight key={i} ref={(l) => { three.current[i] = l }} position={low[i][0]} intensity={low[i][1]} distance={low[i][2]} decay={1.4} color="#ffffff" />
    return <pointLight key={i} ref={(l) => { three.current[i] = l }} position={table ? [1.7, 1.2, 2.31] : p} intensity={table ? (playing ? 1.15 : 0.35) : on ? power * (area === 'main' ? 1 : 1 - day * 0.45) : 0} distance={table ? 2.2 : reach} decay={table ? 1.3 : 1.5} color={table ? '#dbe8ff' : color} />
  })}</>
}
const SUN: Record<Area, [number, number]> = { main: [0.15, 1], bed: [-4.9, 1], bath: [-4.3, 0], kitchen: [4.6, 1] } // the middle of the room, and how much sun gets in

function Lights({ day, area, low }: { day: number; area: Area; low: number }) { // low = the faint light that is always there
  const sun = useRef<THREE.DirectionalLight>(null), sky = useRef<THREE.HemisphereLight>(null), shade = useRef(0)
  useFrame(({ clock }, dt) => {
    shade.current += ((drawn[`curtains-${area}`] ?? 0) - shade.current) * (1 - Math.exp(-dt * 2.5))
    sun.current!.intensity = (0.25 + day * 2.4) * SUN[area][1] * (1 - 0.92 * shade.current); sky.current!.intensity = (0.35 + day * 0.55) * (1 - 0.7 * shade.current)
    // the sun drifts a little, so shadows of the curtains and plant creep across the desk
    const t = clock.elapsedTime * 0.03
    const l = sun.current!, x = SUN[area][0]
    l.position.set(x - 2 + Math.sin(t) * 1.5, 4.2, -7); l.target.position.set(x, 0, 0); l.target.updateMatrixWorld()
  })
  const sunCol = mix('#7d93c9', '#fff1db', day)
  return (
    <>
      <hemisphereLight ref={sky} args={[mix('#28345a', '#dfe9f5', day), mix('#2a2420', '#b89d7e', day), 0.35 + day * 0.55]} />
      <directionalLight
        ref={sun} castShadow intensity={(0.25 + day * 2.4) * SUN[area][1]} color={sunCol}
        shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} shadow-normalBias={0.02}
        shadow-camera-left={-4} shadow-camera-right={4} shadow-camera-top={4} shadow-camera-bottom={-4} shadow-camera-near={1} shadow-camera-far={20}
      />
      <ambientLight intensity={low} color={low > 0.1 ? '#7f93d6' : '#ffffff'} />
    </>
  )
}

/* Four fixed views, a full turn around the room. The camera only moves when the visitor picks another view. */
type View = 'ask' | 'watch' | 'left' | 'window' | 'desk' | 'right' | 'sofa' | 'bed' | 'closet' | 'beddoor' | 'sink' | 'bathdoor' | 'kitchen' | 'kitchendoor'
const VIEWS: Record<View, { area: Area; pos: [number, number, number]; posNarrow: [number, number, number]; look: [number, number, number]; lookNarrow?: [number, number, number]; name: string }> = {
  left: { area: 'main', pos: [1.05, 1.5, 0.12], posNarrow: [1.5, 1.5, 0.3], look: [-2.7, 1.15, 0.05], name: 'Bookshelf and doors' },
  window: { area: 'main', pos: [0.15, 1.5, 0.75], posNarrow: [0.3, 1.5, 1.2], look: [0.1, 1.3, -2.6], name: 'Window' },
  desk: { area: 'main', pos: [-0.14, 1.46, -0.6], posNarrow: [-0.5, 1.46, -0.6], look: [2.95, 1.46, -0.6], name: 'Desk' },
  right: { area: 'main', pos: [0.12, 1.6, -1.75], posNarrow: [0.1, 1.5, -1.8], look: [0.17, 1.04, 2.7], name: 'Chess and sofa' },
  sofa: { area: 'main', pos: [-0.9, 1.12, 1.78], posNarrow: [-0.9, 1.12, 1.78], look: [2.9, 0.86, -0.6], name: 'Sofa' }, // sitting down; not one of the four views of the turn
  ask: { area: 'main', pos: [1.92, 1.12, 0.04], posNarrow: [1.58, 1.12, -0.06], look: [2.6, 1.07, 0.21], name: 'Questions' }, // on a phone: close to the right monitor; not one of the four either
  watch: { area: 'main', pos: [1.35, 1.95, -0.6], posNarrow: [0.42, 1.72, -0.6], look: [2.9, 1.98, -0.6], lookNarrow: [2.9, 1.72, -0.6], name: 'TV' }, // and close to the TV
  bed: { area: 'bed', pos: [-3.1, 1.6, 0.2], posNarrow: [-3, 1.6, 0.2], look: [-6.5, 0.85, -1.15], name: 'Bed' },
  closet: { area: 'bed', pos: [-4.4, 1.5, -2.3], posNarrow: [-4.4, 1.5, -2.4], look: [-4.85, 1.12, 1.2], name: 'Closet' },
  beddoor: { area: 'bed', pos: [-5.05, 1.5, -0.75], posNarrow: [-5.4, 1.5, -0.75], look: [-2.8, 1.15, -0.85], lookNarrow: [-2.8, 1.15, -1.3], name: 'Door' },
  sink: { area: 'bath', pos: [-2.9, 1.66, 2.42], posNarrow: [-2.9, 1.66, 2.42], look: [-6.9, 0.72, 1.72], name: 'Sink and bathtub' },
  bathdoor: { area: 'bath', pos: [-5.7, 1.5, 2.25], posNarrow: [-5.8, 1.5, 2.25], look: [-2.8, 1.12, 1.95], name: 'Door' },
  kitchen: { area: 'kitchen', pos: [3.16, 1.5, 0.56], posNarrow: [3.16, 1.5, 0.56], look: [6.3, 1.2, 0.56], name: 'Kitchen' },
  kitchendoor: { area: 'kitchen', pos: [5.5, 1.6, 2.7], posNarrow: [5.5, 1.6, 2.7], look: [3.56, 1.16, 0.4], lookNarrow: [3.1, 1.05, 1.3], name: 'Window and door' },
}
const ORDER = Object.keys(VIEWS) as View[]
const ENTER: Record<Area, View> = { main: 'left', bed: 'bed', bath: 'sink', kitchen: 'kitchen' }
const alone = (v: View) => v === 'sofa' || v === 'ask' || v === 'watch' // places that are not part of the turn around the room
const ringOf = (v: View) => ORDER.filter((x) => !alone(x) && VIEWS[x].area === VIEWS[v].area)
const near4 = (v: View, d: number) => { const ring = ringOf(v); return ring[(ring.indexOf(alone(v) ? 'desk' : v) + d + ring.length) % ring.length] }

/* Looking around: drag, with the mouse or a finger. The views of a room form one full circle: while you turn, you glide from one standing place to the next. */
const wrap = (a: number) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2)), clamp = THREE.MathUtils.clamp
const closer = (fov: number, zoom: number) => 2 * THREE.MathUtils.radToDeg(Math.atan(Math.tan(THREE.MathUtils.degToRad(fov / 2)) / zoom)), MAX = 2.6
type Stand = { v: View; at: THREE.Vector3; yaw: number; pitch: number; far: number }
const stand = (v: View, narrow: boolean): Stand => {
  const w = VIEWS[v], at = new THREE.Vector3(...(narrow ? w.posNarrow : w.pos)), d = new THREE.Vector3(...((narrow && w.lookNarrow) || w.look)).sub(at)
  return { v, at, yaw: Math.atan2(-d.x, -d.z), pitch: Math.atan2(d.y, Math.hypot(d.x, d.z)), far: d.length() }
}
/* the kitchen wall behind you is close: step back to the table to look at it */
const BACK: Partial<Record<Area, Omit<Stand, 'v'>[]>> = { kitchen: [{ at: new THREE.Vector3(4.6, 1.5, -1.35), yaw: Math.PI, pitch: -0.12, far: 4 }] }
/** where you stand and look when turned `yaw` away from view `v`, and the view that is now in front of you */
function around(v: View, narrow: boolean, yaw: number, pitch: number, pos: THREE.Vector3, look: THREE.Vector3, at?: [number, number]): { v: View; yaw: number } {
  const me = stand(v, narrow), abs = me.yaw + yaw
  let p = me.pitch, far = me.far, face = { v, yaw }
  pos.copy(me.at)
  if (!alone(v)) {
    const own = ringOf(v).map((x) => stand(x, narrow)), ring = [...own, ...(BACK[VIEWS[v].area] ?? [])].map((s) => ({ s, d: wrap(s.yaw - abs) }))
    const left = ring.map((r) => ({ s: r.s, d: r.d < 0 ? r.d + Math.PI * 2 : r.d })).sort((x, y) => x.d - y.d)[0] // the next one to the left, and to the right
    const right = ring.map((r) => ({ s: r.s, d: r.d >= 0 ? Math.PI * 2 - r.d : -r.d })).sort((x, y) => x.d - y.d)[0]
    const f = THREE.MathUtils.smoothstep(right.d / (right.d + left.d || 1), 0, 1)
    pos.lerpVectors(right.s.at, left.s.at, f); p = right.s.pitch + (left.s.pitch - right.s.pitch) * f; far = right.s.far + (left.s.far - right.s.far) * f
    const best = own.map((s) => ({ v: s.v, yaw: wrap(abs - s.yaw) })).sort((x, y) => Math.abs(x.yaw) - Math.abs(y.yaw))[0]
    if (best.v !== v && Math.abs(best.yaw) < Math.abs(wrap(yaw)) - 0.1) face = best
  }
  if (at) pos.set(at[0], 1.5, at[1])
  p = clamp(p + pitch, -1.25, 1.2)
  look.set(-Math.sin(abs) * Math.cos(p), Math.sin(p), -Math.cos(abs) * Math.cos(p)).multiplyScalar(far).add(pos)
  return face
}

const UP = new THREE.Vector3(0, 1, 0)
type Turn = React.MutableRefObject<{ view: View; yaw: number; pitch: number; zoom: number; time: number; at?: [number, number]; walk?: number }> // at = the spot on the floor you walked to (x, z), walk = when; turned away from `view`; zoom = how much closer, 1 = not; time = of the last drag
function Rig({ narrow, touch, turned, view, story, face }: { face: (v: View) => void; turned: Turn; touch: boolean; narrow: boolean; view: View; story: string | null }) {
  useOnlyVisible()
  const was = useRef(VIEWS[view].area)
  const { camera, gl, scene } = useThree()
  if (import.meta.env.DEV) Object.assign(window, { three: { gl, scene, camera, ray: new THREE.Raycaster() } })
  useEffect(() => { const t = setTimeout(() => void gl.compileAsync(scene, camera), 1500); return () => clearTimeout(t) }, [gl, scene, camera]) // get the other rooms ready while the visitor looks around
  const first = useRef(true)
  useEffect(() => { if (turned.current.view !== view) turned.current = { view, yaw: 0, pitch: 0, zoom: 1, time: 0 } }, [view, turned])
  useEffect(() => { turned.current = { view: turned.current.view, yaw: 0, pitch: 0, zoom: 1, time: 0 } }, [story, turned])
  // shadows move slowly, so they are redrawn on every third frame only (sixth on a phone)
  const frame = useRef(0)
  useEffect(() => { gl.shadowMap.autoUpdate = false }, [gl])
  useFrame(() => { if (frame.current++ % (touch ? 6 : 3) === 0) gl.shadowMap.needsUpdate = true })
  const { playing: song } = useMusic(), { id: trailer } = useTV(), focus = view === 'sofa' && (story === 'game' || (!story && !!trailer)) // sitting on the sofa with something on the TV: stay seated, look only at the TV
  const near = useMemo(() => (story && story !== 'game' ? pose(STORIES[story], narrow) : null), [story, narrow])
  const pos = useMemo(() => new THREE.Vector3(), [])
  const look = useMemo(() => new THREE.Vector3(), [])
  const aim = useMemo(() => new THREE.Vector3(...VIEWS.desk.look), [])
  useFrame(({ clock }, dt) => {
    const w = turned.current
const area = VIEWS[w.view].area
    if (was.current !== area) { was.current = area; first.current = true } // in another room: there at once, behind the black
    const t = clock.elapsedTime
    // a very slow drift (a few millimetres) so the room never looks like a still picture
    if (near) pos.copy(near.from)
    else {
      const f = around(w.view, narrow, w.yaw, w.pitch, pos, look, w.at)
      if (f.v !== w.view) { w.view = f.v; w.yaw = f.yaw; face(f.v) }
    }
    const sway = touch && (trailer || song) ? 0 : near ? 0.4 : 1 // a video on a phone's TV needs a still view
    pos.x += Math.sin(t * 0.13) * 0.015 * sway; pos.y += Math.sin(t * 0.21) * 0.008 * sway
    if (near) look.copy(near.look)
    if (focus) look.set(2.9, 1.84, -0.6)
    const eye = camera as THREE.PerspectiveCamera, fov = focus ? (narrow ? 2 * THREE.MathUtils.radToDeg(Math.atan(0.205 / eye.aspect)) : 25) : closer(narrow ? 72 : 55, story ? 1 : w.zoom)
    if (Math.abs(eye.fov - fov) > 0.01) { eye.fov += (fov - eye.fov) * (first.current ? 1 : 1 - Math.exp(-dt * (!story && performance.now() - w.time < 1500 ? 11 : 3.2))); eye.updateProjectionMatrix() }
    const k = first.current ? 1 : 1 - Math.exp(-dt * (w.walk && performance.now() - w.walk < 1300 ? 4 : !story && performance.now() - w.time < 1500 ? 11 : 3.2))
    first.current = false
    camera.position.lerp(pos, k)
    aim.lerp(look, k)
    camera.lookAt(aim)
  })
  return null
}

/** A finger is big: a tap that lands beside a small thing still means that thing. Every thing counts as at least 48 pixels wide and high. */
function grab(e: MouseEvent, camera: THREE.Camera, scene: THREE.Scene, el: HTMLElement, hit?: string) {
  const b = el.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top, v = new THREE.Vector3(), ray = new THREE.Raycaster()
  const seen = (o: THREE.Object3D | null): boolean => !o || (o.visible && seen(o.parent))
  let best: (() => void) | null = null, near = Infinity, direct = false
  spots.forEach(({ g, run }, id) => {
    if (!seen(g)) return
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
    g.traverse((o) => {
      const m = o as THREE.Mesh
      if (!m.isMesh || !m.visible) return
      if (!m.geometry.boundingBox) m.geometry.computeBoundingBox()
      const q = m.geometry.boundingBox!
      for (let i = 0; i < 8; i++) {
        v.set(i & 1 ? q.max.x : q.min.x, i & 2 ? q.max.y : q.min.y, i & 4 ? q.max.z : q.min.z).applyMatrix4(m.matrixWorld).project(camera)
        if (v.z > 1) return
        const X = ((v.x + 1) * b.width) / 2, Y = ((1 - v.y) * b.height) / 2
        x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y)
      }
    })
    if (x1 < x0) return
    if (Math.min(x1 - x0, y1 - y0) >= 48) return // big enough to be hit
    if (id === hit) { direct = true; return }
    const px = Math.max(8, (48 - (x1 - x0)) / 2), py = Math.max(8, (48 - (y1 - y0)) / 2)
    if (x < x0 - px || x > x1 + px || y < y0 - py || y > y1 + py) return
    const d = Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(y0 - y, 0, y - y1))
    if (d >= near) return
    // behind something else? then it was not meant
    const mid = new THREE.Box3().setFromObject(g).getCenter(new THREE.Vector3())
    ray.set(camera.position, v.copy(mid).sub(camera.position).normalize())
    const first = ray.intersectObject(scene, true).find((h) => (h.object as THREE.Mesh).isMesh && seen(h.object))
    if (first && first.distance < mid.distanceTo(camera.position) - 0.3) return
    near = d; best = run
  })
  return direct ? null : (best as (() => void) | null)
}

/** The free spot nearest to a point on the floor, on the line to where you stand: nothing above it, and room for your shoulders. */
type Spot = React.MutableRefObject<((p: THREE.Vector3) => [number, number] | null) | null>
function freeSpot(p: THREE.Vector3, camera: THREE.Camera, scene: THREE.Scene): [number, number] | null {
  const seen = (o: THREE.Object3D | null): boolean => !o || (o.visible && seen(o.parent)), ray = new THREE.Raycaster(), o = new THREE.Vector3(), d = new THREE.Vector3()
  const solid: THREE.Object3D[] = []
  scene.traverse((m) => { if ((m as THREE.Mesh).isMesh && !m.userData.reach && seen(m)) solid.push(m) })
  const hit = (far: number) => { ray.set(o, d); ray.far = far; return ray.intersectObjects(solid, false)[0] }
  const free = (x: number, z: number) => {
    for (const [a, b] of [[0, 0], [0.2, 0], [-0.2, 0], [0, 0.2], [0, -0.2]]) { o.set(x + a, 1.75, z + b); d.set(0, -1, 0); const h = hit(3); if (!h || h.point.y > 0.06) return false }
    for (let i = 0; i < 8; i++) { o.set(x, 1.5, z); d.set(Math.cos((i * Math.PI) / 4), 0, Math.sin((i * Math.PI) / 4)); if (hit(0.4)) return false }
    return true
  }
  const dx = camera.position.x - p.x, dz = camera.position.z - p.z, far = Math.hypot(dx, dz)
  for (let s = 0; s < far - 0.1; s += 0.12) { const x = p.x + (dx / far) * s, z = p.z + (dz / far) * s; if (free(x, z)) return [x, z] }
  return null
}

/** Which place did the visitor click? The first solid thing under the pointer decides. */
type Where = React.MutableRefObject<((e: MouseEvent) => View | (() => void) | { floor: THREE.Vector3; to: View } | null) | null>
function Walk({ where, area, spot }: { where: Where; area: Area; spot: Spot }) {
  const { camera, gl, scene } = useThree()
  finger.small = (e, hit) => grab(e, camera, scene, gl.domElement, hit)
  spot.current = (p) => freeSpot(p, camera, scene)
  const place = (p: THREE.Vector3): View => {
    if (area === 'kitchen') return p.x < 4.6 || p.z < -1.4 || p.z > 2.75 ? 'kitchendoor' : 'kitchen'
    if (area === 'bath') return p.x > -3.5 ? 'bathdoor' : 'sink'
    if (area === 'bed') return p.z > 0.9 ? 'closet' : p.x > -3.2 ? 'beddoor' : 'bed'
    if (p.z < -1.85) return 'window'
    if (p.x > 1.7 && p.z < 1.1) return 'desk'
    if (p.x < -1.7 && p.z < 2.4) return 'left'
    if (p.z > 1.2) return 'right'
    const x = p.x - 0.15, z = p.z - 0.1 // the open floor: the side it is on
    return Math.abs(x) > Math.abs(z) ? (x > 0 ? 'desk' : 'left') : z > 0 ? 'right' : 'window'
  }
  where.current = (e) => {
    const small = TOUCH ? grab(e, camera, scene, gl.domElement) : null
    if (small) return small
    const b = gl.domElement.getBoundingClientRect(), ray = new THREE.Raycaster()
    ray.setFromCamera(new THREE.Vector2(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2), camera)
    const seen = (o: THREE.Object3D | null): boolean => !o || (o.visible && seen(o.parent))
    const p = ray.intersectObject(scene, true).find((h) => (h.object as THREE.Mesh).isMesh && seen(h.object))?.point
    if (!p) return null
    const to = place(p)
    return p.y < 0.05 ? { floor: p, to } : to
  }
  return null
}

function Dust({ day }: { day: number }) {
  if (day < 0.3) return null
  return <Sparkles count={40} scale={[1.6, 0.8, 0.9]} position={[0.1, 1.1, -1.75]} size={1.4} speed={0.2} opacity={0.45 * day} color="#fff6dc" noise={0.5} />
}

function Scene({ walkTo, face, touch, turned, where, sit, soft, spot, put, day, white, lit, narrow, view, story, close, open, go }: { walkTo: Spot; face: (v: View) => void; touch: boolean; turned: Turn; where: Where; soft: boolean; spot: string; put: () => void; sit: () => void; go: (to: Area) => void; open: (id: string) => void; day: number; white: boolean; lit: Record<Area, boolean>; narrow: boolean; view: View; story: string | null; close: () => void }) {
  const { glasses, setActive } = useContext(SpotCtx)
  const area = VIEWS[view].area, room = lit.main, seen = (a: Area) => area === a
  return (
    <>
      <Walk where={where} area={area} spot={walkTo} />
      <Rig touch={touch} turned={turned} narrow={narrow} view={view} story={story} face={face} />
      <Lights day={day} area={area} low={area === 'bed' && !lit.bed && !soft ? 0.34 : 0.08} />
      <Glasses on={glasses} spot={spot} area={area} put={put} />
      <Lamps soft={soft} playing={story === 'chess'} area={area} on={lit[area]} day={day} />
      <Sky day={day} />
      <City day={day} />
      {(['bed', 'bath', 'kitchen'] as const).map((d) => <Zone key={d} shown={seen('main') || seen(d)}><Door id={d} area={area} go={() => go(area === 'main' ? d : 'main')} /></Zone>)}
      <Zone shown={seen('kitchen')}><Kitchen on={lit.kitchen} /></Zone>
      <Zone shown={seen('bed')}><group position={[MOVE, 0, 0]}><Bedroom day={day} on={lit.bed} soft={soft} /></group></Zone>
      <Zone shown={seen('bath')}><group position={[MOVE, 0, 0]}><Bathroom on={lit.bath} /></group></Zone>
      <RoomLight on={room} shown={seen('main')} />
      <group {...DESK}><Engine day={day} away={area !== 'main'} asleep={area === 'bed' && !lit.bed && !soft} soft={soft} /></group>
      <Zone shown={seen('main')}>
      <Room day={day} lamp={room || white} />
      <CeilingLights x={[-2.7, 3]} z={[-2.545, 2.8]} />
      <WindowFrame />
      <Curtains id="curtains-main" from={-1.02} to={2.62} low={0.875} />
      <group {...DESK}>
        <Desk />
        <Monitor />
        <CodeMonitor />
        <ScreenButton position={[0, 0.797, -2.233]} />
        <Tower />
        <Shelves />
        {PERSON && <Person />}
        <Notebooks />
        <CatMug position={[0.66, 0.761, -1.6]} rotation={[0, -0.42, 0]} />
        <Dust day={day} />
        <DeskLights />
        <DeskDevices story={story} open={open} />
      </group>
      <Drawers />
      <OnDrawers />
      <HomeDisc />
      <Sofa position={[-0.2, 0, 2.31]} turn={Math.PI} seated={view === 'sofa'} sit={sit} />
      <Plant />
      <Corkboard />
      <Shelf />
      <BeanBag position={[-2.05, 0, -0.68]} />
      <CoffeeTable position={[0.25, 0, 1.12]} />
      <RightWall />
      <Sign />
      <DeskChair aside={view === 'desk' || view === 'ask' || view === 'watch'} tucked={view === 'right'} seated={view === 'sofa'} />
      <LightClock />
      <TV wait={story !== 'game' && waiting(story)} />
      <Pad held={story === 'game'} take={() => open('game')} drop={close} />
      <Remote away={!!story || area !== 'main'} />
      <group {...CHESS}>
      <Seat position={[2.03, 0, -0.4]} turn={Math.PI / 2 + 0.12} />
      <Hotspot id="chess">
        <group position={[2.6, 0, -0.4]}>
          <GlassTable />
          <Suspense fallback={null}><Skip><group position={[0, GLASS_H, 0]} rotation={[0, Math.PI / 2, 0]}><ChessTable playing={story === 'chess'} glasses={glasses} narrow={narrow} onClose={close} /></group></Skip></Suspense>
        </group>
      </Hotspot>
      </group>
      </Zone>
      {story === 'map' && glasses && <HomeMap onClose={close} />}
      {story && glasses && STORIES[story].piece !== 'device' && STORIES[story].piece !== 'map' && story !== 'chess' && <Suspense fallback={null}><Hologram key={story} story={STORIES[story]} narrow={narrow} onClose={close} onPanel={() => setActive(null)} /></Suspense>}
    </>
  )
}

/** where the glasses go when they come off, from each view */
const DROP: Record<View, string> = { ask: 'desk', watch: 'desk', left: 'shelf', window: 'drawers', desk: 'desk', right: 'sofa', sofa: 'table', bed: 'bed', closet: 'bed', beddoor: 'bed', sink: 'toilet', bathdoor: 'toilet', kitchen: 'counter', kitchendoor: 'counter' }
const Specs = () => <svg viewBox="0 0 48 20" width="38" height="16" aria-hidden="true"><path d="M2 5h17v5a7 7 0 0 1-7 7H9a7 7 0 0 1-7-7zM29 5h17v5a7 7 0 0 1-7 7h-3a7 7 0 0 1-7-7zM19 7q5-3 10 0" fill="rgba(92,200,255,.45)" stroke="currentColor" strokeWidth="2.2" /></svg>

/* ---------- page ---------- */
export default function Room3D() {
  const [active, setActive] = useState<string | null>(null)
  const [story, setStory] = useState<string | null>(() => { const q = new URLSearchParams(window.location.search).get('open'); return q && STORIES[q] ? q : null })
  const [hour, setHour] = useState(hourNow)
  const { night, i: light } = useRGB(), white = !!SETS[light]?.white
  const day = night ? 0 : daylight(hour)
  // one light for the whole home: on = the white room lights; without them every room has the colours. out = everything off, only in the bedroom, for sleeping
  const [on, setOn] = useState(() => { const q = new URLSearchParams(window.location.search); return q.get('light') === '1' || (q.get('open') === 'chess' && day < 0.5) }), [out, setOut] = useState(false)
  const lit = useMemo<Record<Area, boolean>>(() => ({ main: on, bed: on, bath: on, kitchen: on }), [on])
  const [glasses, setGlasses] = useState(() => { const q = new URLSearchParams(window.location.search); return q.get('glasses') === '1' || !!q.get('open') })
  const [spot, setSpot] = useState('desk'), [nudge, setNudge] = useState(0) // where the glasses lie; nudge = the visitor tried something digital without them
  const [narrow, setNarrow] = useState(() => window.innerWidth / window.innerHeight < 1)
  const touch = TOUCH
  const [view, setView] = useState<View>(() => {
    const v = new URLSearchParams(window.location.search).get('view')
    return v && v in VIEWS ? (v as View) : 'desk'
  })
  const area = VIEWS[view].area
  const [sharp, setSharp] = useState(touch ? 1.5 : 2) // how sharp the picture is; a slow phone gets a softer one
  const turned: Turn = useRef({ view, yaw: 0, pitch: 0, zoom: 1, time: 0 }), still = useRef(false); still.current = !!story
  useEffect(() => { // drag to look around; a click or a tap still uses things and walks
    let id = -1, x = 0, y = 0, x0 = 0, y0 = 0, drag = false, vx = 0, when = 0
    const root = document.documentElement
    const by = (dx: number, dy: number) => {
      const t = turned.current, k = touch ? 1.05 / Math.min(window.innerWidth, 600) : 1.7 / Math.max(window.innerWidth, 900), close = t.view === 'ask' || t.view === 'watch'
      t.yaw += (dx * k) / t.zoom; t.pitch = clamp(t.pitch + (dy * k * 0.8) / t.zoom, -0.9, 0.9); t.time = performance.now()
      if (close) t.yaw = clamp(t.yaw, -0.8, 0.8)
    }
    // closer: the mouse wheel, or two fingers. What is under the mouse or between the fingers stays there.
    const zoom = (by: number, cx: number, cy: number) => {
      const t = turned.current, W = window.innerWidth, H = window.innerHeight, half = Math.tan(THREE.MathUtils.degToRad((W < H ? 72 : 55) / 2)), to = clamp(t.zoom * by, 1, MAX)
      const u = ((cx / W) * 2 - 1) * half * (W / H), v = (1 - (cy / H) * 2) * half
      t.yaw -= Math.atan(u / t.zoom) - Math.atan(u / to); t.pitch = clamp(t.pitch + Math.atan(v / t.zoom) - Math.atan(v / to), -0.9, 0.9)
      t.zoom = to; t.time = performance.now()
    }
    const free = (e: Event) => !still.current && !(e.target as Element).closest?.('.lit, .holo, .map-note, .r3-turn, .r3-top, input')
    const wheel = (e: WheelEvent) => { if (free(e)) zoom(Math.exp(-clamp(e.deltaY * (e.deltaMode ? 30 : 1), -160, 160) * (e.ctrlKey ? 0.008 : 0.0018)), e.clientX, e.clientY); if (e.ctrlKey) e.preventDefault() }
    const fingers = new Map<number, [number, number]>()
    const wide = () => { const [a, b] = [...fingers.values()]; return { d: Math.hypot(a[0] - b[0], a[1] - b[1]), x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 } }
    let pinch: ReturnType<typeof wide> | null = null
    const down = (e: PointerEvent) => {
      if (e.isPrimary) { fingers.clear(); pinch = null }
      if (e.pointerType === 'touch' && free(e)) {
        fingers.set(e.pointerId, [e.clientX, e.clientY])
        if (fingers.size === 2) { pinch = wide(); id = -1; drag = true; setActive(null); e.stopPropagation(); return }
      }
      if (!e.isPrimary) return
      drag = false; id = -1
      if (e.button !== 0 || still.current || (e.target as Element).closest?.('.lit, .holo, .map-note, .r3-turn, .r3-top, input')) return
      id = e.pointerId; x = x0 = e.clientX; y = y0 = e.clientY; vx = 0; when = e.timeStamp
    }
    const move = (e: PointerEvent) => {
      if (fingers.has(e.pointerId)) fingers.set(e.pointerId, [e.clientX, e.clientY])
      if (pinch && fingers.size === 2) {
        const n = wide(); e.stopPropagation()
        zoom(n.d / Math.max(20, pinch.d), n.x, n.y); by(n.x - pinch.x, n.y - pinch.y); pinch = n; return
      }
      if (e.pointerId !== id) return
      if (e.pointerType === 'mouse' && !e.buttons) { up(e); return } // let go outside the window
      if (!drag) {
        if (Math.hypot(e.clientX - x0, e.clientY - y0) < (touch ? 9 : 5)) return
        drag = true; root.classList.add('drag'); setActive(null); x = e.clientX; y = e.clientY; when = e.timeStamp
      }
      e.stopPropagation() // nothing lights up on the way
      const dx = e.clientX - x, dt = Math.max(1, e.timeStamp - when)
      vx = vx * 0.6 + (dx / dt) * 0.4
      by(dx, e.clientY - y); x = e.clientX; y = e.clientY; when = e.timeStamp
    }
    const up = (e: PointerEvent) => {
      fingers.delete(e.pointerId); if (fingers.size < 2) pinch = null
      if (e.pointerId !== id) return
      id = -1; root.classList.remove('drag')
      if (drag && e.timeStamp - when < 60) by(clamp(vx, -3, 3) * 130, 0) // glides on a little
    }
    const click = (e: MouseEvent) => { if (drag) { drag = false; e.stopPropagation(); e.preventDefault() } } // the end of a drag is not a click
    const on = [['pointerdown', down], ['pointermove', move], ['pointerup', up], ['pointercancel', up], ['click', click], ['wheel', wheel]] as [string, EventListener][]
    on.forEach(([n, f]) => window.addEventListener(n, f, { capture: true, passive: false }))
    return () => on.forEach(([n, f]) => window.removeEventListener(n, f, true))
  }, [touch])
  const sleep = area !== 'main' && !on && !out
  const [dark, setDark] = useState(false), moving = useRef(false), veil = useRef<HTMLDivElement>(null)
  /** through a door: the picture fades to black where you stand, and the other room fades in. Nothing moves while you can see it. */
  const go = (to: Area) => {
    if (moving.current) return
    moving.current = true; setActive(null); setDark(true)
    const el = veil.current!, t0 = performance.now()
    const shut = () => { // only when it is completely black
      if (Number(getComputedStyle(el).opacity) < 0.999 && performance.now() - t0 < 3000) { requestAnimationFrame(shut); return }
      setStory(null); setView(to === 'main' && area === 'kitchen' ? 'right' : ENTER[to]); setOut(false)
      let n = 0
      const ready = () => { if (++n < 10) requestAnimationFrame(ready); else { setDark(false); moving.current = false } } // light and shadows of the new room are ready before you see it
      requestAnimationFrame(ready)
    }
    requestAnimationFrame(shut)
  }
  const turn = (d: -1 | 1) => {
    if (moving.current) return
    setActive(null); setStory(null)
    setView((v) => near4(v, d))
  }

  const where: Where = useRef(null), walkTo: Spot = useRef(null), tapped = useRef({ t: 0, x: 0, y: 0, wait: 0 })
  const visit = (to: View) => { if (moving.current) return; if (to === view && turned.current.at) turned.current = { view, yaw: 0, pitch: 0, zoom: 1, time: 0 }; setView(to) }
  /** twice on the floor: walk to that spot and keep looking the same way. Once: go to that side of the room. */
  const onFloor = (e: MouseEvent, p: THREE.Vector3, to: View) => {
    const l = tapped.current, twice = e.timeStamp - l.t < 380 && Math.hypot(e.clientX - l.x, e.clientY - l.y) < 40
    clearTimeout(l.wait); tapped.current = { t: twice ? 0 : e.timeStamp, x: e.clientX, y: e.clientY, wait: twice ? 0 : window.setTimeout(() => visit(to), 390) }
    if (!twice || moving.current) return
    const at = walkTo.current?.(p)
    if (!at) return
    const w = turned.current, yaw = stand(w.view, narrow).yaw + w.yaw
    const best = ringOf(w.view).map((v) => ({ v, yaw: wrap(yaw - stand(v, narrow).yaw) })).sort((x, y) => Math.abs(x.yaw) - Math.abs(y.yaw))[0] // standing up from the sofa too
    turned.current = { view: best.v, yaw: best.yaw, pitch: alone(w.view) ? 0 : w.pitch * 0.3, zoom: 1, time: 0, at, walk: performance.now() }
    setView(best.v)
  }
  const sit = () => { setActive(null); setStory(null); setView((v) => (v === 'sofa' ? 'right' : 'sofa')) }
  const keys = useRef({ story, area, go }); keys.current = { story, area, go }
  useEffect(() => { // runs after the room has handled the same event
    const f = (e: PointerEvent) => { if ((e.target as Element).tagName === 'CANVAS' && last.hit !== e.timeStamp) setActive(null) }
    window.addEventListener('pointermove', f)
    return () => window.removeEventListener('pointermove', f)
  }, [])
  useEffect(() => { document.title = 'whoami · HENG Vichet' }, [])
  useEffect(() => {
    const id = setInterval(() => setHour(hourNow()), 60_000)
    const onResize = () => (document.activeElement instanceof HTMLInputElement && touch) || setNarrow(window.innerWidth / window.innerHeight < 1)
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { if (!keys.current.story) setView((v) => (v === 'sofa' ? 'right' : v)); setStory(null); setActive(null); if (!keys.current.story && keys.current.area !== 'main') keys.current.go('main') }
      if (e.target instanceof HTMLInputElement || keys.current.story === 'game') return
      if (e.key === 'ArrowLeft') turn(-1)
      if (e.key === 'ArrowRight') turn(1)
    }
    window.addEventListener('resize', onResize); window.addEventListener('keydown', onKey)
    return () => { clearInterval(id); window.removeEventListener('resize', onResize); window.removeEventListener('keydown', onKey) }
  }, [])

  const fire = (id: string) => {
    if (id === 'back' && TOUCH && story === 'game') return // a tap anywhere is a jump
    if (id === 'back') { setActive(null); setStory(null); return }
    if (id.startsWith('room-')) { // the bedroom: on, sleeping light, off; the others: on, off
      if (area !== 'bed') setOn(!on)
      else if (on) setOn(false)
      else if (!out) setOut(true)
      else { setOut(false); setOn(true) }
      return
    }
    setActive(null)
    if (STORIES[id].piece !== 'device' && !glasses) { setNudge((n) => n + 1); return } // stories are digital: no glasses, no story
    setView((v) => (id === 'game' || (v === 'sofa' && STORIES[id].view === 'desk') ? 'sofa' : STORIES[id].view)) // from the sofa you come back to the sofa
    setStory(id)
  }

  return (
    <div className={'r3' + (area === 'main' ? '' : ' elsewhere') + (touch ? ' touch' : '')}>
      <SpotCtx.Provider value={{ active, setActive, fire, touch, glasses, busy: story === 'chess', story, narrow, lean: touch && view !== 'ask' && view !== 'watch' && !story ? setView : undefined }}>
        <Canvas
          shadows
          dpr={[1, sharp]}
          camera={{ position: [0.35, 1.48, 0.75], fov: narrow ? 72 : 55, near: 0.05, far: 400 }}
          gl={{ antialias: true }}
          onPointerMissed={(e) => {
            if (e.type !== 'click') return // a double click also comes as two clicks
            window.clearTimeout(tapped.current.wait)
            setActive(null)
            if (story) { if (story !== 'chess' && !(TOUCH && story === 'game')) setStory(null); return } // a click next to it: step back, or put it down
            const to = last.put === e.timeStamp ? null : where.current?.(e)
            if (typeof to === 'function') { to(); return }
            if (to && typeof to === 'object') { onFloor(e, to.floor, to.to); return }
            if (to) visit(to) // a click on a place: go there
          }}
          aria-hidden="true"
        >
          {touch && <PerformanceMonitor bounds={() => [28, 60]} onDecline={() => setSharp(1)} />}
          <Suspense fallback={null}>
            <Scene walkTo={walkTo} face={(v) => { if (!moving.current) setView(v) }} touch={touch} turned={turned} where={where} sit={sit} soft={sleep} spot={spot} put={() => { setActive(null); setNudge(0); setGlasses(true) }} day={day} white={white} lit={lit} go={go} narrow={narrow} view={view} story={story} close={() => setStory(null)} open={fire} />
          </Suspense>
        </Canvas>
      </SpotCtx.Provider>

      {/* Side arrows: click to turn. Only the round button, so nothing in the room is covered. */}
      {!story && (
        <button type="button" className={'r3-turn r3-turn-l show'} onClick={() => turn(-1)} aria-label={`Turn to ${VIEWS[near4(view, -1)].name}`}>
          <span className="r3-chev" aria-hidden="true">‹</span>
          <span className="r3-turn-name">{VIEWS[near4(view, -1)].name}</span>
        </button>
      )}
      {!story && (
        <button type="button" className={'r3-turn r3-turn-r show'} onClick={() => turn(1)} aria-label={`Turn to ${VIEWS[near4(view, 1)].name}`}>
          <span className="r3-turn-name">{VIEWS[near4(view, 1)].name}</span>
          <span className="r3-chev" aria-hidden="true">›</span>
        </button>
      )}

      <div ref={veil} className={'r3-blink' + (dark ? ' on' : '')} aria-hidden="true" />
      <div className={'lens' + (glasses ? ' on' : '')} aria-hidden="true" />
      <div className="r3-top">
      {glasses ? (
        <button type="button" className="pill" onClick={() => { setNudge(0); setSpot(DROP[view]); setGlasses(false); setActive(null); setStory((s) => (s === 'chess' || s === 'cat' ? s : null)) }}><Specs />{narrow ? 'Take off glasses' : 'Take off AR glasses'}</button>
      ) : <p key={nudge} className={'pill note' + (nudge ? ' nudge' : '')} role="status"><Specs />{nudge ? 'You need the AR glasses for that. They are' : narrow ? 'Glasses:' : 'Your AR glasses are'} {SPOTS[spot].name}</p>}
      </div>

      <header className={'r3-hud' + (story ? ' away' : '')}>
        <h1>whoami</h1>
        <p>HENG Vichet</p>
      </header>

      {/* The same places as plain links: keyboard and screen readers, and a fallback. */}
      <nav className="r3-links" aria-label="Places in the room">
        <button type="button" aria-pressed={lit[area]} onClick={() => fire('room-lamp')}>Room light</button>
        {(['main', 'bed', 'bath', 'kitchen'] as const).filter((a) => a !== area).map((a) => <button key={a} type="button" onClick={() => go(a)}>Go to the {{ main: 'living room', bed: 'bedroom', bath: 'bathroom', kitchen: 'kitchen' }[a]}</button>)}
        {!glasses && <button type="button" onClick={() => setGlasses(true)}>Put on the AR glasses</button>}
        {area === 'main' && <button type="button" onClick={sit}>{view === 'sofa' ? 'Stand up from the sofa' : 'Sit on the sofa'}</button>}
        <button type="button" onClick={rgb.next}>Next lights: now {SETS[light]?.name ?? 'off'}</button>
        <button type="button" onClick={() => rgb.dim(-1)}>Dimmer lights</button>
        <button type="button" onClick={() => rgb.dim(1)}>Brighter lights</button>
        <button type="button" onClick={music.toggle}>Play or stop the music</button>
        {Object.values(STORIES).map((x) => (
          <button key={x.id} type="button" onClick={() => fire(x.id)}>{x.hint}</button>
        ))}
      </nav>
    </div>
  )
}
