import { useSyncExternalStore } from 'react'
import * as THREE from 'three'
/* The gaming lights: one set of colours that flows through every lamp, strip, key and fan in the room.
   Add a set here: four colours that run into each other in a loop. */
export const SETS: { name: string; colors: string[]; white?: boolean }[] = [
  { name: 'Aurora', colors: ['#00d5ff', '#4b5dff', '#b03cff', '#ff3ea5'] },
  { name: 'Sunset', colors: ['#ff7a1a', '#ff2e63', '#c026ff', '#ff4d2e'] },
  { name: 'Matrix', colors: ['#00ff7b', '#00c9a7', '#3dff3d', '#00a3ff'] },
  { name: 'Rainbow', colors: ['#ff2a2a', '#ffd000', '#00e676', '#2f7bff'] },
  { name: 'White light', colors: ['#ffe9cc', '#fff1de', '#ffe3bd', '#fff4e6'], white: true }, // the hexagons become the room's normal lamp
]
/** how strong each brightness step is; every set of colours remembers its own step */
export const STEPS = [0.28, 0.6, 1, 1.35, 1.75]
type State = { i: number; night: boolean; steps: number[] } // steps = the brightness step of each set; i = -1: off; night = it stays night, whatever the clock says
let s: State = { i: 0, night: false, steps: SETS.map(() => 2) }
const subs = new Set<() => void>()
const set = (p: Partial<State>) => { s = { ...s, ...p }; subs.forEach((f) => f()) }
export const rgb = {
  get: () => s,
  pick(i: number) { set({ i }) },
  next() { set({ i: s.i + 1 >= SETS.length ? -1 : s.i + 1 }) },
  /** brighter (1) or dimmer (-1), for the lights that are on; brighter also wakes them up */
  dim(d: number) {
    if (s.i < 0) { if (d > 0) set({ i: 0 }); return }
    set({ steps: s.steps.map((v, k) => (k === s.i ? Math.min(STEPS.length - 1, Math.max(0, v + d)) : v)) })
  },
  night() { set({ night: !s.night }) },
}
export const useRGB = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f) } }, rgb.get)

/* shared by all the light materials */
export const U = {
  uC: { value: SETS[0].colors.map((c) => new THREE.Color(c)) },
  uT: { value: 0 }, // where the colours are in their loop
  uK: { value: 0 }, // brightness
  uW: { value: 0 }, // 1 = white light: the hexagons shine, the strips step back
}
/** the same flow for the real lamps that light the room; p = place in the loop, 0..1 */
export function flow(p: number, out: THREE.Color) {
  const x = ((((p + U.uT.value) % 1) + 1) % 1) * 4, i = Math.floor(x) % 4, f = x - Math.floor(x)
  return out.copy(U.uC.value[i]).lerp(U.uC.value[(i + 1) % 4], f * f * (3 - 2 * f))
}
