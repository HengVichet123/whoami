import { useCallback, useRef, type ReactNode } from 'react'
import { Html } from '@react-three/drei'
import * as THREE from 'three'

/* On a phone, controls and words made of light are always as big as a finger needs, however far away their device is. They stay at the device, but never leave the screen.
   here = around the device; below = hangs below it; under = hangs below its point; low = at the bottom. On a phone held sideways all but `here` stand at the right side. */
const v = new THREE.Vector3(), lim = (x: number, a: number, b: number) => Math.max(a, Math.min(Math.max(a, b), x))
export default function Near({ at, place, z, children }: { at: [number, number, number]; place: 'here' | 'below' | 'under' | 'low'; z: [number, number]; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null)
  const calc = useCallback((o: THREE.Object3D, cam: THREE.Camera, { width: W, height: H }: { width: number; height: number }) => {
    v.setFromMatrixPosition(o.matrixWorld).project(cam)
    if ((place === 'here' || place === 'below') && (v.z > 1 || Math.abs(v.x) > 1.15 || Math.abs(v.y) > 1.3)) return [-9999, 0] // the device is out of sight
    const w = box.current?.offsetWidth ?? 300, h = box.current?.offsetHeight ?? 200, tall = H > W
    let x = ((v.x + 1) * W) / 2, y = ((1 - v.y) * H) / 2
    if (place !== 'here') { if (!tall) { x = W; y = H / 2 + 26 } else if (place === 'low') { x = W / 2; y = H } else y += h / 2 }
    return [lim(x, w / 2 + 12, W - w / 2 - 12) - w / 2, lim(y, h / 2 + 68, H - h / 2 - (tall && (place === 'here' || place === 'below') ? 92 : 14)) - h / 2]
  }, [place])
  return <Html position={at} zIndexRange={z} calculatePosition={calc}><div ref={box} className="near">{children}</div></Html>
}
