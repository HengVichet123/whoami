import { useContext, useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import * as THREE from 'three'
import { music, TRACKS, useMusic } from './music'
import { tv, useTV } from './tv'
import { TRAILERS } from './trailers'
import YouTube from './YouTube'
import { useGame } from './Game'
import { SpotCtx } from './Hotspot'
import type { useLight } from './Screens'

/* The TV's picture on a phone. A web page laid over the room can lag behind the 3D picture there, so the menu and the game are painted on the TV itself.
   Only a video has to stay a web player: it lies on the TV while you look at it, and gives way to its poster while the view moves. */
const W = 960, H = 540, S = 1.5, TW = 1.8, TH = (TW * H) / W
type Hit = { x: number; y: number; w: number; h: number; go: () => void }
const canvasMap = (s: number) => {
  const c = document.createElement('canvas'); c.width = W * s; c.height = H * s
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8
  return t
}
const pics = new Map<string, HTMLImageElement>()
const picture = (url: string, ready: () => void) => {
  let i = pics.get(url)
  if (!i) { i = new Image(); i.crossOrigin = 'anonymous'; i.src = url; i.onerror = () => pics.delete(url); pics.set(url, i) }
  if (!i.complete) i.addEventListener('load', ready, { once: true })
  return i.complete && i.naturalWidth ? i : null
}

export default function TouchTV({ wait, light }: { wait: boolean; light: ReturnType<typeof useLight> }) {
  const s = useTV(), m = useMusic(), { lean } = useContext(SpotCtx), t = TRAILERS.find((x) => x.id === s.id), k = TRACKS[m.i]
  const full = s.on && !t && !s.game && s.tab === 'music' && s.fill, song = s.on && !t && !s.game && !!k.yt && m.used
  const map = useMemo(() => canvasMap(S), []), hits = useRef<Hit[]>([]), [moving, setMoving] = useState(false), [loaded, again] = useState(0)
  useEffect(() => () => map.dispose(), [map])
  useEffect(() => { void document.fonts?.ready.then(() => again((n) => n + 1)) }, [])
  useEffect(() => {
    let alive = true
    const g = (map.image as HTMLCanvasElement).getContext('2d')!, list: Hit[] = [], ready = () => { if (alive) again((n) => n + 1) }
    const cover = (url: string, x: number, y: number, w: number, h: number, r = 0) => {
      const i = picture(url, ready)
      g.save(); g.beginPath(); g.roundRect(x, y, w, h, r); g.fillStyle = r ? '#232833' : '#000'; g.fill()
      if (i) { g.clip(); const z = Math.max(w / i.naturalWidth, h / i.naturalHeight), a = i.naturalWidth * z, b = i.naturalHeight * z; g.drawImage(i, x + (w - a) / 2, y + (h - b) / 2, a, b) }
      g.restore()
    }
    const font = (n: number, b = 500) => { g.font = `${b} ${n}px Jost, sans-serif` }
    g.setTransform(S, 0, 0, S, 0, 0); g.textAlign = 'left'
    g.fillStyle = '#07080a'; g.fillRect(0, 0, W, H)
    if (s.on && !s.game && t) { if (moving) cover(`https://i.ytimg.com/vi/${t.id}/mqdefault.jpg`, 0, 0, W, H) }
    else if (full) {
      if (!song || moving) cover(k.yt ? `https://i.ytimg.com/vi/${k.yt}/hq1.jpg` : `${import.meta.env.BASE_URL}music/${k.file}.jpg`, 0, 0, W, H)
      if (!song) { g.shadowColor = '#000'; g.shadowBlur = 14; g.fillStyle = '#fff'; font(42, 600); g.fillText(k.name, 32, 470); font(30); g.fillText(m.bad ? 'This song didn’t load.' : k.by, 32, 508); g.shadowBlur = 0 }
    } else if (s.on && !s.game) {
      g.fillStyle = '#0c0e13'; g.fillRect(0, 0, W, H)
      ;(['trailers', 'music'] as const).forEach((tab, i) => {
        const on = s.tab === tab; font(46); g.textAlign = 'center'; g.fillStyle = on ? '#fff' : '#a3adbd'; g.fillText(i ? 'Music' : 'Trailers', W / 4 + (i * W) / 2, 79)
        if (on) g.fillRect((i * W) / 2, 123, W / 2, 5)
        list.push({ x: (i * W) / 2, y: 0, w: W / 2, h: 128, go: () => tv.go(tab) })
      })
      g.textAlign = 'left'
      if (s.tab === 'trailers') TRAILERS.forEach((v, i) => {
        const x = 22 + (i % 4) * 233, y = 143 + Math.floor(i / 4) * 198
        cover(`https://i.ytimg.com/vi/${v.id}/mqdefault.jpg`, x, y, 217, 184, 8)
        if (i === s.sel) { g.lineWidth = 5; g.strokeStyle = '#fff'; g.beginPath(); g.roundRect(x - 2.5, y - 2.5, 222, 189, 10); g.stroke() }
        list.push({ x: x - 8, y: y - 7, w: 233, h: 198, go: () => tv.play(i) })
      })
      else TRACKS.forEach((v, i) => {
        const x = 20 + (i % 2) * 465, y = 140 + Math.floor(i / 2) * 132
        g.beginPath(); g.roundRect(x, y, 455, 122, 8); g.fillStyle = i === m.i ? '#2f3747' : '#1a1f29'; g.fill()
        font(36); const rows = ['']
        for (const word of v.name.split(' ')) { const n = rows.length - 1; if (rows[n] && g.measureText(`${rows[n]} ${word}`).width > 423) rows.push(word); else rows[n] = rows[n] ? `${rows[n]} ${word}` : word }
        let yy = y + (rows.length > 1 ? 38 : 56)
        g.fillStyle = '#fff'; for (const r of rows) { g.fillText(r, x + 16, yy); yy += 36 }
        font(26); g.fillStyle = '#b9c2d0'; g.fillText(v.by, x + 16, yy - 2)
        list.push({ x: x - 5, y: y - 5, w: 465, h: 132, go: () => (i === m.i ? music.toggle() : music.go(i)) })
      })
    }
    hits.current = list; map.needsUpdate = true
    return () => { alive = false }
  }, [map, s.on, s.game, s.tab, s.sel, s.id, full, song, m.i, m.bad, moving, loaded]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <group position={[0, 0, 0.024]}>
      <mesh onClick={(e) => {
        if (wait || !light.can || s.game) return
        e.stopPropagation(); light.screen.onPointerEnter()
        if (lean && !(t && s.playing)) { lean('watch'); return } // first step closer, then use it
        if (t || full) { tv.ok(); return }
        const x = e.uv!.x * W, y = (1 - e.uv!.y) * H
        hits.current.find((h) => x >= h.x && x < h.x + h.w && y >= h.y && y < h.y + h.h)?.go()
      }}>
        <planeGeometry args={[TW, TH]} />
        <meshBasicMaterial map={map} color={wait ? '#000' : '#fff'} toneMapped={false} />
      </mesh>
      {s.game && <GamePicture />}
      {s.on && t && <Player key={t.id} show={!wait && !moving} still={setMoving}><YouTube id={t.id} title={`${t.name}, trailer`} controls={false} onReady={tv.ready} onInfo={tv.info} /></Player>}
      {song && <Player key={k.yt} show={full && !wait && !moving} still={setMoving}><YouTube id={k.yt!} title={`${k.name}, ${k.by}`} controls={false} onReady={music.ytReady} onInfo={music.ytInfo} /></Player>}
    </group>
  )
}

function GamePicture() {
  const map = useMemo(() => canvasMap(1), [])
  useEffect(() => () => map.dispose(), [map])
  useGame(() => map.image as HTMLCanvasElement, 1)
  useFrame(() => { map.needsUpdate = true })
  return <mesh position={[0, 0, 0.001]} raycast={() => null}><planeGeometry args={[TW, TH]} /><meshBasicMaterial map={map} toneMapped={false} /></mesh>
}

/** A web player, bent to the four corners of the TV as they are on the screen now, from any side. While the view moves it stays away: a phone draws it a moment later than the room. */
const PW = 640, PH = 360, v = new THREE.Vector3()
/** the matrix that lays a PW x PH page on four corners: top left, top right, bottom right, bottom left */
function bend([a, b, c, d]: number[][]) {
  const dx1 = b[0] - c[0], dx2 = d[0] - c[0], sx = a[0] - b[0] + c[0] - d[0], dy1 = b[1] - c[1], dy2 = d[1] - c[1], sy = a[1] - b[1] + c[1] - d[1]
  const q = dx1 * dy2 - dx2 * dy1, g = (sx * dy2 - dx2 * sy) / q, h = (dx1 * sy - sx * dy1) / q
  const m = [(b[0] - a[0] + g * b[0]) / PW, (b[1] - a[1] + g * b[1]) / PW, 0, g / PW, (d[0] - a[0] + h * d[0]) / PH, (d[1] - a[1] + h * d[1]) / PH, 0, h / PH, 0, 0, 1, 0, a[0], a[1], 0, 1]
  return m.every(Number.isFinite) ? `matrix3d(${m.map((n) => n.toFixed(9)).join(',')})` : ''
}
const nowhere = () => [0, 0]
function Player({ show, still, children }: { show: boolean; still: (moving: boolean) => void; children: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null), here = useRef<THREE.Group>(null), was = useRef<number[]>([]), at = useRef(performance.now()), told = useRef<boolean | null>(null)
  useEffect(() => () => still(false), [still])
  useFrame(({ camera, size }) => {
    const p = [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([x, y]) => { v.set((x * TW) / 2, (y * TH) / 2, 0).applyMatrix4(here.current!.matrixWorld).project(camera); return [((v.x + 1) * size.width) / 2, ((1 - v.y) * size.height) / 2, v.z] })
    const now = p.flat(), t = performance.now(), far = Math.max(...now.map((n, i) => (i % 3 === 2 ? 0 : Math.abs(n - (was.current[i] ?? 1e6)))))
    was.current = now
    const behind = p.some((q) => q[2] > 1)
    if (far > 0.3 || behind) at.current = t
    if (box.current && far > 0.01 && !behind) box.current.style.transform = bend(p)
    const moving = t - at.current < 120
    if (moving !== told.current) { told.current = moving; still(moving) }
  })
  return <group ref={here}><Html calculatePosition={nowhere} zIndexRange={[12, 5]} style={{ pointerEvents: 'none' }}><div ref={box} className="dev player" style={{ width: PW, height: PH, opacity: show ? 1 : 0, pointerEvents: show ? 'auto' : 'none' }}>{children}</div></Html></group>
}
