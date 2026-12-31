import { glide, smooth } from './choreography.js'
const { sin, cos, PI } = Math
const mix = (a, b, u) => a + (b - a) * u
// Both tracking shots enter from +Z, cross the centre, then bank out
// through the far side. Heading and eye position are deliberately independent.
export function cinema(t, aspect, hover = 0) {
  const E = (a, b) => glide((t - a) / (b - a)),
    band = (a, b, c, d) => E(a, b) * (1 - E(c, d))
  const wide = Math.max(1, 1.42 / aspect),
    pull = E(3.05, 10.45)
  const orbit = band(21.1, 23.5, 25.5, 29.95),
    wing = band(27, 30.1, 34, 37)
  const heart = band(34, 36.1, 37.4, 39)
  const turn = E(18.93, 20.37) - E(22.65, 29.75) + E(38.83, 40.95) - E(41.4, 45.8)
  const angle =
    PI * turn +
    (0.55 * cos(0.69 * t) + 0.13) * (1 - pull) +
    pull *
      (0.095 * sin(t * 0.49) +
        0.36 * wing * sin((t - 31.4) * 0.85) +
        0.41 * heart * sin((t - 37) * 0.84) +
        0.3 * orbit * sin((t - 24.5) * 1.2))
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
  const fly = heartPass ? band(36, 37.65, 41.1, 42.95) : band(14.45, 16.75, 20.35, 22.57)
  const z = heartPass ? (39.3 - t) * 20 : (18.55 - t) * 32
  const u = heartPass ? (t - 37.55) / 3.55 : (t - 16.75) / 3.6
  const yaw = heartPass ? PI * E(38.83, 40.95) : PI * E(18.93, 20.37)
  const near = heartPass ? band(37.7, 38.95, 39.67, 40.9) : band(16.6, 17.8, 19.2, 20.33)
  const theta = heartPass ? u * 3.7 + 0.15 : 5.65 * u - 1.25
  const side = (heartPass ? 4.9 : 5.9) * near
  const bx = heartPass ? near * (-4.9 + 1.35 * cos(theta)) : side * cos(theta)
  const by = heartPass ? 1.1 + near * 1.4 * sin(theta) : side * sin(theta)
  const az = mix(angle, yaw + 0.11 * near * cos(theta), fly) + hover * (1 - 0.68 * fly)
  const x = mix(radius * sin(angle + hover) * cos(el), bx, fly)
  const y = mix(radius * sin(el) + base, by, fly)
  const depth = mix(radius * cos(angle + hover) * cos(el), z, fly)
  el = mix(el, 0.12 * near * sin(theta), fly)
  bank = mix(bank, near * 0.32 * cos(theta - 0.6) - 0.16 * sin(PI * u), fly)
  const fov = 45 + fly * (heartPass ? 27 : 36)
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
    lock: 1 - E(5.7, 9),
  }
}
