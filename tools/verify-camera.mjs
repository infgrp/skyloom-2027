import { readFileSync } from 'node:fs'
import { cinema } from '../src/camera.js'
import { flight } from '../src/choreography.js'
import assert from 'node:assert/strict'
const buf = readFileSync(new URL('../src/formation.bin', import.meta.url))
const data = flight(new Float32Array(buf.buffer, buf.byteOffset, buf.byteLength / 4))
const range = [0, 5, 10, 15, 16, 22, 24, 30, 36, 37, 42, 44, 54, 60]
const summary = range.map(() => ({ min: Infinity }))
const cases = [
  [16 / 9, 0],
  [390 / 844, -0.125],
  [2, 0.125],
  [1, 0],
]
const rate = 60
for (let n = 0; n < 60 * rate; n++) {
  const t = n / rate,
    segment = range.findLastIndex((u) => t >= u)
  const p = data.pos
  data.frame(t, { x: 0, y: 0, z: 120 })
  for (const [aspect, h] of cases) {
    const c = cinema(t, aspect, h)
    const x = c.x + c.lock * p[0],
      y = c.y + c.lock * p[1],
      z = c.z + c.lock * p[2]
    let d = Infinity,
      id
    for (let i = 0; i < p.length; i += 3) {
      let r = (p[i] - x) ** 2 + (p[i + 1] - y) ** 2 + (p[i + 2] - z) ** 2
      if (r < d) {
        d = r
        id = i / 3
      }
      if (!Number.isFinite(r)) throw Error('Camera or track data not finite')
    }
    d = Math.sqrt(d)
    if (d < summary[segment].min) summary[segment] = { min: d, t, aspect, id }
  }
}
console.table(summary.slice(0, -1))
assert(summary.every((s) => s.min > 0.35))
assert(summary[4].min > 0.8 && summary[9].min > 0.8, 'fly-by clearance')
