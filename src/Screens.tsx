import { useContext, useEffect, useMemo, useRef, useState, type ReactNode, type SyntheticEvent } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html, RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { music, TRACKS, useMusic } from './music'
import { tv, useTV } from './tv'
import { TRAILERS } from './trailers'
import YouTube from './YouTube'
import Game from './Game'
import Near from './Near'
import { TOUCH } from './touch'
import { Hotspot, SpotCtx } from './Hotspot'
import { Lit, Plane, Tube } from './GameLights'

/* The real devices in the room. The rule: a real thing is used by its real buttons (the TV's remote, the touch screen). With the glasses on, hovering a device also shows its controls as light, right next to it.
   `wait` = a story or the chess game is open, so the devices dim with the room.
   `sleep` = the picture goes dark meanwhile (the big TV would cover the hologram; sound goes on). */
const stop = (e: SyntheticEvent) => e.stopPropagation()
function Page({ w, px, children, z, wait, dim = wait, sleep }: { w: number; px: number; children: ReactNode; z: number; wait: boolean; dim?: boolean; sleep?: boolean }) {
  return (
    <Html transform position={[0, 0, z]} distanceFactor={(w * 400) / px} zIndexRange={[12, 5]} pointerEvents={wait ? 'none' : 'auto'}>
      <div {...(wait ? { inert: '' } : {})} style={{ filter: dim ? 'brightness(0.35)' : undefined, transition: 'filter .4s', visibility: sleep ? 'hidden' : undefined }}
        onPointerDown={stop} onPointerUp={stop} onPointerMove={stop} onClick={stop} onWheel={stop}>{children}</div>
    </Html>
  )
}
/* controls made of light: they appear while the pointer is on the device or on the controls */
export function useLight(id: string, wait: boolean) {
  const { active, setActive, glasses, touch } = useContext(SpotCtx)
  const [over, setOver] = useState(false), [on, setOn] = useState(false), [show, setShow] = useState(false) // on = pointer on the device's picture
  const can = glasses && !wait, want = can && (over || on || !!active?.startsWith(id))
  useEffect(() => {
    if (want || !can) { setShow(want); if (!can) { setOver(false); setOn(false) } return }
    const t = setTimeout(() => setShow(false), 500) // time to move from the device to its controls
    return () => clearTimeout(t)
  }, [want, can])
  useEffect(() => { // a finger leaves the screen after every tap, so there the controls stay until a tap somewhere else
    if (!touch) return
    const f = (e: PointerEvent) => { if ((e.target as Element).closest?.<HTMLElement>('[data-light]')?.dataset.light !== id) { setOver(false); setOn(false) } }
    window.addEventListener('pointerdown', f, true)
    return () => window.removeEventListener('pointerdown', f, true)
  }, [touch, id])
  return {
    show, can,
    screen: { 'data-light': id, onPointerEnter: () => { if (can) { setOn(true); setActive(id) } }, onPointerLeave: () => { if (touch) return; setOn(false); setActive((a) => (a === id ? null : a)) } },
    panel: { 'data-light': id, onPointerEnter: () => { setActive(null); setOver(true) }, onPointerLeave: () => { if (!touch) setOver(false) }, onPointerDown: stop, onPointerUp: stop, onPointerMove: stop, onClick: stop, onWheel: stop },
  }
}
/** a panel of light next to a device: part of the room on a computer, finger size on a phone. m = its width in metres, px = in pixels */
export function Panel3({ at, turn, near, below, m, px, light, children }: { at: [number, number, number]; turn?: [number, number, number]; near: [number, number, number]; below?: boolean; m: number; px: number; light: object; children: ReactNode }) {
  if (TOUCH) return <Near at={near} place={below ? 'below' : 'here'} z={[18, 14]}><div className={'lit wide' + (below ? ' below' : '')} {...light}>{children}</div></Near>
  return <Html transform position={at} rotation={turn} distanceFactor={(m * 400) / px} zIndexRange={[18, 14]}><div className="lit" style={{ width: px }} {...light}>{children}</div></Html>
}
const dark = <meshStandardMaterial color="#15171b" roughness={0.45} metalness={0.2} />

/* ---------- the TV's speaker ---------- */
/** A small speaker bar right under the TV: a flat box with a metal grille, a big cone in the middle and a smaller one on
    each side. It only makes the sound; the remote or the light controls work it. It thumps while something plays. x, radius: */
const DRIVERS: [number, number][] = [[-0.27, 0.041], [0, 0.057], [0.27, 0.041]]
const BW = 0.78, BH = 0.135, BD = 0.07
const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
function grille() {
  const c = document.createElement('canvas'); c.width = c.height = 32
  const g = c.getContext('2d')!; g.fillStyle = '#4b505b'; g.fillRect(0, 0, 32, 32); g.fillStyle = '#08090b'
  for (const [x, y] of [[8, 8], [24, 24]]) { g.beginPath(); g.arc(x, y, 6.5, 0, 7); g.fill() }
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(BW / 0.013, BH / 0.013); t.anisotropy = 16; t.colorSpace = THREE.SRGBColorSpace
  return t
}
function Speaker() {
  const cones = useRef<THREE.Group[]>([]), glows = useRef<THREE.Group[]>([]), holes = useMemo(grille, []), hit = useRef([0, 0, 0]), body = useRef<THREE.Group>(null)
  useFrame(({ clock: c }) => {
    const on = !still && (music.get().playing || tv.get().playing), t = c.elapsedTime * 1.9 // beats
    const kick = (x: number) => Math.exp(-(((x % 1) + 1) % 1) * 5) // jumps out, falls back
    ;[kick(t * 2 + 0.5) * 0.7, kick(t), kick(t * 2) * 0.7].forEach((v, i) => {
      const h = (hit.current[i] += ((on ? v : 0) - hit.current[i]) * 0.55), g = cones.current[i]
      if (g) { g.position.z = h * 0.03; g.scale.setScalar(1 + h * (i === 1 ? 0.24 : 0.42)) }
      glows.current[i]?.scale.set(on || h > 0.02 ? 0.72 + h * 0.75 : 1, 1, 1)
    })
    if (body.current) { body.current.scale.set(1 + hit.current[1] * 0.025, 1 + hit.current[1] * 0.07, 1); body.current.position.y = -0.5275 - 0.012 - BH / 2 - hit.current[1] * 0.003 }
  })
  return (
    <group ref={body} position={[0, -0.5275 - 0.012 - BH / 2, 0.015]}>
      <Hotspot id="tv-speaker" hint="" act={() => {}}>
        <RoundedBox args={[BW, BH, BD]} radius={0.007} castShadow><meshStandardMaterial color="#1a1c21" metalness={0.35} roughness={0.5} /></RoundedBox>
        <mesh position={[0, 0, BD / 2 + 0.0006]}><planeGeometry args={[BW - 0.016, BH - 0.016]} /><meshStandardMaterial map={holes} metalness={0.3} roughness={0.55} /></mesh>
        {DRIVERS.map(([x, r], i) => (
          <group key={i} position={[x, 0, BD / 2 + 0.001]}>
            {/* rim, rubber edge, paper cone going in, dust cap */}
            <mesh><circleGeometry args={[r, 56]} /><meshStandardMaterial color="#0b0c0e" roughness={0.9} /></mesh>
            <group ref={(g) => { if (g) cones.current[i] = g }}>
              <mesh><torusGeometry args={[r, 0.0036, 8, 64]} /><Lit kind="tube" p={0.25 * i} b={[1, 0]} /></mesh>
              <mesh position={[0, 0, 0.004]}><torusGeometry args={[r * 0.84, r * 0.09, 12, 64]} /><meshStandardMaterial color="#1b1c20" roughness={0.85} /></mesh>
              <mesh position={[0, 0, 0.004]} rotation={[-Math.PI / 2, 0, 0]}><cylinderGeometry args={[r * 0.26, r * 0.77, 0.007, 56, 1, true]} /><meshStandardMaterial color="#686d78" roughness={0.95} side={THREE.DoubleSide} /></mesh>
              <mesh position={[0, 0, 0.0015]} scale={[1, 1, 0.35]}><sphereGeometry args={[r * 0.28, 24, 14]} /><meshStandardMaterial color="#2a2c32" roughness={0.9} /></mesh>
            </group>
          </group>
        ))}
      </Hotspot>
      {/* its share of the gaming lights: a lit frame, light in the grille around each cone */}
      {[-1, 1].map((k) => <Tube key={k} at={[0, k * (BH / 2 - 0.003), BD / 2]} size={[BW - 0.004, 0.005, 0.005]} p={0.2 + 0.2 * k} />)}
      {[-1, 1].map((k) => <Tube key={k} at={[k * (BW / 2 - 0.003), 0, BD / 2]} turn={[0, 0, Math.PI / 2]} size={[BH - 0.004, 0.005, 0.005]} p={0.3 * k} run={0.1} />)}
      {DRIVERS.map(([x], i) => <group key={i} ref={(o) => { if (o) glows.current[i] = o }} position={[x, 0, BD / 2 + 0.0009]}><Plane kind="disc" at={[0, 0, 0]} size={[0.25, BH - 0.012]} b={[0.32, 0]} p={0.25 * i} /></group>)}
    </group>
  )
}

/* ---------- TV ---------- */
/* a picture that failed to load is tried again; until then the plain tile shows, never a broken picture */
function Img({ src }: { src: string }) {
  const [n, setN] = useState(0), [bad, setBad] = useState(false)
  useEffect(() => { if (!bad || n > 5) return; const t = setTimeout(() => { setBad(false); setN(n + 1) }, 1000 * (n + 1)); return () => clearTimeout(t) }, [bad, n])
  return bad ? null : <img key={n} src={n ? `${src}?r=${n}` : src} alt="" onError={() => setBad(true)} />
}
const clock = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`
/** What is playing: big on the music tab, small in the top corner on the trailers tab. It is one and the same element,
    so the song does not start again when the visitor changes tab. */
function Now({ big }: { big: boolean }) {
  const m = useMusic(), k = TRACKS[m.i]
  if (!big && !m.playing) return null
  return (
    <div className={big ? 'now big' : 'now'}>
      <div className="pic">
        {k.yt && m.used && <YouTube key={k.yt} id={k.yt} title={`${k.name}, ${k.by}`} controls={false} onReady={music.ytReady} onInfo={music.ytInfo} />}
        {!(k.yt && m.playing) && <Img key={k.name} src={k.yt ? `https://i.ytimg.com/vi/${k.yt}/hq1.jpg` : `${import.meta.env.BASE_URL}music/${k.file}.jpg`} />}
      </div>
      <p><strong>{k.name}</strong><span>{m.bad ? 'This song didn’t load.' : k.by}</span></p>
      {big && <div className="bar"><i style={{ width: `${m.len ? Math.min(100, (m.t / m.len) * 100) : 0}%` }} /></div>}
      {big && <div className="time"><span>{clock(m.t)}</span><span>{m.len ? clock(m.len) : ''}</span></div>}
    </div>
  )
}
function Menu() {
  const s = useTV(), m = useMusic(), onMusic = s.tab === 'music'
  return (
    <div className={'tv-menu' + (onMusic && m.playing ? ' playing' : '')}>
      <div className="tabs">
        <button type="button" aria-pressed={!onMusic} onClick={() => tv.go('trailers')}>Trailers</button>
        <button type="button" aria-pressed={onMusic} onClick={() => tv.go('music')}>Music</button>
      </div>
      <Now big={onMusic} />
      {onMusic
        ? <ol className="songs">{TRACKS.map((t, i) => <li key={t.name}><button type="button" className={i === m.i ? 'sel' : ''} onClick={() => (i === m.i ? music.toggle() : music.go(i))}><strong>{t.name}</strong><span>{t.by}</span></button></li>)}</ol>
        : <div className="tv-list">{TRAILERS.map((x, i) => <button key={x.id} type="button" className={i === s.sel ? 'sel' : ''} onClick={() => tv.play(i)}><span className="poster"><Img src={`https://i.ytimg.com/vi/${x.id}/mqdefault.jpg`} /></span><span>{x.name}</span></button>)}</div>}
    </div>
  )
}
export function TV({ wait }: { wait: boolean }) {
  const s = useTV(), t = TRAILERS.find((x) => x.id === s.id), m = useMusic(), song = !t && !s.game && (s.tab === 'music' || m.playing), light = useLight('tv', wait), { lean } = useContext(SpotCtx)
  const full = s.on && !t && !s.game && s.tab === 'music' && s.fill // the song fills the TV
  return (
    <group position={[2.9, 2.06, -0.6]} rotation={[0, -Math.PI / 2, 0]} scale={0.88}>{/* 73 inches */}
      <mesh position={[0, 0.02, -0.05]}><boxGeometry args={[0.4, 0.3, 0.09]} />{dark}</mesh>
      <group rotation={[0.12, 0, 0]}>{/* hung high, so it leans down to the desk */}
      <Hotspot id="tv" hint="" act={() => {}}>
        <RoundedBox args={[1.84, 1.055, 0.04]} radius={0.01} castShadow>{dark}</RoundedBox>
        <mesh position={[0.86, -0.517, 0.0205]}><circleGeometry args={[0.005, 12]} /><meshBasicMaterial color={s.on ? '#7fd88f' : '#ff4a3d'} toneMapped={false} /></mesh>
      </Hotspot>
      <Page w={1.8} px={960} z={0.024} wait={wait || !light.can} dim={wait} sleep={wait}>
        <section className={'dev tv' + (full ? ' full' : '')} aria-label="TV" {...light.screen} onClickCapture={(e) => { if (lean && !s.game && !(t && s.playing)) { e.stopPropagation(); e.preventDefault(); lean('watch') } }} onClick={() => { if (t || full) tv.ok() }}>
          {s.on && (s.game ? <Game /> : t ? <YouTube key={t.id} id={t.id} title={`${t.name}, trailer`} controls={false} onReady={tv.ready} onInfo={tv.info} />
            : <Menu />)}
        </section>
      </Page>
      <Speaker />
      {light.show && (
        <Panel3 at={[1.22, 0, 0.05]} below near={[0, -0.7, 0.05]} m={0.52} px={196} light={light.panel}>
            {s.on && <>
              {t && <button type="button" onClick={tv.ok}>{s.playing ? 'Pause' : 'Play'}</button>}
              {t && <button type="button" onClick={() => tv.step(1)}>Next trailer</button>}
              {t && <button type="button" onClick={tv.menu}>All trailers</button>}
              {song && <button type="button" onClick={music.toggle}>{m.playing ? 'Pause' : 'Play'}</button>}
              {song && <button type="button" onClick={() => (m.playing ? music.go : music.pick)(m.i + 1)}>Next song</button>}
              {song && <div className="seek"><input type="range" min={0} max={m.len || 1} step={0.5} value={Math.min(m.t, m.len || 1)} disabled={!m.len} onChange={(e) => music.seek(Number(e.target.value))} aria-label="Position in the song" /></div>}
              {(t || song) && <div className="two"><button type="button" onClick={() => tv.louder(-10)} aria-label="Quieter">−</button><span>{s.vol}</span><button type="button" onClick={() => tv.louder(10)} aria-label="Louder">+</button></div>}
              {s.tab === 'music' && !t && !s.game && <button type="button" onClick={() => tv.filled(!full)}>{full ? 'All songs' : 'Fill the TV'}</button>}
            </>}
            <button type="button" onClick={tv.power}>{s.on ? 'Turn off' : 'Turn on'}</button>
        </Panel3>
      )}
      </group>
    </group>
  )
}
