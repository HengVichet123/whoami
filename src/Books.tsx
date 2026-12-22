import { Suspense, useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { Model } from './kit'

/* What stands on the bookshelf: scanned novels, some volumes of an encyclopedia, and drawn books in all sizes.
   The drawn ones are one mesh with one picture. Their titles are general subjects or made up.
   A compartment is filled from the left; its frame: x to the right, y = 0 on the board, spines at z = FRONT. */
const HALF = 0.152, FRONT = 0.1
type Kind = 'text' | 'pocket' | 'hard' | 'comic' | 'big'
const SIZE: Record<Kind, [number, number]> = { text: [0.257, 0.182], pocket: [0.176, 0.112], hard: [0.216, 0.15], comic: [0.182, 0.118], big: [0.285, 0.205] } // height, depth
type Book = { kind: Kind; t: number; name: string; back: string; ink: string; look: number }
const b = (kind: Kind, mm: number, name: string, back: string, ink: string, look = 0): Book => ({ kind, t: mm / 1000, name, back, ink, look })
/* a row is a list of: a book, a scan ('b24'), a run of the encyclopedia ([10, 14]), or a pile of lying books; `lean` = the last book leans on the one before */
type Item = Book | string | [number, number] | { pile: Book[] } | { lean: Book } | { gap: number }
const comics = (name: string, n: number, back: string, ink: string) => Array.from({ length: n }, (_, i) => b('comic', 15 + ((i * 5) % 3), `${name}|${i + 1}`, back, ink, 3))
const ROWS: { y: number; z: number; items: Item[] }[] = [
  { y: 0.42, z: 0.36, items: [b('text', 30, 'Linear Algebra', '#1f3a5f', '#f3efe4', 1), b('text', 24, 'Calculus', '#c8402f', '#fff6ea', 0), b('text', 34, 'Computer Vision', '#22262d', '#7fd3ff', 2), b('text', 21, 'Geometry', '#e9e3d5', '#2a4d3c', 1), b('text', 28, 'Probability', '#e2a52e', '#2b2118', 0), b('text', 19, '線形代数', '#f4f2ec', '#b3302a', 2), b('text', 26, 'Algorithms', '#2e6b5a', '#f0ead6', 1), { lean: b('text', 22, 'Optics', '#6c4a86', '#f6e9ff', 0) }] },
  { y: 0.42, z: 0, items: [[10, 15], { gap: 0.004 }, b('hard', 24, 'World Atlas', '#24506b', '#f2d9a0', 1), b('hard', 19, 'Tea and Rain', '#c9b79a', '#3d2f22', 0), { lean: b('hard', 22, 'The Long Harbor', '#7b2d34', '#f3d8b8', 2) }] },
  { y: 0.42, z: -0.36, items: [{ pile: [b('big', 30, 'Architecture', '#dcd8cf', '#23262b', 0), b('big', 24, 'Photography', '#17191d', '#f0efe9', 2), b('text', 26, 'Graphic Design', '#e4572e', '#fff3e6', 0), b('hard', 22, 'City Walks', '#4f7d8c', '#f3efe2', 1)] }] },
  { y: 0.81, z: 0.36, items: [...comics('Moon Bakery', 9, '#f5f1e6', '#d6336c'), ...comics('夜の電車', 5, '#1d2440', '#ffd36b'), { lean: b('comic', 17, 'Robot Diary|1', '#4ba3a0', '#ffffff', 3) }] },
  { y: 0.81, z: 0, items: ['b01', 'b24', 'b04', { gap: 0.002 }, b('pocket', 14, 'Blue Hours', '#3d6fa5', '#ffffff', 0), b('pocket', 19, 'Salt', '#efe9dc', '#33302b', 1), b('pocket', 12, '小さな町', '#e8c7c0', '#5b2a2a', 2), b('pocket', 21, 'North Window', '#36453b', '#e8dfc3', 1), 'b66', { lean: b('pocket', 16, 'Paper Boats', '#d98e32', '#2c1c0c', 0) }] },
  { y: 0.81, z: -0.36, items: [b('text', 27, 'Python', '#28547d', '#ffd95c', 2), b('text', 20, '3D Graphics', '#121418', '#ff8a5c', 0), b('hard', 25, '日本語文法', '#b8323a', '#fff4e4', 1), b('hard', 31, '漢字辞典', '#1f3b34', '#e9cf8f', 1), b('text', 23, 'Robotics', '#d9dce0', '#1f4fa3', 0), b('hard', 34, 'Dictionary', '#26335c', '#e9d9a6', 1), b('text', 18, 'Statistics', '#79a05b', '#fbf8ea', 2), b('hard', 20, 'Khmer Reader', '#8c5a2b', '#f7e7c6', 1), { lean: b('text', 24, 'Signals', '#5b6cc4', '#f1f3ff', 0) }] },
  { y: 1.2, z: 0.36, items: ['b34', 'b29', 'b48', b('hard', 23, 'Quiet Volcanoes', '#e6dfd2', '#94361f', 0), 'b80', b('pocket', 15, 'Stairs', '#20242b', '#e7e2d5', 1), b('pocket', 18, 'Lemon Year', '#edd04f', '#3b3210', 2), b('pocket', 13, '海の本', '#2f7d95', '#eefaff', 0), 'b46'] },
  { y: 1.2, z: -0.36, items: [{ pile: [b('text', 28, 'Drawing', '#ece7da', '#2b2b2b', 0), b('hard', 26, 'Small Machines', '#2f4d43', '#f1e4bd', 1), b('hard', 18, 'Kites', '#d1493b', '#fff1e2', 2)] }] },
]
const N = 2048, PX = 2600
type Spot = { x: number; y: number; w: number; h: number; i: number }
const flat = (it: Item): Book[] => (typeof it === 'string' || Array.isArray(it) || 'gap' in it ? [] : 'pile' in it ? it.pile : 'lean' in it ? [it.lean] : [it])
const ALL = ROWS.flatMap((r) => r.items.flatMap(flat))
const SPOT = new Map<Book, Spot>()
{ let x = 0, y = 0, row = 0; ALL.forEach((k, i) => { const w = Math.ceil(k.t * PX), h = Math.ceil(SIZE[k.kind][0] * PX * (k.kind === 'big' ? 0.9 : 1)); if (x + w > N) { x = 0; y += row + 2; row = 0 } SPOT.set(k, { x, y, w, h, i }); x += w + 2; row = Math.max(row, h) }) }
const swatch = (i: number): [number, number] => [(i % 128) * 16 + 8, N - 24 + Math.floor(i / 128) * 16] // a plain patch of the colour of each book; number 127 = paper

function draw(c: CanvasRenderingContext2D) {
  c.clearRect(0, 0, N, N)
  ALL.forEach((k) => {
    const { x, y, w, h, i } = SPOT.get(k)!, [name, no] = k.name.split('|')
    c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.fillStyle = k.back; c.fillRect(x, y, w, h); c.fillStyle = k.ink
    let top = h * 0.08, room = h * 0.72
    if (k.look === 1) { for (const f of [0.05, 0.065, 0.9, 0.915]) c.fillRect(x, y + h * f, w, 4); top = h * 0.11 }
    if (k.look === 2) { c.fillRect(x, y, w, h * 0.16); c.fillStyle = k.back; c.beginPath(); c.arc(x + w / 2, y + h * 0.08, w * 0.24, 0, 7); c.fill(); c.fillStyle = k.ink; top = h * 0.2; room = h * 0.68 }
    if (k.look === 0) c.fillRect(x + w * 0.3, y + h * 0.9, w * 0.4, w * 0.4)
    if (k.look === 3) { c.beginPath(); c.arc(x + w / 2, y + h * 0.86, w * 0.36, 0, 7); c.fill(); c.fillStyle = k.back; c.font = `700 ${w * 0.5}px Jost, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(no ?? '', x + w / 2, y + h * 0.863); c.fillStyle = k.ink; c.fillRect(x, y, w, h * 0.03); top = h * 0.07; room = h * 0.68 }
    let px = Math.min(w * 0.6, 46); c.textAlign = 'left'; c.textBaseline = 'middle'
    const jp = /[\u3040-\u9fff]/.test(name), font = () => (c.font = `${i % 3 ? 600 : 700} ${px}px ${k.look === 1 && !jp ? 'Georgia, serif' : 'Jost, "Noto Sans JP", "Noto Sans CJK JP", sans-serif'}`)
    if (jp) { px = Math.min(px, room / name.length / 1.1); font(); c.textAlign = 'center'; [...name].forEach((ch, n) => c.fillText(ch, x + w / 2, y + top + px * (0.6 + n * 1.1))) } // upright, as on Japanese spines
    else { font(); const long = c.measureText(name).width; if (long > room) { px *= room / long; font() } c.translate(x + w / 2, y + top); c.rotate(Math.PI / 2); c.fillText(name, 0, px * 0.05) }
    c.restore()
    const [sx, sy] = swatch(i); c.fillStyle = k.back; c.fillRect(sx - 8, sy - 8, 16, 16)
  })
  const [sx, sy] = swatch(127); c.fillStyle = '#efe7d4'; c.fillRect(sx - 8, sy - 8, 16, 16)
}
/** one book, standing: left side at x = 0, bottom at y = 0, spine at z = 0, pages towards -z */
function shape(k: Book) {
  const [h, d] = SIZE[k.kind], t = k.t, soft = k.kind === 'pocket' || k.kind === 'comic', s = SPOT.get(k)!, over = soft ? 0.0006 : 0.003, board = soft ? 0.0007 : 0.0024, bulge = soft ? 0.0006 : t * 0.13
  const paint = (g: THREE.BufferGeometry, i: number) => { const [x, y] = swatch(i), uv = g.attributes.uv; for (let n = 0; n < uv.count; n++) uv.setXY(n, x / N, 1 - y / N); return g }
  const parts = [0, t - board].map((x) => paint(new THREE.BoxGeometry(board, h, d).translate(x + board / 2, h / 2, -d / 2), s.i))
  parts.push(paint(new THREE.BoxGeometry(t - board * 2, h - over * 2, d - over - 0.002).translate(t / 2, h / 2, -(d - over) / 2 - 0.001 + 0.001), 127))
  const spine = new THREE.PlaneGeometry(t, h, 8, 1).translate(t / 2, h / 2, 0), p = spine.attributes.position, uv = spine.attributes.uv
  for (let n = 0; n < p.count; n++) { const u = p.getX(n) / t; p.setZ(n, 0.0004 + bulge * Math.sin(Math.PI * u)); uv.setXY(n, (s.x + 1 + u * (s.w - 2)) / N, 1 - (s.y + (1 - uv.getY(n)) * s.h) / N) }
  spine.computeVertexNormals(); parts.push(spine)
  return mergeGeometries(parts)!
}
const VOL = [0, 39, 28, 23, 25, 19, 18, 24, 22, 22, 22, 18, 23, 37, 33, 35, 25, 36, 22, 19, 24], AT = [0, 0, 35, 62, 88, 110, 131, 154, 178, 201, 224, 245, 268, 300, 339, 376, 408, 441, 474, 496, 520] // encyclopedia: how thick, and where in the model (mm)
const SCAN: Record<string, number> = { b01: 38, b02: 42, b04: 38, b24: 40, b29: 32, b34: 40, b36: 36, b46: 36, b48: 42, b61: 30, b65: 42, b66: 40, b80: 34 }

function fill(items: Item[]) {
  const geo: THREE.BufferGeometry[] = [], scans: { id: string; x: number }[] = [], sets: { from: number; to: number; x: number }[] = []
  let x = -HALF, n = 0, tall = 0
  for (const it of items) {
    const back = -((n++ * 7) % 5) * 0.0016 // nobody lines them up perfectly
    if (typeof it === 'string') { const t = SCAN[it] / 1000; scans.push({ id: it, x: x + t / 2 }); x += t + 0.0008; tall = 0.22 }
    else if (Array.isArray(it)) { const [from, to] = it; sets.push({ from, to, x: x + VOL[from] / 2000 - AT[from] / 1000 }); x += (AT[to] - AT[from]) / 1000 + (VOL[from] + VOL[to]) / 2000 + 0.001; tall = 0.235 }
    else if ('gap' in it) x += it.gap
    else if ('pile' in it) { let y = 0; it.pile.forEach((k, i) => { const h = SIZE[k.kind][0]; geo.push(shape(k).rotateZ(Math.PI / 2).translate(h / 2 + ((i * 5) % 3 - 1) * 0.006, 0, 0).rotateY(((i * 3) % 4 - 1.5) * 0.035).translate(0, y, FRONT - 0.006)); y += k.t + 0.0006 }) }
    else if ('lean' in it) { // its foot stands a little to the right, its upper left edge touches the book before it
      const k = it.lean, h = SIZE[k.kind][0], room = Math.max(0.004, Math.min(0.05, HALF - x - k.t)), a = Math.asin(Math.min(0.24, (room * 0.9) / Math.min(h, tall || h)))
      geo.push(shape(k).rotateZ(a).translate(x + Math.sin(a) * Math.min(h, tall || h), 0, FRONT + back)); x = HALF
    } else { geo.push(shape(it).translate(x, 0, FRONT + back)); x += it.t + 0.0007; tall = SIZE[it.kind][0] }
  }
  if (import.meta.env.DEV && x > HALF + 0.001) console.warn('bookshelf: a row is too long by', Math.round((x - HALF) * 1000), 'mm', items)
  return { geo, scans, sets }
}
export default function Books() {
  const map = useMemo(() => { const c = document.createElement('canvas'); c.width = c.height = N; draw(c.getContext('2d')!); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t }, [])
  useEffect(() => { let on = true; Promise.all([600, 700].map((w) => document.fonts.load(`${w} 40px Jost`))).then(() => { if (on) { draw((map.image as HTMLCanvasElement).getContext('2d')!); map.needsUpdate = true } }); return () => { on = false } }, [map])
  const rows = useMemo(() => ROWS.map((r) => ({ ...r, ...fill(r.items) })), [])
  const geo = useMemo(() => mergeGeometries(rows.flatMap((r) => r.geo.map((g) => g.rotateY(Math.PI / 2).translate(0, r.y, r.z))))!, [rows])
  return (
    <>
      <mesh geometry={geo} castShadow receiveShadow><meshStandardMaterial map={map} roughness={0.62} /></mesh>
      <Suspense fallback={null}>
        {rows.map((r) => (
          <group key={`${r.y}${r.z}`} position={[0, r.y, r.z]} rotation={[0, Math.PI / 2, 0]}>
            {r.scans.map((s) => <Model key={s.id} name="books" pick={[s.id]} position={[s.x, 0, FRONT - 0.077]} />)}
            {r.sets.map((s) => <Model key={s.from} name="book_encyclopedia_set_01" pick={Array.from({ length: s.to - s.from + 1 }, (_, i) => `book_encyclopedia_set_01_book${String(s.from + i).padStart(2, '0')}`)} position={[s.x, 0, 0]} />)}
          </group>
        ))}
      </Suspense>
    </>
  )
}
