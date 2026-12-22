import { useMemo } from 'react'
import * as THREE from 'three'

/* A mug shaped like an orange cat: ears on the rim, paws at the bottom, the tail is the handle. It faces +z, y = 0 is the table. */
const R = 0.044, H = 0.088
export default function CatMug(props: { position: [number, number, number]; rotation?: [number, number, number] }) {
  const { face, foot, tail, tip } = useMemo(() => {
    const c = document.createElement('canvas'); c.width = 2048; c.height = 640 // once around the mug; the middle is the front
    const g = c.getContext('2d')!; g.fillStyle = '#ee9340'; g.fillRect(0, 0, 2048, 640)
    g.translate(1024, 300); g.lineCap = 'round'
    const oval = (x: number, y: number, a: number, b: number, f: string) => { g.fillStyle = f; g.beginPath(); g.ellipse(x, y, a, b, 0, 0, 7); g.fill() }
    const line = (w: number, s: string, ...p: number[]) => { g.lineWidth = w; g.strokeStyle = s; g.beginPath(); g.moveTo(p[0], p[1]); g.quadraticCurveTo(p[2], p[3], p[4], p[5]); g.stroke() }
    for (const x of [-62, 0, 62]) line(26, '#c4611f', x, -300, x * 0.9, -240, x * 0.8, x ? -190 : -165)
    for (const k of [-1, 1]) for (let i = 0; i < 3; i++) line(24, '#c4611f', k * 420, -70 + i * 95, k * 370, -60 + i * 95, k * (320 + i * 6), -40 + i * 92)
    for (let i = 0; i < 4; i++) for (const k of [-1, 1]) line(30, '#c4611f', k * (560 + i * 125), -300, k * (545 + i * 125), -120, k * (565 + i * 125), 60)
    oval(-62, 92, 100, 78, '#fff3e2'); oval(62, 92, 100, 78, '#fff3e2'); oval(0, 260, 190, 110, '#fff3e2')
    for (const k of [-1, 1]) { oval(k * 150, -28, 47, 56, '#2a1610'); oval(k * 150 + 15, -50, 17, 19, '#ffffff'); oval(k * 150 - 15, -6, 8, 9, '#ffffff'); oval(k * 232, 62, 38, 22, '#f5a58c') }
    oval(0, 44, 25, 17, '#d9685c'); line(9, '#5b2a1a', 0, 58, -8, 100, -52, 88); line(9, '#5b2a1a', 0, 58, 8, 100, 52, 88)
    for (const k of [-1, 1]) for (let i = 0; i < 3; i++) line(6, '#7a4326', k * 150, 78 + i * 24, k * 220, 70 + i * 32, k * 292, 66 + i * 42)
    const face = new THREE.CanvasTexture(c); face.colorSpace = THREE.SRGBColorSpace; face.anisotropy = 8; face.wrapS = THREE.RepeatWrapping; face.offset.x = 0.5
    const v = (x: number, y: number) => new THREE.Vector3(x, y, 0)
    const curve = new THREE.CatmullRomCurve3([v(R - 0.006, 0.02), v(0.06, 0.017), v(0.079, 0.032), v(0.08, 0.056), v(0.068, 0.072), v(0.0625, 0.086), v(0.071, 0.098)])
    const end = curve.getPoint(1), near = new THREE.CatmullRomCurve3([curve.getPoint(0.84), curve.getPoint(0.92), end])
    return { face, tail: new THREE.TubeGeometry(curve, 60, 0.0064, 16), tip: { geo: new THREE.TubeGeometry(near, 16, 0.0067, 16), end },
      foot: new THREE.LatheGeometry([[0, 0], [0.032, 0], [0.037, 0.002], [0.0402, 0.007], [0.0412, 0.012]].map(([x, y]) => new THREE.Vector2(x, y)), 48) }
  }, [])
  const glaze = (color: string) => <meshStandardMaterial color={color} roughness={0.22} />
  return (
    <group {...props}>
      <mesh geometry={foot} castShadow>{glaze('#ee9340')}</mesh>
      <mesh position={[0, 0.012 + (H - 0.012) / 2, 0]} castShadow receiveShadow><cylinderGeometry args={[R, 0.0412, H - 0.012, 64, 1, true]} /><meshStandardMaterial map={face} roughness={0.22} /></mesh>
      <mesh position={[0, H / 2 + 0.006, 0]}><cylinderGeometry args={[R - 0.0035, 0.037, H - 0.012, 48, 1, true]} /><meshStandardMaterial color="#fff3e2" roughness={0.3} side={THREE.BackSide} /></mesh>
      <mesh position={[0, H, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[R - 0.0018, 0.002, 12, 64]} />{glaze('#fff3e2')}</mesh>
      <mesh position={[0, H - 0.014, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[R - 0.003, 48]} /><meshStandardMaterial color="#3b1f10" roughness={0.12} /></mesh>
      {[-1, 1].map((k) => (
        <group key={k} rotation={[0, k * 0.62, 0]}>
          <group position={[0, H + 0.009, R - 0.004]} rotation={[-0.06, 0, -k * 0.16]}>
            <mesh scale={[1, 1, 0.42]} castShadow><coneGeometry args={[0.0165, 0.032, 32]} />{glaze('#ee9340')}</mesh>
            <mesh position={[0, -0.002, 0.0034]} scale={[1, 1, 0.36]}><coneGeometry args={[0.0105, 0.022, 28]} />{glaze('#f3b09c')}</mesh>
          </group>
        </group>
      ))}
      {[-1, 1].map((k) => <mesh key={k} position={[k * 0.0165, 0.0085, R - 0.004]} scale={[1, 0.8, 1]} castShadow><sphereGeometry args={[0.0105, 24, 18]} />{glaze('#fff3e2')}</mesh>)}
      <mesh geometry={tail} castShadow>{glaze('#ee9340')}</mesh>
      <mesh geometry={tip.geo}>{glaze('#fff3e2')}</mesh>
      <mesh position={tip.end}><sphereGeometry args={[0.0067, 18, 14]} />{glaze('#fff3e2')}</mesh>
    </group>
  )
}
