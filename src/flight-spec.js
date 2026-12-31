export const COUNT = 5000
export const starts = [0, 5.15, 13.2, 20.35, 26.25, 34, 41.1, 49.4]
export const spans = [0, 5.15, 3.55, 3.55, 3.8, 3.55, 3.7, 4.75]
export const clearance = 0.625
export const foldLimit = 0.68
export function routeMinimum(ax, ay, az, bx, by, bz) {
  const x = bx - ax,
    y = by - ay,
    z = bz - az
  const s = x * x + y * y + z * z
  let t = s > 0 ? Math.max(0, Math.min(1, -(ax * x + ay * y + az * z) / s)) : 0
  return (ax + t * x) ** 2 + (ay + t * y) ** 2 + (az + t * z) ** 2
}
