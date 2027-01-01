// Decode the existing 60 s track once. The audio thread schedules a single
// continuous loop, even if a complex frame blocks the main thread.
export function soundtrack(onInterrupted) {
  if (!window.AudioContext) return mediaClock()
  let ctx, buffer, source, epoch, decoded
  async function ready() {
    if (!ctx) {
      // Activate from the original tap, before fetching or decoding.
      if (navigator.audioSession) {
        try {
          navigator.audioSession.type = 'playback'
        } catch {}
      }
      ctx = new AudioContext({ latencyHint: 'interactive' })
      ctx.onstatechange = () => {
        if (source && ctx.state !== 'running') onInterrupted()
      }
    }
    const running = ctx.resume()
    buffer ??= fetch(import.meta.env.BASE_URL + 'skyloom.mp3')
      .then((r) => {
        if (!r.ok) throw Error('Audio unavailable')
        return r.arrayBuffer()
      })
      .then((bytes) => ctx.decodeAudioData(bytes))
      .catch((e) => {
        buffer = null
        throw e
      })
    ;[, decoded] = await Promise.all([running, buffer])
  }
  function stop() {
    if (!source) return
    source.stop()
    source.disconnect()
    source = null
  }
  function start(at) {
    source = ctx.createBufferSource()
    source.buffer = decoded
    source.loop = true
    source.loopEnd = Math.min(decoded.duration, 60)
    source.playbackRate.value = source.loopEnd / 60
    source.connect(ctx.destination)
    const now = ctx.currentTime
    epoch = now - at
    source.startedAt = now
    source.start(now, (at % 60) * source.playbackRate.value)
  }
  function position() {
    if (!source) return null
    // Interpolate the hardware clock between render quanta.
    const stamp = ctx.getOutputTimestamp?.()
    const now =
      stamp?.performanceTime && ctx.state === 'running'
        ? Math.min(
            ctx.currentTime,
            stamp.contextTime + Math.max(0, performance.now() - stamp.performanceTime) / 1000,
          )
        : ctx.currentTime
    return (Math.max(now, source.startedAt) - epoch + 60) % 60
  }
  return { ready, stop, start, position }
}

// Media element fallback for browsers without Web Audio. Seek only on an
// explicit seek or resume, never in the drawing loop.
function mediaClock() {
  const player = new Audio(import.meta.env.BASE_URL + 'skyloom.mp3')
  player.preload = 'auto'
  player.loop = true
  return {
    ready: () => Promise.resolve(),
    start(at) {
      if (Math.abs(player.currentTime - at) > 0.04) player.currentTime = at % 60
      return player.play()
    },
    stop: () => player.pause(),
    position: () => (player.paused || player.seeking ? null : player.currentTime % 60),
  }
}
