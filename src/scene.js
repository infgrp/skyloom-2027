import * as T from 'three'
import { night, random } from './night.js'
import { flight, smooth } from './choreography.js'
import { drone } from './drone.js'

function lights(pos, color, fire = false) {
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.BufferAttribute(pos, 3).setUsage(T.DynamicDrawUsage))
  geo.setAttribute('tint', new T.BufferAttribute(color, 3).setUsage(T.DynamicDrawUsage))
  const mat = new T.ShaderMaterial({
    uniforms: { ratio: { value: 1 }, size: { value: 1 } },
    vertexShader: `
  uniform float ratio,size;
  attribute vec3 tint;
  varying vec3 col;
  void main(){
   vec4 p=modelViewMatrix*vec4(position,1.);
   gl_Position=projectionMatrix*p;
   col=tint;
   gl_PointSize=clamp(size/max(.2,-p.z),5.,ratio*${fire ? '14.' : '70.'});
  }`,
    fragmentShader: `
   varying vec3 col;
   void main(){
    vec2 p=gl_PointCoord-.5;
    float r=length(p)*2.;
    if(r>1.)discard;
    float core=1.-smoothstep(.076,.158,r);
    float halo=exp(-7.0*r)*.85+exp(-3.95*r)*.17;
    vec3 c=col*(halo+core*.91)+col*col*core*.30;
    gl_FragColor=vec4(c,1.);
   }`,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
  })
  const group = new T.Points(geo, mat)
  group.frustumCulled = false
  group.userData.refresh = (height, ratio, scale) => {
    mat.uniforms.size.value = height * scale
    mat.uniforms.ratio.value = ratio
    geo.attributes.position.needsUpdate = geo.attributes.tint.needsUpdate = true
  }
  return group
}
// Individual ballistic trails. Every spark is evaluated from show time, including after a seek.
function fireworks() {
  const r = random(425),
    bursts = []
  const shades = [
    [1, 0.56, 0.15],
    [0.33, 0.68, 1],
    [1, 0.23, 0.52],
    [0.31, 1, 0.93],
    [1, 0.77, 0.39],
    [0.67, 0.44, 1],
  ]
  for (let i = 0; i < 10; i++) {
    const rays = []
    for (let k = 0; k < 138; k++) {
      let a = r() * 6.283,
        v = 0.13 + r() ** 0.68
      rays.push([Math.cos(a) * v, Math.sin(a) * v, r(), r()])
    }
    bursts.push({ rays })
  }
  const pos = new Float32Array(10 * 138 * 18 * 3),
    color = new Float32Array(pos.length),
    fx = lights(pos, color, true)
  fx.userData.animate = (t, aspect, poster) => {
    let j = 0
    for (let i = 0; i < 10; i++) {
      let k = (t + i * 0.71) % 4.9,
        cycle = Math.floor((t + i * 0.71) / 4.9)
      let alpha = smooth((t - 7) / 2) * (1 - smooth((k - 1.05) / 1.6)) * smooth(k / 0.14)
      if (t > 17 && t < 51) alpha *= 0.48
      if (!poster && alpha < 0.01) continue
      let col = shades[(i * 7 + cycle) % 6],
        side = i % 2 ? -1 : 1
      let spacing = Math.max(0.5, Math.min(1, (aspect - 0.82) * 1.6))
      let x = side * (69 + 10 * Math.sin(i * 4.27 + cycle) * spacing + 10 * spacing)
      let y = 12 + 18 * Math.cos(i * 1.85 + cycle * 2.91)
      let size = 10 + 9 * (0.5 + 0.5 * Math.cos(i * 7 + cycle * 1.8))
      if (poster) {
        if (i >= 4) continue
        k = [0.91, 1.22, 0.49, 0.65][i] + (t - 12) * 0.39
        x = side * (i < 2 ? 71 : 80)
        y = [26, 21, -3, -8][i]
        col = shades[[0, 1, 5, 4][i]]
        size = [17, 19, 9, 11][i]
        alpha = 0.9
      }
      if (aspect < 1.25) {
        x = side * (28 + 12 * Math.sin(i * 5 + cycle))
        y = (i % 4 < 2 ? 1 : -1) * (41 + 4 * Math.sin(i))
      }
      for (const [dx, dy, p, q] of bursts[i].rays) {
        let bright = (0.45 + p * 0.86) * alpha
        for (let l = 0; l < 18; l++) {
          let v = k * (1 - l * (0.022 + 0.013 * q)),
            d = size * (1 - Math.exp(-v * 1.78))
          let b =
            bright *
            (1 - l / 18) *
            (0.36 + 0.64 * Math.sin(34 * t + l * 4 + p * 158) ** 2) *
            (l === 0 ? 2.15 : 0.87)
          pos[j] = x + dx * d
          pos[j + 1] = y + dy * d - 2.36 * v * v
          pos[j + 2] = -16 - 6 * q
          color[j++] = col[0] * b
          color[j++] = col[1] * b
          color[j++] = col[2] * b
        }
      }
    }
    fx.geometry.setDrawRange(0, j / 3)
  }
  return fx
}
export function createShow(canvas) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  })
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(45, 1, 0.025, 510)
  const bg = night(),
    model = drone(),
    data = flight(),
    swarm = lights(data.pos, data.color),
    fx = fireworks()
  const key = new T.DirectionalLight(0xffecde, 3),
    rim = new T.DirectionalLight(0x559dff, 5)
  key.position.set(4, 7, 3)
  rim.position.set(-3, 1, -2)
  scene.add(bg, swarm, model, key, rim, new T.HemisphereLight(0xb9dbff, 0x435c99, 1.8), fx)
  let width, height, ratio
  function resize() {
    width = canvas.clientWidth
    height = canvas.clientHeight
    ratio = Math.min(2, window.devicePixelRatio, 2240 / Math.max(width, height))
    renderer.setPixelRatio(ratio)
    renderer.setSize(width, height, false)
    camera.aspect = width / height
    camera.updateProjectionMatrix()
  }
  resize()
  const target = new T.Vector3()
  function draw(t, mode = 0, yaw = 0, pitch = 0, zoom = 1, poster = false) {
    const a = camera.aspect,
      wide = Math.max(1, 1.42 / a)
    const pull = smooth((t - 3.3) / 7.2)
    const pano = mode === 1,
      free = mode === 2
    const far =
      wide *
      (pano
        ? 138
        : 119 +
          4 * Math.sin(0.52 * t) +
          8 * Math.cos(t * 0.82) * Math.sin(Math.PI * smooth((t - 16) / 35)))
    let distance = far,
      az = 0,
      el = 0,
      look = -8 * wide,
      bank = 0
    if (!pano && !free) {
      const close = (2.32 + 0.11 * t + 0.22 * Math.cos(1.4 * t)) * Math.max(1, 1.29 / a)
      distance = close * Math.pow(far / close, pull)
      const sweep = smooth((t - 15) / 5) * (1 - smooth((t - 34) / 7))
      az =
        (0.62 * Math.cos(0.69 * t) + 0.12) * (1 - pull) +
        pull * (0.103 * Math.sin(t * 0.49) + sweep * 0.57 * Math.sin(t * 0.52))
      el =
        (0.31 * Math.cos(t * 0.89) - 0.028) * (1 - pull) +
        pull * (0.053 * Math.sin(t * 0.63) + sweep * 0.25 * Math.cos(t * 0.93))
      bank = 0.047 * Math.sin(t * 1.23) * (1 - pull) + 0.05 * sweep * Math.sin(t)
      look = look * pull * pull * pull + 0.11 * (1 - pull)
    }
    if (free) {
      az = yaw
      el = pitch
      distance *= zoom
      look *= Math.min(zoom, 1)
    }
    if (poster) {
      distance = 121 * wide
      az = 0.024
      el = 0.023
      look = -8.5 * wide
    }
    if (a < 0.85) look -= 4 * wide * smooth((distance - 35) / 60)
    target.set(0, look, 0)
    camera.position.set(
      distance * Math.sin(az) * Math.cos(el),
      distance * Math.sin(el) + look,
      distance * Math.cos(az) * Math.cos(el),
    )
    camera.lookAt(target)
    camera.rotateZ(bank)
    const uniforms = bg.material.uniforms
    uniforms.aspect.value = a
    uniforms.t.value = t
    uniforms.pan.value = Math.sin(az) * Math.min(0.18, Math.max(0, (1 - a / 2.25) * 0.49))
    uniforms.tilt.value = -0.13 * el
    uniforms.hue.value.set(
      ...(t < 8 || (t > 18 && t < 29)
        ? [0.08, 0.47, 1]
        : t >= 29 && t < 39
          ? [1, 0.1, 0.36]
          : [1, 0.48, 0.12]),
    )
    data.frame(t)
    model.visible = t < 9.5 && distance < 52
    if (model.visible) {
      model.position.fromArray(data.pos, data.lead * 3)
      model.userData.update(t)
      data.color.fill(0, data.lead * 3, data.lead * 3 + 3)
    }
    const scale = Math.min(1.16, Math.sqrt(wide))
    swarm.userData.refresh(height * ratio, ratio, 4.55 * scale)
    fx.userData.animate(t, a, poster)
    fx.userData.refresh(height * ratio, ratio, 2.18 * scale)
    renderer.render(scene, camera)
  }
  return { draw, resize }
}
