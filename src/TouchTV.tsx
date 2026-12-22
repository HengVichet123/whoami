import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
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
   Only a video has to stay a web player: it lies flat over the TV while you look at it, and gives way to its poster while the view moves. */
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

/** a web player, flat, in the largest upright box inside the TV's picture as it is on the screen now */
const v = new THREE.Vector3()
function Player({ show, still, children }: { show: boolean; still: (moving: boolean) => void; children: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null), was = useRef([0, 0, 0, 0]), at = useRef(0), told = useRef(false)
  useEffect(() => () => still(false), [still])
  const calc = useCallback((o: THREE.Object3D, cam: THREE.Camera, { width: w, height: h }: { width: number; height: number }) => {
    const p = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([x, y]) => { v.set((x * TW) / 2, (y * TH) / 2, 0).applyMatrix4(o.matrixWorld).project(cam); return [((v.x + 1) * w) / 2, ((1 - v.y) * h) / 2] })
    const x0 = Math.max(p[0][0], p[2][0]), x1 = Math.min(p[1][0], p[3][0]), y0 = Math.max(p[0][1], p[1][1]), y1 = Math.min(p[2][1], p[3][1])
    const now = [x0, y0, Math.max(0, x1 - x0), Math.max(0, y1 - y0)], t = performance.now(), el = box.current
    if (now.some((n, i) => Math.abs(n - was.current[i]) > 0.5)) at.current = t
    const far = Math.max(...now.map((n, i) => Math.abs(n - was.current[i])))
    was.current = now
    if (el) { el.style.width = `${now[2]}px`; el.style.height = `${now[3]}px` }
    const moving = far > 0.5 || t - at.current < 160
    if (moving !== told.current) { told.current = moving; queueMicrotask(() => still(moving)) }
    return [x0, y0]
  }, [still])
  return <Html calculatePosition={calc} zIndexRange={[12, 5]} style={{ pointerEvents: show ? 'auto' : 'none' }}><div ref={box} className="dev player" style={{ opacity: show ? 1 : 0 }}>{children}</div></Html>
}
