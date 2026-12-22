import { createContext, useContext, useRef } from 'react'
import { Html, useCursor } from '@react-three/drei'
import * as THREE from 'three'
import Outline from './Outline'
import { STORIES } from './stories'

/* Anything in the room that reacts to the pointer. With the glasses on, its own shape glows and a small label appears. */
type Ctx = { active: string | null; setActive: React.Dispatch<React.SetStateAction<string | null>>; fire: (id: string) => void; touch: boolean; glasses: boolean; busy: boolean; story: string | null } // busy = in a chess game, the rest of the room waits
/** the last pointer event that touched a hotspot; the page clears the highlight when a newer one touched none */
export const last = { hit: 0, put: 0 } // put = the click that put something down; it does nothing else
export const SpotCtx = createContext<Ctx>({ active: null, setActive: () => {}, fire: () => {}, touch: false, glasses: true, busy: false, story: null })

type HotProps = { act?: () => void; id: string; hint?: string; label?: [number, number, number]; children: React.ReactNode }
export function Hotspot({ id, hint, label, act, children }: HotProps) {
  const { active, setActive, fire, touch, glasses, busy, story } = useContext(SpotCtx)
  const away = (story === 'cat' || story === 'game') && id !== story // next to the cat, or with the controller in the hand: a click on anything else steps back
  const on = active === id && !busy && !away && story !== id
  useCursor(on && !touch)
  const inner = useRef<THREE.Group>(null)
  return (
    <group
      onPointerOver={(e) => { e.stopPropagation(); last.hit = e.nativeEvent.timeStamp; if (!touch) setActive(id) }}
      onPointerMove={(e) => { e.stopPropagation(); last.hit = e.nativeEvent.timeStamp; if (!touch) setActive(id) }} // moving between parts of one thing keeps it lit
      onPointerOut={(e) => { e.stopPropagation(); if (!touch) setActive((a) => (a === id ? null : a)) }}
      onClick={(e) => {
        e.stopPropagation()
        if (away) fire('back')
        else if (!busy) (act ?? (() => fire(id)))()
      }}
    >
      <group ref={inner}>{children}</group>
      {on && glasses && <Outline of={inner} />}
      {on && glasses && hint !== '' && (
        <Html position={label ?? STORIES[id]?.label ?? [0, 0, 0]} center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
          <div className="r3-card"><strong>{hint ?? STORIES[id]?.hint}</strong></div>
        </Html>
      )}
    </group>
  )
}
