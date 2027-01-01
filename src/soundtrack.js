import { presentationClock } from './timing.js'
const track = import.meta.env.BASE_URL + 'skyloom.mp3'
const length = 60

// Fetch only the compressed bytes on page load. Creating and resuming the
// audio context must happen in the original Play event, before the first await.
export function soundtrack(onInterrupted) {
  const Context = window.AudioContext || window.webkitAudioContext
  if (!Context) return mediaClock()
  let clock, ctx, bytes, decoded, source, startTime, offset, interruption
  function preload() {
    bytes ??= fetch(track)
      .then((r) => {
        if (!r.ok) throw Error('Audio unavailable')
        return r.arrayBuffer()
      })
      .catch((e) => {
        bytes = null
        throw e
      })
    return bytes
  }
  preload().catch(() => {}) // Retry on play if speculative loading failed.

  function stateChanged() {
    clearTimeout(interruption)
    if (!source || ctx.state === 'running' || document.hidden) return
    // Let a temporary system interruption resume the same source. If the OS
    // requires another gesture, preserve the cue rather than advancing silently.
    ctx.resume().catch(() => {})
    interruption = setTimeout(() => {
      if (source && ctx.state !== 'running') onInterrupted()
    }, 1500)
  }

  async function ready() {
    if (!ctx) {
      if (navigator.audioSession) {
        try {
          navigator.audioSession.type = 'playback'
        } catch {}
      }
      ctx = new Context({ latencyHint: 'playback' })
      ctx.onstatechange = stateChanged
    }
    const running = ctx.resume()
    decoded ??= preload()
      .then((data) => {
        bytes = null
        return ctx.decodeAudioData(data)
      })
      .catch((e) => {
        decoded = null
        throw e
      })
    const [, buffer] = await Promise.all([running, decoded])
    return buffer
  }

  function stop() {
    clearTimeout(interruption)
    if (!source) return
    source.stop()
    source.disconnect()
    source = null
  }
  function start(at, buffer) {
    if (ctx.state !== 'running') throw Error('Audio context did not start')
    const node = ctx.createBufferSource()
    node.buffer = buffer
    node.loop = true
    node.loopEnd = Math.min(buffer.duration, length)
    node.playbackRate.value = node.loopEnd / length
    node.connect(ctx.destination)
    clock = presentationClock()
    offset = at % length
    startTime = ctx.currentTime + 0.045
    node.start(startTime, offset * node.playbackRate.value)
    source = node
  }
  function position(frameTime) {
    if (!source || ctx.state !== 'running') return null
    const stamp = ctx.getOutputTimestamp?.()
    let now = ctx.currentTime
    if (stamp?.performanceTime) {
      const output = stamp.contextTime + (frameTime - stamp.performanceTime) / 1000
      if (Number.isFinite(output) && Math.abs(now - output) < 0.5) now = Math.min(now, output)
    }
    return (clock(frameTime, now - startTime) + offset) % length
  }
  return { ready, stop, start, position }
}

// Without Web Audio, play() also has to run directly inside the tap.
function mediaClock() {
  const player = new Audio(track)
  player.preload = 'auto'
  player.loop = true
  return {
    ready(at) {
      player.currentTime = at % length
      return player.play()
    },
    start() {},
    stop: () => player.pause(),
    position: () => (player.paused || player.seeking ? null : player.currentTime % length),
  }
}
