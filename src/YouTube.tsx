import { useEffect, useRef, useState } from 'react'
import { TOUCH } from './touch'
/* YouTube's own player, with the few remote commands the room needs. */
const HOST = 'https://www.youtube-nocookie.com'
// some phones only start a video when the player itself is tapped: until it runs, taps go to the player
export type Info = { currentTime?: number; duration?: number; playerState?: number }
export type Send = (func: string, ...args: unknown[]) => void
export default function YouTube({ id, title, controls = true, onReady, onInfo }: { id: string; title: string; controls?: boolean; onReady?: (send: Send) => void; onInfo?: (i: Info) => void }) {
  const f = useRef<HTMLIFrameElement>(null), cb = useRef({ onReady, onInfo })
  cb.current = { onReady, onInfo }
  const [ran, setRan] = useState(false)
  useEffect(() => {
    const post = (m: object) => f.current?.contentWindow?.postMessage(JSON.stringify(m), HOST)
    let known = false
    const hello = setInterval(() => { if (known) clearInterval(hello); else post({ event: 'listening', id: 1 }) }, 400)
    const hear = (e: MessageEvent) => {
      if (e.origin !== HOST || e.source !== f.current?.contentWindow) return
      let d: { info?: Info } = {}
      try { d = JSON.parse(e.data) } catch { return }
      if (!known) { known = true; cb.current.onReady?.((func, ...args) => post({ event: 'command', func, args })) }
      if (d.info?.playerState === 1) setRan(true)
      if (d.info && typeof d.info === 'object') cb.current.onInfo?.(d.info)
    }
    window.addEventListener('message', hear)
    return () => { clearInterval(hello); window.removeEventListener('message', hear) }
  }, [id])
  return <iframe ref={f} className={TOUCH && !ran ? 'tap' : undefined} title={title} src={`${HOST}/embed/${id}?autoplay=1&enablejsapi=1&rel=0&playsinline=1&controls=${controls ? 1 : 0}&origin=${encodeURIComponent(location.origin)}`}
    allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
}
