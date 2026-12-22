import * as THREE from 'three'
/* A model or picture that fails to download is tried again a few times before giving up (weak wifi, network change). */
type Load = (this: unknown, url: string, ok?: (d: never) => void, prog?: (e: ProgressEvent) => void, err?: (e: unknown) => void) => unknown
for (const L of [THREE.FileLoader, THREE.ImageLoader]) {
  const proto = L.prototype as unknown as { load: Load }
  const load = proto.load
  const attempt = (self: unknown, n: number, ...[url, ok, prog, err]: Parameters<Load>): unknown =>
    load.call(self, url, ok, prog, (e) => { if (n < 5) setTimeout(() => attempt(self, n + 1, url, ok, prog, err), 300 * 2 ** n); else err?.(e) })
  proto.load = function (url, ok, prog, err) { return attempt(this, 0, url, ok, prog, err) }
}
