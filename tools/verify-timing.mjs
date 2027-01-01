import assert from 'node:assert/strict'
import { presentationClock, frameBudget } from '../src/timing.js'

// Hardware delivering time in blocks larger than one video frame should
// neither freeze alternating frames nor accumulate drift across the loop.
for (const block of [0.003, 0.02133, 0.043]) {
  const clock = presentationClock()
  let previous = 0
  for (let i = 0; i <= 3660; i++) {
    const t = i / 60
    const seconds = Math.floor(t / block) * block
    const displayed = clock(t * 1000, seconds)
    assert.ok(Math.abs(displayed - t) < block + 0.002)
    if (i > 4) assert.ok(Math.abs(displayed - previous - 1 / 60) < 0.001)
    previous = displayed
  }
  assert.equal(clock(62500, 62.45), 62.45)
}
const budget = frameBudget()
let now = 0
function frames(n, hz) {
  for (let i = 0; i < n; i++) {
    budget.sample(now)
    now += 1000 / hz
  }
}
frames(181, 60)
assert.equal(budget.level, 0)
frames(76, 30)
assert.equal(budget.level, 2)
frames(900, 60)
assert.equal(budget.level, 0)
console.log('Frame pacing, catch-up and effect recovery passed')
