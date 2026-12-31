import { writeFileSync, readFileSync } from 'node:fs'
import { Curve3 } from '@babylonjs/core/Maths/math.path.js'
import { Vector3 } from '@babylonjs/core/Maths/math.vector.pure.js'
import { COUNT, routeMinimum } from '../src/flight-spec.js'
const { sin, cos, PI, sqrt } = Math,
  tau = 2 * PI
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
// The greeting mask is frozen at design time. Browser font differences cannot change flight paths.
function greeting() {
  const a = JSON.parse(readFileSync(new URL('./greeting.json', import.meta.url)))
  for (const p of a) {
    // Offset alternating strokes in depth while preserving the projected text.
    p[2] += 0.54 * ((Math.round(p[0] / 0.147) + Math.round(p[1] / 0.147)) % 2)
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
          const x = sign * (2.5 + d * cos(b)),
            y = d * sin(b) * (upper ? 0.8 : 0.76) + 1.4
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
          a.push([x, y, 1.7 * sin(f * PI) * sin(u * PI), ...c, 4])
        }
      }
    }
    for (let i = 0; i < 150; i++) {
      let v = i / 150
      if (i < 112) a.push([sign * (0.3 + 0.7 * sin(v * 4.2)), v * 29 - 11, -2.3, 1, 0.74, 0.27])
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
  const a = []
  for (let i = 0; i < COUNT; i++) {
    const k = i % 25,
      u = Math.floor(i / 25) / 199,
      b = (k * tau) / 25 + u * (start ? 15.4 : 23.2)
    const r = start
      ? 9 + 28 * u + 2 * cos(u * 33)
      : 9.8 + 1.78 * cos(u * PI * 8) + 0.46 * cos((k * tau) / 5)
    const c = k % 5 === 0 ? [1, 0.58, 0.14] : k % 2 ? [0.115, 0.83, 1] : [0.56, 0.24, 1]
    a.push([cos(b) * r, sin(b) * r, (start ? -7 : 42) - u * (start ? 98 : 84), ...c, 6])
  }
  if (start) a[0] = [0, 0, 0, 0.18, 0.88, 1, 7]
  return a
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

// Relax the design once, before flight. Very dense strokes can expand into depth.
function settle(a) {
  const gap = 0.916,
    heads = new Int32Array(65536),
    next = new Int32Array(COUNT)
  const hash = (x, y, z) => ((x * 73856093) ^ (y * 19349663) ^ (z * 83492791)) & 65535
  for (let pass = 0; pass < 200; pass++) {
    let worst = gap
    heads.fill(-1)
    for (let i = 0; i < COUNT; i++) {
      const p = a[i]
      const [x, y, z] = p
      for (let l = Math.floor(x - 1); l <= x + 1; l++)
        for (let m = Math.floor(y - 1); m <= y + 1; m++)
          for (let n = Math.floor(z - 1); n <= z + 1; n++)
            for (let j = heads[hash(l, m, n)]; j !== -1; j = next[j]) {
              let q = a[j],
                dx = p[0] - q[0],
                dy = p[1] - q[1],
                dz = p[2] - q[2]
              const d = Math.sqrt(dx * dx + dy * dy + dz * dz)
              if (d >= gap) continue
              worst = Math.min(worst, d)
              if (d < 0.0001) {
                p[2] += 0.46
                q[2] -= 0.46
                continue
              }
              const f = (gap / d - 1) * 0.54
              p[0] += dx * f
              p[1] += dy * f
              p[2] += dz * f
              q[0] -= dx * f
              q[1] -= dy * f
              q[2] -= dz * f
            }
      const h = hash(Math.floor(p[0]), Math.floor(p[1]), Math.floor(p[2]))
      next[i] = heads[h]
      heads[h] = i
    }
    if (worst > 0.905) break
  }
  return a
}
// For a common interpolation phase, the relative trajectory of two centres
// is a line. Swapping destinations on a conflict decreases total squared
// travel as long as the angle between endpoint differences is obtuse.
function route(from, raw) {
  const ordered = match(from, raw)
  const n = COUNT,
    x = new Float64Array(n),
    y = x.slice(),
    z = x.slice(),
    u = x.slice(),
    v = x.slice(),
    w = x.slice()
  for (let i = 0; i < n; i++) {
    ;[x[i], y[i], z[i]] = from[i]
    ;[u[i], v[i], w[i]] = ordered[i]
  }
  function swap(i, j) {
    let p = ordered[i]
    ordered[i] = ordered[j]
    ordered[j] = p
    let t = u[i]
    u[i] = u[j]
    u[j] = t
    t = v[i]
    v[i] = v[j]
    v[j] = t
    t = w[i]
    w[i] = w[j]
    w[j] = t
  }
  for (let turn = 0; turn < 70; turn++) {
    let changed = 0
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const dx = x[i] - x[j],
          dy = y[i] - y[j],
          dz = z[i] - z[j]
        const ex = u[i] - u[j],
          ey = v[i] - v[j],
          ez = w[i] - w[j]
        const dot = dx * ex + dy * ey + dz * ez
        if (dot >= 0) continue
        // Also reduce detours near the start of optimization.
        if (turn < 6 || routeMinimum(dx, dy, dz, ex, ey, ez) < 0.632 ** 2) {
          swap(i, j)
          changed++
        }
      }
    }
    if (!changed) return ordered
  }
  throw Error('Route assignment did not converge')
}
const formations = [
  spiral(true),
  year(),
  spiral(false),
  planet(),
  butterfly(),
  heart(),
  greeting(),
  year(),
]
const samples = new Float32Array(COUNT * 7 * formations.length)
let previous
for (let i = 0; i < formations.length; i++) {
  const form = formations[i]
  if (form.length !== COUNT) throw Error('Unexpected size')
  // Tiny deterministic depth offsets break ties in flat masks.
  form.forEach((p, j) => {
    p[2] += p[6] === 7 ? 0 : 0.043 * sin(7.73 * j)
  })
  if (i === 3) {
    for (const p of form) {
      const y = p[1] * cos(0.35) - p[2] * sin(0.35)
      p[2] = p[1] * sin(0.35) + p[2] * cos(0.35)
      p[1] = p[0] * sin(0.32) + y * cos(0.32)
      p[0] = p[0] * cos(0.32) - y * sin(0.32)
    }
  }
  if (i === 1 || i === 6 || i === 7) {
    // Preserve the lettering in projection; stack adjacent strokes at different depths.
    for (let j = 0; j < form.length; j++) {
      const p = form[j],
        near = []
      for (let k = 0; k < j; k++) {
        const q = form[k],
          d = (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2
        if (d < 0.92 ** 2) near.push([q[2], 0.92 ** 2 - d])
      }
      let h = 0
      while (near.some(([z, d]) => (z - p[2] - h) ** 2 < d)) h = h > 0 ? -h : 0.12 - h
      p[2] += h
    }
  } else settle(form)
  const dest = i ? route(previous, form) : form
  let worst = 0
  for (let j = 0; j < COUNT; j++) {
    const p = dest[j],
      k = (i * COUNT + j) * 7
    for (let h = 0; h < 7; h++) samples[k + h] = p[h] ?? 0
    if (i) worst = Math.max(worst, Math.hypot(...p.slice(0, 3).map((v, l) => v - previous[j][l])))
  }
  console.log('Formation', i, 'longest displacement', worst.toFixed(2))
  previous = dest
}
writeFileSync(new URL('../src/formation.bin', import.meta.url), Buffer.from(samples.buffer))
