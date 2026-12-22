import { useContext, useEffect, useMemo, useRef, useState, type SyntheticEvent } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import * as THREE from 'three'
import { Hotspot, SpotCtx } from './Hotspot'
import { Beam, BLUE, Dim, time } from './light'

/* The whole home as a small hologram. It is not a second model: it shows the rooms themselves (same shapes, same pictures),
   made of light, so whatever changes in a room changes here too. Drag to turn it, scroll to come closer, right-drag to move it. */
type V = [number, number, number]
const AT: V = [0.68, 0.64, -2.2] // the disc on the drawers
const FLOOR: V = [0.68, 0.98, -2.12] // where the model floats
const SMALL = 1 / 11, MID: V = [-0.35, 0, 0.1] // the middle of the home
/** the rooms seen from above: x from, x to, z from, z to */
const PLAN: [number, number, number, number][] = [[-2.7, 3, -2.6, 2.8], [-7, -2.8, -2.6, 1.2], [-7, -2.8, 1.3, 2.8], [3.1, 6.3, -2.6, 2.8]]
const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** outlines of the rooms; h = also at the top of the walls */
function outlines(h: number) {
  const p: number[] = []
  for (const [a, b, c, d] of PLAN) {
    const q = [[a, c], [b, c], [b, d], [a, d]]
    q.forEach(([x, z], i) => { const [u, w] = q[(i + 1) % 4]; p.push(x, 0.01, z, u, 0.01, w); if (h) p.push(x, h, z, u, h, w, x, 0.01, z, x, h, z) })
  }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3))
}

/** the thin disc: a ring of light, and the plan of the home drawn on top */
export function HomeDisc() {
  const plan = useMemo(() => {
    const g: V[][] = PLAN.map(([a, b, c, d]) => [[(a + b) / 2, 0, (c + d) / 2], [b - a, 0, d - c]])
    return g.flatMap(([m, s]) => [[m[0], m[2] - s[2] / 2, s[0], 0], [m[0], m[2] + s[2] / 2, s[0], 0], [m[0] - s[0] / 2, m[2], 0, s[2]], [m[0] + s[0] / 2, m[2], 0, s[2]]])
  }, [])
  const k = 0.0086, light = <meshBasicMaterial color="#8edcff" toneMapped={false} />
  return (
    <Hotspot id="map">
      <group position={[AT[0], AT[1] + 0.012, AT[2]]}>
        <mesh position={[0, 0.004, 0]} castShadow receiveShadow><cylinderGeometry args={[0.082, 0.084, 0.008, 72]} /><meshStandardMaterial color="#15171b" metalness={0.5} roughness={0.3} /></mesh>
        <mesh position={[0, 0.0075, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.0815, 0.0016, 10, 96]} />{light}</mesh>
        {plan.map(([x, z, w, d], i) => <mesh key={i} position={[(x - MID[0]) * k, 0.0084, (z - MID[2]) * k]}><boxGeometry args={[w * k + 0.0012, 0.0006, d * k + 0.0012]} />{light}</mesh>)}
      </group>
    </Hotspot>
  )
}

const VERT = `varying vec2 vU; varying vec3 vN, vP, vO, vC; uniform mat3 uT;
void main() {
  vU = (uT * vec3(uv, 1.0)).xy; vC = vec3(1.0); vec4 p = vec4(position, 1.0); vec3 n = normal; vO = normal;
  #ifdef USE_COLOR
    vC *= color.rgb;
  #endif
  #ifdef USE_INSTANCING
    p = instanceMatrix * p; n = mat3(instanceMatrix) * n;
  #endif
  #ifdef USE_INSTANCING_COLOR
    vC *= instanceColor.rgb;
  #endif
  vec4 v = modelViewMatrix * p; vP = v.xyz; vN = normalMatrix * n; gl_Position = projectionMatrix * v;
}`
const FRAG = `varying vec2 vU; varying vec3 vN, vP, vO, vC; uniform sampler2D uM; uniform float uHas, uA, uTest, uFlat, uCut, time; uniform vec3 uCol, uE;
void main() {
  if (uCut > 0.5 && vO.z < -0.5) discard; // the outside of a window wall: you look through it into the room
  vec4 t = uHas > 0.5 ? texture2D(uM, vU) : vec4(1.0);
  float a = uA * t.a; if (a < uTest) discard;
  vec3 n = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0), c = t.rgb * uCol * vC;
  float lit = 0.5 + 0.5 * max(dot(n, normalize(vec3(0.35, 0.8, 0.5))), 0.0), rim = pow(1.0 - abs(dot(n, normalize(vP))), 3.0);
  c *= mix(lit, 1.0, uFlat);
  c = mix(c, vec3(0.32, 0.72, 1.0) * dot(c, vec3(0.3, 0.6, 0.1)), 0.22) + uE + vec3(0.012, 0.03, 0.05) + vec3(0.1, 0.3, 0.45) * rim * (1.0 - uFlat);
  gl_FragColor = vec4(c * (0.95 + 0.05 * sin(gl_FragCoord.y * 1.55 - time * 5.0)), a);
  #include <colorspace_fragment>
}`
const white = new THREE.Texture()
type Any = THREE.MeshPhysicalMaterial & { isShaderMaterial?: boolean; uniforms?: Record<string, THREE.IUniform>; vertexShader: string; fragmentShader: string }
/** the same surface, made of light */
function asLight(m: Any, cut: boolean): THREE.ShaderMaterial {
  if (m.isShaderMaterial) return new THREE.ShaderMaterial({ uniforms: m.uniforms, vertexShader: m.vertexShader, fragmentShader: m.fragmentShader, side: m.side, blending: m.blending, depthWrite: m.depthWrite, transparent: true, toneMapped: false }) // the gaming lights: their colours stay in step with the room
  const glass = m.transmission > 0, see = m.transparent && m.opacity < 1
  m.map?.updateMatrix()
  return new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG, side: m.side, vertexColors: m.vertexColors, transparent: true, blending: m.blending, depthWrite: m.depthWrite && !glass && !see, toneMapped: false,
    uniforms: {
      time, uM: { value: m.map ?? white }, uHas: { value: m.map ? 1 : 0 }, uT: { value: m.map?.matrix ?? new THREE.Matrix3() }, uCol: { value: m.color ?? new THREE.Color('#fff') },
      uE: { value: m.emissive && !m.emissiveMap ? m.emissive.clone().multiplyScalar(Math.min(1, m.emissiveIntensity)) : new THREE.Color(0) },
      uA: { value: glass ? 0.4 : m.opacity }, uTest: { value: m.alphaTest || 0.01 }, uFlat: { value: (m as unknown as { isMeshBasicMaterial?: boolean }).isMeshBasicMaterial ? 1 : 0 }, uCut: { value: cut ? 1 : 0 },
    },
  })
}

function copyHome(scene: THREE.Scene) {
  const out = new THREE.Group(), made = new Map<string, THREE.ShaderMaterial>(), box = new THREE.Box3()
  const mirror = new THREE.MeshBasicMaterial({ color: '#8fb4c8' }) as unknown as Any
  scene.updateMatrixWorld(true)
  const walk = (o: THREE.Object3D, inside: boolean) => {
    const zone = !!o.userData.zone
    if (!zone && !o.visible) return // zones are the rooms you are not in: hidden, but part of the home
    const mesh = o as THREE.InstancedMesh
    if ((inside || zone) && mesh.isMesh && mesh.geometry) {
      const src = ((mesh as unknown as { isReflector?: boolean }).isReflector ? mirror : mesh.material) as Any | Any[]
      const list = Array.isArray(src) ? src : [src]
      if (list.every((m) => m.visible && m.colorWrite && m.opacity > 0)) {
        if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox()
        box.copy(mesh.geometry.boundingBox!).applyMatrix4(mesh.matrixWorld)
        if (box.min.y < 2.62) { // the ceilings and what hangs on them stay away
          const cut = mesh.geometry.type === 'BoxGeometry' && box.max.z - box.min.z < 0.11 && [-2.6, -2.65].some((z) => Math.abs((box.min.z + box.max.z) / 2 - z) < 0.01)
          const mats = list.map((m) => { const k = m.uuid + cut; if (!made.has(k)) made.set(k, asLight(m, cut)); return made.get(k)! }), mat = Array.isArray(src) ? mats : mats[0]
          let c: THREE.Mesh
          if (mesh.isInstancedMesh) { const n = new THREE.InstancedMesh(mesh.geometry, mat, mesh.count); n.instanceMatrix = mesh.instanceMatrix; n.instanceColor = mesh.instanceColor; c = n } else c = new THREE.Mesh(mesh.geometry, mat)
          c.matrixAutoUpdate = false; c.matrix.copy(mesh.matrixWorld); c.frustumCulled = false; c.raycast = () => {}
          c.renderOrder = mats[0].depthWrite ? 910 : 911
          out.add(c)
        }
      }
    }
    o.children.forEach((q) => walk(q, inside || zone))
  }
  walk(scene, false)
  return { out, free: () => made.forEach((m) => m.dispose()) }
}

const stop = (e: SyntheticEvent) => e.stopPropagation()
export default function HomeMap({ onClose }: { onClose: () => void }) {
  const { scene, gl } = useThree(), g = useRef<THREE.Group>(null), all = useRef<THREE.Group>(null)
  const [home, setHome] = useState<THREE.Group | null>(null), [held, setHeld] = useState(false)
  const lines = useMemo(() => outlines(2.9), [])
  const u = useMemo(() => ({ dim: { value: 0 }, beam: { value: 0 }, apex: new THREE.Vector3(AT[0] - FLOOR[0], AT[1] + 0.02 - FLOOR[1], AT[2] - FLOOR[2]) }), [])
  // yaw, tilt, size, sideways, up: where the hand wants it, and where it is
  const { narrow, touch } = useContext(SpotCtx), size = narrow ? 0.72 : 1
  const want = useRef([-0.45, 0.42, size, 0, 0]), is = useRef([-1.6, 0.42, size, 0, 0]), touched = useRef(false), t0 = useRef<number | null>(null)

  useEffect(() => { const c = copyHome(scene); setHome(c.out); return c.free }, [scene])
  useEffect(() => { all.current?.traverse((o) => { if (o.renderOrder === 0 && !(o as THREE.Group).isGroup) o.renderOrder = 909 }) }, [])
  useEffect(() => {
    const el = gl.domElement; let from: [number, number, boolean] | null = null
    const lim = THREE.MathUtils.clamp
    const fingers = new Map<number, [number, number]>() // two fingers: apart = closer, together with the hand = move
    const pair = () => { const [a, b] = [...fingers.values()]; return [Math.hypot(a[0] - b[0], a[1] - b[1]), (a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }
    const down = (e: PointerEvent) => { if (e.target === el) { if (e.pointerType === 'touch') fingers.set(e.pointerId, [e.clientX, e.clientY]); from = [e.clientX, e.clientY, e.button === 2 || e.shiftKey]; setHeld(true) } }
    const move = (e: PointerEvent) => {
      if (!from) return
      if (fingers.size === 2 && fingers.has(e.pointerId)) {
        const [d0, x0, y0] = pair(); fingers.set(e.pointerId, [e.clientX, e.clientY]); const [d1, x1, y1] = pair(), w = want.current; touched.current = true
        w[2] = lim(w[2] * (d1 / Math.max(1, d0)), 0.5, 3.2); w[3] = lim(w[3] + (x1 - x0) * 0.0022, -0.7, 0.7); w[4] = lim(w[4] - (y1 - y0) * 0.0022, -0.4, 0.5); return
      }
      const dx = e.clientX - from[0], dy = e.clientY - from[1], w = want.current; from[0] = e.clientX; from[1] = e.clientY; touched.current = true
      if (from[2]) { w[3] = lim(w[3] + dx * 0.0016, -0.7, 0.7); w[4] = lim(w[4] - dy * 0.0016, -0.4, 0.5) } else { w[0] += dx * 0.007; w[1] = lim(w[1] + dy * 0.006, -0.3, 1.15) }
    }
    const up = (e: PointerEvent) => { fingers.delete(e.pointerId); from = null; const rest = [...fingers.values()][0]; if (rest) from = [rest[0], rest[1], false]; else setHeld(false) }
    const wheel = (e: WheelEvent) => { if (e.target !== el) return; e.preventDefault(); touched.current = true; want.current[2] = lim(want.current[2] * Math.exp(-e.deltaY * 0.0012), 0.6, 3.2) }
    const menu = (e: Event) => e.preventDefault()
    el.addEventListener('pointerdown', down); window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up)
    window.addEventListener('wheel', wheel, { passive: false }); el.addEventListener('contextmenu', menu)
    return () => { el.removeEventListener('pointerdown', down); window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); window.removeEventListener('wheel', wheel); el.removeEventListener('contextmenu', menu) }
  }, [gl])
  useEffect(() => { document.body.style.cursor = held ? 'grabbing' : 'grab'; return () => { document.body.style.cursor = '' } }, [held])

  useFrame(({ clock }, dt) => {
    if (!home) return
    if (t0.current === null) t0.current = clock.elapsedTime
    const t = still ? 9 : clock.elapsedTime - t0.current, ease = (k: number) => 1 - Math.pow(1 - THREE.MathUtils.clamp(k, 0, 1), 3)
    u.dim.value = ease(t / 0.5) * 1.25; u.beam.value = ease((t - 0.1) / 0.4) * 1.001
    if (!touched.current && !still) want.current[0] += dt * 0.09 // turns slowly until you take it
    const v = is.current = is.current.map((a, i) => a + (want.current[i] - a) * (1 - Math.exp(-dt * (touched.current ? 14 : 3))))
    g.current!.rotation.set(v[1], v[0], 0, 'XYZ'); g.current!.position.set(v[3], v[4], 0)
    g.current!.scale.setScalar(Math.max(0.001, SMALL * v[2] * ease((t - 0.35) / 0.6)))
  })
  return (
    <group>
      <Dim grow={u.dim} />
      <group ref={all} position={FLOOR}>
        <Beam apex={u.apex} y={-0.04} r={0.34} grow={u.beam} />
        {/* the light is in front of everything real: forget how far away the room is */}
        <mesh renderOrder={908} frustumCulled={false} raycast={() => null} onBeforeRender={(r) => { r.state.buffers.depth.setMask(true); r.clearDepth() }}><planeGeometry args={[0.001, 0.001]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>
        <group ref={g} scale={0.001}>
          <group position={[-MID[0], -1, -MID[2]]}>
            {home && <primitive object={home} />}
            <lineSegments geometry={lines} renderOrder={912} raycast={() => null}><lineBasicMaterial color={BLUE} transparent opacity={0.55} depthWrite={false} toneMapped={false} /></lineSegments>
          </group>
          {/* what the hand takes hold of: a click on the model does not close it */}
          <mesh onClick={(e) => e.stopPropagation()} onPointerMove={(e) => e.stopPropagation()} onPointerOver={(e) => e.stopPropagation()}><boxGeometry args={[13.6, 3, 5.8]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} /></mesh>
        </group>
      </group>
      <Html position={[FLOOR[0], 0.45, -1.75]} center zIndexRange={[30, 20]}>
        <div className="map-note" role="dialog" aria-label="The whole home in 3D" onPointerDown={stop} onPointerUp={stop} onClick={stop}>
          <span>{touch ? 'Drag to turn · Two fingers to zoom and move' : 'Drag to turn · Scroll to come closer · Right-drag to move'}</span>
          <button type="button" onClick={onClose} aria-label="Close">✕</button>
        </div>
      </Html>
    </group>
  )
}
