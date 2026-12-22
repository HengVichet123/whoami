import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { RoundedBox } from '@react-three/drei'
import { Plane, Tube } from './GameLights'

/* The game rack: two rows of cases, most with their spine to the room and one of each row with its cover. The games are made up; Rooftop Cat is the one on the TV.
   All cases are one mesh with one drawn picture. Stands on y = 0, front +z. */
const W = 0.38, D = 0.18, ROW = 0.218, T = 0.012 // the rack: width, depth, height of a row, thickness of its boards
const CW = 0.135, CH = 0.188, CT = 0.0142 // a case
const GAMES: [string, string, string][] = [ // title, colour of the case, colour of the letters
  ['Night Tram', '#1c2b52', '#ffd166'], ['Tiny Harbor', '#e8e2d4', '#1f5c7a'], ['Moss & Gears', '#3f5d3a', '#e9e3c9'], ['Paper Comet', '#f25f4c', '#fff4e6'], ['Lantern Loop', '#22202b', '#ff9f45'],
  ['Soup Kingdom', '#f4b942', '#5a2a18'], ['Drift Garden', '#7fb7a3', '#17352c'], ['Polar Post', '#dfeaf2', '#2d4a73'], ['Echo Elevator', '#5a3d8a', '#f5d7ff'], ['Marble Courier', '#c9ccd2', '#26292f'], ['Quiet Volcano', '#7a2230', '#ffc7a1'],
  ['Rooftop Cat', '#2a1b52', '#ffd9a0'], ['Pixel Bakery', '#f3c6cf', '#7b2f45'], ['Tea Racer', '#10645c', '#f6efd9'], ['Orbit Farm', '#14181f', '#8fe3ff'], ['Glass Canyon', '#e07a3f', '#2a1610'], ['Neon Ferry', '#1a1030', '#ff6ad5'],
  ['Map of Snails', '#d9cfa8', '#4a4322'], ['Bubble Court', '#3a86c8', '#ffffff'], ['Sleepy Robots', '#8d99a6', '#101820'], ['Seven Kites', '#f7f3ea', '#d1402f'], ['Low Tide Club', '#2f7f93', '#ffe9b8'],
]
const SP = 64, SH = 852, CX = 1430, CPW = 540, CPH = 752 // the picture: a spine, a cover
const PIC = [2560, 1024]

function draw(c: CanvasRenderingContext2D) {
  const font = (px: number, w = 600) => `${w} ${px}px Jost, sans-serif`
  c.fillStyle = '#15171b'; c.fillRect(0, 0, PIC[0], PIC[1])
  GAMES.forEach(([name, back, ink], i) => {
    const x = i * SP
    c.fillStyle = back; c.fillRect(x, 0, SP, PIC[1])
    c.fillStyle = ink; c.fillRect(x, 0, SP, 74)
    c.fillStyle = back // a small mark of its own at the top
    c.beginPath()
    if (i % 4 === 0) c.arc(x + 32, 37, 17, 0, 7)
    else if (i % 4 === 1) { c.moveTo(x + 32, 18); c.lineTo(x + 50, 54); c.lineTo(x + 14, 54) }
    else if (i % 4 === 2) c.rect(x + 17, 22, 30, 30)
    else { c.arc(x + 32, 37, 18, 0.5, 5.2); c.arc(x + 42, 32, 14, 5, 0.9, true) }
    c.fill()
    c.save(); c.translate(x + 33, 104); c.rotate(Math.PI / 2); c.fillStyle = ink; c.font = font(41, i % 3 ? 600 : 700); c.textBaseline = 'middle'; c.fillText(name, 0, 0); c.restore()
  })
  // cover 1: Rooftop Cat
  const box = (n: number, f: () => void) => { c.save(); c.translate(CX + n * (CPW + 20), 0); c.beginPath(); c.rect(0, 0, CPW, CPH); c.clip(); f(); c.restore() }
  box(0, () => {
    const g = c.createLinearGradient(0, 0, 0, CPH); g.addColorStop(0, '#1d1446'); g.addColorStop(0.6, '#7a3a8c'); g.addColorStop(1, '#f08a5d'); c.fillStyle = g; c.fillRect(0, 0, CPW, CPH)
    c.fillStyle = '#ffe9bd'; c.beginPath(); c.arc(350, 330, 128, 0, 7); c.fill()
    c.fillStyle = '#3b2163'; [[0, 470, 90], [80, 420, 80], [170, 500, 110], [300, 450, 70], [390, 490, 90], [470, 410, 80]].forEach(([x, y, w]) => c.fillRect(x, y, w, 400))
    c.fillStyle = '#170f33'; c.fillRect(0, 610, CPW, 150); c.fillStyle = '#ffd36b'; for (let i = 0; i < 6; i++) c.fillRect(40 + i * 86, 662, 26, 32)
    c.fillStyle = '#f0862e'; c.strokeStyle = '#f0862e'; c.lineCap = 'round' // the cat sits on the edge and looks at the moon
    c.beginPath(); c.ellipse(230, 545, 52, 70, 0, 0, 7); c.fill(); c.beginPath(); c.arc(246, 455, 42, 0, 7); c.fill()
    c.beginPath(); c.moveTo(210, 440); c.lineTo(212, 388); c.lineTo(244, 418); c.moveTo(250, 416); c.lineTo(282, 390); c.lineTo(284, 442); c.fill()
    c.lineWidth = 20; c.beginPath(); c.moveTo(190, 598); c.bezierCurveTo(110, 610, 100, 520, 140, 500); c.stroke()
    c.strokeStyle = '#b9561a'; c.lineWidth = 8; [515, 540, 565].forEach((y) => { c.beginPath(); c.moveTo(184, y); c.lineTo(216, y + 5); c.stroke() })
    c.fillStyle = '#fff'; c.font = font(88, 700); c.fillText('Rooftop', 34, 108); c.fillText('Cat', 34, 190)
  })
  // cover 2: Tiny Harbor
  box(1, () => {
    c.fillStyle = '#f3e6c8'; c.fillRect(0, 0, CPW, CPH); c.fillStyle = '#f2a65a'; c.beginPath(); c.arc(270, 420, 150, 0, 7); c.fill()
    c.fillStyle = '#1f5c7a'; c.fillRect(0, 480, CPW, 300); c.fillStyle = '#2f7f9c'; for (let r = 0; r < 4; r++) for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(i * 108 + (r % 2) * 54, 560 + r * 58, 46, Math.PI, 0); c.fill() }
    c.fillStyle = '#d1402f'; c.beginPath(); c.moveTo(130, 470); c.lineTo(420, 470); c.lineTo(370, 545); c.lineTo(180, 545); c.fill()
    c.fillStyle = '#fbf7ee'; c.fillRect(205, 400, 110, 70); c.fillStyle = '#1f5c7a'; c.fillRect(222, 418, 28, 26); c.fillRect(268, 418, 28, 26); c.fillStyle = '#26292f'; c.fillRect(328, 372, 26, 98)
    c.fillStyle = '#1f5c7a'; c.font = font(92, 700); c.fillText('Tiny', 34, 112); c.fillText('Harbor', 34, 200)
  })
}
/** a box whose front shows part of the picture and whose other sides have the plain colour of the case */
function book(size: [number, number, number], at: [number, number, number], front: [number, number, number, number], plain: [number, number]) {
  const g = new THREE.BoxGeometry(...size), uv = g.attributes.uv, u = (x: number) => x / PIC[0], v = (y: number) => 1 - y / PIC[1]
  for (let i = 0; i < uv.count; i++) {
    const f = Math.floor(i / 4) === 4
    uv.setXY(i, f ? u(front[0] + uv.getX(i) * front[2]) : u(plain[0]), f ? v(front[1] + (1 - uv.getY(i)) * front[3]) : v(plain[1]))
  }
  return g.translate(size[0] / 2, size[1] / 2, 0).translate(...at)
}
export default function Games(props: { position: [number, number, number] }) {
  const map = useMemo(() => { const c = document.createElement('canvas'); [c.width, c.height] = PIC; draw(c.getContext('2d')!); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t }, [])
  useEffect(() => { let on = true; Promise.all([document.fonts.load('600 40px Jost'), document.fonts.load('700 40px Jost')]).then(() => { if (on) { draw((map.image as HTMLCanvasElement).getContext('2d')!); map.needsUpdate = true } }); return () => { on = false } }, [map])
  const geo = useMemo(() => {
    const out: THREE.BufferGeometry[] = [], L = -W / 2 + T + 0.004, z = D / 2 - CW / 2 - 0.012
    GAMES.forEach((_, i) => {
      const row = i < 11 ? 0 : 1, k = i % 11, y = T + row * (ROW + T) // lower row: spines left, cover right; upper row: the other way round
      const x = row ? W / 2 - T - 0.004 - (11 - k) * (CT + 0.0006) : L + k * (CT + 0.0006), deep = ((i * 7) % 5) * 0.0012
      out.push(book([CT, CH, CW], [x, y, z - deep], [i * SP + 1, 0, SP - 2, SH], [i * SP + 32, 1010]))
    })
    const cover = (n: number, i: number, x: number, y: number) => out.push(book([CW, CH, CT], [x, y, D / 2 - 0.045], [CX + n * (CPW + 20), 0, CPW, CPH], [i * SP + 32, 1010]))
    cover(1, 1, W / 2 - T - 0.02 - CW, T); cover(0, 11, L + 0.016, T * 2 + ROW)
    return mergeGeometries(out)!
  }, [])
  const black = <meshStandardMaterial color="#1d1f24" metalness={0.5} roughness={0.4} />, H = 2 * ROW + 3 * T
  return (
    <group {...props}>
      {[-1, 1].map((k) => <RoundedBox key={k} args={[T, H, D]} radius={0.003} position={[k * (W / 2 - T / 2), H / 2, 0]} castShadow receiveShadow>{black}</RoundedBox>)}
      {[0, 1, 2].map((k) => <RoundedBox key={k} args={[W - T, T, D]} radius={0.003} position={[0, T / 2 + k * (ROW + T), 0]} castShadow receiveShadow>{black}</RoundedBox>)}
      <mesh position={[0, H / 2, -D / 2 + 0.003]} receiveShadow><boxGeometry args={[W - T, H - T, 0.005]} />{black}</mesh>
      {[1, 2].map((k) => (
        <group key={k} position={[0, k * (ROW + T), 0]}>
          <Tube at={[0, -0.0015, D / 2 - 0.006]} size={[W - T * 2, 0.003, 0.004]} p={0.7} />
          <Plane kind="wash" at={[0, -ROW / 2, -D / 2 + 0.007]} size={[W - T * 2, ROW]} b={[0.3, 0]} p={0.7} />
        </group>
      ))}
      <mesh geometry={geo} castShadow receiveShadow><meshPhysicalMaterial map={map} roughness={0.42} clearcoat={0.6} clearcoatRoughness={0.18} /></mesh>
    </group>
  )
}
