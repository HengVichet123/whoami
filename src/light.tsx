import { useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

/* The rule of the room: real things are lit by the room; digital things are made of light.
   So nothing digital has a solid surface: see-through, glowing edges, fine scan lines, no shadows. */
export const BLUE = '#5cc8ff'
export const time = { value: 0 } // shared clock, moved by LightClock
const SCAN = 'float scan() { return 0.8 + 0.2 * sin(gl_FragCoord.y * 1.55 - time * 5.0); }'

/** The clock of everything digital. */
export function LightClock() { useFrame(({ clock }) => { if (!still) time.value = clock.elapsedTime % 1000 }); return null }
const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** A solid shape turned into light: faint inside, bright where it curves away, a band of light travelling up. */
type Light = { color?: string; fill?: number; solid?: boolean } // solid = hides its own far side, for shapes you must recognise
export const lightMaterial = ({ color = BLUE, fill = 0.16, solid = false }: Light) => new THREE.ShaderMaterial({
    transparent: true, depthWrite: solid, side: solid ? THREE.FrontSide : THREE.DoubleSide, toneMapped: false,
    uniforms: { time, color: { value: new THREE.Color().setStyle(color, THREE.LinearSRGBColorSpace) }, fill: { value: fill } },
    vertexShader: 'varying vec3 p; varying float h; void main() { h = (modelMatrix * vec4(position, 1.0)).y; vec4 v = modelViewMatrix * vec4(position, 1.0); p = v.xyz; gl_Position = projectionMatrix * v; }',
    fragmentShader: `varying vec3 p; varying float h; uniform float time; uniform vec3 color; uniform float fill; ${SCAN}
      void main() {
        vec3 n = normalize(cross(dFdx(p), dFdy(p)));
        float rim = pow(1.0 - abs(dot(n, normalize(p))), 1.6);
        float band = smoothstep(0.93, 1.0, fract(h * 2.2 - time * 0.22));
        gl_FragColor = vec4(mix(color, vec3(1.0), rim * 0.45 + band * 0.4), clamp((fill + rim * 0.7 + band * 0.25) * scan(), 0.0, 0.95));
      }`,
  })
export function LightMat({ color, fill, solid }: Light) {
  const m = useMemo(() => lightMaterial({ color, fill, solid }), [color, fill, solid])
  return <primitive object={m} attach="material" />
}

/** A picture turned into light. Pages with a light background are inverted, so the ink glows and the paper is air. */
export function PictureMat({ map, invert, size, round = 0.012 }: { map: THREE.Texture; invert: boolean; size: [number, number]; round?: number }) {
  const [w, h] = size
  const m = useMemo(() => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false,
    uniforms: { time, map: { value: map }, inv: { value: invert ? 1 : 0 }, size: { value: new THREE.Vector2(w, h) }, r: { value: round } },
    vertexShader: 'varying vec2 u; void main() { u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec2 u; uniform float time; uniform sampler2D map; uniform float inv; uniform vec2 size; uniform float r; ${SCAN}
      void main() {
        vec2 q = abs((u - 0.5) * size) - size * 0.5 + r;
        float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
        if (d > 0.0) discard;
        vec3 c = pow(texture2D(map, u).rgb, vec3(1.0 / 2.2));
        float hi = max(c.r, max(c.g, c.b)), chroma = hi - min(c.r, min(c.g, c.b)), lum = dot(c, vec3(0.3, 0.6, 0.1));
        float ink = max(mix(lum, 1.0 - lum, inv), chroma);
        vec3 col = mix(vec3(0.62, 0.9, 1.0), c / max(hi, 0.01), smoothstep(0.25, 0.7, chroma) * 0.6);
        float edge = smoothstep(-0.0022, -0.0006, d), glow = smoothstep(-0.02, 0.0, d) * 0.22;
        vec3 air = vec3(0.05, 0.2, 0.36);
        float a = max(0.42, ink * 0.95) + glow;
        gl_FragColor = vec4(mix(mix(air, col, smoothstep(0.08, 0.75, ink)) + glow * vec3(0.3, 0.7, 1.0), vec3(0.6, 0.9, 1.0), edge), clamp(max(a, edge) * scan(), 0.0, 1.0));
      }`,
  }), [map, invert, w, h, round])
  return <primitive object={m} attach="material" />
}

/** The projection: a thin cone of light from the real thing to its digital piece. */
export function Beam({ apex, y, r, grow }: { apex: THREE.Vector3; y: number; r: number; grow: { value: number } }) {
  const [geo, mat] = useMemo(() => {
    const N = 48, pos: number[] = [], k: number[] = []
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2, b = ((i + 1) / N) * Math.PI * 2
      pos.push(...apex.toArray(), Math.cos(a) * r, y, Math.sin(a) * r, Math.cos(b) * r, y, Math.sin(b) * r); k.push(0, 1, 1)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('k', new THREE.Float32BufferAttribute(k, 1))
    return [g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, blending: THREE.AdditiveBlending,
      uniforms: { time, grow },
      vertexShader: 'attribute float k; varying float t; void main() { t = k; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying float t; uniform float time; uniform float grow;
        void main() { if (t > grow) discard; float w = 0.85 + 0.15 * sin(t * 60.0 - time * 6.0); gl_FragColor = vec4(0.3, 0.72, 1.0, mix(0.2, 0.05, t) * w); }`,
    })] as const
  }, [apex, y, r, grow])
  return <mesh geometry={geo} material={mat} raycast={() => null} />
}

/** The room steps back while something digital is open. */
export function Dim({ grow }: { grow: { value: number } }) {
  const mat = useMemo(() => new THREE.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false, toneMapped: false, uniforms: { grow },
    vertexShader: 'varying vec2 u; void main() { u = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: 'varying vec2 u; uniform float grow; void main() { gl_FragColor = vec4(0.01, 0.035, 0.08, grow * (0.4 + 0.22 * smoothstep(0.2, 0.8, distance(u, vec2(0.5))))); }',
  }), [grow])
  return <mesh material={mat} frustumCulled={false} renderOrder={900} raycast={() => null}><planeGeometry args={[2, 2]} /></mesh>
}
