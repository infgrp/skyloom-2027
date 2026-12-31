import { Curve3 } from '@babylonjs/core/Maths/math.path.js'
import { Vector3 } from '@babylonjs/core/Maths/math.vector.pure.js'
import { random } from './night.js'
export const COUNT = 5000
export const chapters = [
  [0, '첫 비행'],
  [9, '빛으로 쓴 2027'],
  [16, '빛의 터널'],
  [20, '별의 궤도'],
  [29, '나비의 비행'],
  [37, '마음 하나'],
  [43, '새해 인사'],
  [53, '피날레'],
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
    for (let k = -3; k <= 3; k++) {
      const list = [],
        dists = [0]
      for (let i = 0; i <= 500; i++) {
        const d = (length * i) / 500,
          v = point(d),
          n = point(d + 0.01)
            .subtract(point(d - 0.01))
            .normalize()
        list.push([v.x - n.y * k * 0.725, v.y + n.x * k * 0.725])
        if (i)
          dists.push(
            dists[i - 1] + Math.hypot(list[i][0] - list[i - 1][0], list[i][1] - list[i - 1][1]),
          )
      }
      let len = dists.at(-1),
        num = Math.round(len / 0.758),
        j = 1
      for (let i = 0; i < num + (closed ? 0 : 1); i++) {
        let d = (len * i) / num
        while (j < 500 && dists[j] < d) j++
        let [x, y] = list[j]
        if (a.some((p) => Math.abs(p[0] - cx - x) < 0.41 && Math.abs(p[1] - y) < 0.41)) continue
        a.push([
          cx + x,
          y,
          offset + 1.1 * cos(k * 0.49),
          1,
          0.36 + (0.52 * (y + 16)) / 32,
          0.046 + (0.35 * (y + 16)) / 32,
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
        if (bits & (16 >> j)) a.push([cursor + j, 28.3 - y, 1.5, 0.49, 0.85, 1])
    })
    cursor += 7
  }

  // Set the lit face into a recessed copper bevel, with a separate orbit of ice-blue lights.
  const front = a.filter((p) => p[1] < 20)
  for (let i = 0; i < front.length; i += 4) {
    const [x, y] = front[i]
    a.push([x + 0.36, y - 0.22, -1.76, 0.37, 0.105, 0.021])
  }
  const n = COUNT - a.length
  for (let i = 0; i < n; i++) {
    let k = i % 4,
      u = i / n,
      x = (u - 0.5) * 144
    a.push([
      x,
      -22.7 + 0.00078 * x * x + 1.1 * sin(u * 6 + k * 0.26) - k * 0.66,
      9 * cos(u * 6 + k),
      0.18 + u * 0.38,
      0.58 + 0.22 * cos(u * 7),
      1,
      1,
    ])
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
    step = 3
  while (a.length > COUNT || step === 3) {
    step += 0.025
    a = []
    for (let i = 0; i * step < 439; i++)
      for (let j = 0; j * step < 989; j++) {
        let x = Math.round(j * step),
          y = Math.round(i * step)
        if (mask[(x + y * 990) * 4 + 3] > 120)
          a.push([
            (x - 495) * 0.147,
            (222 - y) * 0.147,
            0,
            y < 220 ? 1 : 0.27,
            y < 220 ? 0.69 : 0.78,
            y < 220 ? 0.19 : 1,
          ])
      }
  }
  let n = COUNT - a.length
  for (let i = 0; i < n; i++) {
    let t = (i / n) * tau
    a.push([(i % 2 ? 1 : -1) * 54 + 5 * cos(t) ** 3, 7 * sin(t) ** 3, -3, 1, 0.68, 0.22])
  }
  return a
}

function planet() {
  const a = []
  for (let i = 0; i < COUNT; i++) {
    if (i < 2920) {
      const v = 1 - (2 * (i + 0.5)) / 2920,
        r = sqrt(1 - v * v),
        b = i * 2.399963
      const f = 0.5 + 0.5 * cos(v * 19 + sin(4 * b) * 0.23 + sin(v * 7))
      a.push([r * sin(b) * 22, 22 * v, r * cos(b) * 22, 0.09 + 0.28 * f, 0.38 + 0.57 * f, 1, 2])
    } else {
      let j = i - 2920,
        k = Math.floor(j / 208),
        b = (tau * (j % 208)) / 208 + 0.25 * k,
        r = 30 + k * 1.15 + (k > 5 ? 3 : 0)
      a.push([cos(b) * r, 0, sin(b) * r, 1, 0.38 + 0.046 * k, 0.08 + 0.035 * k, 3])
    }
  }
  return a
}
function butterfly() {
  const a = []
  // Radiating scalloped cells on the forewing and hindwing. Each wing hinges about the thorax.
  for (const sign of [-1, 1]) {
    for (let upper of [true, false]) {
      const rows = upper ? 50 : 38,
        cols = upper ? 28 : 25
      for (let i = 0; i < rows; i++) {
        const f = i / (rows - 1),
          b = upper ? -0.1 + f * 1.22 : -1.45 + 1.34 * f
        const lobes = upper ? 7 : 5,
          scallop = sin(f * PI * lobes)
        const radius =
          (upper ? 21 + 23 * sin(PI * f ** 1.32) ** 0.83 : 15 + 16 * sin(f * PI) ** 0.8) +
          1.42 * scallop ** 2
        for (let j = 0; j < cols; j++) {
          const u = (j + 1) / cols,
            d = radius * (0.05 + 0.95 * u ** 0.72)
          const x = sign * (1 + d * cos(b)),
            y = d * sin(b) * (upper ? 0.87 : 0.83) + 1.4
          const dot = sin(f * PI * lobes) ** 2 * Math.exp(-((u - 0.755) ** 2) * 230)
          const vein = Math.abs(scallop) < 0.28 || j === cols - 1
          let c = vein
            ? [0.4, 0.82, 1]
            : u > 0.9
              ? [0.97, 0.43, 0.11]
              : u > 0.82
                ? [0.22, 0.09, 0.57]
                : dot > 0.46
                  ? [1, 0.75, 0.21]
                  : upper
                    ? [0.14 + u * 0.72, 0.11 + 0.76 * (1 - u) ** 2, 1]
                    : [1, 0.14 + u * 0.12, 0.19 + 0.77 * u]
          a.push([x, y, 2.7 * sin(f * PI) * sin(u * PI), ...c, 4])
        }
      }
    }
    for (let i = 0; i < 150; i++) {
      let v = i / 150
      if (i < 112) a.push([sign * (0.3 + 0.7 * sin(v * 4.2)), v * 29 - 11, 1, 1, 0.74, 0.27])
      else
        a.push([
          sign * (1 + 9 * ((i - 112) / 38) ** 1.5),
          10 + (11 * (i - 112)) / 38,
          1,
          1,
          0.72,
          0.23,
        ])
    }
  }
  return a
}
function heart() {
  return Array.from({ length: COUNT }, (_, i) => {
    const u = (((i % 125) + 0.25) * tau) / 125,
      v = (Math.floor(i / 125) * tau) / 40
    const w = 1.26 + 0.45 * cos(v)
    return [
      w * 16 * sin(u) ** 3,
      w * 0.89 * (13 * cos(u) - 5 * cos(2 * u) - 2 * cos(3 * u) - cos(4 * u)) + 3,
      10 * sin(v),
      1,
      0.042 + 0.38 * (1 - cos(v)) * 0.5,
      0.19 + 0.64 * (1 - cos(v)) * 0.5,
      5,
    ]
  })
}
function spiral(start) {
  return Array.from({ length: COUNT }, (_, i) => {
    let k = i % 10,
      u = (i - k) / COUNT,
      w = (k * tau) / 10 + u * 8,
      r = start ? 9 + 26 * u + 2.6 * cos(u * 35) : 8 + 2.7 * cos(u * 35) + 5 * sin(u * PI)
    return [
      cos(w) * r,
      sin(w) * r,
      (start ? -8 : 48) - u * 103,
      0.11 + 0.77 * u,
      0.34 + 0.63 * (1 - u),
      1,
      6,
    ]
  })
}
// Recursively partition both point sets along the same major axes, matching nearby
// destinations in all three dimensions while preserving every drone's identity.
function match(source, dest) {
  const result = []
  function split(ids, points, depth) {
    if (ids.length === 1) {
      result[ids[0]] = points[0]
      return
    }
    let axis = [0, 1, 2, 0, 1][depth % 5]
    ids.sort((i, j) => source[i][axis] - source[j][axis])
    points.sort((a, b) => a[axis] - b[axis])
    const mid = ids.length >> 1
    split(ids.slice(0, mid), points.slice(0, mid), depth + 1)
    split(ids.slice(mid), points.slice(mid), depth + 1)
  }
  split(
    source.map((_, i) => i),
    dest.slice(),
    0,
  )
  return result
}
// Resolve close pairs in a spatial hash. Rebuild from the timeline at every
// sample, so heading backwards or jumping chapters produces the same frame.
function spacing() {
  const heads = new Int32Array(65536),
    next = new Int32Array(COUNT)
  const index = (x, y, z) => ((x * 73856093) ^ (y * 19349663) ^ (z * 83492791)) & 65535
  return function separate(p, passes) {
    const gap = 0.44
    for (let it = 0; it < passes; it++) {
      heads.fill(-1)
      for (let i = 0; i < COUNT; i++) {
        let a = i * 3,
          x = p[a],
          y = p[a + 1],
          z = p[a + 2]
        let x0 = Math.floor(x - gap),
          x1 = Math.floor(x + gap)
        let y0 = Math.floor(y - gap),
          y1 = Math.floor(y + gap)
        let z0 = Math.floor(z - gap),
          z1 = Math.floor(z + gap)
        for (let l = x0; l <= x1; l++)
          for (let m = y0; m <= y1; m++)
            for (let n = z0; n <= z1; n++) {
              for (let k = heads[index(l, m, n)]; k >= 0; k = next[k]) {
                const b = k * 3,
                  dx = p[a] - p[b],
                  dy = p[a + 1] - p[b + 1],
                  dz = p[a + 2] - p[b + 2]
                let d = dx * dx + dy * dy + dz * dz
                if (d > gap * gap || d < 0.00000001) continue
                let factor = 0.51 * (gap / Math.sqrt(d) - 1)
                p[a] += dx * factor
                p[a + 1] += dy * factor
                p[a + 2] += dz * factor
                p[b] -= dx * factor
                p[b + 1] -= dy * factor
                p[b + 2] -= dz * factor
              }
            }
        const h = index(Math.floor(p[a]), Math.floor(p[a + 1]), Math.floor(p[a + 2]))
        next[i] = heads[h]
        heads[h] = i
      }
    }
  }
}
export function flight() {
  const separate = spacing()
  const rand = random(2027),
    gold = year()
  const acts = [spiral(true), gold, spiral(false), planet(), butterfly(), heart(), greeting(), gold]
  const starts = [0, 5.8, 14.1, 17.3, 25.3, 34.8, 40.3, 49.5],
    spans = [1, 4.3, 2.9, 3.55, 4.1, 2.75, 3.8, 4.5]
  for (let i = 0; i < acts.length; i++) {
    if (acts[i].length !== COUNT) throw Error('formation size ' + i + ': ' + acts[i].length)
    if (i) acts[i] = match(acts[i - 1], acts[i])
  }
  const lead = acts[1].reduce(
    (closest, p, i) =>
      Math.hypot(p[0], p[1]) < Math.hypot(...acts[1][closest].slice(0, 2)) ? i : closest,
    0,
  )
  const seeds = Array.from({ length: COUNT }, () => rand() * tau)
  const pos = new Float32Array(COUNT * 3),
    color = new Float32Array(COUNT * 3)
  const rot = new Float32Array(6)
  function move(p, t, camera, out) {
    let [x, y, z, r, g, b, kind] = p,
      L = 1
    if (kind === 6) {
      const w = 0.77 * t - 0.064 * z,
        xx = x * cos(w) - y * sin(w)
      y = x * sin(w) + y * cos(w)
      x = xx
      L = 0.36 + 0.7 * (0.5 + 0.5 * sin(0.32 * z + t * 5))
    } else if (kind === 2 || kind === 3) {
      const angle = (t - 22) * 0.44,
        rx = x * cos(angle) - z * sin(angle)
      z = x * sin(angle) + z * cos(angle)
      x = rx
      const tilt = 0.4 + 0.21 * sin((t - 21) * 0.86),
        roll = 0.29
      const ry = y * cos(tilt) - z * sin(tilt)
      z = y * sin(tilt) + z * cos(tilt)
      y = ry
      const xx = x * cos(roll) - y * sin(roll)
      y = x * sin(roll) + y * cos(roll)
      x = xx
      let dx = camera.x - x,
        dy = camera.y - y,
        dz = camera.z - z
      const l = 1 / Math.sqrt(dx * dx + dy * dy + dz * dz)
      const dot = (x * dx + y * dy + z * dz) * l
      if (kind === 2) {
        L = (0.42 + 0.7 * smooth((-x + y + 20) / 42)) * (0.08 + 0.92 * smooth((dot + 3) / 6))
        if (Math.abs(dot) < 4) {
          r += 0.29
          g += 0.25
        }
      } else if (dot < 0 && x * x + y * y + z * z - dot * dot < 473) L = 0.05
    } else if (kind === 4) {
      const wing = 0.28 + 0.62 * sin(2.37 * t - 0.033 * Math.abs(x) + 0.02 * y)
      z += Math.abs(x) * sin(wing)
      x *= cos(wing)
      y *= 0.91
      y += 1.6 * sin(t * 2.37 - 0.98) + 0.08 * x * sin(t)
      L = 0.74 + 0.37 * Math.cos(t * 3.2 - 0.26 * Math.abs(x))
    } else if (kind === 5) {
      let pulse = 1 + 0.089 * (0.5 + 0.5 * sin(t * 5.025)) ** 5
      x *= pulse
      y *= pulse
      z *= pulse
      L = 0.54 + (0.38 * z) / 10
    } else if (kind === 1) {
      y += 0.65 * sin(0.085 * x + t * 2)
      L = 0.42 + 0.55 * (0.5 + 0.5 * cos(t * 3 - 0.12 * x)) ** 6
    }
    out[0] = x
    out[1] = y
    out[2] = z
    out[3] = r * L
    out[4] = g * L
    out[5] = b * L
  }
  const dst = new Float32Array(6)
  function frame(t, camera) {
    let act = starts.findLastIndex((x) => x <= t),
      mix = (t - starts[act]) / spans[act]
    const base = acts[Math.max(0, act - 1)],
      goal = acts[act]
    for (let i = 0; i < COUNT; i++) {
      const seed = seeds[i],
        j = i * 3,
        from = base[i],
        to = goal[i]
      let delay = 0.12 + 0.07 * sin(from[0] * 0.07 + from[1] * 0.075) + 0.04 * sin(seed)
      let u = smooth(mix * 1.25 - delay),
        m = sin(PI * u)
      move(to, t, camera, dst)
      if (u < 1) move(from, t, camera, rot)
      let x = u * dst[0] + (1 - u) * rot[0],
        y = u * dst[1] + (1 - u) * rot[1],
        z = u * dst[2] + (1 - u) * rot[2]
      if (m > 0.0001) {
        const twist = m * (act % 2 ? 1 : -1) * (0.82 + 0.28 * sin(z * 0.073 + t)),
          v = x * cos(twist) - y * sin(twist)
        y = y * cos(twist) + x * sin(twist)
        x = v
        z += m * (14 * sin(0.09 * x + t) + 6 * cos(y * 0.17 - t) + 2 * sin(seed))
      }
      pos[j] = x + 0.041 * sin(t * 1.6 + seed)
      pos[j + 1] = y + 0.045 * cos(t * 1.8 + seed)
      pos[j + 2] = z + 0.07 * sin(t + seed)
      let bright = (0.8 + 0.16 * sin(4 * t + seed) + 0.08 * cos(seed * 3)) * (1 - 0.34 * m)
      bright += 0.8 * Math.max(0, cos(t * 2.4 - x * 0.097 - y * 0.023)) ** 34
      if (t < 6) bright *= 0.52 + 0.48 * smooth(t / 6)
      for (let c = 0; c < 3; c++) color[j + c] = (u * dst[c + 3] + (1 - u) * rot[c + 3]) * bright
    }
    if (t < 10.1) {
      const progress = smooth((t - 6.7) / 3.4)
      for (let k = 0; k < 3; k++) pos[3 * lead + k] = acts[1][lead][k] * progress
    }
    separate(pos, act === 0 || act === 2 || act === 4 || act === 5 || mix < 1 ? 3 : 1)
  }
  return { pos, color, frame, lead }
}
