import { useSyncExternalStore } from 'react'
import type { Info, Send } from './YouTube'
/* The music plays on the TV (Music tab) and keeps going while the visitor looks around.
   A track is either a file in public/music (only music that is free to share) or a YouTube id (`yt`), played by YouTube's own player. */
type Track = { name: string; by: string; file?: string; yt?: string }
const LFM = 'Loyalty Freak Music'
export const TRACKS: Track[] = [
  { yt: '_e2zsZGYQ_g', name: 'The End of the World', by: 'Sienna Spiro' },
  { file: 'drowning-in-your-smile', name: 'Drowning in your smile', by: LFM },
  { file: 'dancing-in-the-street', name: 'Dancing in the street', by: LFM },
  { file: 'aeroplane', name: 'Aeroplane', by: LFM },
  { file: 'glad-you-are-here', name: 'I’m glad you are here with me', by: LFM },
  { file: 'sugar-and-coffee', name: 'Sugar and coffee', by: LFM },
]
type State = { i: number; playing: boolean; used: boolean; t: number; len: number; vol: number; bad: boolean } // used = the YouTube player is loaded
let s: State = { i: 0, playing: false, used: false, t: 0, len: 0, vol: 0.7, bad: false }
const subs = new Set<() => void>(), starts = new Set<() => void>()
const set = (p: Partial<State>) => { s = { ...s, ...p }; subs.forEach((f) => f()) }
let el: HTMLAudioElement | null = null, yt: Send | null = null
const now = () => TRACKS[s.i]
function audio() {
  if (el) return el
  const a = (el = new Audio())
  a.volume = s.vol
  a.ontimeupdate = () => { if (now().file) set({ t: a.currentTime }) }
  a.onloadedmetadata = () => { if (now().file) set({ len: a.duration }) }
  a.onpause = () => { if (now().file) set({ playing: false }) }
  a.onended = () => music.go(s.i + 1)
  a.onerror = () => { if (now().file) set({ playing: false, bad: true }) }
  return a
}
const play = () => {
  const k = now()
  starts.forEach((f) => f())
  set({ playing: true, bad: false })
  if (k.yt) { if (s.used) yt?.('playVideo'); else set({ used: true }); return }
  const a = audio(), src = `${import.meta.env.BASE_URL}music/${k.file}.mp3`
  if (!a.src.endsWith(src)) a.src = src
  a.play().catch(() => set({ playing: false }))
}
const pause = () => { if (now().yt) { yt?.('pauseVideo'); set({ playing: false }) } else el?.pause() }
export const music = {
  toggle() { if (s.playing) pause(); else play() },
  /** stop, and take the YouTube player off the screen */
  rest() { if (s.playing) pause(); if (now().yt) { yt = null; set({ used: false, t: 0 }) } },
  /** mark another song without starting it */
  pick(i: number) { el?.pause(); yt = null; set({ i: (i + TRACKS.length) % TRACKS.length, t: 0, len: 0, used: false, playing: false, bad: false }) },
  go(i: number) { el?.pause(); yt = null; set({ i: (i + TRACKS.length) % TRACKS.length, t: 0, len: 0, used: false }); play() },
  seek(t: number) { if (now().yt) yt?.('seekTo', t, true); else audio().currentTime = t; set({ t }) },
  volume(v: number) { set({ vol: v }); yt?.('setVolume', v * 100); if (el) el.volume = v },
  get: () => s,
  onPlay(f: () => void) { starts.add(f) },
  ytReady(send: Send) { yt = send; send('setVolume', s.vol * 100); if (!s.playing) send('pauseVideo') },
  ytInfo(i: Info) {
    if (i.playerState === 0) { music.go(s.i + 1); return }
    const p: Partial<State> = {}
    if (i.currentTime !== undefined) p.t = i.currentTime
    if (i.duration) p.len = i.duration
    if (i.playerState === 1) p.playing = true
    if (i.playerState === 2) p.playing = false
    if (Object.keys(p).length) set(p)
  },
}
export const useMusic = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f) } }, music.get)
