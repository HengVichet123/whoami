import { useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { TOUCH } from './touch'
import type { ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import { ANSWERS, find, type Answer } from './answers'
import { bent } from './bend'
import { Lit } from './GameLights'
import { Hotspot, Reach, SpotCtx } from './Hotspot'

/* One button on the desk turns the three pictures on and off. */
let awake = true
const watch = new Set<() => void>()
const useAwake = () => useSyncExternalStore((f) => { watch.add(f); return () => { watch.delete(f) } }, () => awake)
export function ScreenButton({ position }: { position: [number, number, number] }) {
  const on = useAwake()
  return (
    <group position={position}>
      <Hotspot id="screens" hint={on ? 'Turn the monitors off' : 'Turn the monitors on'} label={[0, -0.05, 0.02]} act={() => { awake = !awake; watch.forEach((f) => f()) }}>
        <Reach size={[0.06, 0.045, 0.02]} />
        {/* small and round, under the right corner of the middle monitor */}
        <mesh position={[0, 0.003, -0.008]} castShadow><boxGeometry args={[0.034, 0.03, 0.012]} /><meshStandardMaterial color="#101115" roughness={0.4} /></mesh>
        <group rotation={[Math.PI / 2, 0, 0]} position={[0, 0, on ? -0.001 : 0.001]}>
          <mesh><cylinderGeometry args={[0.0105, 0.0105, 0.005, 32]} /><meshStandardMaterial color="#2c3037" metalness={0.6} roughness={0.3} /></mesh>
        </group>
        <group position={[0, 0, on ? 0.002 : 0.004]}>
          <mesh><ringGeometry args={[0.0046, 0.0061, 28, 1, Math.PI / 2 + 0.55, Math.PI * 2 - 1.1]} /><meshBasicMaterial color={on ? '#6fe3ff' : '#ff6a55'} toneMapped={false} /></mesh>
          <mesh position={[0, 0.005, 0]}><planeGeometry args={[0.0015, 0.0055]} /><meshBasicMaterial color={on ? '#6fe3ff' : '#ff6a55'} toneMapped={false} /></mesh>
        </group>
      </Hotspot>
    </group>
  )
}

/* Curved monitors. The light under each picture belongs to the gaming lights. */
export function Curved({ w, h, y, map, p, R = 3, children }: { w: number; h: number; y: number; map: THREE.Texture; p: number; R?: number; children?: (screen: THREE.BufferGeometry) => ReactNode }) {
  const [shell, screen, bar] = useMemo(() => [bent(w + 0.022, h + 0.022, 0.03, R), bent(w, h, 0, R), bent(w * 0.96, 0.007, 0.012, R)], [w, h, R])
  const on = useAwake()
  const steel = <meshStandardMaterial color="#2a2c31" metalness={0.5} roughness={0.4} />
  return (
    <group>
      <mesh geometry={shell} position={[0, y, -0.019]} castShadow><meshStandardMaterial color="#101115" roughness={0.4} /></mesh>
      {!on ? <mesh geometry={screen} position={[0, y, 0]}><meshStandardMaterial color="#0a0b0e" roughness={0.75} /></mesh> : children ? <group position={[0, y, 0]}>{children(screen)}</group> : <mesh geometry={screen} position={[0, y, 0]}><meshBasicMaterial map={map} toneMapped={false} /></mesh>}
      <mesh geometry={bar} position={[0, y - h / 2 - 0.016, -0.01]} raycast={() => null}><Lit kind="tube" p={p} b={[0.5, 0]} /></mesh>
      <mesh position={[0, y / 2, -0.05]}><boxGeometry args={[0.05, y, 0.03]} />{steel}</mesh>
      <mesh position={[0, 0.006, -0.03]} castShadow><cylinderGeometry args={[0.11, 0.115, 0.012, 40]} />{steel}</mesh>
      <mesh position={[0, 0.008, -0.03]} rotation={[Math.PI / 2, 0, 0]} raycast={() => null}><torusGeometry args={[0.116, 0.003, 8, 64]} /><Lit kind="tube" p={p} b={[1, 0]} /></mesh>
    </group>
  )
}

/* The right monitor answers questions about me. The page is drawn on the curved screen; an unseen input takes the typing. */
const W = 1000, H = 744, PAD = 48, CH = TOUCH ? 112 : 76 // CH = height of an answer button
type Hit = { x: number; y: number; w: number; h: number; go: () => void }
export function AskMonitor({ w, h, y, onSee }: { w: number; h: number; y: number; onSee: (id: string) => void }) {
  const { story, lean } = useContext(SpotCtx)
  const [text, setText] = useState(''), [said, setSaid] = useState<Answer | null | undefined>(undefined) // null = no answer known
  const [focus, setFocus] = useState(false), [caret, setCaret] = useState(true), [over, setOver] = useState(-1)
  const hits = useRef<Hit[]>([]), input = useRef<HTMLInputElement>(), live = useRef<HTMLDivElement>()
  const map = useMemo(() => { const c = document.createElement('canvas'); c.width = W; c.height = H; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t }, [])
  const typing = !!text.trim()
  const ask = (a: Answer | null) => { setSaid(a); setText(''); if (input.current) input.current.value = ''; if (live.current) live.current.textContent = a ? a.a : 'I don’t have an answer for that yet.' }
  const submit = useRef(() => {}); submit.current = () => { if (typing) ask(find(text)[0] ?? null) }

  useEffect(() => {
    const i = document.createElement('input'), l = document.createElement('div')
    i.className = l.className = 'unseen'; i.setAttribute('aria-label', 'Ask me something'); i.autocomplete = 'off'; i.maxLength = 80; l.setAttribute('role', 'status')
    i.oninput = () => setText(i.value); i.onfocus = () => setFocus(true); i.onblur = () => setFocus(false)
    i.onkeydown = (e) => { if (e.key === 'Enter' && !e.isComposing) submit.current(); if (e.key === 'Escape') i.blur() }
    document.body.append(i, l); input.current = i; live.current = l
    return () => { i.remove(); l.remove() }
  }, [])
  useEffect(() => { if (!focus) return; const t = setInterval(() => setCaret((c) => !c), 530); return () => clearInterval(t) }, [focus])

  useEffect(() => {
    let alive = true
    const draw = () => {
      if (!alive) return
      const g = (map.image as HTMLCanvasElement).getContext('2d')!, list: Hit[] = []
      const font = (n: number, b = 500) => { g.font = `${b} ${n}px Jost, sans-serif` }
      g.fillStyle = '#0f141c'; g.fillRect(0, 0, W, H)
      const chip = (label: string, x: number, yy: number, go: () => void, strong = false) => {
        font(44); const cw = g.measureText(label).width + 52, on = over === list.length
        g.beginPath(); g.roundRect(x, yy, cw, CH, 18); g.fillStyle = strong ? (on ? '#8fd0ff' : '#5cb8ff') : on ? '#2c3a4d' : '#1b2430'; g.fill()
        if (!strong) { g.lineWidth = 2.5; g.strokeStyle = on ? '#8fd0ff' : '#43546a'; g.stroke() }
        g.fillStyle = strong ? '#06121f' : '#e8f1fa'; g.fillText(label, x + 26, yy + CH / 2 + 15); list.push({ x, y: yy, w: cw, h: CH, go }); return cw
      }
      let yy = 128
      g.fillStyle = '#fff'
      if (said === undefined || typing) { font(84, 600); g.fillText('Ask me something.', PAD, yy); yy += 56 }
      else {
        font(52); yy = 92
        let line = ''
        for (const word of (said ? said.a : 'I don’t have an answer for that yet.').split(' ')) {
          if (g.measureText(line + word).width > W - PAD * 2) { g.fillText(line, PAD, yy); yy += 64; line = '' }
          line += word + ' '
        }
        g.fillText(line, PAD, yy); yy += 40
      }
      // chips, wrapped into rows above the field
      const from = said ? ANSWERS.indexOf(said) + 1 : 0
      const next = typing ? find(text).slice(0, 3) : [0, 1, 2, 3].map((i) => ANSWERS[(from + i) % ANSWERS.length])
      let x = PAD
      const put = (label: string, go: () => void, strong = false) => {
        font(44); const cw = g.measureText(label).width + 52
        if (x + cw > W - PAD) { x = PAD; yy += CH + 16 }
        if (yy + CH > H - 140) return
        x += chip(label, x, yy, go, strong) + 16
      }
      if (!typing && said?.see) put('Show me', () => onSee(said.see!), true)
      if (!typing && said?.link) put(said.link.label, () => window.open(said.link!.href, '_blank', 'noopener'), true)
      next.forEach((a) => put(a.q, () => ask(a)))
      // the field
      const fy = H - 128
      g.beginPath(); g.roundRect(PAD, fy, W - PAD * 2 - 170, 88, 20); g.fillStyle = '#0a0e14'; g.fill(); g.lineWidth = focus ? 5 : 3; g.strokeStyle = focus ? '#5cb8ff' : '#5a6c82'; g.stroke()
      font(46); g.fillStyle = text ? '#fff' : '#97a7b9'
      let shown = text || (focus ? '' : 'Type a question'); while (g.measureText(shown).width > W - PAD * 2 - 240) shown = shown.slice(1)
      g.fillText(shown, PAD + 30, fy + 60)
      if (focus && caret) { g.fillStyle = '#5cb8ff'; g.fillRect(PAD + 33 + (text ? g.measureText(shown).width : 0), fy + 20, 4, 48) }
      const on = over === list.length
      g.beginPath(); g.roundRect(W - PAD - 150, fy, 150, 88, 20); g.fillStyle = typing ? (on ? '#8fd0ff' : '#5cb8ff') : '#263242'; g.fill()
      font(46, 600); g.fillStyle = typing ? '#06121f' : '#97a7b9'; g.fillText('Ask', W - PAD - 114, fy + 60); list.push({ x: W - PAD - 150, y: fy - (TOUCH ? 14 : 0), w: 150, h: 88 + (TOUCH ? 40 : 0), go: () => submit.current() })
      hits.current = list; map.needsUpdate = true
    }
    draw(); document.fonts?.ready.then(draw)
    return () => { alive = false }
  })
  const at = (e: ThreeEvent<MouseEvent>) => { const u = e.uv; return u ? hits.current.findIndex((b) => { const px = u.x * W, py = (1 - u.y) * H; return px > b.x - 6 && px < b.x + b.w + 6 && py > b.y - 6 && py < b.y + b.h + 6 }) : -1 }
  if (import.meta.env.DEV) Object.assign(window, { ask: { hits, said, W, H } })
  return (
    <Hotspot id="ask" hint="" act={() => {}}>
      <Curved w={w} h={h} y={y} map={map} p={0.7}>
        {(screen) => (
          <mesh geometry={screen} onPointerMove={(e) => setOver(at(e as unknown as ThreeEvent<MouseEvent>))} onPointerOut={() => setOver(-1)}
            onClick={(e) => { if (story) return; if (lean) { lean('ask'); return } const k = at(e); if (k >= 0) hits.current[k].go(); if (TOUCH ? k < 0 && !!e.uv && e.uv.y < 0.22 : k < 0 || !typing) input.current?.focus({ preventScroll: true }) }}>
            <meshBasicMaterial map={map} toneMapped={false} />
          </mesh>
        )}
      </Curved>
    </Hotspot>
  )
}
