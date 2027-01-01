// The hardware clock is sampled in audio blocks. Between those samples
// advance by display time and correct small phase errors over several frames.
export function presentationClock() {
  let previous, elapsed
  return (stamp, seconds) => {
    if (seconds <= 0 || previous === undefined || stamp - previous > 150 || stamp < previous) {
      elapsed = Math.max(0, seconds)
    } else {
      const dt = (stamp - previous) * 0.001
      const predicted = elapsed + dt
      const error = seconds - predicted
      elapsed =
        Math.abs(error) > 0.12
          ? seconds
          : predicted + Math.max(-dt * 0.04, Math.min(dt * 0.04, error * (1 - Math.exp(-dt * 5))))
    }
    previous = stamp
    return elapsed
  }
}

// Adjust only secondary effects. Keep the canvas and 5,000 flight paths fixed.
export function frameBudget() {
  let start,
    previous,
    count,
    late,
    stable,
    level = 0
  function reset() {
    start = previous = undefined
    count = late = stable = 0
  }
  reset()
  function sample(now) {
    if (previous == null || now - previous > 500) {
      reset()
      start = previous = now
      return
    }
    const gap = now - previous
    previous = now
    count++
    if (gap > 24) late++
    const elapsed = now - start
    if (elapsed < 1000) return
    const fps = (count * 1000) / elapsed
    if (late >= 4 || fps < 55) {
      level = Math.min(2, level + 1)
      stable = 0
    } else if (late <= 1 && fps >= 58.5) {
      if (++stable >= 6) {
        level = Math.max(0, level - 1)
        stable = 0
      }
    } else stable = 0
    const stats = { fps, level, late }
    start = now
    late = count = 0
    return stats
  }
  return {
    reset,
    sample,
    get level() {
      return level
    },
  }
}
