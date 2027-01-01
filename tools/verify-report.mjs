import assert from 'node:assert/strict'
import { recording } from '../src/measure.js'

function simulate(opts = {}) {
  const run = recording()
  let now = 0,
    last = 0,
    report
  const send = (tick, level = 0) =>
    run.sample(
      now,
      (tick / 60) % 60,
      level,
      0,
      true,
      tick < 1800 || !opts.resize ? '3326 × 2494' : '2494 × 3326',
    )
  send(0)
  for (let i = 1; i <= 3600; i++) {
    if (opts.slow && i >= 900 && i < 1020 && i % 2) continue
    if (opts.stall && i > 2200 && i < 2320) continue
    if (opts.pause && i === 500) {
      run.suspend()
      now += 30000
      send(last)
    }
    if (opts.seek && i === 1200) {
      run.reset(20)
    }
    now += ((i - last) * 1000) / 60
    report = send(i, opts.slow ? 1 : 0)
    last = i
  }
  return report
}
const base = simulate({ pause: true })
assert.equal(base.avgFPS, 60)
assert.equal(base.complete, true)
assert.equal(base.minFPS, 60)
assert.equal(base.frames, 3600)
assert.deepEqual(base.drops, [])
const test = simulate({ slow: true, resize: true })
assert.equal(test.resolutions.length, 2)
assert.equal(test.avgFPS, 59)
assert.equal(test.minFPS, 30)
assert.equal(test.minSecond, 15)
assert.equal(test.drops.length, 1)
assert.equal(test.drops[0].scene, '빛의 터널')
assert.equal(test.drops[0].start, 15)
assert.equal(test.drops[0].end, 17)
assert.equal(test.late, 60)
const stall = simulate({ stall: true })
assert.equal(stall.longestMs, 2000)
assert.equal(stall.late, 1)
assert.equal(stall.minFPS, 0.5)
const skipped = simulate({ seek: true })
assert.equal(skipped.complete, false)
assert.equal(skipped.avgFPS, 60)
assert.equal(skipped.start, 20)
assert.equal(skipped.series[19], null)
console.log('Full show, pause, seek, rotation, slow scene and two-second stall passed')
