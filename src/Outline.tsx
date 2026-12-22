import { useEffect, useMemo, useRef, type RefObject } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'

/* A soft light along the real silhouette of a thing (no box). A hidden mask holds the thing twice:
   red = the part you can see, green = its whole shape. The screen lights up next to red, never on green,
   so the light stays behind whatever stands in front of the thing. */
export default function Outline({ of }: { of: RefObject<THREE.Object3D> }) {
  const room = useThree((s) => s.scene)
  const { scene, mats, target, quad } = useMemo(() => {
    const target = new THREE.WebGLRenderTarget(1, 1, { samples: 4 })
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
      uniforms: { mask: { value: target.texture }, px: { value: new THREE.Vector2() }, k: { value: 0 } },
      vertexShader: 'varying vec2 u; void main() { u = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `
        varying vec2 u; uniform sampler2D mask; uniform vec2 px; uniform float k;
        float ring(float r) { float s = 0.0; for (int i = 0; i < 16; i++) { float a = float(i) * 0.3926991; s += texture2D(mask, u + vec2(cos(a), sin(a)) * r * px).r; } return s / 16.0; }
        void main() {
          float inside = texture2D(mask, u).g;
          float line = smoothstep(0.02, 0.3, ring(2.0));
          float glow = ring(4.0) * 0.4 + ring(8.0) * 0.35 + ring(13.0) * 0.25;
          float a = max(line * 0.95, glow * 0.9) * (1.0 - inside) * k;
          if (a < 0.004) discard;
          gl_FragColor = vec4(mix(vec3(0.36, 0.78, 1.0), vec3(1.0), line * 0.75), a);
        }`,
    })
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat)
    quad.frustumCulled = false; quad.renderOrder = 999; quad.raycast = () => {}
    return { scene: new THREE.Scene(), mats: {
      front: new THREE.MeshBasicMaterial({ color: '#000', side: THREE.DoubleSide, toneMapped: false }),
      seen: new THREE.MeshBasicMaterial({ color: '#f00', side: THREE.DoubleSide, toneMapped: false }),
      whole: new THREE.MeshBasicMaterial({ color: '#0f0', side: THREE.DoubleSide, toneMapped: false, depthTest: false, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending }),
    }, target, quad }
  }, [])

  const moving = useRef<[THREE.Mesh, THREE.Mesh][]>([]) // the thing may move while it is lit (the remote, the curtains): the mask follows
  useEffect(() => {
    const own = new Set<THREE.Object3D>()
    const add = (m: THREE.Mesh, mat: THREE.Material) => {
      const c = new THREE.Mesh(m.geometry, mat)
      c.matrixAutoUpdate = false; c.matrix.copy(m.matrixWorld)
      scene.add(c); if (mat !== mats.front) moving.current.push([m, c])
    }
    room.updateMatrixWorld()
    of.current?.traverse((o) => {
      const m = o as THREE.Mesh
      own.add(o)
      if (m.isMesh && m.visible && !(m.material as THREE.Material).transparent) { add(m, mats.seen); add(m, mats.whole) }
    })
    // everything solid inside the room can stand in front (the city outside cannot)
    const at = new THREE.Vector3()
    room.traverseVisible((o) => {
      const m = o as THREE.Mesh
      if (!m.isMesh || own.has(o) || (m as THREE.InstancedMesh).isInstancedMesh || Array.isArray(m.material) || m.material.transparent) return
      if (at.setFromMatrixPosition(m.matrixWorld).z > -2.7) add(m, mats.front)
    })
    return () => { scene.clear(); moving.current = [] }
  }, [of, room, scene, mats])
  useEffect(() => () => { target.dispose(); Object.values(mats).forEach((m) => m.dispose()); quad.geometry.dispose(); quad.material.dispose() }, [target, mats, quad])

  const tmp = useMemo(() => ({ size: new THREE.Vector2(), color: new THREE.Color() }), [])
  useFrame(({ gl, camera }, dt) => {
    gl.getDrawingBufferSize(tmp.size)
    if (target.width !== tmp.size.x || target.height !== tmp.size.y) target.setSize(tmp.size.x, tmp.size.y)
    const u = quad.material.uniforms, dpr = gl.getPixelRatio()
    u.px.value.set(dpr / tmp.size.x, dpr / tmp.size.y)
    u.k.value = Math.min(1, u.k.value + dt * 6) // fades in
    const was = gl.getRenderTarget(), alpha = gl.getClearAlpha(); gl.getClearColor(tmp.color)
    camera.updateMatrixWorld()
    moving.current.forEach(([m, c]) => c.matrix.copy(m.matrixWorld))
    gl.setRenderTarget(target); gl.setClearColor(0x000000, 1); gl.clear(); gl.render(scene, camera)
    gl.setRenderTarget(was); gl.setClearColor(tmp.color, alpha)
  })
  return <primitive object={quad} />
}
