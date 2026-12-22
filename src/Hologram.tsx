import { useEffect, useMemo, useRef, type ReactNode, type SyntheticEvent } from 'react'
import Near from './Near'
import { TOUCH } from './touch'
import { useFrame } from '@react-three/fiber'
import { Edges, Html, useTexture } from '@react-three/drei'
import * as THREE from 'three'
import type { Piece, Story, V3 } from './stories'
import land from './land.json'
import { Beam, BLUE, Dim, LightMat, PictureMat } from './light'

/* The story of a thing, floating in the room next to it: a small moving 3D piece on top, a few words under it. */
const BASE = import.meta.env.BASE_URL
const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Camera pose for a story, and where its hologram floats (always inside the visitor's view). */
export function pose(s: Story, narrow: boolean) {
  const wide = TOUCH && !narrow // a phone held sideways: the words stand at the right side of the screen
  const from = new THREE.Vector3(...((narrow && s.fromNarrow) || (wide && s.fromTouch) || s.from)), at = new THREE.Vector3(...s.at)
  const dir = at.clone().sub(from).normalize()
  if (narrow && !s.look) from.addScaledVector(dir, -0.25)
  const right = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize()
  const dist = from.distanceTo(at)
  const look = at.clone()
  if (s.look) look.set(...((narrow && s.lookNarrow) || (wide && s.lookTouch) || s.look))
  else if (narrow) look.y -= dist * 0.3
  else look.addScaledVector(right, dist * 0.32)
  const fwd = look.clone().sub(from).normalize()
  const r2 = new THREE.Vector3().crossVectors(fwd, new THREE.Vector3(0, 1, 0)).normalize()
  const up = new THREE.Vector3().crossVectors(r2, fwd)
  const holo = from.clone().addScaledVector(fwd, 0.8)
  if (narrow) holo.addScaledVector(up, -0.12)
  else if (wide) holo.addScaledVector(r2, -0.02).addScaledVector(up, -0.14)
  else holo.addScaledVector(r2, 0.24)
  // faces the visitor, turned in a little like a page held out to them
  const turn = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(r2, up, fwd.clone().negate()))
    .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), narrow || wide ? 0 : -0.2))
  return { from, look, holo, turn }
}

const Words = ({ at, children }: { at: [number, number, number]; children: ReactNode }) => (TOUCH ? <Near at={at} place="under" z={[30, 20]}>{children}</Near> : <Html transform position={at} distanceFactor={0.48} zIndexRange={[30, 20]}>{children}</Html>)
const stop = (e: SyntheticEvent) => e.stopPropagation()
export default function Hologram({ story, narrow, onClose, onPanel }: { story: Story; narrow: boolean; onClose: () => void; onPanel: () => void }) {
  const g = useRef<THREE.Group>(null)
  const { holo, turn } = useMemo(() => pose(story, narrow), [story, narrow])
  const all = useRef<THREE.Group>(null)
  const { apex, beam, dim } = useMemo(() => ({
    apex: new THREE.Vector3(...story.at).sub(holo).applyQuaternion(turn.clone().invert()), beam: { value: 0 }, dim: { value: 0 },
  }), [story, holo, turn])
  // digital things are drawn after the dimmed room, so they keep their full brightness
  useEffect(() => { all.current?.traverse((o) => { if (o.renderOrder === 0) o.renderOrder = 910 }) }, [])
  const t0 = useRef<number | null>(null)
  useFrame(({ clock }) => {
    if (t0.current === null) t0.current = clock.elapsedTime
    const t = still ? 9 : clock.elapsedTime - t0.current
    const ease = (k: number) => 1 - Math.pow(1 - THREE.MathUtils.clamp(k, 0, 1), 3)
    dim.value = ease(t / 0.5)
    beam.value = ease((t - 0.15) / 0.4) * 1.001 // first the light leaves the real thing, then the piece appears in it
    g.current!.scale.setScalar(Math.max(0.001, ease((t - 0.4) / 0.45)))
  })
  const has = story.piece !== 'none'
  return (
    <group ref={all}>
    <Dim grow={dim} />
    {has && <group position={holo} quaternion={turn}><Beam apex={apex} y={0.042} r={0.13} grow={beam} /></group>}
    <group ref={g} position={holo} quaternion={turn} scale={0.001}>
      {has && <Base />}
      {has && (
        <group position={[0, 0.165, 0]}>
          <PieceView piece={story.piece} />
        </group>
      )}
      <Words at={[0, has ? 0.025 : 0.12, 0]}>
        {/* clicks on the panel must not reach the room behind it */}
        <div className="holo-hang" onPointerEnter={onPanel} onPointerDown={stop} onPointerUp={stop} onPointerMove={stop} onClick={stop}>
        <section className="holo" role="dialog" aria-label={story.title}>
          <button type="button" className="holo-x" onClick={onClose} aria-label="Close">✕</button>
          <h2>{story.title}</h2>
          {story.text.map((t) => <p key={t}>{t}</p>)}
          {story.links && <div className="holo-links">{story.links.map((l) => <a key={l.href} href={l.href} target="_blank" rel="noopener">{l.label}</a>)}</div>}
        </section>
        </div>
      </Words>
    </group>
    </group>
  )
}

/* the ring of light a digital piece stands on */
function Base() {
  const r = useSpin(0.6)
  return (
    <group ref={r} position={[0, 0.042, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[0.128, 0.131, 72]} /><Glow o={0.9} /></mesh>
      {[0, 1, 2].map((i) => <mesh key={i} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[0.137, 0.141, 24, 1, i * 2.094, 1.1]} /><Glow o={0.55} /></mesh>)}
    </group>
  )
}
const Glow = ({ o = 1, color = BLUE }: { o?: number; color?: string }) => <meshBasicMaterial color={color} transparent opacity={o} depthWrite={false} side={THREE.DoubleSide} toneMapped={false} />

function PieceView({ piece }: { piece: Piece }) {
  if (piece === 'apps') return <Apps />
  if (piece === 'cards') return <Cards />
  if (piece === 'globe') return <Globe />
  if (piece === 'statue') return <Vase />
  if (piece === 'cameras') return <Cameras />
  if (piece === 'temple') return <Temple />
  return null
}

function useSpin(speed: number, sway = false) {
  const r = useRef<THREE.Group>(null)
  useFrame(({ clock }) => { if (r.current && !still) r.current.rotation.y = sway ? Math.sin(clock.elapsedTime * speed) * 0.35 : clock.elapsedTime * speed })
  return r
}

/* the three apps as sheets of light, each showing its real screen (lift-log is dark already, so it is not inverted) */
const PHONE: [number, number] = [0.108, 0.234], CARD: [number, number] = [0.125, 0.166]
function Apps() {
  const tex = useTexture(['shift-hours', 'jmp', 'lift-log'].map((n) => `${BASE}apps/${n}.webp`))
  tex.forEach((t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8 })
  const r = useRef<THREE.Group>(null)
  useFrame(({ clock }) => { if (!still) r.current!.children.forEach((c, i) => { c.position.y = Math.sin(clock.elapsedTime * 1.2 + i * 1.4) * 0.006 }) })
  return (
    <group ref={r}>
      {tex.map((t, i) => (
        <group key={i} position={[(i - 1) * 0.128, 0, i === 1 ? 0.03 : 0]} rotation={[0, (1 - i) * 0.35, 0]}>
          <mesh><planeGeometry args={PHONE} /><PictureMat map={t} invert={i < 2} size={PHONE} /></mesh>
        </group>
      ))}
    </group>
  )
}

/* word cards that turn over, one after another */
const WORDS: [string, string][] = [['記憶', 'memory'], ['部屋', 'room'], ['挑戦', 'challenge']]
function face(text: string, back: boolean) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 340
  const g = c.getContext('2d')!
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 256, 340)
  g.fillStyle = '#000000'; g.textAlign = 'center'; g.textBaseline = 'middle'
  g.font = back ? '600 54px Jost, sans-serif' : '600 92px "Hiragino Mincho ProN", "Yu Mincho", "Noto Serif CJK JP", serif'
  g.fillText(text, 128, 170)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8
  return t
}
function Cards() {
  const tex = useMemo(() => WORDS.map(([a, b]) => [face(a, false), face(b, true)]), [])
  const r = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    if (still) return
    r.current!.children.forEach((c, i) => {
      const p = (clock.elapsedTime * 0.32 + i * 0.22) % 2, s = THREE.MathUtils.smoothstep(p % 1, 0.75, 1)
      c.rotation.y = (Math.floor(p) + s) * Math.PI
    })
  })
  return (
    <group ref={r}>
      {tex.map(([a, b], i) => (
        <group key={i} position={[(i - 1) * 0.14, 0, 0]}>
          <mesh position={[0, 0, 0.001]}><planeGeometry args={CARD} /><PictureMat map={a} invert size={CARD} /></mesh>
          <mesh position={[0, 0, -0.001]} rotation={[0, Math.PI, 0]}><planeGeometry args={CARD} /><PictureMat map={b} invert size={CARD} /></mesh>
        </group>
      ))}
    </group>
  )
}

/* the way from Phnom Penh to Toyohashi on a dotted globe */
const R = 0.13
const onGlobe = (lat: number, lon: number, r = R) => {
  const a = (lat * Math.PI) / 180, b = (lon * Math.PI) / 180
  return new THREE.Vector3(r * Math.cos(a) * Math.sin(b), r * Math.sin(a), r * Math.cos(a) * Math.cos(b))
}
const STOPS: V3[] = [[11.56, 104.92, 0], [35.68, 139.77, 0], [33.88, 130.88, 0], [34.77, 137.39, 0]]
function Globe() {
  const dots = useMemo(() => new THREE.BufferGeometry().setFromPoints((land as number[][]).map(([a, b]) => onGlobe(a, b))), [])
  const { arcs, runner } = useMemo(() => {
    const curves = STOPS.slice(1).map((s, i) => {
      const a = onGlobe(STOPS[i][0], STOPS[i][1]), b = onGlobe(s[0], s[1])
      const m = a.clone().add(b).multiplyScalar(0.5).normalize().multiplyScalar(R + a.distanceTo(b) * 0.32)
      return new THREE.QuadraticBezierCurve3(a, m, b)
    })
    return { arcs: curves.map((c) => new THREE.TubeGeometry(c, 32, 0.0011, 6)), runner: curves }
  }, [])
  const spot = useRef<THREE.Mesh>(null), g = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    const t = still ? 2.99 : (clock.elapsedTime * 0.45) % 3.6
    const k = Math.min(2, Math.floor(t)), f = Math.min(1, t - k)
    spot.current!.position.copy(runner[k].getPoint(f))
    if (!still) g.current!.rotation.y = -2.13 + Math.sin(clock.elapsedTime * 0.3) * 0.22
  })
  return (
    <group rotation={[0.42, 0, 0]} scale={1.05}>
      <group ref={g} rotation={[0, -2.13, 0]}>
        <mesh><sphereGeometry args={[R * 0.985, 40, 28]} /><LightMat color="#2f8fd8" fill={0.22} /></mesh>
        <points geometry={dots}><pointsMaterial color="#bdeaff" size={0.0032} sizeAttenuation transparent depthWrite={false} toneMapped={false} /></points>
        {arcs.map((a, i) => <mesh key={i} geometry={a}><Glow color="#ffb03a" /></mesh>)}
        {STOPS.map(([a, b], i) => <mesh key={i} position={onGlobe(a, b)}><sphereGeometry args={[0.0032, 12, 8]} /><Glow color="#fff" /></mesh>)}
        <mesh ref={spot}><sphereGeometry args={[0.0048, 12, 8]} /><Glow color="#ffd27a" /></mesh>
      </group>
    </group>
  )
}

/* research: a vase with a broken-off part; points fill in the missing shape */
const vaseR = (h: number) => 0.036 + 0.042 * Math.sin(Math.PI * Math.pow(h, 0.8)) - 0.016 * Math.exp(-Math.pow((h - 0.86) / 0.09, 2))
const vaseP = (h: number, t: number) => new THREE.Vector3(Math.sin(t) * vaseR(h), (h - 0.5) * 0.25, Math.cos(t) * vaseR(h))
const broken = (h: number, t: number) => { // > 0 inside the missing part
  const off = Math.abs(Math.atan2(Math.sin(t - 0.35), Math.cos(t - 0.35)))
  return Math.min(1.15 + 0.16 * Math.sin(h * 23) + 0.09 * Math.sin(h * 51) - off, (h - 0.4 - 0.05 * Math.sin(t * 7)) * 3)
}
function Vase() {
  const { shell, missing, n } = useMemo(() => {
    const U = 160, V = 90, pos: number[] = [], idx: number[] = []
    for (let v = 0; v <= V; v++) for (let u = 0; u <= U; u++) pos.push(...vaseP(v / V, (u / U) * Math.PI * 2).toArray())
    for (let v = 0; v < V; v++) for (let u = 0; u < U; u++) {
      if (broken((v + 0.5) / V, ((u + 0.5) / U) * Math.PI * 2) > 0) continue
      const a = v * (U + 1) + u, b = a + 1, c = a + U + 1, d = c + 1
      idx.push(a, b, c, b, d, c)
    }
    const shell = new THREE.BufferGeometry()
    shell.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); shell.setIndex(idx); shell.computeVertexNormals()
    let s = 5
    const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280)
    const b: { p: THREE.Vector3; d: number }[] = []
    for (let i = 0; i < 9000; i++) { const h = rnd(), t = rnd() * Math.PI * 2, d = broken(h, t); if (d > 0) b.push({ p: vaseP(h, t), d: d + rnd() * 0.12 }) }
    b.sort((x, y) => x.d - y.d) // grows inwards from the broken edge
    return { shell, missing: new THREE.BufferGeometry().setFromPoints(b.map((x) => x.p)), n: b.length }
  }, [])
  const g = useSpin(0.5, true)
  useFrame(({ clock }) => {
    const t = still ? 1 : (clock.elapsedTime * 0.17) % 1
    missing.setDrawRange(0, Math.floor(n * THREE.MathUtils.smoothstep(t, 0.2, 0.7)))
  })
  return (
    <group ref={g}>
      <mesh geometry={shell}><LightMat fill={0.2} /></mesh>
      <points geometry={missing}><pointsMaterial color="#ffc46b" size={0.0034} sizeAttenuation transparent depthWrite={false} toneMapped={false} /></points>
    </group>
  )
}

/* two cameras see one ball: where their rays meet is its position */
function Seg({ a, b, color }: { a: V3; b: V3; color: string }) {
  const geo = useMemo(() => new THREE.TubeGeometry(new THREE.LineCurve3(new THREE.Vector3(...a), new THREE.Vector3(...b)), 1, 0.0009, 6), [a, b])
  return <mesh geometry={geo}><Glow color={color} /></mesh>
}
const CAMS: V3[] = [[-0.13, -0.07, 0.07], [0.13, -0.07, 0.07]]
function Cameras() {
  const g = useSpin(0.45, true)
  const ball = useRef<THREE.Mesh>(null), rays = useRef<(THREE.Mesh | null)[]>([]), dots = useRef<(THREE.Mesh | null)[]>([])
  const tmp = useMemo(() => ({ p: new THREE.Vector3(), c: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0), d: new THREE.Vector3() }), [])
  useFrame(({ clock }) => {
    const t = still ? 0.6 : clock.elapsedTime
    tmp.p.set(Math.sin(t * 0.9) * 0.06, 0.045 + Math.abs(Math.sin(t * 1.8)) * 0.035, -0.06)
    ball.current!.position.copy(tmp.p)
    CAMS.forEach((c, i) => {
      tmp.c.set(...c); tmp.d.copy(tmp.p).sub(tmp.c)
      const L = tmp.d.length(), m = rays.current[i]!
      m.position.copy(tmp.c).addScaledVector(tmp.d, 0.5); m.scale.set(1, L, 1)
      m.quaternion.setFromUnitVectors(tmp.up, tmp.d.clone().normalize())
      dots.current[i]!.position.copy(tmp.c).addScaledVector(tmp.d, 0.055 / Math.max(0.01, Math.abs(tmp.d.z)))
    })
  })
  return (
    <group ref={g}>
      {CAMS.map((c, i) => {
        const z = c[2] - 0.055, w = 0.042, h = 0.03, cx = c[0] * 0.8, cy = c[1] + 0.045
        const k: V3[] = [[cx - w, cy - h, z], [cx + w, cy - h, z], [cx + w, cy + h, z], [cx - w, cy + h, z]]
        return (
          <group key={i}>
            <mesh position={c}><sphereGeometry args={[0.006, 16, 12]} /><Glow color="#fff" /></mesh>
            {k.map((p, j) => <group key={j}><Seg a={c} b={p} color="#8fb8d8" /><Seg a={p} b={k[(j + 1) % 4]} color="#ffffff" /></group>)}
            <mesh ref={(m) => { rays.current[i] = m }}><cylinderGeometry args={[0.0011, 0.0011, 1, 6]} /><Glow color={i ? '#4cd07d' : '#ff6b5e'} /></mesh>
            <mesh ref={(m) => { dots.current[i] = m }}><sphereGeometry args={[0.004, 12, 8]} /><Glow color={i ? '#4cd07d' : '#ff6b5e'} /></mesh>
          </group>
        )
      })}
      <mesh ref={ball}><sphereGeometry args={[0.012, 24, 16]} /><LightMat color="#ffb35c" fill={0.55} /></mesh>
    </group>
  )
}

/* a small Angkor Wat: terraces and five lotus towers */
function Temple() {
  const g = useSpin(0.35)
  const tower = useMemo(() => new THREE.LatheGeometry([[0.017, 0], [0.018, 0.02], [0.0165, 0.022], [0.0172, 0.034], [0.0145, 0.036], [0.0148, 0.047], [0.0115, 0.049], [0.0113, 0.058], [0.0075, 0.06], [0.0068, 0.067], [0.002, 0.072], [0, 0.08]].map(([x, y]) => new THREE.Vector2(x, y)), 12), [])
  const stone = <><LightMat color="#ffc46b" fill={0.14} /><Edges threshold={25} color="#ffe0a8" transparent opacity={0.7} toneMapped={false} /></>
  const T: [number, number, number][] = [[0, 0, 1.45], [-0.05, -0.05, 1], [0.05, -0.05, 1], [-0.05, 0.05, 1], [0.05, 0.05, 1]]
  return (
    <group rotation={[0.28, 0, 0]} position={[0, -0.05, 0]}>
      <group ref={g}>
        {[[0.26, 0], [0.19, 0.014], [0.135, 0.028]].map(([w, y]) => <mesh key={w} position={[0, y, 0]}><boxGeometry args={[w, 0.014, w]} />{stone}</mesh>)}
        <mesh position={[0, 0.0, 0.16]}><boxGeometry args={[0.022, 0.008, 0.07]} />{stone}</mesh>
        {T.map(([x, z, s], i) => <mesh key={i} geometry={tower} position={[x, 0.035, z]} scale={s}>{stone}</mesh>)}
      </group>
    </group>
  )
}
