import { useEffect, useRef } from 'react'
import { TOUCH } from './touch'
import { line } from './purr'
import { meow } from './meow'
import { tv } from './tv'

/* The sample game on the TV: an orange cat runs over the roofs of the city at night. One button: jump, and once more in the air.
   Space, arrow up, a click on the screen, or the A / cross button of a real gamepad. Everything is drawn here, no files. */
const W = 960, H = 540, FLOOR = 408, CAT = 210, G = 2300, JUMP = -800, KEY = 'whoami-cat-best'
export const pad = { pressed: 0, busy: false } // when the button was last pressed: the controller in the hand follows
type Roof = { x: number; w: number; y: number; hue: number }
type Thing = { x: number; y: number; kind: 'fish' | 'box' | 'bird'; got?: boolean; w: number; h: number }
type Bit = { x: number; y: number; vx: number; vy: number; life: number; c: string }
const rnd = (a: number, b: number) => a + Math.random() * (b - a)

function beep(from: number, to: number, len: number, type: OscillatorType = 'triangle', loud = 0.12) {
  const ctx = line(), o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime, v = (loud * tv.get().vol) / 70
  void ctx.resume(); if (v <= 0) return
  o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + len)
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len)
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + len)
}

/** plays on a canvas; sharp = its pixels per unit of the game */
export function useGame(canvas: () => HTMLCanvasElement, sharp: number) {
  useEffect(() => {
    const el = canvas(), g = el.getContext('2d')!
    g.setTransform(sharp, 0, 0, sharp, 0, 0)
    let mode: 'ready' | 'run' | 'over' = 'ready', best = 0
    try { best = Number(localStorage.getItem(KEY)) || 0 } catch { /* no storage: the best score lasts until the page closes */ }
    let y = FLOOR, vy = 0, air = 0, speed = 330, far = 0, fish = 0, t = 0, squash = 0, ended = 0, shake = 0, roofs: Roof[] = [], things: Thing[] = [], bits: Bit[] = [], newBest = false
    const towers = [0, 1].map((k) => Array.from({ length: 16 }, (_, i) => ({ x: i * 90, w: rnd(60, 100), h: k ? rnd(90, 230) : rnd(150, 310), s: Math.random() * 1000 })))
    const stars = Array.from({ length: 70 }, () => [rnd(0, W), rnd(0, 280), rnd(0.5, 1.6), rnd(0, 6)])

    const more = () => {
      const last = roofs[roofs.length - 1], gap = rnd(70, 95) + Math.min(110, (speed - 330) * 0.42), w = rnd(420, 860)
      const r = { x: last.x + last.w + gap, w, y: Math.min(450, Math.max(330, last.y + rnd(-55, 55))), hue: rnd(215, 275) }
      roofs.push(r)
      for (let i = 0; i < 3; i++) things.push({ x: last.x + last.w + gap * (0.2 + i * 0.3), y: Math.min(last.y, r.y) - 105 - (i === 1 ? 26 : 0), kind: 'fish', w: 30, h: 18 }) // fish over the gap show the way
      let x = r.x + rnd(210, 300)
      while (x < r.x + w - 150) {
        const bird = far > 900 && Math.random() < 0.35
        if (bird) things.push({ x, y: r.y - rnd(78, 100), kind: 'bird', w: 40, h: 22 })
        else { const h = rnd(34, 54); things.push({ x, y: r.y - h, kind: 'box', w: rnd(38, 58), h }) ; if (Math.random() < 0.6) things.push({ x: x + 10, y: r.y - h - 78, kind: 'fish', w: 30, h: 18 }) }
        x += rnd(300, 440) + (speed - 330) * 0.5
      }
    }
    const reset = () => { y = FLOOR; vy = 0; air = 0; speed = 330; far = 0; fish = 0; bits = []; things = []; newBest = false; roofs = [{ x: -100, w: 1150, y: FLOOR, hue: 240 }]; more(); more() }
    reset()
    const press = () => {
      pad.pressed = performance.now()
      if (mode === 'ready' || (mode === 'over' && performance.now() - ended > 500)) { reset(); mode = 'run'; beep(330, 660, 0.12); return }
      if (mode !== 'run' || air >= 2) return
      vy = air ? JUMP * 0.86 : JUMP; air++; squash = -0.22
      beep(air > 1 ? 520 : 380, air > 1 ? 940 : 720, 0.13)
      for (let i = 0; i < 6; i++) bits.push({ x: CAT, y, vx: rnd(-160, 20), vy: rnd(-60, 20), life: 0.4, c: '#c9c3e6' })
    }
    const crash = () => {
      mode = 'over'; ended = performance.now(); shake = 0.35; beep(210, 60, 0.3, 'sawtooth', 0.09); void meow()
      const score = Math.floor(far / 10) + fish * 10
      if (score > best) { best = score; newBest = true; try { localStorage.setItem(KEY, String(best)) } catch { /* see above */ } }
    }
    const step = (dt: number) => {
      t += dt; squash *= Math.exp(-dt * 9); shake = Math.max(0, shake - dt)
      bits = bits.filter((b) => (b.life -= dt) > 0); bits.forEach((b) => { b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 300 * dt })
      if (mode !== 'run') return
      speed = Math.min(720, speed + dt * 7); far += speed * dt
      const before = y, floor = roofs.find((r) => CAT + 20 > r.x && CAT - 22 < r.x + r.w)
      roofs.forEach((r) => { r.x -= speed * dt }); things.forEach((a) => { a.x -= (speed + (a.kind === 'bird' ? 70 : 0)) * dt })
      vy += G * dt; y += vy * dt
      if (floor && vy >= 0 && before <= floor.y + 12 && y >= floor.y) { if (vy > 260) { squash = 0.2; beep(140, 90, 0.06, 'sine', 0.08) } y = floor.y; vy = 0; air = 0 } else if (!air && y > (floor?.y ?? 0) + 2) air = 1
      if (y > H + 60) { crash(); return }
      for (const a of things) {
        if (a.got) continue
        const hit = CAT + 26 > a.x && CAT - 24 < a.x + a.w && y - 4 > a.y && y - 40 < a.y + a.h
        if (!hit) continue
        if (a.kind === 'fish') { a.got = true; fish++; beep(880, 1320, 0.1, 'sine'); for (let i = 0; i < 8; i++) bits.push({ x: a.x + 14, y: a.y + 8, vx: rnd(-120, 120), vy: rnd(-160, 40), life: 0.5, c: '#ffd166' }) }
        else { crash(); return }
      }
      while (roofs[0].x + roofs[0].w < -80) roofs.shift()
      things = things.filter((a) => a.x > -80 && !a.got)
      while (roofs[roofs.length - 1].x < W + 300) more()
    }
    const cat = (cx: number, cy: number) => {
      const run = mode === 'run' && !air, p = t * 17, up = air > 0 && mode !== 'ready'
      g.save(); g.translate(cx, cy); g.rotate(up ? Math.max(-0.35, Math.min(0.4, vy / 2200)) : 0); g.scale(1 + squash, 1 - squash)
      const fur = '#f08a2c', dark = '#c9641a'; g.lineCap = g.lineJoin = 'round'
      g.strokeStyle = fur; g.lineWidth = 7; g.beginPath(); g.moveTo(-24, -22); g.quadraticCurveTo(-46, -24 + Math.sin(t * 6) * 5, -44, -44 + Math.sin(t * 6 + 1) * 6); g.stroke()
      g.lineWidth = 6.5;
      ([[-17, 0], [-11, 2.6], [12, 1.4], [18, 4]] as const).forEach(([x, o], i) => { const s = up ? (i < 2 ? -9 : 9) : run ? Math.sin(p + o) * 10 : 0; g.strokeStyle = i % 2 ? fur : dark; g.beginPath(); g.moveTo(x, -14); g.lineTo(x + s, up ? -5 : -3 - (run ? Math.max(0, Math.cos(p + o)) * 5 : 0)); g.stroke() })
      g.fillStyle = fur; g.beginPath(); g.ellipse(-1, -21, 26, 12.5, 0, 0, 7); g.fill()
      g.strokeStyle = dark; g.lineWidth = 3.2; [-14, -5, 4].forEach((x) => { g.beginPath(); g.moveTo(x, -32.5); g.lineTo(x - 2, -23); g.stroke() })
      g.fillStyle = '#fff3e2'; g.beginPath(); g.ellipse(2, -13, 15, 4.5, 0, 0, 7); g.fill()
      g.translate(25, -34); g.fillStyle = fur; g.beginPath(); g.moveTo(-10, -7); g.lineTo(-8, -20); g.lineTo(0, -11); g.moveTo(3, -11); g.lineTo(10, -20); g.lineTo(12, -6); g.fill()
      g.beginPath(); g.ellipse(1, 0, 14, 12, 0, 0, 7); g.fill(); g.fillStyle = '#fff3e2'; g.beginPath(); g.ellipse(6, 5, 7.5, 5, 0, 0, 7); g.fill()
      g.fillStyle = '#1b1420'
      if (mode === 'over') { g.strokeStyle = '#1b1420'; g.lineWidth = 2; [-1, 9].forEach((x) => { g.beginPath(); g.moveTo(x - 2.5, -4.5); g.lineTo(x + 2.5, 0.5); g.moveTo(x + 2.5, -4.5); g.lineTo(x - 2.5, 0.5); g.stroke() }) }
      else [-1, 9].forEach((x) => { g.beginPath(); g.ellipse(x, -2, 2.3, t % 3.4 < 0.12 ? 0.4 : 3.2, 0, 0, 7); g.fill() })
      g.fillStyle = '#e8627a'; g.beginPath(); g.ellipse(7, 3, 2.2, 1.5, 0, 0, 7); g.fill()
      g.restore()
    }
    const words = (s: string, x: number, yy: number, size: number, c = '#fff', a: CanvasTextAlign = 'center', w = 600) => { g.font = `${w} ${size}px Jost, system-ui, sans-serif`; g.textAlign = a; g.fillStyle = c; g.fillText(s, x, yy) }
    const draw = () => {
      g.save(); if (shake) g.translate(rnd(-6, 6) * shake * 3, rnd(-6, 6) * shake * 3)
      const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#120b36'); sky.addColorStop(0.55, '#4b2a7b'); sky.addColorStop(1, '#ff7a6b'); g.fillStyle = sky; g.fillRect(-20, -20, W + 40, H + 40)
      stars.forEach(([x, yy, r, o]) => { g.globalAlpha = 0.45 + 0.4 * Math.sin(t * 2 + o); g.fillStyle = '#fff'; g.beginPath(); g.arc(x, yy, r, 0, 7); g.fill() }); g.globalAlpha = 1
      g.fillStyle = 'rgba(255,236,200,.13)'; g.beginPath(); g.arc(735, 135, 92, 0, 7); g.fill(); g.fillStyle = '#ffeccb'; g.beginPath(); g.arc(735, 135, 58, 0, 7); g.fill()
      towers.forEach((row, k) => row.forEach((b) => {
        const x = ((((b.x - far * (k ? 0.22 : 0.1)) % 1440) + 1440) % 1440) - 120, top = H - b.h - (k ? 40 : 90)
        g.fillStyle = k ? '#2a1a56' : '#3e2570'; g.fillRect(x, top, b.w, H)
        g.fillStyle = k ? 'rgba(255,214,120,.8)' : 'rgba(255,200,150,.35)'
        for (let i = 0; i < 5; i++) for (let j = 0; j < 14; j++) if ((Math.sin(b.s + i * 12.9 + j * 78.2) * 43758) % 1 > 0.35 && 10 + i * 17 < b.w - 12) g.fillRect(x + 10 + i * 17, top + 14 + j * 21, 8, 10)
      }))
      roofs.forEach((r) => {
        g.fillStyle = `hsl(${r.hue} 38% 17%)`; g.fillRect(r.x, r.y, r.w, H); g.fillStyle = `hsl(${r.hue} 42% 33%)`; g.fillRect(r.x - 7, r.y, r.w + 14, 13); g.fillStyle = 'rgba(255,190,170,.55)'; g.fillRect(r.x - 7, r.y, r.w + 14, 2.5)
        g.fillStyle = 'rgba(255,208,120,.7)'; for (let x = 26; x < r.w - 40; x += 62) for (let yy = 40; yy < 200; yy += 52) if (Math.sin(r.hue * 9 + x * 3 + yy) > -0.1) g.fillRect(r.x + x, r.y + yy, 24, 26)
      })
      things.forEach((a) => {
        g.save(); g.translate(a.x, a.y)
        if (a.kind === 'fish') { g.translate(15, 9 + Math.sin(t * 5 + a.x * 0.02) * 4); g.shadowColor = '#ffd166'; g.shadowBlur = 24; g.fillStyle = '#ffd166'; g.beginPath(); g.ellipse(2, 0, 12, 7, 0, 0, 7); g.moveTo(-8, 0); g.lineTo(-17, -7); g.lineTo(-17, 7); g.fill(); g.shadowBlur = 0; g.fillStyle = '#5b3a00'; g.beginPath(); g.arc(8, -1.5, 1.7, 0, 7); g.fill() }
        else if (a.kind === 'box') { g.fillStyle = '#9aa3b8'; g.fillRect(0, 0, a.w, a.h); g.fillStyle = '#c9d0e0'; g.fillRect(0, 0, a.w, 4); g.fillStyle = '#4a5169'; g.beginPath(); g.arc(a.w / 2, a.h / 2 + 2, Math.min(a.w, a.h) * 0.36, 0, 7); g.fill(); g.strokeStyle = '#9aa3b8'; g.lineWidth = 3; for (let i = 0; i < 3; i++) { const q = t * 9 + (i * Math.PI) / 1.5, r = Math.min(a.w, a.h) * 0.3; g.beginPath(); g.moveTo(a.w / 2, a.h / 2 + 2); g.lineTo(a.w / 2 + Math.cos(q) * r, a.h / 2 + 2 + Math.sin(q) * r); g.stroke() } }
        else { const f = Math.sin(t * 13) * 13; g.translate(20, 11); g.fillStyle = '#17102e'; g.beginPath(); g.ellipse(0, 0, 15, 7.5, 0, 0, 7); g.moveTo(-2, -2); g.lineTo(9, -f - 4); g.lineTo(14, 0); g.moveTo(-14, -1); g.lineTo(-25, -4); g.lineTo(-13, 5); g.fill(); g.fillStyle = '#ff9d4a'; g.beginPath(); g.moveTo(-14, -3); g.lineTo(-23, 0); g.lineTo(-14, 2); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(-9, -2.5, 1.8, 0, 7); g.fill() }
        g.restore()
      })
      bits.forEach((b) => { g.globalAlpha = Math.min(1, b.life * 2.5); g.fillStyle = b.c; g.beginPath(); g.arc(b.x, b.y, 3.2, 0, 7); g.fill() }); g.globalAlpha = 1
      cat(CAT, y); g.restore()
      if (mode === 'run') { words(String(Math.floor(far / 10) + fish * 10), 34, 58, 44, '#fff', 'left'); words(`Best ${best}`, W - 34, 52, 26, 'rgba(255,255,255,.75)', 'right', 500) }
      else {
        g.fillStyle = 'rgba(12,6,34,.45)'; g.fillRect(0, 0, W, H)
        const score = Math.floor(far / 10) + fish * 10
        words(mode === 'ready' ? 'Rooftop Cat' : newBest ? `New best: ${score}` : String(score), W / 2, 205, 84)
        words(mode === 'ready' ? 'Jump over the gaps and catch the fish.' : newBest ? 'The cat is proud of you.' : `Best ${best}`, W / 2, 256, 31, 'rgba(255,255,255,.88)', 'center', 500)
        words(TOUCH ? 'Tap anywhere to jump, twice for a double jump' : 'Press space to jump, twice for a double jump', W / 2, 312, 27, '#ffd166', 'center', 500)
        if (TOUCH) words('To stop, tap the controller', W / 2, 356, 27, 'rgba(255,255,255,.88)', 'center', 500)
      }
    }
    let raf = 0, last = performance.now(), rest = 0, held = false
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop)
      const b = !!navigator.getGamepads?.().find((p) => p?.buttons[0]?.pressed); if (b && !held) press(); held = b
      rest = Math.min(0.1, rest + (now - last) / 1000); last = now
      while (rest > 1 / 120) { step(1 / 120); rest -= 1 / 120 }
      draw()
    }
    raf = requestAnimationFrame(loop)
    const key = (e: KeyboardEvent) => { if (!['Space', 'ArrowUp', 'KeyW', 'Enter'].includes(e.code)) return; e.preventDefault(); if (!e.repeat) press() }
    window.addEventListener('keydown', key); 
    // a finger does not aim: on a phone a tap anywhere jumps. busy = this tap belongs to the game, so the controller stays in the hands (see Pad)
    const tap = (e: PointerEvent) => {
      if ((e.target as Element).closest?.('button, a')) return
      pad.busy = mode === 'run' || (mode === 'over' && performance.now() - ended < 700)
      press()
    }
    const on: EventTarget = TOUCH ? window : el, hit = (TOUCH ? tap : press) as EventListener
    on.addEventListener('pointerdown', hit)
    if (import.meta.env.DEV) Object.assign(window, { game: { press, get: () => ({ mode, far, fish, y, air, next: things.filter((a) => a.kind !== 'fish' && a.x > CAT - 20).sort((a, c) => a.x - c.x)[0], roof: roofs.find((r) => r.x + r.w > CAT - 20), speed }) } })
    return () => { cancelAnimationFrame(raf); window.removeEventListener('keydown', key); on.removeEventListener('pointerdown', hit); pad.busy = false }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
}
export default function Game() {
  const canvas = useRef<HTMLCanvasElement>(null)
  useGame(() => canvas.current!, 2)
  return <canvas ref={canvas} width={W * 2} height={H * 2} role="img" aria-label="Rooftop Cat, a jumping game. Press space to jump." />
}
