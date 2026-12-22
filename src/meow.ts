import { line, sound } from './purr'
/* Real recordings of one small cat (public/cat, see the README for the source). */
const MEOWS = Array.from({ length: 5 }, (_, i) => `meow${i + 1}`)
let before = ''
/** Loads the sounds early, so the first click is answered at once. */
export const listen = () => { MEOWS.forEach((m) => void sound(m)) }

/** One, two or three meows, never the same one twice in a row. Tells when each starts and ends (seconds from now), so the mouth can follow. */
export async function meow(): Promise<[number, number][]> {
  const ctx = line(), dice = Math.random(), many = dice < 0.45 ? 1 : dice < 0.78 ? 2 : 3, times: [number, number][] = []
  void ctx.resume()
  let at = 0.03
  for (let i = 0; i < many; i++) {
    const left = MEOWS.filter((m) => m !== before), name = left[Math.floor(Math.random() * left.length)], b = await sound(name)
    if (!b) return times
    before = name
    const s = ctx.createBufferSource(), g = ctx.createGain(), speed = 0.97 + Math.random() * 0.06, len = b.duration / speed
    s.buffer = b; s.playbackRate.value = speed; g.gain.value = 0.55
    s.connect(g).connect(ctx.destination); s.start(ctx.currentTime + at)
    times.push([at, at + len]); at += len + 0.15 + Math.random() * 0.35
  }
  return times
}
