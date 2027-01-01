export const COUNT = 5000
export const starts = [0, 4.45, 12.35, 22.45, 27.5, 33, 42.55, 50.25]
export const spans = [0, 4.25, 3, 3, 3, 3, 3.35, 3.9]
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
