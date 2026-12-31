import * as T from 'three'
import { night, random, film } from './night.js'
import { flight, smooth } from './choreography.js'
import { fleet, span } from './fleet.js'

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
   float depth=max(.05,-p.z);
   gl_PointSize=clamp(size/depth,5.,ratio*${fire ? '18.' : '58.'});
   ${fire ? '' : 'col*=.28+.72*smoothstep(2.,27.,depth); if(depth<2.)gl_PointSize*=.66;'}
   gl_Position.z-=.00055;
  }`,
    fragmentShader: `
   varying vec3 col;
   void main(){
    vec2 p=gl_PointCoord-.5;
    float r=length(p)*2.;
    if(r>1.)discard;
    float core=1.-smoothstep(.083,.168,r);
    float halo=exp(-8.5*r)*.72+exp(-4.95*r)*.14;
    halo+=.09*exp(-abs(p.y)*85.-abs(p.x)*6.);
    vec3 c=col*(halo+core*.91)+col*col*core*.30;
    gl_FragColor=vec4(c,0.);
   }`,
    transparent: true,
    blending: T.CustomBlending,
    blendSrc: T.OneFactor,
    blendDst: T.OneFactor,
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
      const dz = r() * 2 - 1,
        plane = Math.sqrt(1 - dz * dz)
      rays.push([Math.cos(a) * v * plane, Math.sin(a) * v * plane, r(), r(), dz * v])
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
      alpha *= 1 - 0.93 * smooth((t - 13.8) / 2.5) * (1 - smooth((t - 40) / 4))
      if (!poster && alpha < 0.01) continue
      let col = shades[(i * 7 + cycle) % 6],
        side = i % 2 ? -1 : 1
      let spacing = Math.max(0.5, Math.min(1, (aspect - 0.82) * 1.6))
      let x = side * (69 + 10 * Math.sin(i * 4.27 + cycle) * spacing + 10 * spacing)
      let y = 12 + 18 * Math.cos(i * 1.85 + cycle * 2.91)
      let size = 10 + 9 * (0.5 + 0.5 * Math.cos(i * 7 + cycle * 1.8))
      if (poster) {
        if (i >= 4) continue
        k = [0.86, 1.02, 0.54, 0.64][i] + (t - 12) * 0.39
        x = side * (i < 2 ? 71 : 80)
        y = [26, 21, -3, -8][i]
        col = shades[[0, 1, 5, 4][i]]
        size = [20, 21, 11, 12][i]
        alpha = 0.78
      }
      if (aspect < 1.25) {
        x = side * (28 + 12 * Math.sin(i * 5 + cycle))
        y = (i % 4 < 2 ? 1 : -1) * (49 + 4 * Math.sin(i))
      }
      for (const [dx, dy, p, q, dz] of bursts[i].rays) {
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
          pos[j + 2] = -18 - 6 * q + dz * d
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
    alpha: false,
    powerPreference: 'high-performance',
  })
  renderer.autoClear = false
  renderer.setClearColor(0, 0)
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(45, 1, 0.014, 1500)
  const bg = night(renderer),
    effect = film(renderer),
    data = flight(),
    swarm = lights(data.pos, data.color),
    fx = fireworks()
  const updateFleet = fleet(scene, data)
  const key = new T.DirectionalLight(0xffecde, 3.3),
    rim = new T.DirectionalLight(0x559dff, 5)
  key.position.set(4, 7, 3)
  rim.position.set(-3, 1, -2)
  scene.add(swarm, key, rim, new T.HemisphereLight(0xb9dbff, 0x435c99, 1.8), fx)
  let width, height, ratio
  function resize() {
    width = canvas.clientWidth
    height = canvas.clientHeight
    ratio = Math.min(2, window.devicePixelRatio, 2100 / Math.max(width, height))
    renderer.setPixelRatio(ratio)
    renderer.setSize(width, height, false)
    effect.resize(canvas.width, canvas.height)
    camera.aspect = width / height
    camera.updateProjectionMatrix()
  }
  resize()
  const target = new T.Vector3(),
    spot = new T.Vector3(),
    ray = new T.Vector3()
  const view = { az: 0, el: 0, dist: 126, look: -9, focus: -1 }
  function pick(px, py) {
    const x = (px / width) * 2 - 1,
      y = 1 - (py / height) * 2
    let best = Infinity,
      id = data.lead
    for (let j = 0; j < data.pos.length; j += 3) {
      ray.fromArray(data.pos, j).project(camera)
      if (ray.z > 1 || ray.z < 0) continue
      let d = ((x - ray.x) * camera.aspect) ** 2 + (y - ray.y) ** 2
      if (d < best) {
        best = d
        id = j / 3
      }
    }
    return id
  }
  const follow = (idx) => spot.fromArray(data.pos, idx * 3)
  function draw(t, mode = 0, yaw = 0, pitch = 0, zoom = 1, poster = false, focus = -1, hover = 0) {
    const a = camera.aspect,
      wide = Math.max(1, 1.42 / a),
      small = Math.max(1, 1.18 / a)
    const ease = (start, end) => smooth((t - start) / (end - start))
    let az = 0,
      el = 0,
      dist = 137 * wide,
      look = -8.5 * wide,
      bank = 0
    const pull = ease(3.4, 9.85)
    if (!mode) {
      const inOrbit = ease(17.7, 21.9) * (1 - ease(24, 29.4))
      const butterfly = ease(26, 30) * (1 - ease(34, 37.5))
      const heart = ease(33, 36.8) * (1 - ease(38.7, 43.5))
      const dive = ease(14, 16.7) * (1 - ease(17, 21))
      const wideShot = 121 + 3 * Math.sin(0.49 * t) - inOrbit * 10 + butterfly * 13 - heart * 12
      const close = span * (2.38 + 0.1 * t + 0.19 * Math.cos(1.4 * t)) * Math.max(1, 1.29 / a)
      dist = close * Math.pow((wideShot * wide) / close, pull)
      dist *= 1 - dive * 0.89
      az =
        (0.54 * Math.cos(0.69 * t) + 0.13) * (1 - pull) +
        pull *
          (0.105 * Math.sin(t * 0.49) +
            inOrbit * 0.96 * Math.sin((t - 22.1) * 0.66) +
            butterfly * 0.45 * Math.sin((t - 31.6) * 0.82) +
            heart * 0.75 * Math.sin((t - 38) * 0.68))
      el =
        (0.31 * Math.cos(t * 0.89) - 0.028) * (1 - pull) +
        pull *
          (0.025 * Math.sin(t * 0.63) +
            inOrbit * 0.19 * Math.cos(t * 0.93) +
            butterfly * 0.11 * Math.sin(t * 1.12))
      bank =
        0.042 * Math.sin(t * 1.23) * (1 - pull) +
        0.46 * dive * Math.sin(t * 0.92) +
        0.07 * inOrbit * Math.sin(t)
      look = look * pull ** 6 * (1 - dive) + 0.021 * (1 - pull) + butterfly * 3.2
      focus = t < 7.4 ? data.lead : -1
    }
    if (mode === 2) {
      dist = zoom
      az = yaw
      el = pitch
      look = -8.5 * wide
    }
    if (poster) {
      dist = 124 * wide
      az = 0.015
      el = 0.006
      look = -8 * wide
      focus = -1
    }
    if (a < 0.85) look -= 4 * wide * smooth((dist - 35) / 60)
    az += hover
    Object.assign(view, { az, el, dist, look, focus })
    camera.position.set(
      dist * Math.sin(az) * Math.cos(el),
      dist * Math.sin(el) + look,
      dist * Math.cos(az) * Math.cos(el),
    )
    data.frame(t, camera.position)
    target.set(0, look, 0)
    if (mode === 2 && focus >= 0) {
      const strength = 1 - smooth((dist - 1.5 * small) / (120 * wide))
      target.lerp(follow(focus), strength)
      camera.position.add(target)
      camera.position.y -= look
    }
    camera.lookAt(target)
    camera.rotateZ(bank)
    camera.updateMatrixWorld()
    const close = 1 - smooth((dist - 1) / 8)
    updateFleet(camera, t, focus)
    const scale = Math.min(1.29, Math.sqrt(wide))
    swarm.userData.refresh(height * ratio, ratio, 3.19 * scale)
    fx.visible = dist > 54 || poster
    if (fx.visible) {
      fx.userData.animate(t, a, poster)
      fx.userData.refresh(height * ratio, ratio, 2.06 * scale)
    }
    effect.begin()
    const horizon = bg(camera, az, mode === 2 ? el : el * 0.32, t, poster)
    effect.foreground()
    renderer.render(scene, camera)
    effect.finish(t, horizon, close)
  }
  return { draw, resize, pick, view, lead: data.lead }
}
