import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import * as THREE from 'three'
import { Hotspot, Reach } from './Hotspot'
import { TOUCH } from './touch'
import { Panel3, useLight } from './Screens'
import { flow, rgb, SETS, STEPS, U, useRGB } from './rgb'
import { music } from './music'

const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
const HEAD = /* glsl */ `
uniform vec3 uC[4]; uniform float uT, uK, uP, uW; uniform vec2 uS, uB; varying vec2 vUv;
vec3 flow(float p){ float x=fract(p+uT)*4.; int i=int(floor(x)); float f=smoothstep(0.,1.,fract(x));
  vec3 a=i==0?uC[0]:i==1?uC[1]:i==2?uC[2]:uC[3]; vec3 b=i==0?uC[1]:i==1?uC[2]:i==2?uC[3]:uC[0]; return mix(a,b,f); }
float box(vec2 p, vec2 b){ vec2 q=abs(p)-b; return length(max(q,0.))+min(max(q.x,q.y),0.); }`
/* p = position in metres from the middle; uS = size of the plane, uB = half size of the thing the light sits behind, uP = place in the loop */
const KINDS = {
  // a lit tube or strip: strong in the middle, nearly white where it is hottest
  tube: 'vec3 c=flow(uP+vUv.x*uB.x); col=mix(c,vec3(1.),.22)*1.15; a=1.;',
  // light spilling on the wall from behind something
  halo: 'float d=max(box(p,uB),0.); float e=smoothstep(.5,.36,abs(vUv.x-.5))*smoothstep(.5,.36,abs(vUv.y-.5)); col=flow(uP+atan(p.y,p.x)/6.2832); a=(exp(-d*9.)*.5+exp(-d*3.2)*.13)*e;',
  // light falling away from one edge (v = 1 is the edge)
  wash: 'col=flow(uP+vUv.x*uB.x); float d=(1.-vUv.y)*uS.y; a=(exp(-d*9.)*.42+exp(-d*3.4)*.13)*vUv.y*vUv.y*mix(1.,smoothstep(.5,.3,abs(vUv.x-.5)),uB.y);',
  pool: 'float d=length(p/uS)*2.; col=flow(uP+vUv.x*.5); a=pow(max(1.-d,0.),1.7)*.35;',
  rim: 'float d=abs(box(p,uS*.5-.012)); col=flow(uP+atan(p.y,p.x)/6.2832)*1.2; a=smoothstep(.004,.001,d)+exp(-d*90.)*.35;',
  // keys lit from below: bright gaps and a small letter
  keys: 'vec2 g=vUv*vec2(15.,5.); vec2 q=abs(fract(g)-.5); float gap=smoothstep(.36,.5,max(q.x,q.y)); float ch=smoothstep(.17,.1,length((fract(g)-.5)*vec2(1.,.8))); col=flow(uP+vUv.x*.7+vUv.y*.25); a=gap*.95+ch*.7;',
  // light filling a round opening (fans, the inside of the PC)
  disc: 'float d=length(p/uS)*2.; col=flow(uP+atan(p.y,p.x)/6.2832); a=smoothstep(1.,.55,d)*uB.x;',
  hex: 'float d=length(p)/uS.x; col=flow(uP)*mix(1.1-d*1.1,1.5-d*.2,uW); a=1.;',
}
export function Lit({ kind, size = [1, 1], b = [1, 0], p = 0, own }: { own?: boolean; kind: keyof typeof KINDS; size?: [number, number]; b?: [number, number]; p?: number }) {
  const solid = kind === 'tube' || kind === 'hex'
  const args = useMemo(() => [{
    uniforms: { ...U, ...(own ? { uK: { value: 0.9 }, uW: { value: 0 } } : {}), uP: { value: p }, uS: { value: new THREE.Vector2(...size) }, uB: { value: new THREE.Vector2(...b) } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `${HEAD} void main(){ vec2 p=(vUv-.5)*uS; vec3 col; float a; float K=uK*${kind === 'hex' ? '1.' : '(1.-.86*uW)'}; ${KINDS[kind]}
      gl_FragColor=${solid ? 'vec4(mix(vec3(.012,.013,.017),col,min(K*1.4,1.)),1.)' : 'vec4(col*a*K,1.)'}; #include <colorspace_fragment>
    }`.replace('#include', '\n#include'),
    ...(solid ? {} : { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), toneMapped: false,
  }] as [THREE.ShaderMaterialParameters], []) // eslint-disable-line react-hooks/exhaustive-deps
  return <shaderMaterial args={args} />
}
type V = [number, number, number]
const none = () => null
export const Plane = ({ at, turn, size, ...m }: { at: V; turn?: V; size: [number, number]; kind: keyof typeof KINDS; b?: [number, number]; p?: number; own?: boolean }) =>
  <mesh position={at} rotation={turn} raycast={none} renderOrder={2}><planeGeometry args={size} /><Lit size={size} {...m} /></mesh>
export const Tube = ({ at, turn, size, p = 0, run = 0.5 }: { at: V; turn?: V; size: V; p?: number; run?: number }) =>
  <mesh position={at} rotation={turn} raycast={none}><boxGeometry args={size} /><Lit kind="tube" p={p} b={[run, 0]} /></mesh>
/** the ring of a fan in the PC */
export const FanRing = ({ p }: { p: number }) => <mesh><torusGeometry args={[0.055, 0.0055, 10, 40]} /><Lit kind="tube" p={p} b={[1, 0]} /></mesh>

/* moves the colours; the real lamps follow. One place, once per frame. */
export function Engine({ day, away, asleep, soft }: { day: number; away: boolean; asleep: boolean; soft: boolean }) {
  const { i, steps } = useRGB(), step = STEPS[steps[i] ?? 2]
  const on = i >= 0 || soft, white = !!SETS[i]?.white
  const level = white && step > 1 ? 1 + (step - 1) * 0.3 : step // white is strong already: too much and the hexagons vanish in the wall
  const want = useMemo(() => (SETS[i] ?? SETS[0]).colors.map((c) => new THREE.Color(c)), [i]) // off: the control keeps its own colours
  useEffect(() => () => { U.uK.value = 0 }, [])
  const lamps = useRef<THREE.Group>(null), beat = useRef(0)
  useFrame(({ clock }, dt) => {
    const e = 1 - Math.exp(-dt * 3)
    U.uC.value.forEach((c, k) => c.lerp(want[k], e))
    U.uT.value = still ? 0 : (clock.elapsedTime * 0.035) % 1
    beat.current += ((music.get().playing && !still ? 1 : 0) - beat.current) * e
    const pulse = 1 - beat.current * 0.16 * (0.5 - 0.5 * Math.cos(clock.elapsedTime * 3.6)) // breathes slowly with the music on
    U.uK.value += ((on && !asleep ? (1 - day * (soft ? 0.25 : 0.68)) * pulse * level : 0) - U.uK.value) * (1 - Math.exp(-dt * 7))
    U.uW.value += ((white ? 1 : 0) - U.uW.value) * e
    lamps.current!.children.forEach((o) => { const l = o as THREE.PointLight; flow(l.userData.p, l.color); l.intensity = away ? 0 : l.userData.own ? l.userData.k * (1 - 0.8 * day) : l.userData.k * U.uK.value * (1 + U.uW.value * l.userData.w) })
  })
  return (
    <group ref={lamps}>
      <pointLight position={[1.24, 1.67, -2.21]} userData={{ p: 0.6, k: 0.03, w: 0 }} distance={0.7} decay={1.6} />{/* in the glass box, on the console */}
      <pointLight position={[-1.05, 1.5, -1.35]} userData={{ p: 0.1, k: 0.9, w: 0.1 }} distance={4.5} decay={1.6} />
      <pointLight position={[1.2, 1.5, -1.35]} userData={{ p: 0.6, k: 0.9, w: 0.1 }} distance={4.5} decay={1.6} />
      <pointLight position={[0, 0.42, -1.55]} userData={{ p: 0.35, k: 1.1, w: -0.5 }} distance={3} decay={1.7} />
      <pointLight position={[0, 2.5, 0.7]} userData={{ p: 0.8, k: 1.9, w: 0.9 }} distance={7} decay={1.3} />
      <pointLight position={[0, 0.98, -1.8]} userData={{ p: 0, k: 1.15, own: true }} distance={4} decay={1.3} />{/* the control itself: a little colour even with everything off */}
    </group>
  )
}

/* Built in the desk's own frame: the wall behind the desk is at z = -2.5. */
const HEXES: [number, number][] = [[0, 0], [1, 0], [0, 1], [-1, 1], [1, -1], [-1, 2], [0, -1], [1, -2], [0, 2]]
const R = 0.135
export function DeskLights() {
  return (
    <>
      {/* behind the TV, behind the monitors */}
      <Plane kind="halo" at={[0, 2.06, -2.49]} size={[3.4, 2.4]} b={[0.79, 0.45]} />
      <Plane kind="wash" at={[0, 1.21, -2.485]} turn={[0, 0, Math.PI]} size={[4, 0.94]} b={[0.6, 1]} p={0.3} />
      <Tube at={[0, 0.768, -2.44]} size={[2.78, 0.01, 0.014]} p={0.3} />
      {/* hexagon panels on the wall */}
      <group position={[-1.24, 2.03, -2.485]} scale={0.88}>
        <Plane kind="halo" at={[0, 0.05, 0.004]} size={[1.5, 1.9]} b={[0.2, 0.42]} p={0.2} />
        {HEXES.map(([q, r], i) => (
          <mesh key={i} position={[R * 1.5 * q * 0.98, R * Math.sqrt(3) * (r + q / 2), 0.014]} rotation={[0, 0, Math.PI / 6 * 0]} raycast={none}>
            <circleGeometry args={[R * 0.95, 6]} /><Lit kind="hex" size={[R * 2, R * 2]} p={0.13 * i} />
          </mesh>
        ))}
      </group>
      {/* the pool of light on the floor; the strips on the desk itself are in Desk.tsx */}
      <Plane kind="pool" at={[0, 0.012, -1.45]} turn={[-Math.PI / 2, 0, 0]} size={[4, 2.4]} p={0.1} />
      {/* keyboard, mouse mat, mouse */}
      <Plane kind="keys" at={[-0.03, 0.7875, -1.66]} turn={[-Math.PI / 2, 0, 0]} size={[0.3675, 0.1225]} />
      <Plane kind="rim" at={[0.04, 0.7655, -1.66]} turn={[-Math.PI / 2, 0, 0]} size={[0.88, 0.32]} />
      <Tube at={[0.29, 0.7985, -1.655]} size={[0.006, 0.002, 0.06]} p={0.5} run={0} />
      <Puck />
    </>
  )
}

/* the control: a glowing circle in the middle of the desk. A click goes to the next light, then off; with the glasses on
   you can pick. It never goes dark, so there is always some colour in the room. */
function Puck() {
  const { i, night, steps } = useRGB(), step = steps[i], light = useLight('rgb', false)
  return (
    <group position={[0, 0.76, -1.94]}>
      <Hotspot id="rgb" hint="" act={rgb.next}>
        {TOUCH && <Reach size={[0.24, 0.09, 0.2]} />}
        <mesh position={[0, 0.014, 0]} castShadow><cylinderGeometry args={[0.068, 0.074, 0.028, 56]} /><meshStandardMaterial color="#121317" roughness={0.3} metalness={0.5} /></mesh>
        <mesh position={[0, 0.0285, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[0.034, 40]} /><Lit own kind="tube" b={[0.4, 0]} p={0.3} /></mesh>
        <mesh position={[0, 0.03, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.057, 0.005, 10, 64]} /><Lit own kind="tube" b={[1, 0]} /></mesh>
      </Hotspot>
      <Plane own kind="pool" at={[0, 0.0025, 0]} turn={[-Math.PI / 2, 0, 0]} size={[0.8, 0.42]} />
      {light.show && (
        <Panel3 at={[0, 0.68, 0.02]} near={[0, 0.5, 0.02]} m={0.5} px={200} light={light.panel}>
            {SETS.map((s, k) => <button key={s.name} type="button" aria-pressed={k === i} onClick={() => rgb.pick(k)}><span className="dots" style={{ background: `linear-gradient(90deg, ${s.colors.join(', ')})` }} />{s.name}</button>)}
            {i >= 0 && (
              <div className="two">
                <button type="button" disabled={step === 0} onClick={() => rgb.dim(-1)} aria-label="Dimmer">−</button>
                <span className="steps" role="img" aria-label={`Brightness ${step + 1} of ${STEPS.length}`}>{STEPS.map((v, k) => <i key={v} className={k <= step ? 'on' : ''} />)}</span>
                <button type="button" disabled={step === STEPS.length - 1} onClick={() => rgb.dim(1)} aria-label="Brighter">+</button>
              </div>
            )}
            <button type="button" aria-pressed={i < 0} onClick={() => rgb.pick(-1)}>All off</button>
            <button type="button" aria-pressed={night} onClick={rgb.night}>{night ? 'Back to real time' : 'Make it night'}</button>
        </Panel3>
      )}
    </group>
  )
}

/* light strips around the ceiling, with the light running down the walls: the same in every room. x, z = the walls of the room; the window wall (low z) gets a short light unless it is closed */
export function CeilingLights({ x, z, closed }: { x: [number, number]; z: [number, number]; closed?: boolean }) {
  const cx = (x[0] + x[1]) / 2, cz = (z[0] + z[1]) / 2, w = x[1] - x[0], d = z[1] - z[0]
  const walls: [V, V, number, number][] = [ // middle of the strip, turn, length, start in the loop
    [[x[1] - 0.015, 2.88, cz], [0, -Math.PI / 2, 0], d, 0], [[cx, 2.88, z[1] - 0.015], [0, Math.PI, 0], w, 0.25], [[x[0] + 0.015, 2.88, cz], [0, Math.PI / 2, 0], d, 0.5], [[cx, 2.88, z[0] + 0.015], [0, 0, 0], w, 0.75],
  ]
  return <>{walls.map(([at, turn, len, p], i) => {
    const h = i === 3 && !closed ? 0.33 : 1.1
    return <group key={i} position={at} rotation={turn}><Tube at={[0, 0, 0.015]} size={[len, 0.018, 0.014]} p={p} run={0.25} /><Plane kind="wash" at={[0, -h / 2, 0.004]} size={[len, h]} b={[0.25, 0]} p={p} /></group>
  })}</>
}
