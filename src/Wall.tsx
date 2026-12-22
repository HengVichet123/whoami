import { Suspense, useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox, useTexture } from '@react-three/drei'
import * as THREE from 'three'
import { Hotspot } from './Hotspot'
import Skip from './Skip'
import { flow, U } from './rgb'

/* ---------- pictures: free pictures only. Add one: put the file in public/art and a line here. ----------
   They hang as one loose group around the cat, with different sizes and frames. x, y = middle; w, h = the picture itself; rim = colour of the frame; mat = white paper around it. */
type Pic = { file: string; title: string; x: number; y: number; w: number; h: number; rim?: string; mat?: number }
const OAK = '#a87c4f', BLACK = '#1c1a18', WHITE = '#ece8e0'
const ART: Pic[] = [
  { file: 'art/cat', title: 'Ready to play', x: -0.3, y: 1.6, w: 0.99, h: 0.66, rim: OAK },
  { file: 'art/foam', title: 'Sea from above', x: 0.13, y: 2.27, w: 0.66, h: 0.444, rim: BLACK, mat: 0.03 },
  { file: 'art/zigzag', title: 'White corner', x: -0.57, y: 2.21, w: 0.33, h: 0.33, rim: BLACK, mat: 0.045 },
  { file: 'art/umbrella', title: 'Red umbrella', x: 0.53, y: 1.63, w: 0.335, h: 0.507, rim: BLACK, mat: 0.04 },
  { file: 'art/jelly', title: 'Jellyfish', x: 0.87, y: 2.2, w: 0.5, h: 0.396, rim: OAK },
  { file: 'art/yellow', title: 'Yellow wall', x: 1.0, y: 1.69, w: 0.3, h: 0.3, rim: WHITE, mat: 0.03 },
  { file: 'art/table', title: 'Blue table', x: -1.07, y: 1.96, w: 0.24, h: 0.24, rim: WHITE, mat: 0.03 },
  { file: 'art/curve', title: 'Curved roof', x: 1.47, y: 1.95, w: 0.27, h: 0.27, rim: BLACK, mat: 0.045 },
]
export const Art = () => <>{ART.map((a) => <Picture key={a.file} {...a} at={[a.x, a.y, 2.775]} turn={Math.PI} />)}</>
export const Picture = (p: Pic & { at: [number, number, number]; turn: number }) => <Skip><Suspense fallback={null}><Framed {...p} /></Suspense></Skip>
function Framed({ file, title, w, h, at, turn, rim = BLACK, mat = 0 }: Pic & { at: [number, number, number]; turn: number }) {
  const map = useTexture(`${import.meta.env.BASE_URL}${file}.jpg`, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8 })
  const W = w + mat * 2, H = h + mat * 2, e = 0.02 // e = width of the frame
  return (
    <group position={at} rotation={[0, turn, 0]}>
      <Hotspot id={`art-${file}`} hint={title} label={[0, -H / 2 - 0.08, 0.03]} act={() => {}}>
        {[[0, H / 2 + e / 2, W + e * 2, e], [0, -H / 2 - e / 2, W + e * 2, e], [-W / 2 - e / 2, 0, e, H], [W / 2 + e / 2, 0, e, H]].map(([x, y, a, b], i) => <mesh key={i} position={[x, y, 0.002]} castShadow><boxGeometry args={[a, b, 0.034]} /><meshStandardMaterial color={rim} roughness={0.55} /></mesh>)}
        <mesh position={[0, 0, 0.004]}><planeGeometry args={[W, H]} /><meshStandardMaterial color="#f3eee4" roughness={0.95} /></mesh>
        <mesh position={[0, 0, 0.0055]}><planeGeometry args={[w, h]} /><meshStandardMaterial map={map} emissiveMap={map} emissive="#ffffff" emissiveIntensity={0.22} roughness={0.7} /></mesh>
      </Hotspot>
    </group>
  )
}

/* ---------- the clock on the shelf: the visitor's own time, in the colour of the gaming lights ---------- */
export function Clock({ position }: { position: [number, number, number] }) {
  const tex = useMemo(() => { const c = document.createElement('canvas'); c.width = 768; c.height = 288; const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t }, [])
  const mat = useRef<THREE.MeshBasicMaterial>(null), white = useMemo(() => new THREE.Color('#fff4e2'), []), col = useMemo(() => new THREE.Color(), [])
  useEffect(() => {
    const g = (tex.image as HTMLCanvasElement).getContext('2d')!
    const draw = () => {
      const d = new Date(), two = (n: number) => String(n).padStart(2, '0')
      g.fillStyle = '#08090b'; g.fillRect(0, 0, 768, 288)
      g.font = '500 236px Jost, sans-serif'; g.textAlign = 'center'; g.fillStyle = '#fff'
      ;[...two(d.getHours()), ...two(d.getMinutes())].forEach((n, i) => g.fillText(n, [118, 256, 512, 650][i], 226))
      g.globalAlpha = d.getSeconds() % 2 ? 0.25 : 1; [110, 186].forEach((y) => { g.beginPath(); g.arc(384, y, 14, 0, 7); g.fill() }); g.globalAlpha = 1
      tex.needsUpdate = true
    }
    draw(); document.fonts?.ready.then(draw)
    const t = setInterval(draw, 1000)
    return () => clearInterval(t)
  }, [tex])
  useFrame(() => { flow(0.55, col); mat.current?.color.copy(white).lerp(col, Math.min(1, U.uK.value) * 0.6) })
  return (
    <group position={position}>
      <RoundedBox args={[0.42, 0.166, 0.05]} radius={0.016} position={[0, 0.083, 0]} castShadow><meshStandardMaterial color="#08090b" roughness={0.25} /></RoundedBox>
      <mesh position={[0, 0.083, 0.0256]}><planeGeometry args={[0.39, 0.146]} /><meshBasicMaterial ref={mat} map={tex} toneMapped={false} /></mesh>
    </group>
  )
}
