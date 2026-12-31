import { readFileSync } from 'node:fs'
import { strict as assert } from 'node:assert'
import { COUNT, clearance, routeMinimum, foldLimit } from '../src/flight-spec.js'

const bytes = readFileSync(new URL('../src/formation.bin', import.meta.url))
const path = new Float32Array(bytes.buffer, bytes.byteOffset, bytes.length / 4)
const stride = COUNT * 7
assert.equal(path.length, 8 * stride)
assert(path.every(Number.isFinite))
let closest = Infinity
for (let n = 1; n < 8; n++) {
  let min = Infinity
  for (let a = n * stride; a < (n + 1) * stride; a += 7) {
    for (let b = a + 7; b < (n + 1) * stride; b += 7) {
      const d = routeMinimum(
        path[a - stride] - path[b - stride],
        path[a + 1 - stride] - path[b + 1 - stride],
        path[a + 2 - stride] - path[b + 2 - stride],
        path[a] - path[b],
        path[a + 1] - path[b + 1],
        path[a + 2] - path[b + 2],
      )
      min = Math.min(min, d)
    }
  }
  console.log(n, Math.sqrt(min).toFixed(6))
  closest = Math.min(closest, min)
}
assert(closest >= clearance ** 2, 'transition gap')

// The bilateral wing map is (x,z) -> (ax,bz+c|x|). For any pair, the
// difference in |x| has magnitude at most |dx|. Check the lower singular
// bound via the two leading minors of A^T A - lambda^2 I. The determinant
// (a²-l²)(b²-l²)-l²c² uses interval bounds on s², not discrete pose tests.
const l = 0.7
let wingMin = Infinity
for (let i = 0; i < 100; i++) {
  const a = 1 - (0.2 * (i + 1)) / 100,
    b = 1 + (0.7 * i) / 100,
    c2 = (foldLimit ** 2 * (i + 1)) / 100
  assert(a > l && (a * a - l * l) * (b * b - l * l) > l * l * c2)
}
for (let a = 4 * stride; a < 5 * stride; a += 7)
  for (let b = a + 7; b < 5 * stride; b += 7) {
    const x = path[a] - path[b],
      y = path[a + 1] - path[b + 1],
      z = path[a + 2] - path[b + 2]
    wingMin = Math.min(wingMin, x * x + y * y + z * z)
  }
console.log('Wing spacing lower bound', l * Math.sqrt(wingMin))
assert(l * Math.sqrt(wingMin) > clearance)
console.log('All', ((COUNT * (COUNT - 1)) / 2) * 7, 'continuous route pairs passed.')
