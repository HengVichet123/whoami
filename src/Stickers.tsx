import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

/* Small stickers with a white edge, all drawn here. One picture for all of them; a group of stickers is one mesh, a hair in front of the surface.
   set: which, x, y (metres from the middle), size, how far it is turned */
const S = 256, NAMES = ['cat', 'fish', 'star', 'moon', 'cube', 'bolt', 'note', 'who', 'planet', 'smile', 'pad', 'heart'] as const
type Name = (typeof NAMES)[number]
let sheet: THREE.CanvasTexture | null = null
function paint(c: CanvasRenderingContext2D) {
  c.clearRect(0, 0, S * 4, S * 3); c.lineJoin = c.lineCap = 'round'
  const P = (pts: number[][]) => { const p = new Path2D(); pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y))); p.closePath(); return p }
  const O = (x: number, y: number, r: number, ry = r, a = 0) => { const p = new Path2D(); p.ellipse(x, y, r, ry, a, 0, 7); return p }
  const B = (x: number, y: number, w: number, h: number, r: number) => { const p = new Path2D(); p.roundRect(x, y, w, h, r); return p }
  const back = (...ps: Path2D[]) => { c.fillStyle = c.strokeStyle = '#fff'; c.lineWidth = 22; ps.forEach((p) => { c.stroke(p); c.fill(p) }) } // the white edge
  const f = (p: Path2D, col: string) => { c.fillStyle = col; c.fill(p) }, l = (p: Path2D, col: string, w: number) => { c.strokeStyle = col; c.lineWidth = w; c.stroke(p) }
  const star = P(Array.from({ length: 10 }, (_, i) => { const r = i % 2 ? 46 : 100, a = -Math.PI / 2 + (i * Math.PI) / 5; return [128 + r * Math.cos(a), 134 + r * Math.sin(a)] }))
  const DO: Record<Name, () => void> = {
    cat() { const h = O(128, 146, 86, 74), e = P([[52, 124], [54, 36], [112, 78]]), g = P([[204, 124], [202, 36], [144, 78]]); back(h, e, g); [h, e, g].forEach((p) => f(p, '#f0862e')); f(O(95, 138, 13, 17), '#1c1a22'); f(O(161, 138, 13, 17), '#1c1a22'); f(O(100, 132, 4), '#fff'); f(O(166, 132, 4), '#fff'); f(P([[118, 162], [138, 162], [128, 173]]), '#e0526a'); const m = new Path2D('M128 173 q-12 18 -26 8 M128 173 q12 18 26 8 M44 150 l-24 -6 M44 166 l-24 6 M212 150 l24 -6 M212 166 l24 6'); l(m, '#1c1a22', 5); l(new Path2D('M128 74 v26 M108 80 v18 M148 80 v18'), '#b9561a', 9) },
    fish() { const b = O(112, 128, 78, 48), t = P([[176, 128], [232, 82], [232, 174]]); back(b, t); f(b, '#3aa0c8'); f(t, '#2b7fa6'); f(O(70, 118, 11), '#fff'); f(O(68, 118, 6), '#12242e'); l(new Path2D('M108 96 q22 32 0 64 M140 98 q20 30 0 60'), '#bfe9f7', 6) },
    star() { back(star); f(star, '#ffc83d'); f(O(108, 128, 7, 10), '#4a3310'); f(O(148, 128, 7, 10), '#4a3310'); l(new Path2D('M114 150 q14 14 28 0'), '#4a3310', 6) },
    moon() { const m = new Path2D('M150 34 A98 98 0 1 0 226 170 A82 82 0 0 1 150 34 Z'); back(m); f(m, '#5b5fc7'); c.fillStyle = '#fff'; c.font = '700 54px Jost, sans-serif'; const z = (t: string, x: number, y: number, s: number) => { c.font = `700 ${s}px Jost, sans-serif`; c.strokeStyle = '#fff'; c.lineWidth = 14; c.strokeText(t, x, y); c.fillStyle = '#5b5fc7'; c.fillText(t, x, y) }; z('z', 158, 128, 50); z('z', 190, 88, 38) },
    cube() { const a = P([[128, 30], [214, 78], [128, 126], [42, 78]]), b = P([[42, 78], [128, 126], [128, 226], [42, 178]]), d = P([[214, 78], [128, 126], [128, 226], [214, 178]]); back(a, b, d); f(a, '#7fe0c4'); f(b, '#2fae8f'); f(d, '#1d7f69') },
    bolt() { const p = P([[148, 24], [58, 146], [118, 146], [100, 232], [198, 100], [134, 100]]); back(p); f(p, '#ffd93b'); l(p, '#e0932a', 6) },
    note() { const p = B(26, 26, 204, 204, 6); f(p, '#fff3a6'); c.fillStyle = '#3c3a2c'; c.font = '600 44px Jost, sans-serif'; ['milk', 'lemons', 'cat food'].forEach((t, i) => c.fillText(t, 48, 92 + i * 52)); f(O(128, 34, 13), '#d1402f') },
    who() { const p = B(14, 78, 228, 100, 26); back(p); f(p, '#14161c'); c.fillStyle = '#7fe08f'; c.font = '600 46px "DejaVu Sans Mono", monospace'; c.fillText('whoami', 40, 144, 176) },
    planet() { const b = O(128, 128, 62), r = O(128, 128, 112, 30, -0.35); c.strokeStyle = '#fff'; c.lineWidth = 34; c.stroke(r); back(b); l(r, '#ff9f6b', 12); f(b, '#d6538a'); const h = new Path2D('M20 166 A112 30 -20 0 0 236 90'); l(h, '#ff9f6b', 12); f(O(108, 106, 13), '#ef86b2'); f(O(150, 140, 9), '#b63c70') },
    smile() { const p = O(128, 128, 96); back(p); f(p, '#ff7a59'); f(O(96, 108, 10, 15), '#2a1512'); f(O(160, 108, 10, 15), '#2a1512'); l(new Path2D('M80 146 q48 52 96 0'), '#2a1512', 11) },
    pad() { const p = B(22, 76, 212, 112, 54); back(p); f(p, '#39435e'); f(B(62, 122, 48, 16, 4), '#e9edf6'); f(B(78, 106, 16, 48, 4), '#e9edf6'); [[166, 132, '#ff6b6b'], [194, 132, '#5cc8ff'], [180, 116, '#ffd93b'], [180, 148, '#7fe08f']].forEach(([x, y, q]) => f(O(x as number, y as number, 9), q as string)) },
    heart() { const p = new Path2D('M128 222 C20 150 20 50 84 44 C110 42 124 62 128 78 C132 62 146 42 172 44 C236 50 236 150 128 222 Z'); back(p); f(p, '#e8475f'); f(O(88, 84, 12, 18, 0.6), '#ff9aa8') },
  }
  NAMES.forEach((n, i) => { c.save(); c.translate((i % 4) * S, Math.floor(i / 4) * S); c.translate(128, 128); c.scale(0.9, 0.9); c.translate(-128, -128); DO[n](); c.restore() })
}
const make = () => { if (!sheet) { const c = document.createElement('canvas'); c.width = S * 4; c.height = S * 3; paint(c.getContext('2d')!); sheet = new THREE.CanvasTexture(c); sheet.colorSpace = THREE.SRGBColorSpace; sheet.anisotropy = 8 } return sheet }
export function Stickers({ at, turn, set }: { at: [number, number, number]; turn?: [number, number, number]; w?: number; h?: number; set: [Name, number, number, number, number][] }) {
  const map = useMemo(make, [])
  useEffect(() => { let on = true; document.fonts.load('600 40px Jost').then(() => { if (on) { paint((map.image as HTMLCanvasElement).getContext('2d')!); map.needsUpdate = true } }); return () => { on = false } }, [map])
  const geo = useMemo(() => mergeGeometries(set.map(([n, x, y, s, r], k) => {
    const g = new THREE.PlaneGeometry(s, s).rotateZ(r).translate(x, y, k * 0.0002), i = NAMES.indexOf(n), uv = g.attributes.uv
    for (let q = 0; q < uv.count; q++) uv.setXY(q, ((i % 4) + uv.getX(q)) / 4, 1 - (Math.floor(i / 4) + 1 - uv.getY(q)) / 3)
    return g
  }))!, []) // eslint-disable-line react-hooks/exhaustive-deps
  return <mesh geometry={geo} position={at} rotation={turn} receiveShadow><meshStandardMaterial map={map} transparent alphaTest={0.4} roughness={0.35} polygonOffset polygonOffsetFactor={-2} /></mesh>
}
