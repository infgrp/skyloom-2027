import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
export function drone() {
  const hull = new T.Group(),
    blades = []
  const shell = new T.MeshStandardMaterial({ color: 0xc3d5ec, metalness: 0.42, roughness: 0.33 })
  const carbon = new T.MeshStandardMaterial({ color: 0x141c2d, metalness: 0.64, roughness: 0.4 })
  const rim = new T.MeshStandardMaterial({ color: 0x495970, metalness: 0.65, roughness: 0.24 })
  const led = new T.MeshBasicMaterial({ color: 0x65faff })
  const white = new T.MeshBasicMaterial({ color: 0xf1ffff })
  const red = new T.MeshBasicMaterial({ color: 0xff3259 })
  const blur = new T.MeshBasicMaterial({
    color: 0x97bedc,
    transparent: true,
    opacity: 0.1,
    depthWrite: false,
    side: T.DoubleSide,
  })
  const mesh = (geo, mat, x, y, z, parent = hull) => {
    const o = new T.Mesh(geo, mat)
    o.position.set(x, y, z)
    parent.add(o)
    return o
  }
  const box = (x, y, z, a, b, c, rad, mat, parent) =>
    mesh(new RoundedBoxGeometry(a, b, c, 2, rad), mat, x, y, z, parent)
  const cyl = (x, y, z, r, d, mat) => mesh(new T.CylinderGeometry(r, r, d, 36), mat, x, y, z)
  box(0, 0.24, 0, 0.57, 0.19, 0.71, 0.091, carbon)
  box(0, 0.335, -0.016, 0.578, 0.121, 0.7, 0.055, shell)
  box(0, 0.398, -0.04, 0.375, 0.029, 0.48, 0.018, rim)
  for (let i = -1; i <= 1; i++) box(i * 0.043, 0.416, 0.09, 0.028, 0.008, 0.065, 0.004, led)
  box(0, 0.274, 0.354, 0.3, 0.025, 0.02, 0.009, led)
  cyl(0, 0.147, 0, 0.221, 0.06, rim)
  cyl(0, 0.116, 0, 0.209, 0.016, led)
  const lamp = mesh(new T.SphereGeometry(0.21, 48, 32), white, 0, 0.024, 0)
  lamp.scale.y = 0.82
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const g = canvas.getContext('2d'),
    rad = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  for (let [k, c] of [
    [0, '#dfffff'],
    [0.19, '#42eaffd0'],
    [0.42, '#1ecbff42'],
    [1, '#008cff00'],
  ])
    rad.addColorStop(k, c)
  g.fillStyle = rad
  g.fillRect(0, 0, 128, 128)
  const aura = new T.Sprite(
    new T.SpriteMaterial({
      map: new T.CanvasTexture(canvas),
      blending: T.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
      opacity: 0.78,
    }),
  )
  aura.scale.setScalar(1.24)
  aura.renderOrder = 5
  hull.add(aura)
  const light = new T.PointLight(0x27ddff, 1.25, 2.3)
  light.position.set(0, -0.15, 0)
  hull.add(light)
  for (let sx of [-1, 1])
    for (let sz of [-1, 1]) {
      let x = sx * 0.585,
        z = sz * 0.54,
        tilt = -Math.atan2(z, x)
      const bar = (h, b, d, mat) => {
        box(x * 0.59, h, z * 0.59, 0.68, b, d, 0.026, mat).rotation.y = tilt
      }
      bar(0.24, 0.083, 0.112, carbon)
      bar(0.277, 0.029, 0.091, shell)
      bar(0.201, 0.014, 0.054, sz > 0 ? led : red)
      cyl(x, 0.243, z, 0.092, 0.126, carbon)
      cyl(x, 0.2, z, 0.094, 0.026, sz > 0 ? led : red)
      cyl(x, 0.315, z, 0.073, 0.051, rim)
      cyl(x, 0.353, z, 0.062, 0.023, carbon)
      cyl(x, 0.384, z, 0.034, 0.049, shell)
      let rotor = new T.Group()
      rotor.position.set(x, 0.373, z)
      hull.add(rotor)
      blades.push(rotor)
      for (let k = 0; k < 2; k++) {
        let dir = k ? 1 : -1
        let blade = box(dir * 0.222, 0, 0, 0.427, 0.011, 0.062, 0.008, carbon, rotor)
        blade.rotation.x = dir * 0.23
        box(dir * 0.408, 0.004, 0, 0.027, 0.013, 0.056, 0.004, shell, rotor)
      }
      let disk = mesh(new T.CircleGeometry(0.44, 64), blur, x, 0.371, z)
      disk.rotation.x = -Math.PI / 2
      for (let r of [0.38, 0.43])
        mesh(new T.TorusGeometry(r, 0.003, 4, 60), blur, x, 0.373, z).rotation.x = Math.PI * 0.5
      let strut = box(0.29 * sx, 0.024, 0.22 * sz, 0.033, 0.44, 0.042, 0.016, carbon)
      strut.rotation.z = sx * 0.41
      box(0.372 * sx, -0.179, 0.22 * sz, 0.047, 0.031, 0.14, 0.014, rim)
    }
  hull.userData.update = (t, r, g, b) => {
    const gain = 1 / Math.max(0.08, r, g, b)
    light.color.setRGB(r * gain, g * gain, b * gain)
    white.color.copy(light.color).multiplyScalar(1.8).addScalar(0.22)
    aura.material.color.copy(light.color)
    led.color.copy(light.color).multiplyScalar(1.3)
    blades.forEach((b, i) => (b.rotation.y = t * (i % 3 === 0 ? 49 : -51) + i))
    hull.rotation.set(0.036 * Math.sin(t * 3), 0.14 * Math.sin(t), 0.052 * Math.sin(t * 2))
    light.intensity = 0.044 + 0.013 * Math.sin(t * 3)
    aura.material.opacity = 0.73 + 0.14 * Math.sin(t * 3)
  }
  return hull
}
