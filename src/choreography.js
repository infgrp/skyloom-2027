import { Curve3 } from '@babylonjs/core/Maths/math.path.js'
import { Vector3 } from '@babylonjs/core/Maths/math.vector.pure.js'
import { random } from './night.js'
export const COUNT = 2027
export const chapters = [
  [0, '첫 비행'],
  [9, '빛으로 쓴 2027'],
  [18, '별의 궤도'],
  [29, '마음 하나'],
  [39, '새해 인사'],
  [52, '피날레'],
]
const { sin, cos, PI, sqrt } = Math,
  tau = 2 * PI
const clamp = (x) => Math.min(1, Math.max(0, x))
export function smooth(x) {
  x = clamp(x)
  return x * x * (3 - 2 * x)
}
// Trace parallel LED rows around the hand-drawn numerals at uniform arc length.
function paths(commands) {
  const points = []
  let prev
  for (const c of commands) {
    const end = new Vector3(...c.slice(-2), 0)
    if (c.length === 6) {
      points.push(
        ...Curve3.CreateCubicBezier(
          prev,
          new Vector3(c[0], c[1], 0),
          new Vector3(c[2], c[3], 0),
          end,
          90,
        )
          .getPoints()
          .slice(1),
      )
    } else points.push(end)
    prev = end
  }
  const lengths = [0]
  for (let i = 1; i < points.length; i++)
    lengths.push(lengths[i - 1] + Vector3.Distance(points[i], points[i - 1]))
  const length = lengths.at(-1)
  function point(dist) {
    let i = 1
    while (i < lengths.length - 1 && lengths[i] < dist) i++
    return Vector3.Lerp(
      points[i - 1],
      points[i],
      (dist - lengths[i - 1]) / (lengths[i] - lengths[i - 1]),
    )
  }
  return { length, point }
}
function year() {
  const a = []
  const two = [
    [-9, 7],
    [-8, 18, 9, 18, 9, 7],
    [9, 1, 5, -1, -9, -14],
  ]
  const zero = [
    [-9, 5],
    [-9, 18, 9, 18, 9, 5],
    [9, -5],
    [9, -18, -9, -18, -9, -5],
    [-9, 5],
  ]
  const seven = [
    [-10, 14],
    [9, 14],
  ]
  function stroke(curve, cx, offset = 0, closed = false) {
    let { length, point } = paths(curve)
    for (let k = -2; k <= 2; k++) {
      const list = [],
        dists = [0]
      for (let i = 0; i <= 500; i++) {
        const d = (length * i) / 500,
          v = point(d),
          n = point(d + 0.01)
            .subtract(point(d - 0.01))
            .normalize()
        list.push([v.x - n.y * k * 1.03, v.y + n.x * k * 1.03])
        if (i)
          dists.push(
            dists[i - 1] + Math.hypot(list[i][0] - list[i - 1][0], list[i][1] - list[i - 1][1]),
          )
      }
      let len = dists.at(-1),
        num = Math.round(len / 1.04),
        j = 1
      for (let i = 0; i < num + (closed ? 0 : 1); i++) {
        let d = (len * i) / num
        while (j < 500 && dists[j] < d) j++
        let [x, y] = list[j]
        if (a.some((p) => Math.abs(p[0] - cx - x) < 0.6 && Math.abs(p[1] - y) < 0.65)) continue
        a.push([
          cx + x,
          y,
          offset + 0.28 * cos(k * 0.7),
          1,
          0.52 + (0.32 * (y + 16)) / 32,
          0.105 + (0.33 * (y + 16)) / 32,
        ])
      }
    }
  }
  for (let x of [-40.5, 13.5]) {
    stroke(two, x)
    stroke(
      [
        [-10.5, -14],
        [10.3, -14],
      ],
      x,
    )
  }
  stroke(zero, -13.5, 0, true)
  stroke(seven, 40.5)
  stroke(
    [
      [49, 14],
      [35, -15.5],
    ],
    0,
  )
  const glyph = {
    H: [17, 17, 17, 31, 17, 17, 17],
    A: [14, 17, 17, 31, 17, 17, 17],
    P: [30, 17, 17, 30, 16, 16, 16],
    Y: [17, 17, 10, 4, 4, 4, 4],
    N: [17, 25, 25, 21, 19, 19, 17],
    E: [31, 16, 16, 30, 16, 16, 31],
    W: [17, 17, 17, 21, 21, 21, 10],
    R: [30, 17, 17, 30, 20, 18, 17],
  }
  let cursor = -45
  for (const letter of 'HAPPY NEW YEAR') {
    if (letter === ' ') {
      cursor += 4
      continue
    }
    glyph[letter].forEach((bits, y) => {
      for (let j = 0; j < 5; j++)
        if (bits & (16 >> j)) a.push([cursor + j, 28 - y, -1, 0.49, 0.85, 1])
    })
    cursor += 7
  }
  let count = COUNT - a.length
  for (let i = 0; i < count; i++) {
    let u = i / count,
      k = i % 3,
      angle = u * PI
    let x = 146 * (u - 0.5),
      y = -22.5 + 0.00115 * x * x + 1.05 * sin(u * 6.28 + k * 0.21) - k * 1.24
    a.push([x, y, 1.5 * cos(angle + k), 0.17 + 0.46 * u, 0.62 + 0.22 * sin(angle), 0.98])
  }
  return a
}
function planet() {
  let a = []
  for (let i = 0; i < COUNT; i++) {
    if (i < 1140) {
      const y = 1 - i / 570,
        r = sqrt(1 - y * y),
        s = i * 2.399963,
        z = cos(s) * r
      a.push([
        r * sin(s) * 22,
        22 * y,
        z * 22,
        0.16 + 0.48 * (1 + y) * 0.5,
        0.66 + 0.27 * sin(y * 11),
        1,
      ])
    } else {
      const k = i - 1140,
        theta = (tau * k) / 222,
        r = 35 + Math.floor(k / 222) * 3.3 + sin(theta * 3)
      a.push([
        cos(theta) * r,
        0,
        sin(theta) * r,
        1,
        0.56 + (0.41 * k) / 887,
        0.23 + (0.45 * k) / 887,
      ])
    }
  }
  return a
}
function heart() {
  const a = []
  for (let i = 0; i < COUNT; i++) {
    const u = ((i % 156) / 156) * tau,
      k = Math.floor(i / 156),
      s = 1.78 - k * 0.082
    let x = s * 16 * sin(u) ** 3,
      y = 0.88 * s * (13 * cos(u) - 5 * cos(2 * u) - 2 * cos(3 * u) - cos(4 * u))
    a.push([x, y + 3, 4 * sin((k * PI) / 12) * Math.cos(u), 1, 0.1 + k * 0.032, 0.27 + k * 0.045])
  }
  return a
}
function greeting() {
  const canvas = document.createElement('canvas')
  canvas.width = 990
  canvas.height = 440
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  ctx.font = '740 142px "Pretendard Variable", sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  for (let [str, y] of [
    ['새해 복 많이', 133],
    ['받으세요', 305],
  ])
    ctx.fillText(str, 495, y)
  const mask = ctx.getImageData(0, 0, 990, 440).data
  let a = [],
    step = 5
  while (a.length > COUNT || step === 5) {
    step += 0.1
    a = []
    for (let i = 0; i * step < 439; i++)
      for (let j = 0; j * step < 989; j++) {
        let x = Math.round(j * step),
          y = Math.round(i * step)
        if (mask[(x + y * 990) * 4 + 3] > 120)
          a.push([
            (x - 495) * 0.152,
            (222 - y) * 0.152,
            0,
            y < 220 ? 1 : 0.6,
            y < 220 ? 0.77 : 0.89,
            y < 220 ? 0.32 : 1,
          ])
      }
  }
  let n = COUNT - a.length
  for (let i = 0; i < n; i++) {
    let t = (i / n) * tau
    a.push([(i % 2 ? 1 : -1) * 54 + 4 * cos(t), 4 * sin(t), -3, 1, 0.68, 0.22])
  }
  return a
}
export function flight() {
  const rand = random(2027)
  const order = (a, b) => a[0] - b[0]
  const gold = year().sort(order),
    saturn = planet().sort(order),
    love = heart().sort(order),
    greet = greeting().sort(order)
  const initial = Array.from({ length: COUNT }, (_, i) => {
    const x = ((i % 51) - 25) * 2.8,
      y = (Math.floor(i / 51) - 19.5) * 2.35
    return [
      x,
      y + 4 * sin(x * 0.12),
      -6 - rand() * 22,
      0.23 + rand() * 0.22,
      0.68 + rand() * 0.31,
      1,
    ]
  }).sort(order)
  const seeds = Array.from({ length: COUNT }, () => [rand() * tau, rand() * tau, rand()])
  const acts = [initial, gold, saturn, love, greet, gold],
    starts = [0, 5.4, 16, 27, 37.2, 50],
    spans = [0, 5, 5.2, 5, 4.7, 4.6]
  const pos = new Float32Array(COUNT * 3),
    color = new Float32Array(COUNT * 3)
  const lead = gold.findIndex((p) => p[0] > 0 && Math.abs(p[1]) < 2)
  function frame(t) {
    let act = starts.findLastIndex((x) => x <= t)
    let mix = act ? (t - starts[act]) / spans[act] : 1
    for (let i = 0; i < COUNT; i++) {
      let [r, q, f] = seeds[i],
        u = smooth(mix * 1.33 - 0.32 * f),
        m = sin(PI * u)
      let a = acts[Math.max(0, act - 1)][i],
        b = acts[act][i]
      let x = a[0] + (b[0] - a[0]) * u,
        y = a[1] + (b[1] - a[1]) * u,
        z = a[2] + (b[2] - a[2]) * u
      const turn = act === 2 ? u : act === 3 ? 1 - u : 0
      if (turn) {
        let rot = (t - 23) * 0.39 * turn,
          p = cos(rot) * x + sin(rot) * z
        z = cos(rot) * z - sin(rot) * x
        x = p
        let tilt = turn * 0.34,
          yy = y * cos(tilt) - z * sin(tilt)
        z = z * cos(tilt) + y * sin(tilt)
        y = yy
        let roll = turn * 0.32,
          xx = x * cos(roll) - y * sin(roll)
        y = y * cos(roll) + x * sin(roll)
        x = xx
      }
      if (act === 3 || act === 4) {
        let pulse = 1 + 0.067 * (act === 3 ? u : 1 - u) * Math.pow(0.5 + 0.5 * sin(5.1 * t), 4)
        x *= pulse
        y *= pulse
      }
      let j = i * 3,
        coast = act === 0 ? 1 : act === 1 ? 1 - u : 0
      pos[j] = x + m * 12 * sin(r + t) + 0.055 * sin(t * 2 + q)
      pos[j + 1] = y + m * 11 * cos(r + t) + 0.06 * cos(t * 2 + r) + coast * 2 * sin(x * 0.17 + t)
      pos[j + 2] = z + m * 19 * sin(q + t) + coast * 2 * cos(t + r)
      let brightness = (0.86 + 0.15 * sin(4 * t + r) + 0.05 * sin(8 * t + q)) * (1 - 0.42 * m)
      brightness += 0.6 * Math.pow(Math.max(0, cos(t * 2 - x * 0.085)), 16)
      for (let k = 0; k < 3; k++) color[j + k] = (a[3 + k] + (b[3 + k] - a[3 + k]) * u) * brightness
    }
    if (t < 11) {
      let u = smooth((t - 6.4) / 4)
      for (let k = 0; k < 3; k++) pos[lead * 3 + k] = gold[lead][k] * u
      color[lead * 3] += 0.15 * (1 - u)
    }
  }
  return { pos, color, frame, lead }
}
