import { COUNT, starts, spans, foldLimit } from './flight-spec.js'
export { COUNT }
export const chapters = [
  [0, '첫 비행'],
  [9, '빛으로 쓴 2027'],
  [16, '빛의 터널'],
  [21, '별의 궤도'],
  [29, '나비의 비행'],
  [37, '마음 하나'],
  [43, '새해 인사'],
  [53, '피날레'],
]
const { sin, cos, PI } = Math,
  tau = 2 * PI
const clamp = (x) => Math.min(1, Math.max(0, x))
export function smooth(x) {
  x = clamp(x)
  return x * x * (3 - 2 * x)
}

export function glide(t) {
  t = clamp(t)
  return t * t * t * (10 + t * (-15 + 6 * t))
}
export function flight(path) {
  if (path.length !== COUNT * starts.length * 7) throw Error('Invalid flight data')
  const pos = new Float32Array(3 * COUNT),
    color = new Float32Array(3 * COUNT)
  const phase = Float32Array.from({ length: COUNT }, (_, i) => tau * ((i * 0.61803399) % 1))
  function frame(t, camera) {
    const act = starts.findLastIndex((x) => x <= t)
    const u = act ? glide((t - starts[act]) / spans[act]) : 1
    const from = Math.max(0, act - 1) * COUNT * 7,
      to = act * COUNT * 7
    // A common easing phase and rigid banking preserve the segment clearance
    // established at build time, independent of the display refresh rate.
    const arc = 4 * u * (1 - u),
      hold = (a, b) => glide((t - a) / 0.65) * glide((b - t) / 0.65)
    const wings = hold(30.05, 34),
      heart = hold(37.55, 41.1),
      orbit = hold(23.9, 26.25)
    const fold = wings * sin((t - 30.3) * 3.18),
      stretch = fold * fold
    const scale = 1 + 0.073 * arc + 0.071 * heart * (0.5 + 0.5 * sin(5.027 * t)) ** 4
    const angle =
      (act % 2 ? 1 : -1) * 0.235 * arc +
      0.24 * orbit * sin(2.12 * (t - 24)) +
      0.088 * wings * sin(t * 2.2) +
      0.76 * hold(16.75, 20.35) * sin((t - 17.65) * 1.65) +
      0.39 * glide((5.15 - t) / 2.6) * sin(t * 0.73)
    const ca = cos(angle) * scale,
      sa = sin(angle) * scale
    const yaw = 0.16 * arc * sin(act * 1.87) + orbit * 0.43 * sin((t - 24.6) * 2.1)
    const cy = cos(yaw),
      sy = sin(yaw)
    const bob = 2.8 * arc * sin(t * 1.25) + wings * 1.35 * cos(3.18 * t)
    const planet = act === 3 ? u : act === 4 ? 1 - u : 0
    const tunnel = act === 2 ? u : act === 3 ? 1 - u : 0
    const first = 1 - glide(t / 6)
    const valentine = act === 5 ? u : act === 6 ? 1 - u : 0
    const text = act === 6 ? u : act === 7 ? 1 - u : 0
    for (let i = 0; i < COUNT; i++) {
      const a = from + i * 7,
        b = to + i * 7,
        j = i * 3
      const x0 = path[a] + (path[b] - path[a]) * u
      const y0 = path[a + 1] + (path[b + 1] - path[a + 1]) * u
      const z0 = path[a + 2] + (path[b + 2] - path[a + 2]) * u
      const wx = x0 * (1 - 0.2 * stretch),
        wz = z0 * (1 + 0.7 * stretch) + foldLimit * fold * Math.abs(x0)
      const dx = ca * wx - sa * y0
      const x = (pos[j] = dx * cy + wz * scale * sy)
      const y = (pos[j + 1] = sa * wx + ca * y0 + bob)
      const z = (pos[j + 2] = wz * scale * cy - dx * sy)
      const seed = phase[i]
      let shine = 0.82 + 0.12 * sin(3.35 * t + seed) + 0.055 * cos(3 * seed)
      shine += 0.55 * Math.max(0, cos(t * 2.25 - x * 0.087 - y * 0.036)) ** 32
      shine *= 1 - 0.22 * arc - 0.38 * first
      shine *=
        1 +
        0.24 * (arc + tunnel) * sin(0.34 * z + 4.25 * t) +
        0.28 * wings * cos(t * 3.2 - 0.26 * Math.abs(x))
      shine *= 1 - 0.39 * valentine - 0.22 * text
      // Pulses travel along the helix without altering the certified positions.
      if (tunnel) {
        const wave = 0.5 + 0.5 * cos(z * 0.47 + 5.1 * t)
        const distance = Math.hypot(camera.x - x, camera.y - y, camera.z - z)
        const envelope = 0.125 + 0.79 * (1 - smooth((distance - 9) / 29))
        shine *= 1 - tunnel + tunnel * envelope * (0.52 + 0.98 * wave ** 3)
      }
      let rim = 0
      if (planet) {
        const kind = path[(3 * COUNT + i) * 7 + 6]
        const vx = camera.x - x,
          vy = camera.y - y,
          vz = camera.z - z
        const dot =
          (x * vx + y * vy + z * vz) / Math.max(0.001, Math.sqrt(vx * vx + vy * vy + vz * vz))
        if (kind === 2) {
          const light =
            (0.46 + 0.66 * smooth((-x + y + 20) / 42)) * (0.11 + 0.89 * smooth((dot + 3) / 6))
          shine *= 1 + planet * (light - 1)
          rim = 0.26 * planet * (1 - smooth(Math.abs(dot) / 4))
        } else if (dot < 0)
          shine *= 1 - 0.91 * planet * (1 - smooth((x * x + y * y + z * z - dot * dot - 460) / 25))
      }
      for (let k = 0; k < 3; k++) {
        const light = path[a + 3 + k] + (path[b + 3 + k] - path[a + 3 + k]) * u
        color[j + k] = (light + (k < 2 ? rim : 0)) * shine
      }
    }
  }
  return { pos, color, frame, lead: 0 }
}
