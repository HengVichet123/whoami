import { useContext, useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Hotspot, SpotCtx } from './Hotspot'
import { purr } from './purr'
import { listen, meow } from './meow'
import { furMaterial, FUR_LAYERS, grow, type Sdf } from './fur'

/* An orange cat on the sofa. It breathes, blinks, looks around, flicks its tail and dozes off when nobody comes.
   Stroke it with the pointer: it closes its eyes, leans into the hand and purrs.
   Its own space: head towards -x, the visitor at +z, y = 0 is the seat. Everything is built from soft shapes, no model file. */
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
const mixd = (a: number, b: number, k: number) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25 }
const ell = (x: number, y: number, z: number, cx: number, cy: number, cz: number, rx: number, ry: number, rz: number) => {
  const a = (x - cx) / rx, b = (y - cy) / ry, c = (z - cz) / rz, k0 = Math.hypot(a, b, c), k1 = Math.hypot(a / rx, b / ry, c / rz)
  return k1 < 1e-6 ? -Math.min(rx, ry, rz) : (k0 * (k0 - 1)) / k1
}
const cap = (x: number, y: number, z: number, ax: number, ay: number, az: number, bx: number, by: number, bz: number, r0: number, r1: number) => {
  const dx = bx - ax, dy = by - ay, dz = bz - az, t = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / (dx * dx + dy * dy + dz * dz)))
  return Math.hypot(x - ax - dx * t, y - ay - dy * t, z - az - dz * t) - (r0 + (r1 - r0) * t)
}
const body: Sdf = (x, y, z) => {
  let d = ell(x, y, z, -0.095, 0.086, 0, 0.1, 0.082, 0.072)
  d = mixd(d, ell(x, y, z, 0.02, 0.082, 0, 0.13, 0.08, 0.082), 0.05)
  d = mixd(d, ell(x, y, z, 0.125, 0.084, 0, 0.09, 0.083, 0.086), 0.05)
  d = mixd(d, cap(x, y, z, -0.125, 0.115, 0.004, -0.185, 0.175, 0.012, 0.056, 0.046), 0.05) // neck
  for (const s of [1, -1]) {
    d = mixd(d, ell(x, y, z, 0.105, 0.062, 0.062 * s, 0.078, 0.06, 0.036), 0.022) // thigh
    d = mixd(d, cap(x, y, z, 0.13, 0.018, 0.092 * s, 0.045, 0.016, 0.1 * s, 0.019, 0.017), 0.016) // back foot
    d = mixd(d, cap(x, y, z, -0.105, 0.045, 0.05 * s, -0.15, 0.022, 0.05 * s, 0.032, 0.023), 0.03) // front leg, then its paw
    d = mixd(d, cap(x, y, z, -0.15, 0.021, 0.05 * s, -0.252, 0.018, 0.04 * s + 0.012, 0.022, 0.019), 0.02)
    d = mixd(d, ell(x, y, z, -0.262, 0.018, 0.04 * s + 0.013, 0.024, 0.018, 0.021), 0.012)
  }
  return d
}
const head: Sdf = (x, y, z) => {
  let d = ell(x, y, z, 0, 0.006, -0.004, 0.06, 0.053, 0.055)
  for (const s of [1, -1]) {
    d = mixd(d, ell(x, y, z, 0.031 * s, -0.013, 0.02, 0.031, 0.028, 0.03), 0.02) // cheek
    d = mixd(d, ell(x, y, z, 0.0125 * s, -0.022, 0.048, 0.0165, 0.0125, 0.016), 0.008) // whisker pad
  }
  d = mixd(d, ell(x, y, z, 0, -0.004, 0.042, 0.0135, 0.017, 0.022), 0.016) // bridge of the nose
  return mixd(d, ell(x, y, z, 0, -0.036, 0.038, 0.013, 0.009, 0.014), 0.01) // chin
}
const front = (x: number, y: number) => { let z = 0.1; for (let i = 0; i < 80; i++) { const d = head(x, y, z); if (d < 0.0001) break; z -= d * 0.7 } return z } // the skin seen from the front
const ear: Sdf = (x, y, z) => { const t = Math.min(1, Math.max(0, y / 0.05)); return Math.max((Math.hypot(x, (z + 0.004) * 2.3) - (0.0245 * (1 - t) + 0.002)) * 0.6, -y - 0.006) }

const ORANGE = new THREE.Color('#e58a35'), DARK = new THREE.Color('#b4561a'), CREAM = new THREE.Color('#fbe6cb')
const step = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
const coat = (p: THREE.Vector3, c: THREE.Color) => {
  const stripe = step(0.25, 0.8, Math.sin(p.x * 128 + Math.sin(p.z * 40 + p.x * 17) * 1.1 + Math.sin(p.y * 60) * 0.7 + p.y * 16)) * step(0.03, 0.085, p.y)
  c.copy(ORANGE).lerp(DARK, stripe * 0.75)
  c.lerp(CREAM, Math.max(step(-0.232, -0.25, p.x) * step(0.05, 0.035, p.y), step(0.03, 0.012, p.y) * step(0.07, 0.0, p.x) * 0.5, step(-0.12, -0.17, p.x) * step(0.13, 0.08, p.y) * step(0.05, 0.035, p.y) * 0.4, step(-0.13, -0.175, p.x) * step(0.15, 0.1, p.y) * step(0.03, 0.06, p.y) * 0.95))
}
const face = (p: THREE.Vector3, c: THREE.Color) => {
  const top = step(0.016, 0.034, p.y), side = step(0.036, 0.05, Math.abs(p.x)) * step(0.03, 0.0, p.y)
  c.copy(ORANGE).lerp(DARK, Math.max(top * step(0.2, 0.75, Math.cos(p.x * 300)), side * step(0.3, 0.8, Math.sin(p.y * 330 + p.z * 60))) * 0.75)
  c.lerp(CREAM, Math.max(step(-0.008, -0.02, p.y) * step(0.01, 0.036, p.z) * step(0.046, 0.026, Math.abs(p.x)), step(0.021, 0.013, Math.hypot(Math.abs(p.x) - 0.026, (p.y - 0.008) * 1.1)) * step(0.015, 0.03, p.z) * 0.8))
}

/* the tail is a soft tube that gets a new shape every frame */
const RINGS = 34, SIDES = 14, TAIL = 0.33
function tailGeometry() {
  const n = (RINGS + 1) * SIDES, g = new THREE.BufferGeometry(), rest = new Float32Array(n * 3), col = new Float32Array(n * 3), idx: number[] = [], c = new THREE.Color()
  for (let i = 0; i <= RINGS; i++) for (let j = 0; j < SIDES; j++) {
    const k = i * SIDES + j, a = (j / SIDES) * Math.PI * 2, s = (i / RINGS) * TAIL
    rest.set([s, Math.cos(a) * 0.018, Math.sin(a) * 0.018], k * 3)
    c.copy(ORANGE).lerp(DARK, i > RINGS - 5 ? 0.8 : step(0.1, 0.7, Math.sin(s * 150)) * 0.75); col.set([c.r, c.g, c.b], k * 3)
    if (i < RINGS) { const u = i * SIDES + ((j + 1) % SIDES); idx.push(k, u, k + SIDES, u, u + SIDES, k + SIDES) }
  }
  g.setIndex(idx)
  for (const [name, a, size] of [['position', new Float32Array(n * 3), 3], ['normal', new Float32Array(n * 3), 3], ['aRest', rest, 3], ['color', col, 3], ['aLen', new Float32Array(n).fill(0.026), 1], ['aBreath', new Float32Array(n), 1]] as const) g.setAttribute(name, new THREE.BufferAttribute(a, size))
  return g
}
function shapeTail(g: THREE.BufferGeometry, t: number, calm: number) {
  const P = g.attributes.position as THREE.BufferAttribute, N = g.attributes.normal as THREE.BufferAttribute
  let x = 0.185, y = 0.05, z = -0.01
  const ds = TAIL / RINGS
  for (let i = 0; i <= RINGS; i++) {
    const u = i / RINGS, flick = u * u * (0.42 - calm * 0.25)
    // from the hip round to the front, along the seat; the tip sways and lifts
    const h = -0.35 + 3.3 * step(0, 0.86, u) + Math.sin(t * 1.35 - u * 2.6) * flick, lift = Math.max(0, Math.sin(t * 0.62) - 0.15) * u * u * (0.9 - calm * 0.6)
    const dx = Math.cos(h) * Math.cos(lift), dz = Math.sin(h) * Math.cos(lift), r = 0.0155 * Math.sqrt(Math.max(0.02, 1 - Math.pow(u, 7))) * (1 - u * 0.12)
    if (i) { x += dx * ds; z += dz * ds; y = Math.max(0.017, y + (Math.sin(lift) - (y > 0.02 && u < 0.4 ? 0.5 : 0)) * ds) }
    const sx = -Math.sin(h), sz = Math.cos(h)
    for (let j = 0; j < SIDES; j++) {
      const a = (j / SIDES) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), k = i * SIDES + j
      P.setXYZ(k, x + sx * s * r, y + c * r, z + sz * s * r); N.setXYZ(k, sx * s, c, sz * s)
    }
  }
  P.needsUpdate = N.needsUpdate = true
}

/* one furry part: thin shells of hair over the skin, plus a plain copy for the shadow, the pointer and the outline */
const plain = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })
function Fur({ geo, comb, breath }: { geo: THREE.BufferGeometry; comb: [number, number, number]; breath: { value: number } }) {
  const mesh = useMemo(() => {
    const m = new THREE.InstancedMesh(geo, furMaterial(comb, breath), FUR_LAYERS), id = new THREE.Matrix4()
    for (let i = 0; i < FUR_LAYERS; i++) m.setMatrixAt(i, id)
    m.frustumCulled = false; m.raycast = () => {}; m.receiveShadow = true
    return m
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [geo])
  return <><primitive object={mesh} /><mesh geometry={geo} material={plain} castShadow frustumCulled={false} /></>
}
const lidMat = new THREE.MeshStandardMaterial({ color: '#3a1c0c', roughness: 0.7 })
const EYE: [number, number] = [0.0262, 0.0075]

function heart() {
  const c = document.createElement('canvas'); c.width = c.height = 64
  const g = c.getContext('2d')!; g.shadowColor = '#5cc8ff'; g.shadowBlur = 8; g.fillStyle = '#d6f3ff'
  g.beginPath(); g.moveTo(32, 52); g.bezierCurveTo(4, 32, 12, 10, 32, 22); g.bezierCurveTo(52, 10, 60, 32, 32, 52); g.fill()
  return new THREE.CanvasTexture(c)
}

export default function Cat({ position }: { position: [number, number, number] }) {
  const { glasses, story, fire } = useContext(SpotCtx)
  const near = story === 'cat'
  const breath = useMemo(() => ({ value: 0 }), []), still0 = useMemo(() => ({ value: 0 }), [])
  const [bodyG, headG, tailG, heartT, earG] = useMemo(() => [
    grow(body, [-0.31, -0.004, -0.15], [0.24, 0.24, 0.15], 0.0062, coat, (p) => (0.006 + 0.016 * step(0.015, 0.06, p.y)) * (p.x < -0.2 && p.y < 0.05 ? 0.5 : 1) + 0.012 * step(-0.1, -0.15, p.x) * step(0.045, 0.1, p.y), (p) => step(0.03, 0.1, p.y) * step(-0.15, 0, p.x)),
    grow(head, [-0.075, -0.06, -0.075], [0.075, 0.075, 0.08], 0.004, face, (p) => 0.016 - 0.0135 * step(-0.02, 0.028, p.z) + 0.012 * step(0.026, 0.05, Math.abs(p.x)) * step(0.05, 0.015, p.z) * step(0.02, -0.012, p.y), () => 0),
    tailGeometry(), heart(),
    grow(ear, [-0.03, -0.01, -0.02], [0.03, 0.056, 0.014], 0.0032, (p, c) => { c.copy(ORANGE).lerp(DARK, 0.25 + 0.5 * step(0.03, 0.05, p.y)) }, (p) => (p.z > -0.001 ? 0.002 : 0.007), () => 0),
  ], [])
  const spots = useMemo(() => ({ eye: front(EYE[0], EYE[1]), nose: front(0, -0.0125), mouth: front(0.006, -0.027), pad: front(0.018, -0.021) }), [])
  const whiskers = useMemo(() => {
    const p: number[] = []
    for (const s of [1, -1]) for (let i = 0; i < 4; i++) {
      const y = -0.018 - i * 0.0028, a = 0.16 - i * 0.13
      let q = [0.018 * s, y, spots.pad - 0.001]
      for (let k = 1; k <= 6; k++) { const u = k / 6, n = [s * (0.018 + 0.058 * u), y + a * 0.058 * u - 0.014 * u * u, spots.pad - 0.001 - 0.012 * u]; p.push(...q, ...n); q = n }
    }
    return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3))
  }, [spots])

  const root = useRef<THREE.Group>(null), neck = useRef<THREE.Group>(null), hearts = useRef<THREE.Group>(null)
  const ears = useRef<THREE.Group[]>([]), eyes = useRef<THREE.Group[]>([])
  const s = useRef({ pet: 0, awake: 1, seen: 0, yaw: 0, pitch: 0, roll: 0, blink: 2, twitch: 3, side: 0, look: V(0, 0.3, 1), change: 0, from: V(0, 0, 0), hand: V(0, 0.2, 0), t: 0, beat: 0, open: 0, quiet: 0, talk: [] as [number, number][] }).current
  const mouth = useRef<THREE.Group>(null)
  const say = () => { if (s.t < s.quiet) return; s.quiet = s.t + 0.4; void meow().then((m) => { s.talk = m.map(([a, b]) => [s.t + a, s.t + b]); s.quiet = s.talk[m.length - 1]?.[1] ?? 0 }) } // one call at a time
  const to = useMemo(() => V(0, 0, 0), [])
  useEffect(() => { if (near) listen() }, [near])
  useEffect(() => { const t = setTimeout(listen, 4000); return () => { clearTimeout(t); purr(0) } }, [])

  useFrame(({ clock, camera }, dt0) => {
    const dt = Math.min(dt0, 0.05), t = clock.elapsedTime, e = (r: number) => 1 - Math.exp(-dt * r)
    s.t = t; if (!s.seen) s.seen = t
    s.pet = Math.max(0, s.pet - dt * 0.42)
    const loved = Math.min(1, s.pet * 1.6), idle = t - s.seen
    s.awake += ((near || idle < 16 || idle % 44 > 30 ? 1 : 0) - s.awake) * e(near ? 2.5 : 0.7)
    const sleepy = 1 - s.awake
    breath.value = Math.sin(t * (1.9 - sleepy * 0.7)) * (0.0026 + sleepy * 0.0014) + loved * Math.sin(t * 150) * 0.0003
    shapeTail(tailG, t, Math.max(sleepy, loved * 0.6))
    // where it looks: at the hand, at the visitor, or somewhere in the room
    if (loved > 0.25) to.copy(s.hand)
    else {
      if (t > s.change) { s.change = t + 2.5 + Math.random() * 4; if (Math.random() < (near ? 0.85 : 0.5)) s.side = 0; else { s.side = 1; s.look.set(Math.random() * 3 - 1.8, Math.random() * 0.7, 1.4) } }
      if (s.side) to.copy(s.look); else root.current!.worldToLocal(to.copy(camera.position))
    }
    to.sub(neck.current!.position)
    const yaw = THREE.MathUtils.clamp(Math.atan2(to.x, Math.max(0.12, to.z)), -0.95, 0.75) * (1 - sleepy * 0.7) * (loved > 0.25 ? 0.5 : 1), pitch = THREE.MathUtils.clamp(-Math.atan2(to.y, Math.hypot(to.x, to.z)), -0.42, 0.3) * (1 - sleepy)
    const r = e(loved > 0.25 ? 5 : 2.6)
    s.yaw += (yaw - s.yaw) * r; s.pitch += (pitch + sleepy * 0.42 - loved * 0.16 - s.pitch) * r; s.roll += (loved * Math.sin(t * 1.7) * 0.2 + sleepy * 0.1 - s.roll) * r
    neck.current!.rotation.set(s.pitch, s.yaw, s.roll, 'YXZ')
    neck.current!.position.set(-0.197 - loved * 0.004, 0.21 + breath.value * 0.8 - sleepy * 0.045 + loved * Math.sin(t * 1.7 + 1) * 0.004, 0.022 + sleepy * 0.012)
    if (t > s.blink + 0.16) s.blink = t + 1.6 + Math.random() * 4
    const open = Math.max(0.09, Math.min(1, s.awake * 1.15 - 0.1) * (1 - loved * 0.93) * (t > s.blink ? 0.08 : 1))
    eyes.current.forEach((o) => { o.scale.y += (open - o.scale.y) * e(26) })
    if (t > s.twitch + 0.3) { s.twitch = t + 1.2 + Math.random() * 5; s.beat = Math.random() < 0.5 ? 0 : 1 }
    ears.current.forEach((o, i) => { const k = i ? 1 : -1, w = t > s.twitch && s.beat === i ? Math.sin((t - s.twitch) * 42) * 0.2 : 0; o.rotation.set(-0.1 - loved * 0.35, k * (0.35 + loved * 0.3), -k * (0.3 + loved * 0.35 + w), 'YXZ') })
    purr(loved)
    const now = s.talk.find(([a, b]) => t > a && t < b), wide = now ? Math.pow(Math.sin(Math.PI * Math.pow((t - now[0]) / (now[1] - now[0]), 0.8)), 0.7) : 0
    s.open += (wide - s.open) * e(28); mouth.current!.scale.set(1 - s.open * 0.1, Math.max(0.001, s.open), 1); mouth.current!.visible = s.open > 0.03
    neck.current!.rotation.x -= s.open * 0.16 // the chin goes up when it calls
    hearts.current!.children.forEach((o, i) => {
      const u = (t * 0.42 + i / 5) % 1, m = (o as THREE.Sprite).material
      o.position.set(-0.17 + Math.sin(i * 2.4 + t) * 0.07, 0.33 + u * 0.2, 0.03); o.scale.setScalar(0.022 + u * 0.016); m.opacity = loved * Math.sin(u * Math.PI); o.visible = glasses && m.opacity > 0.01
    })
  })
  const stroke = (p: THREE.Vector3, amount: number) => {
    root.current!.worldToLocal(s.hand.copy(p)); s.hand.z += 0.1; s.seen = s.t
    s.pet = Math.min(1, s.pet + amount)
  }
  const pink = <meshStandardMaterial color="#e79a8c" roughness={0.6} />
  return (
    <group position={position} scale={[1, 1.04, 1.04]}>
      <Hotspot id="cat" hint={near ? '' : 'Pet the cat'} label={[-0.12, 0.38, 0]} act={() => { say(); s.seen = s.t; if (near) s.pet = Math.min(1, s.pet + 0.45); else fire('cat') }}>
        <group ref={root} onPointerMove={(e) => { const d = s.from.distanceTo(e.point); s.from.copy(e.point); if (d < 0.25) stroke(e.point, Math.min(0.09, d * 3)); else s.seen = s.t }}>
          <Fur geo={bodyG} comb={[1, -0.35, 0]} breath={breath} />
          <Fur geo={tailG} comb={[0, -0.2, 0]} breath={still0} />
          <group ref={neck} scale={1.22}>
            <Fur geo={headG} comb={[0, -0.1, -1]} breath={still0} />
            {[-1, 1].map((k, i) => (
              <group key={k} ref={(o) => { if (o) ears.current[i] = o }} position={[k * 0.0345, 0.041, -0.006]}>
                <Fur geo={earG} comb={[0, 1, 0]} breath={still0} />
                <mesh position={[0, 0.0165, 0.0032]} scale={[1, 1, 0.42]}><coneGeometry args={[0.0155, 0.037, 24]} />{pink}</mesh>
              </group>
            ))}
            {[-1, 1].map((k, i) => (
              <group key={k} ref={(o) => { if (o) eyes.current[i] = o }} position={[k * EYE[0], EYE[1], spots.eye - 0.0046]} rotation={[-0.04, k * 0.36, 0]}>
                <mesh scale={[1.12, 1.12, 0.62]} material={lidMat}><sphereGeometry args={[0.0132, 24, 18]} /></mesh>
                <mesh position={[0, 0, 0.0018]} scale={[1, 1, 0.58]}><sphereGeometry args={[0.0126, 28, 20]} /><meshStandardMaterial color="#c6cf4b" emissive="#7f8a1e" emissiveIntensity={0.35} roughness={0.08} /></mesh>
                <mesh position={[0, 0, 0.0052]} scale={[0.68, 1, 0.5]}><sphereGeometry args={[0.0094, 22, 16]} /><meshStandardMaterial color="#07080a" roughness={0.05} /></mesh>
                <mesh position={[0.003, 0.0042, 0.0092]}><sphereGeometry args={[0.0019, 10, 8]} /><meshBasicMaterial color="#ffffff" /></mesh>
              </group>
            ))}
            <mesh position={[0, -0.0115, spots.nose + 0.0012]} scale={[1.25, 0.82, 0.7]}><sphereGeometry args={[0.0046, 18, 14]} /><meshStandardMaterial color="#d9786c" roughness={0.35} /></mesh>
            {[-1, 1].map((k) => <mesh key={k} position={[k * 0.0052, -0.0205, spots.mouth + 0.002]} rotation={[0, k * 0.25, Math.PI]}><torusGeometry args={[0.0052, 0.0007, 6, 20, Math.PI]} /><meshStandardMaterial color="#5b2a1a" /></mesh>)}
            <group ref={mouth} position={[0, -0.0245, spots.mouth + 0.0005]}>{/* open when it meows: dark inside, a pink tongue, two small teeth */}
              <mesh position={[0, -0.0062, 0]} scale={[1, 1.05, 0.5]}><sphereGeometry args={[0.0082, 24, 18]} /><meshStandardMaterial color="#4a1418" roughness={0.6} /></mesh>
              <mesh position={[0, -0.0098, 0.0019]} scale={[1, 0.7, 0.5]}><sphereGeometry args={[0.0052, 18, 14]} />{pink}</mesh>
              {[-1, 1].map((k) => <mesh key={k} position={[k * 0.0038, -0.0012, 0.0036]} rotation={[Math.PI, 0, 0]}><coneGeometry args={[0.0009, 0.0036, 10]} /><meshStandardMaterial color="#fffaf0" roughness={0.3} /></mesh>)}
            </group>
            <lineSegments geometry={whiskers} raycast={() => {}}><lineBasicMaterial color="#fff6ea" transparent opacity={0.7} /></lineSegments>
          </group>
        </group>
      </Hotspot>
      <group ref={hearts}>{[0, 1, 2, 3, 4].map((i) => <sprite key={i} raycast={() => {}}><spriteMaterial map={heartT} transparent opacity={0} depthWrite={false} toneMapped={false} /></sprite>)}</group>
    </group>
  )
}
