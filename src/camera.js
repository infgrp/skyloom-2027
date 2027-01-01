import { glide, smooth } from './choreography.js'
const { sin, cos, PI } = Math
const mix = (a, b, u) => a + (b - a) * u
// Both tracking shots enter from +Z, cross the centre, then bank out
// through the far side. Heading and eye position are deliberately independent.
export function cinema(t, aspect, hover = 0) {
  const E = (a, b) => glide((t - a) / (b - a)),
    band = (a, b, c, d) => E(a, b) * (1 - E(c, d))
  const wide = Math.max(1, 1.42 / aspect),
    pull = E(2.65, 9.5)
  const orbit = band(23, 25.35, 27.5, 30.5),
    wing = band(28, 30.5, 33, 35.9)
  const heart = band(33, 34.9, 36.4, 37.5)
  const turn = E(18.84, 21.85) - E(24.25, 30.5) + E(38.0, 40.55) - E(43, 46.5)
  const angle =
    PI * turn +
    (0.55 * cos(0.69 * t) + 0.13) * (1 - pull) +
    pull *
      (0.095 * sin(t * 0.49) +
        0.36 * wing * sin((t - 31.4) * 0.85) +
        0.41 * heart * sin((t - 36) * 0.84) +
        0.3 * orbit * sin((t - 26.5) * 1.2))
  let el =
    (0.31 * cos(0.89 * t) - 0.028) * (1 - pull) +
    pull * (0.022 * sin(0.63 * t) + 0.24 * orbit * cos(t * 0.93) + 0.096 * wing * sin(1.12 * t))
  let bank =
    0.042 * sin(t * 1.23) * (1 - pull) + 0.105 * orbit * sin(t) + 0.045 * wing * sin(1.1 * t)
  const wideShot = 121 + 3 * sin(0.49 * t) + orbit * 9 + wing * 14 - heart * 5
  const close = 0.196 * (2.38 + 0.1 * t + 0.19 * cos(1.4 * t)) * Math.max(1, 1.29 / aspect)
  const radius = close * Math.pow((wideShot * wide) / close, pull)
  const base =
    -8.5 * wide * pull ** 4 +
    0.023 * (1 - pull) +
    wing * 3.8 +
    orbit * 3.1 -
    (aspect < 0.85 ? 4 * wide * smooth((radius - 35) / 60) : 0)
  const heartPass = t >= 31
  const fly = heartPass ? band(35.35, 36.95, 42.2, 44.45) : band(13.35, 15.35, 22.45, 24.55)
  // Cruise through the middle, accelerate only once clear of the end rings.
  const u = heartPass ? (t - 36) / 6.55 : (t - 15.35) / 7.1
  const q = u - 0.5
  const z = heartPass ? -q * (18 + 135 * q * q) : -q * (92 + 55 * q * q)
  const yaw = PI * (heartPass ? E(38.0, 40.55) : E(18.84, 21.85))
  const near = heartPass ? band(36.45, 38.65, 40.05, 42.2) : band(15.3, 16.8, 20.85, 22.45)
  const theta = heartPass ? u * 6.65 - 1.6 : u * 9.45 - 3.3
  const side = near * (5.05 + 1.38 * sin(theta * 1.7))
  const bx = heartPass ? near * (-6.85 + 0.8 * cos(theta)) : side * cos(theta)
  const by = heartPass ? 1 + near * (1.5 * cos(theta) - 0.55) : side * sin(theta)
  const pan = heartPass ? 0.22 * sin(theta * 1.9) : 0.26 * cos(theta + 0.48)
  const az = mix(angle, yaw + near * pan, fly) + hover * (1 - 0.68 * fly)
  const x = mix(radius * sin(angle + hover) * cos(el), bx, fly)
  const y = mix(radius * sin(el) + base, by, fly)
  const depth = mix(radius * cos(angle + hover) * cos(el), z, fly)
  el = mix(el, near * (heartPass ? 0.29 * cos(theta) : 0.21 * sin(theta + 0.45)), fly)
  bank = mix(bank, near * (0.39 * cos(theta - 0.6) - 0.15 * sin(3 * PI * u)), fly)
  const fov = 45 + fly * (heartPass ? 24 : 30) + 9 * near * sin(PI * u) ** 2
  return {
    x,
    y,
    z: depth,
    az,
    el,
    bank,
    fov,
    fly,
    dist: Math.hypot(x, y - base, depth),
    look: base,
    lock: 1 - E(4.5, 8.6),
  }
}
