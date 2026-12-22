import { useSyncExternalStore } from 'react'
import { TRAILERS } from './trailers'
import { music } from './music'
import type { Info, Send } from './YouTube'
/* The TV. It keeps its state while the visitor walks around. id = the trailer that is on, null = the menu; sel = the marked one in the menu.
   The menu has two tabs, trailers and music; music plays from its own tab and goes on while you look at the trailers.
   Two things control it: the real remote on the coffee table, and the light controls that the glasses show next to it. */
type State = { on: boolean; tab: 'trailers' | 'music'; id: string | null; sel: number; playing: boolean; vol: number; game: boolean; fill: boolean } // fill = the song that plays has the whole TV, not only a corner of the list
let s: State = { on: true, tab: 'trailers', id: null, sel: 0, playing: false, vol: 70, game: false, fill: false }
let yt: Send | null = null
const subs = new Set<() => void>()
const set = (p: Partial<State>) => { s = { ...s, ...p }; subs.forEach((f) => f()) }
const N = TRAILERS.length
export const tv = {
  play(i: number) { music.rest(); yt = null; set({ on: true, game: false, tab: 'trailers', sel: (i + N) % N, id: TRAILERS[(i + N) % N].id, playing: true }) },
  /** next or previous: another trailer while one is on, another song on the music tab, otherwise the mark in the menu */
  step(d: number) { if (!s.on || s.game) return; if (s.id) tv.play(s.sel + d)
    else if (s.tab === 'music') { const m = music.get(); (m.playing ? music.go : music.pick)(m.i + d) }
    else set({ sel: (s.sel + d + N) % N }) },
  ok() {
    if (!s.on || s.game) return
    if (!s.id) { if (s.tab === 'music') music.toggle(); else tv.play(s.sel); return }
    yt?.(s.playing ? 'pauseVideo' : 'playVideo'); set({ playing: !s.playing })
  },
  /** from a trailer or a song back to the list; on the list, over to the other tab */
  menu() { if (!s.on || s.game) return; if (s.id) { yt = null; set({ id: null, playing: false }) } else if (s.tab === 'music' && s.fill) set({ fill: false }); else tv.go(s.tab === 'music' ? 'trailers' : 'music') },
  filled(fill: boolean) { set({ fill }) },
  go(tab: State['tab']) { yt = null; set({ on: true, game: false, tab, id: null, playing: false, fill: false }) },
  /** the game console: the controller turns it on, putting the controller down turns it off */
  play5(game: boolean) { if (game) { music.rest(); yt = null; set({ on: true, game, id: null, playing: false }) } else if (s.game) set({ game }) },
  power() { if (s.on) music.rest(); yt = null; set({ on: !s.on, game: false, id: null, playing: false }) },
  louder(d: number) { const vol = Math.min(100, Math.max(0, s.vol + d)); yt?.('setVolume', vol); music.volume(vol / 100); set({ vol }) },
  get: () => s,
  ready(send: Send) { yt = send; send('setVolume', s.vol) },
  info(i: Info) {
    if (i.playerState === 0) tv.menu()
    else if (i.playerState === 1 && !s.playing) set({ playing: true })
    else if (i.playerState === 2 && s.playing) set({ playing: false })
  },
}
music.onPlay(() => { if (s.id || !s.on) tv.go('music'); set({ fill: true }) }) // one sound at a time
export const useTV = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f) } }, tv.get)
