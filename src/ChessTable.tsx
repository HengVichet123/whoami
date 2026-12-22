import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import Near from './Near'
import { TOUCH } from './touch'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { Edges, Html, useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { Chess, type Move, type PieceSymbol, type Square } from 'chess.js'
import { Engine, type Level } from './engine'
import { BLUE, LightMat, lightMaterial } from './light'

/* A real chess set with only one real side. The visitor moves the real pieces; the other side is digital,
   so it exists only through the glasses, and Stockfish plays it. Board space: a1 is at +x -z, white sits at -z. */
const P = 0.0579, TOP = 0.0174 // size of a square, height of the board
const BASE = import.meta.env.BASE_URL
const URL = `${BASE}room3d/chess_set.glb`
const at = (sq: string): [number, number] => [(3.5 - (sq.charCodeAt(0) - 97)) * P, (Number(sq[1]) - 4.5) * P]
const squareAt = (x: number, z: number): Square | null => {
  const f = Math.round(3.5 - x / P), r = Math.round(z / P + 4.5)
  return f < 0 || f > 7 || r < 1 || r > 8 ? null : ((String.fromCharCode(97 + f) + r) as Square)
}
type Piece = { id: string; type: PieceSymbol; mine: boolean; sq: Square | null; off: number; spare?: boolean } // off = place beside the board (taken pieces on the left, spares on the right)
// while developing, ?fen=... starts from any position
const FEN = (import.meta.env.DEV && new URLSearchParams(window.location.search).get('fen')) || undefined
const start = (): Piece[] => new Chess(FEN).board().flat().flatMap((p): Piece[] => (p ? [{ id: p.square, type: p.type, mine: p.color === 'w', sq: p.square, off: -1 }] : []))
  .concat((['q', 'q', 'r', 'b', 'n'] as PieceSymbol[]).map((type, i) => ({ id: 'spare' + i, type, mine: true, sq: null, off: i, spare: true })))

/* `swap` = the real piece that takes the place of a promoted pawn. Digital pieces have no body, so they simply change shape. */
function after(ps: Piece[], m: Move, swap?: string): Piece[] {
  const taken = m.isEnPassant() ? m.to[0] + m.from[1] : m.captured ? m.to : null
  const used = new Set(ps.filter((p) => p.mine && !p.sq && !p.spare && p.id !== swap).map((p) => p.off))
  let n = 0
  while (used.has(n)) n++
  const rook = m.isKingsideCastle() ? ['h', 'f'] : m.isQueensideCastle() ? ['a', 'd'] : null
  return ps.map((p) => {
    if (p.sq === taken && taken) return { ...p, sq: null, off: n }
    if (p.id === swap) return { ...p, sq: m.to, off: -1, spare: false }
    if (p.sq === m.from) return swap ? { ...p, sq: null, off: n } : { ...p, sq: m.to, type: (!p.mine && m.promotion) || p.type }
    if (rook && p.sq === rook[0] + m.from[1]) return { ...p, sq: (rook[1] + m.from[1]) as Square }
    return p
  })
}

const SAY = { you: 'Your move.', pick: 'Pick your new piece.', think: 'Let me think…', check: 'Check! Your move.', win: 'Checkmate. You beat me!', lose: 'Checkmate. Good game!', draw: 'It’s a draw. Good game!', broken: 'My chess brain didn’t load. Try reloading the page.' }

export default function ChessTable({ playing, glasses, narrow, onClose }: { playing: boolean; glasses: boolean; narrow: boolean; onClose: () => void }) {
  const { nodes } = useGLTF(URL)
  const game = useRef(new Chess(FEN))
  const engine = useMemo(() => new Engine(), [])
  const turnNo = useRef(0) // goes up when a game is reset, so an old answer is ignored
  const past = useRef<Piece[][]>([])
  const [promo, setPromo] = useState<{ from: Square; to: Square; before: Piece[] } | null>(null) // a pawn at the end, waiting for its new piece
  const [pieces, setPieces] = useState(start)
  const [sel, setSel] = useState<Square | null>(null)
  const [last, setLast] = useState<Move | null>(null)
  const [say, setSay] = useState<keyof typeof SAY>('you')
  const [level, setLevel] = useState<Level>('easy')
  const board = useRef<THREE.Group>(null)
  const hand = useRef<{ id: string; x: number; z: number; moved: boolean } | null>(null)
  const mover = useRef(new THREE.Vector3()) // where the digital piece is right now, for the opponent's gaze
  useEffect(() => () => engine.stop(), [engine])
  useEffect(() => { if (!playing) { setSel(null); hand.current = null } }, [playing])

  const legal = useMemo(() => (sel ? game.current.moves({ square: sel, verbose: true }) : []), [sel, pieces])
  const mine = playing && glasses && (say === 'you' || say === 'check')

  if (import.meta.env.DEV) (window as unknown as { chess: Chess }).chess = game.current

  const verdict = (): keyof typeof SAY | null => {
    const g = game.current
    if (g.isCheckmate()) return g.turn() === 'b' ? 'win' : 'lose'
    if (g.isGameOver()) return 'draw'
    return null
  }
  const canSwap = (p: Piece) => p.mine && !p.sq && p.type !== 'p'
  const put = (from: Square, to: Square, swap?: Piece, before = pieces) => {
    const g = game.current
    const plan = g.moves({ square: from, verbose: true }).find((m) => m.to === to)
    if (!plan) return false
    if (plan.promotion && !swap && before.some(canSwap)) { // first the pawn steps onto the last row, then the visitor swaps it
      setPromo({ from, to, before }); setPieces(after(before, plan)); setSel(null); setLast(null); setSay('pick')
      return true
    }
    past.current.push(before); setPromo(null)
    const m = g.move({ from, to, promotion: swap?.type ?? 'q' })
    const next = after(before, m, swap?.id)
    setPieces(next); setSel(null); setLast(null)
    const end = verdict()
    if (end) { setSay(end); return true }
    setSay('think')
    const no = turnNo.current, t0 = performance.now()
    engine.move(g.fen(), level).then((b) => {
      setTimeout(() => {
        if (no !== turnNo.current) return
        const r = g.move({ from: b.slice(0, 2), to: b.slice(2, 4), promotion: b[4] || undefined })
        setPieces((ps) => after(ps, r)); setLast(r)
        setSay(verdict() ?? (g.isCheck() ? 'check' : 'you'))
      }, Math.max(0, 1100 - (performance.now() - t0)))
    }).catch(() => { if (no === turnNo.current) setSay('broken') })
    return true
  }
  const reset = () => {
    turnNo.current++; if (say === 'think') engine.stop()
    game.current = new Chess(FEN); past.current = []
    setPieces(start()); setPromo(null); setSel(null); setLast(null); setSay('you')
  }
  const back = () => {
    if (promo) { setPieces(promo.before); setPromo(null); setSay(game.current.isCheck() ? 'check' : 'you'); return }
    const g = game.current, old = past.current.pop()
    if (!old) return
    turnNo.current++
    if (say === 'think') engine.stop()
    if (g.turn() === 'w') g.undo() // my answer
    g.undo()
    setPieces(old); setSel(null); setLast(null); setSay(g.isCheck() ? 'check' : 'you')
  }

  // the point on the board under the pointer
  const plane = useMemo(() => new THREE.Plane(), []), v = useMemo(() => new THREE.Vector3(), [])
  const under = (e: ThreeEvent<PointerEvent | MouseEvent>, h = 0) => {
    const b = board.current!
    plane.setFromNormalAndCoplanarPoint(new THREE.Vector3(0, 1, 0), b.localToWorld(new THREE.Vector3(0, TOP + h, 0)))
    return e.ray.intersectPlane(plane, v) ? b.worldToLocal(v.clone()) : null
  }
  const tap = (sq: Square | null) => { if (sel && sq && put(sel, sq)) return; setSel(null) }

  return (
    <group ref={board}>
      <primitive object={nodes.chess_board} />
      {/* the squares: catches clicks while playing */}
      <mesh position={[0, TOP + 0.001, 0]} rotation={[-Math.PI / 2, 0, 0]} visible={false}
        onClick={(e) => { if (!playing) return; e.stopPropagation(); if (e.delta > 6) return; const p = under(e); if (mine && p) tap(squareAt(p.x, p.z)) }}>
        <planeGeometry args={[P * 8, P * 8]} />
      </mesh>
      {pieces.map((p) => (
        <Man key={p.id + p.type} p={p} node={nodes['chess_' + p.type]} held={p.mine && p.sq === sel && !!sel} hand={hand} mover={mover} show={p.mine || glasses}
          onDown={(e) => {
            if (!playing) return
            e.stopPropagation()
            if (promo && glasses && canSwap(p)) { put(promo.from, promo.to, p, promo.before); return }
            if (!mine) return
            if (!p.mine) { // the square behind a tall piece counts too, when that is the legal one
              const q = under(e), s = q && squareAt(q.x, q.z), ok = (x: Square | null) => legal.some((m) => m.to === x)
              tap(!ok(p.sq) && ok(s) ? s : p.sq); return
            }
            if (!p.sq) return
            if (sel === p.sq) { setSel(null); return } // put it back down
            setSel(p.sq); hand.current = { id: p.id, x: 0, z: 0, moved: false }
            ;(e.target as Element).setPointerCapture(e.pointerId)
          }}
          onMove={(e) => {
            const h = hand.current
            if (!h || h.id !== p.id) return
            e.stopPropagation()
            const q = under(e, 0.03)
            if (!q || !p.sq) return
            const [x, z] = at(p.sq)
            if (!h.moved && e.delta < 6 && Math.hypot(q.x - x, q.z - z) < P * 0.9) return
            h.moved = true; h.x = THREE.MathUtils.clamp(q.x, -0.3, 0.3); h.z = THREE.MathUtils.clamp(q.z, -0.3, 0.3)
          }}
          onUp={(e) => {
            const h = hand.current
            if (!h || h.id !== p.id) return
            e.stopPropagation(); hand.current = null
            if (h.moved && p.sq) { const to = squareAt(h.x, h.z); if (!to || !put(p.sq, to)) setSel(null) }
          }}
          onClick={(e) => { if (playing) e.stopPropagation() }}
        />
      ))}
      {glasses && (
        <>
          {playing && legal.filter((m, i) => legal.findIndex((n) => n.to === m.to) === i).map((m) => <Mark key={m.to} sq={m.to} ring={!!m.captured} color={m.captured ? '#ff9a6b' : BLUE} />)}
          {promo && pieces.filter(canSwap).map((p) => { const [x, z] = beside(p); return <mesh key={p.id} position={[x, 0.0015, z]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}><ringGeometry args={[0.02, 0.0245, 40]} /><Flat color="#ffc46b" o={0.95} /></mesh> })}
          {last && <><Cell sq={last.from} o={0.22} /><Cell sq={last.to} o={0.4} /></>}
          <Opponent thinking={say === 'think'} mover={mover} active={playing} narrow={narrow} />
          {playing && (
            <group rotation={[0, Math.PI, 0]}>
              <Side>
                <section className="holo chess" role="dialog" aria-label="Chess" onPointerDown={(e) => e.stopPropagation()}>
                  <button type="button" className="holo-x" onClick={onClose} aria-label="Leave the game">✕</button>
                  <h2 aria-live="polite">{SAY[say]}</h2>
                  <p>{promo ? 'Take one of the pieces beside the board.' : game.current.history().length ? `Move ${game.current.moveNumber()}` : 'You have the real pieces. Mine are only in your glasses.'}</p>
                  <div className="holo-links" role="group" aria-label="How well I play">
                    {(['easy', 'medium', 'hard'] as const).map((l) => <button key={l} type="button" aria-pressed={level === l} onClick={() => setLevel(l)}>{l[0].toUpperCase() + l.slice(1)}</button>)}
                  </div>
                  <div className="holo-links">
                    <button type="button" onClick={back} disabled={!past.current.length && !promo}>Take back</button>
                    <button type="button" onClick={reset} disabled={!past.current.length && !promo}>New game</button>
                  </div>
                </section>
              </Side>
            </group>
          )}
        </>
      )}
    </group>
  )
}

const Side = ({ children }: { children: ReactNode }) => (TOUCH ? <Near at={[0, 0.1, 0.4]} place="low" z={[30, 20]}>{children}</Near>
  : <Html transform position={[0.56, 0.24, -0.1]} rotation={[-0.55, -0.3, 0, 'YXZ']} distanceFactor={0.56} zIndexRange={[30, 20]}>{children}</Html>)
/* where a real piece stands when it is not on the board */
const beside = (p: Piece): [number, number] => p.spare ? [-0.33, -0.15 + p.off * 0.056] : [p.off < 8 ? 0.325 : 0.376, ((p.off % 8) - 3.5) * 0.048]
type On = (e: ThreeEvent<PointerEvent>) => void
type ManProps = { p: Piece; node: THREE.Object3D; held: boolean; show: boolean; hand: React.MutableRefObject<{ id: string; x: number; z: number; moved: boolean } | null>; mover: React.MutableRefObject<THREE.Vector3>; onDown: On; onMove: On; onUp: On; onClick: (e: ThreeEvent<MouseEvent>) => void }
const DIGITAL = lightMaterial({ color: '#2b9cff', fill: 0.72, solid: true })
function Man({ p, node, held, show, hand, mover, onDown, onMove, onUp, onClick }: ManProps) {
  const g = useRef<THREE.Group>(null)
  const obj = useMemo(() => {
    const o = node.clone(true)
    o.traverse((c) => { const m = c as THREE.Mesh; if (m.isMesh) { if (p.mine) { m.castShadow = true; m.receiveShadow = true } else m.material = DIGITAL } })
    return o
  }, [node, p.mine])
  const goal = useMemo(() => {
    if (p.sq) { const [x, z] = at(p.sq); return new THREE.Vector3(x, TOP, z) }
    if (!p.mine) return null // a taken digital piece simply goes out
    const [x, z] = beside(p)
    return new THREE.Vector3(x, 0, z) // a taken or spare real piece stands on the table
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.sq, p.mine, p.off, p.spare])
  const first = useRef<[number, number, number]>(goal ? [goal.x, goal.y, goal.z] : [0, 0, 0])
  const trip = useRef({ from: new THREE.Vector3(...first.current), t: 1, goal })
  const gone = useRef(p.sq || p.mine ? 1 : 0)
  useFrame((_, dt) => {
    if (import.meta.env.DEV) ((window as unknown as { men: Record<string, THREE.Object3D> }).men ??= {})[p.id] = g.current!
    const o = g.current!, s = trip.current, h = hand.current
    if (s.goal !== goal) { s.goal = goal; s.from.copy(o.position); s.t = 0 }
    if (!goal) { gone.current = Math.max(0, gone.current - dt * 2.2); o.scale.setScalar(Math.max(0.001, gone.current)); o.position.y += dt * 0.08; o.visible = show && gone.current > 0; return }
    gone.current = Math.min(1, gone.current + dt * 4); o.scale.setScalar(gone.current); o.visible = show
    if (h?.id === p.id && h.moved) { // in the visitor's hand
      const k = 1 - Math.exp(-dt * 22)
      o.position.x += (h.x - o.position.x) * k; o.position.z += (h.z - o.position.z) * k; o.position.y += (TOP + 0.035 - o.position.y) * k
      s.from.copy(o.position); s.t = 1
      return
    }
    if (s.t < 1) {
      s.t = Math.min(1, s.t + dt / (p.mine ? 0.42 : 0.8))
      const e = s.t * s.t * (3 - 2 * s.t)
      o.position.lerpVectors(s.from, goal, e); o.position.y += Math.sin(Math.PI * e) * 0.05
      if (!p.mine) mover.current.copy(o.position)
      return
    }
    const y = goal.y + (held ? 0.022 : 0), k = 1 - Math.exp(-dt * 14)
    o.position.x += (goal.x - o.position.x) * k; o.position.z += (goal.z - o.position.z) * k; o.position.y += (y - o.position.y) * k
  })
  return (
    <group ref={g} position={first.current} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onClick={onClick}>
      <primitive object={obj} rotation-y={p.mine ? 0 : Math.PI} />
    </group>
  )
}

const Flat = ({ color, o }: { color: string; o: number }) => <meshBasicMaterial color={color} transparent opacity={o} depthWrite={false} toneMapped={false} />
function Mark({ sq, ring, color }: { sq: Square; ring: boolean; color: string }) {
  const [x, z] = at(sq)
  return <mesh position={[x, TOP + 0.0015, z]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>{ring ? <ringGeometry args={[0.022, 0.0265, 40]} /> : <circleGeometry args={[0.0095, 28]} />}<Flat color={color} o={0.95} /></mesh>
}
function Cell({ sq, o }: { sq: Square; o: number }) {
  const [x, z] = at(sq)
  return <mesh position={[x, TOP + 0.001, z]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}><planeGeometry args={[P * 0.96, P * 0.96]} /><Flat color={BLUE} o={o} /></mesh>
}

/* who you play against: a small head of light that watches the board */
function Opponent({ thinking, mover, active, narrow }: { narrow: boolean; thinking: boolean; mover: React.MutableRefObject<THREE.Vector3>; active: boolean }) {
  const g = useRef<THREE.Group>(null), head = useRef<THREE.Group>(null), ring = useRef<THREE.Group>(null), eyes = useRef<THREE.Group>(null)
  const aim = useMemo(() => new THREE.Vector3(0, 0, -0.4), []), to = useMemo(() => new THREE.Vector3(), [])
  useFrame(({ clock, camera }, dt) => {
    const t = clock.elapsedTime
    g.current!.position.y = (narrow ? 0.26 : 0.35) + Math.sin(t * 1.3) * 0.012
    // looks at the board while thinking or moving, at the visitor otherwise
    if (thinking) to.set(Math.sin(t * 1.7) * 0.18, 0, Math.cos(t * 1.1) * 0.12); else if (active && mover.current.lengthSq() > 0 && Math.sin(t * 0.5) > 0.2) to.copy(mover.current)
    else g.current!.parent!.worldToLocal(to.copy(camera.position))
    aim.lerp(to, 1 - Math.exp(-dt * 4))
    head.current!.lookAt(g.current!.parent!.localToWorld(to.copy(aim)))
    ring.current!.rotation.y += dt * (thinking ? 5 : 0.7)
    eyes.current!.scale.y = thinking ? 0.45 : t % 4.3 < 0.12 ? 0.1 : 1
  })
  return (
    <group ref={g} position={[0, 0.35, 0.19]}>{/* the table stands against the wall, so it hovers just in front of it */}
      <group ref={head}>
        <mesh raycast={() => null}><icosahedronGeometry args={[0.085, 1]} /><LightMat fill={0.22} /><Edges threshold={1} color="#a8e2ff" transparent opacity={0.35} toneMapped={false} /></mesh>
        <group ref={eyes} position={[0, 0.008, 0.082]}>
          {[-1, 1].map((s) => <mesh key={s} position={[s * 0.028, 0, 0]} raycast={() => null}><capsuleGeometry args={[0.0075, 0.014, 6, 14]} /><Flat color="#f2fbff" o={1} /></mesh>)}
        </group>
      </group>
      <group ref={ring} rotation={[0.22, 0, 0.1]}>
        {[0, 1, 2].map((i) => <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}><ringGeometry args={[0.122, 0.127, 32, 1, i * 2.094, 1.5]} /><meshBasicMaterial color={BLUE} transparent opacity={0.8} depthWrite={false} side={THREE.DoubleSide} toneMapped={false} /></mesh>)}
      </group>
    </group>
  )
}
useGLTF.preload(URL)
