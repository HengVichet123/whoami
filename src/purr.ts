/* The cat's sounds: loading them, and the purr (a real recording, played in a loop while it is stroked). */
let ctx: AudioContext | null = null, out: GainNode | null = null, asked = false
export const line = () => (ctx ??= new AudioContext())
const files = new Map<string, Promise<AudioBuffer | null>>()
export function sound(name: string) {
  let f = files.get(name)
  if (!f) {
    f = fetch(`${import.meta.env.BASE_URL}cat/${name}.mp3`).then((r) => r.arrayBuffer()).then((b) => line().decodeAudioData(b)).catch(() => { files.delete(name); return null })
    files.set(name, f)
  }
  return f
}
export function purr(level: number) {
  if (out) { out.gain.setTargetAtTime(level * 0.7, line().currentTime, 0.25); return }
  if (asked || level < 0.15 || !navigator.userActivation?.hasBeenActive) return // browsers allow sound only after the first click
  asked = true
  void sound('purr').then((b) => {
    asked = false
    if (!b || out) return
    const c = line(), s = c.createBufferSource(); void c.resume()
    out = c.createGain(); out.gain.value = 0
    s.buffer = b; s.loop = true; s.loopStart = 0.1; s.loopEnd = b.duration - 0.1
    s.connect(out).connect(c.destination); s.start()
  })
}
