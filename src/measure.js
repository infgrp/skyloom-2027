import { chapters } from './choreography.js'

const round = (n, d = 2) => Number(n.toFixed(d))
export const slowFPS = 55
export const lateMs = 24
export const sceneAt = (t) => chapters.findLast(([start]) => start <= t)[1]
export const clockLabel = (s) =>
  String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(Math.floor(s % 60)).padStart(2, '0')
const flags = (mask, choices) => choices.filter((_, i) => mask & (1 << i))
function blank() {
  return { ms: 0, frames: 0, late: 0, worst: 0, at: 0, level: 0, views: 0, sound: 0 }
}

// Each interval contributes one frame. Split intervals crossing a second
// boundary in proportion to their overlap so a long stall cannot disappear.
export function recording() {
  let bins, previous, stamp, resolutions, start
  function reset(at = 0) {
    bins = Array.from({ length: 60 }, blank)
    resolutions = []
    previous = stamp = null
    start = at
  }
  reset()
  function suspend() {
    stamp = null
  }
  function sample(now, t, level, mode, sound, resolution) {
    const finished = previous !== null && previous > 30 && t < previous - 30
    const end = finished ? 60 : t
    if (!resolutions.length || resolutions.at(-1).pixels !== resolution) {
      resolutions.push({ second: round(previous ?? t), pixels: resolution })
    }
    if (stamp !== null && end > previous && now > stamp) {
      const dt = now - stamp
      const full = (finished ? 60 + t : end) - previous
      for (let i = Math.floor(previous); i < end; i++) {
        const from = Math.max(i, previous),
          to = Math.min(i + 1, end)
        const weight = (to - from) / full
        const b = bins[i]
        b.ms += dt * weight
        b.frames += weight
        b.level = Math.max(b.level, level)
        b.views |= 1 << mode
        b.sound |= sound ? 2 : 1
        if (dt > lateMs && i === Math.floor(previous)) b.late++
        if (dt > b.worst) {
          b.worst = dt
          b.at = previous
        }
      }
    }
    // Time may be stationary while the audio hardware prepares its first block.
    if (previous === null && start === 0 && t > 0.5) start = t
    previous = t
    stamp = now
    if (!finished) return null
    const result = summarize(bins, resolutions, start)
    reset()
    return result
  }
  return { reset, suspend, sample }
}

function summarize(bins, resolutions, start) {
  let frames = 0,
    ms = 0,
    late = 0,
    peak = 0,
    worstAt = 0
  const series = bins.map((b, second) => {
    if (!b.ms) return null
    frames += b.frames
    ms += b.ms
    late += b.late
    if (b.worst > peak) {
      peak = b.worst
      worstAt = b.at
    }
    const fps = (b.frames * 1000) / b.ms
    return {
      second,
      scene: sceneAt(second),
      fps: round(fps),
      activeMs: round(b.ms),
      late: b.late,
      maxFrameMs: round(b.worst),
      slow: round(fps) < slowFPS || b.worst > lateMs,
      level: b.level,
      cameras: flags(b.views, ['시네마틱', '전체 보기', '자유 시점']),
      audio: flags(b.sound, ['꺼짐', '켜짐']),
    }
  })
  const measured = series.filter(Boolean)
  if (!ms) return null
  const whole = measured.filter((b) => b.second >= Math.ceil(start))
  const minimum = (whole.length ? whole : measured).reduce((a, b) => (a.fps <= b.fps ? a : b))
  const drops = []
  for (const b of measured) {
    if (!b.slow) continue
    let row = drops.at(-1)
    if (!row || row.end !== b.second || row.scene !== b.scene) {
      row = {
        start: b.second,
        end: b.second + 1,
        scene: b.scene,
        minFPS: b.fps,
        maxFrameMs: 0,
        late: 0,
      }
      drops.push(row)
    }
    row.end = b.second + 1
    row.minFPS = Math.min(row.minFPS, b.fps)
    row.maxFrameMs = Math.max(row.maxFrameMs, b.maxFrameMs)
    row.late += b.late
  }
  return {
    version: 1,
    created: new Date().toISOString(),
    start: round(start),
    duration: round(ms / 1000, 3),
    complete: start === 0 && measured.length === 60,
    resolutions,
    frames: Math.round(frames),
    avgFPS: round((frames * 1000) / ms),
    minFPS: minimum.fps,
    minSecond: minimum.second,
    longestMs: round(peak),
    worstAt: round(worstAt, 3),
    late,
    criteria: { targetFPS: 60, slowFPS, lateMs, windowSeconds: 1 },
    drops,
    series,
  }
}
