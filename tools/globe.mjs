// Land dots for the globe (Natural Earth 110m, public domain) -> src/land.json, [lat, lon] pairs.
import { readFileSync, writeFileSync } from 'node:fs'
import { feature } from 'topojson-client'
import { geoContains } from 'd3-geo'
const w = JSON.parse(readFileSync('node_modules/world-atlas/land-110m.json'))
const land = feature(w, w.objects.land)
const out = []
const N = 9000, g = Math.PI * (3 - Math.sqrt(5))
for (let i = 0; i < N; i++) {
  const lat = Math.asin(1 - (2 * (i + 0.5)) / N) * 180 / Math.PI
  const lon = ((((i * g) * 180) / Math.PI) % 360) - 180
  if (geoContains(land, [lon, lat])) out.push([+lat.toFixed(1), +lon.toFixed(1)])
}
writeFileSync('src/land.json', JSON.stringify(out))
console.log(out.length, 'land dots')
