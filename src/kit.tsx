import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox, useGLTF, useTexture } from '@react-three/drei'
import * as THREE from 'three'
import Skip from './Skip'
import { Hotspot } from './Hotspot'

/* Small building blocks shared by all the rooms. */
export const mix = (a: string, b: string, t: number) => new THREE.Color(a).lerp(new THREE.Color(b), t)

/* ---------- models: real products and scans, packed to .glb in public/room3d (who made them: see README, Credits) ---------- */
const BASE = import.meta.env.BASE_URL
const M = (name: string) => `${BASE}room3d/${name}.glb`
type ModelProps = { name: string; pick?: string[]; zero?: boolean; tint?: string; onReady?: (o: THREE.Object3D) => void } & Omit<JSX.IntrinsicElements['group'], 'children'>
export const Model = (p: ModelProps) => <Skip><Loaded {...p} /></Skip>
function Loaded({ name, pick, zero, tint, onReady, ...props }: ModelProps) {
  const { scene } = useGLTF(M(name))
  const obj = useMemo(() => {
    let root: THREE.Object3D
    if (pick) {
      root = new THREE.Group()
      for (const n of pick) {
        const o = scene.getObjectByName(n)
        if (!o) continue
        const c = o.clone(true)
        if (zero) c.position.set(0, c.position.y, 0)
        root.add(c)
      }
    } else root = scene.clone(true)
    root.traverse((o) => {
      const m = o as THREE.Mesh
      if (!m.isMesh) return
      m.castShadow = m.receiveShadow = true
      if (tint) { m.material = (m.material as THREE.MeshStandardMaterial).clone(); (m.material as THREE.MeshStandardMaterial).color.set(tint) }
    })
    return root
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene, pick?.join(), zero, tint])
  useEffect(() => { onReady?.(obj) }, [obj, onReady])
  return <group {...props}><primitive object={obj} /></group>
}
/** Cloth that was dropped in place by a simulation, with a real weave on it. `rep` = how often the weave repeats over the piece. */
type ClothProps = { name: string; part: string; tint: string; weave: 'linen' | 'knit' | 'terry'; rep: [number, number] } & Omit<JSX.IntrinsicElements['group'], 'children'>
export const Cloth = (p: ClothProps) => <Skip><Woven {...p} /></Skip>
function Woven({ name, part, tint, weave, rep: [rx, ry], ...props }: ClothProps) {
  const { scene } = useGLTF(M(name)), files = useTexture([TEX(`fab_${weave}_diff`), TEX(`fab_${weave}_nor`)])
  const mat = useMemo(() => {
    const [map, normalMap] = files.map((f, i) => { const t = f.clone(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; if (!i) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t })
    return new THREE.MeshStandardMaterial({ map, normalMap, color: tint, roughness: 1, side: THREE.DoubleSide })
  }, [files, rx, ry, tint])
  const geo = (scene.getObjectByName(part) as THREE.Mesh | undefined)?.geometry
  return geo ? <group {...props}><mesh geometry={geo} material={mat} castShadow receiveShadow /></group> : null
}
const TEX = (f: string) => `${BASE}room3d/${f}.jpg`
export function useTiled(files: string[], rx: number, ry: number) {
  const t = useTexture(files.map(TEX))
  useMemo(() => t.forEach((x, i) => {
    x.wrapS = x.wrapT = THREE.RepeatWrapping; x.repeat.set(rx, ry); x.anisotropy = 8
    if (i === 0 && files[0].endsWith('diff')) x.colorSpace = THREE.SRGBColorSpace
  }), [t, rx, ry, files])
  return t
}

/* ---------- canvas textures ---------- */
export function useCanvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void | Promise<void>, deps: unknown[]) {
  const tex = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = w; c.height = h
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 8
    return t
  }, [w, h])
  useEffect(() => {
    const g = (tex.image as HTMLCanvasElement).getContext('2d')!
    Promise.resolve(document.fonts?.ready).then(() => draw(g)).then(() => { tex.needsUpdate = true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
  return tex
}
/** how far the curtains of each window are closed (0..1): the daylight in the room follows */
export const drawn: Record<string, number> = {}
/** Two curtains on a rail at the window wall. A click draws them together or opens them. from, to = the ends of the rail; low = where they end (just above the sill). */
export function Curtains({ id, from, to, low }: { id: string; from: number; to: number; low: number }) {
  const [shut, setShut] = useState(false), high = 2.6, half = (to - from) / 2
  useEffect(() => { drawn[id] = shut ? 1 : 0 }, [id, shut])
  return (
    <group>
      <Hotspot id={id} hint={shut ? 'Open the curtains' : 'Close the curtains'} label={[from + half, high - 0.35, -2.4]} act={() => setShut((v) => !v)}>
        <Suspense fallback={null}><Drape edge={from} dir={1} wide={shut ? half + 0.02 : 0.5} h={high - low} high={high} phase={0} /><Drape edge={to} dir={-1} wide={shut ? half + 0.02 : 0.5} h={high - low} high={high} phase={2.1} /></Suspense>
      </Hotspot>
      <mesh position={[from + half, high + 0.02, -2.5]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.011, 0.011, to - from + 0.12, 20]} /><meshStandardMaterial color="#1d1f24" metalness={0.5} roughness={0.4} /></mesh>
    </group>
  )
}
/** One curtain on a rail over the edge of the bathtub. A click draws it. at = the far end of the rail; long = its length, towards -z */
export function ShowerCurtain({ at, long, low, high }: { at: [number, number, number]; long: number; low: number; high: number }) {
  const [shut, setShut] = useState(false)
  return (
    <group position={[at[0] + 2.5, 0, at[2]]} rotation={[0, Math.PI / 2, 0]}>
      <Hotspot id="curtain-bath" hint={shut ? 'Open the shower curtain' : 'Close the shower curtain'} label={[0.3, high - 0.4, -2.4]} act={() => setShut((v) => !v)}>
        <Suspense fallback={null}><Drape edge={0.02} dir={1} wide={shut ? long - 0.04 : 0.34} h={high - low} high={high} phase={2} tint="#ffffff" /></Suspense>
      </Hotspot>
      <mesh position={[long / 2, high + 0.02, -2.5]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.011, 0.011, long, 20]} /><meshStandardMaterial color="#1d1f24" metalness={0.5} roughness={0.35} /></mesh>
    </group>
  )
}
function Drape({ edge, dir, wide, h, high, phase, tint }: { tint?: string; edge: number; dir: 1 | -1; wide: number; h: number; high: number; phase: number }) {
  const NX = 110, NY = 14, ref = useRef<THREE.Mesh>(null), w = useRef(wide), [map, normalMap] = useTiled(CURTAIN, 6, 7)
  useFrame(({ clock }, dt) => {
    const geo = ref.current!.geometry as THREE.PlaneGeometry, pos = geo.attributes.position as THREE.BufferAttribute, t = clock.elapsedTime
    w.current += (wide - w.current) * (1 - Math.exp(-dt * 3))
    const deep = 0.045 - 0.022 * Math.min(1, Math.max(0, (w.current - 0.5) / 0.7)) // pushed together, the folds are deeper
    for (let j = 0, i = 0; j <= NY; j++) for (let n = 0; n <= NX; n++, i++) {
      const u = n / NX, low = j / NY, a = u * 13 * Math.PI * 2
      const sway = Math.sin(t * 0.9 + u * 5 + phase) * 0.007 * low
      pos.setXYZ(i, edge + dir * w.current * (u + Math.sin(a * 2) * 0.004) + sway, high - h * low, -2.5 + Math.sin(a + Math.sin(u * 9 + phase) * 0.5) * deep * (0.75 + 0.25 * low))
    }
    pos.needsUpdate = true; geo.computeVertexNormals(); geo.computeBoundingSphere()
  })
  return <mesh ref={ref} castShadow receiveShadow frustumCulled={false}><planeGeometry args={[1, 1, NX, NY]} /><meshStandardMaterial map={map} normalMap={normalMap} color={tint ?? '#c9d0dc'} side={THREE.DoubleSide} roughness={1} /></mesh>
}
const CURTAIN = ['fab_linen_diff', 'fab_linen_nor']

export function Switch({ id, hint, on, position, turn, label }: { id: string; hint: string; on: boolean; position: [number, number, number]; turn: number; label: [number, number, number] }) {
  return (
    <Hotspot id={id} hint={hint} label={label}>
      <group position={position} rotation={[0, turn, 0]}>
        <RoundedBox args={[0.1, 0.15, 0.012]} radius={0.005}><meshStandardMaterial color="#f4f1ea" roughness={0.5} /></RoundedBox>
        <group position={[0, 0, 0.008]} rotation={[on ? -0.14 : 0.14, 0, 0]}>
          <RoundedBox args={[0.052, 0.09, 0.01]} radius={0.003}><meshStandardMaterial color="#ffffff" roughness={0.35} /></RoundedBox>
          <mesh position={[0, 0.03, 0.0056]}><circleGeometry args={[0.004, 16]} /><meshBasicMaterial color={on ? '#7fd88f' : '#ff9d4a'} toneMapped={false} /></mesh>
        </group>
      </group>
    </Hotspot>
  )
}


/** Gray carpet from wall to wall: short yarn loops in a few grays. Lies at y = 0. */
let yarn: HTMLCanvasElement | null = null
function drawYarn() {
  if (yarn) return yarn
  const c = document.createElement('canvas'), n = (c.width = c.height = 1024), g = c.getContext('2d')!
  g.fillStyle = '#85888e'; g.fillRect(0, 0, n, n)
  let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647)
  g.lineCap = 'round'
  for (let i = 0; i < 90000; i++) { // short strokes; drawn again on the other side of the edge, so the pattern repeats without a seam
    const x = rnd() * n, y = rnd() * n, a = rnd() * 6.283, l = 2 + rnd() * 3.5, v = Math.round(96 + rnd() * 78), dx = Math.cos(a) * l, dy = Math.sin(a) * l
    g.strokeStyle = `rgb(${v},${v + 2},${v + 7})`; g.lineWidth = 1.3 + rnd() * 1.2; g.beginPath()
    for (const ox of x < 8 ? [0, n] : x > n - 8 ? [0, -n] : [0]) for (const oy of y < 8 ? [0, n] : y > n - 8 ? [0, -n] : [0]) { g.moveTo(x + ox, y + oy); g.lineTo(x + ox + dx, y + oy + dy) }
    g.stroke()
  }
  return (yarn = c)
}
export function Carpet({ at, size }: { at: [number, number]; size: [number, number] }) {
  const pile = useTexture(TEX('fab_terry_nor'))
  const [map, nor] = useMemo(() => {
    const m = new THREE.CanvasTexture(drawYarn()), b = pile.clone(); m.colorSpace = THREE.SRGBColorSpace
    for (const [t, step] of [[m, 0.8], [b, 0.55]] as const) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(size[0] / step, size[1] / step); t.anisotropy = 16; t.needsUpdate = true }
    return [m, b]
  }, [pile, size[0], size[1]]) // eslint-disable-line react-hooks/exhaustive-deps
  const bump = useMemo(() => new THREE.Vector2(1.6, 1.6), [])
  return <mesh rotation={[-Math.PI / 2, 0, 0]} position={[at[0], 0, at[1]]} receiveShadow><planeGeometry args={size} /><meshStandardMaterial map={map} normalMap={nor} normalScale={bump} roughness={1} /></mesh>
}
