import { useMemo } from 'react'
import * as THREE from 'three'
import { U } from './rgb'

/* A show case of thick glass on a lit base. The glass is clear; a soft line of light runs along the base and the top rim. Stands on y = 0. */
const FOOT = 0.018, R = 0.034 // height of the base, radius of the corners
type P = { w: number; h: number; d: number; children?: React.ReactNode }

function outline(w: number, d: number, r: number) {
  const s = new THREE.Shape(), x = w / 2, y = d / 2
  s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -Math.PI / 2, 0, false); s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, Math.PI / 2, false)
  s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI, false); s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5, false)
  return s
}
/** the glass wall all the way round; uv.x = way round, uv.y = height */
function wall(w: number, d: number, r: number, y0: number, y1: number) {
  const pts = outline(w, d, r).getSpacedPoints(220), n = pts.length - 1, pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = []
  for (let i = 0; i <= n; i++) {
    const p = pts[i % n], cx = THREE.MathUtils.clamp(p.x, -w / 2 + r, w / 2 - r), cy = THREE.MathUtils.clamp(p.y, -d / 2 + r, d / 2 - r), v = new THREE.Vector2(p.x - cx, p.y - cy).normalize()
    for (const [y, t] of [[y0, 0], [y1, 1]]) { pos.push(p.x, y, -p.y); nor.push(v.x, 0, -v.y); uv.push(i / n, t) }
    if (i < n) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3) }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx)
  return g
}
const FLOW = /* glsl */ `uniform vec3 uC[4]; uniform float uT, uK; varying vec2 vUv; varying vec3 vN, vE, vP;
vec3 flow(float p){ float x=fract(p+uT)*4.; int i=int(floor(x)); float f=smoothstep(0.,1.,fract(x)); vec3 a=i==0?uC[0]:i==1?uC[1]:i==2?uC[2]:uC[3]; vec3 b=i==0?uC[1]:i==1?uC[2]:i==2?uC[3]:uC[0]; return mix(a,b,f); }`
/* each returns: hue, g = how much light is in the glass here, w = how white it is */
const LOOK = {
  wall: 'float y=vUv.y; float corner=pow(f,4.5); float g=exp(-y*16.)*.1+corner*.07+.003; float s=vP.x*.8+vP.y*.55-vP.z*.4; float shine=smoothstep(.0,.012,s-.12)*smoothstep(.0,.012,.165-s)+.5*smoothstep(.0,.008,s-.178)*smoothstep(.0,.008,.19-s); float w=shine*.009+corner*.02; vec3 hue=flow(.45+vUv.x*.5+y*.22);',
  lid: 'float g=.01+f*.03; float w=.005+f*.01; vec3 hue=flow(.67+vP.x*.9);',
  edge: 'float g=.42; float w=.05; vec3 hue=flow(.67+vUv.x*.5);',
}
function make(look: keyof typeof LOOK, side: THREE.Side) {
  return new THREE.ShaderMaterial({
    uniforms: { uC: U.uC, uT: U.uT, uK: U.uK }, side, transparent: true, depthWrite: false, toneMapped: false, premultipliedAlpha: true,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: 'varying vec2 vUv; varying vec3 vN, vE, vP; void main(){ vUv=uv; vP=position; vec4 q=modelViewMatrix*vec4(position,1.); vN=normalMatrix*normal; vE=-q.xyz; gl_Position=projectionMatrix*q; }',
    fragmentShader: `${FLOW} void main(){ float f=1.-abs(dot(normalize(vN),normalize(vE))); ${LOOK[look]}
      float k=.16+min(uK,1.5)*.84; vec3 c=hue*g*k+vec3(w)*(.35+.65*k); float a=clamp(g*.75*min(k*1.5,1.)+w*.5+.012,0.,.92); gl_FragColor=vec4(c,a);
      #include <colorspace_fragment>
    }`,
  })
}
const none = () => null
export default function GlassBox({ w, h, d, children }: P) {
  const s = useMemo(() => {
    const flat = (x: THREE.Shape, y: number) => new THREE.ShapeGeometry(x, 24).rotateX(-Math.PI / 2).translate(0, y, 0)
    return {
      foot: new THREE.ExtrudeGeometry(outline(w, d, R), { depth: FOOT - 0.004, bevelEnabled: true, bevelSize: 0.002, bevelThickness: 0.002, bevelOffset: -0.002, curveSegments: 20 }).rotateX(-Math.PI / 2).translate(0, 0.002, 0),
      outer: wall(w, d, R, FOOT, h), inner: wall(w - 0.014, d - 0.014, R - 0.007, FOOT, h - 0.007),
      rimTop: wall(w + 0.0006, d + 0.0006, R, h - 0.005, h), rimLow: wall(w + 0.0012, d + 0.0012, R, FOOT - 0.005, FOOT), lid: flat(outline(w, d, R), h),
      back: make('wall', THREE.BackSide), front: make('wall', THREE.FrontSide), top: make('lid', THREE.DoubleSide), edgeB: make('edge', THREE.BackSide), edgeF: make('edge', THREE.FrontSide),
    }
  }, [w, h, d])
  const layer = (g: THREE.BufferGeometry, m: THREE.Material, o: number) => <mesh geometry={g} material={m} renderOrder={o} raycast={none} />
  return (
    <group>
      <mesh geometry={s.foot} castShadow receiveShadow><meshStandardMaterial color="#16181c" metalness={0.5} roughness={0.35} /></mesh>
      {layer(s.rimTop, s.edgeB, 3)}{layer(s.outer, s.back, 3)}{layer(s.inner, s.front, 5)}{layer(s.outer, s.front, 6)}{layer(s.lid, s.top, 7)}{layer(s.rimTop, s.edgeF, 8)}{layer(s.rimLow, s.edgeF, 8)}
      <group position={[0, FOOT, 0]}>{children}</group>
    </group>
  )
}
