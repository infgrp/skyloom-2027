import * as T from 'three'
import { night, random } from './night.js'
import { flight, smooth } from './choreography.js'
import { fleet } from './fleet.js'
import { cinema } from './camera.js'
import dataUrl from './formation.bin?url'

function lights(pos, color, fire = false) {
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.BufferAttribute(pos, 3).setUsage(T.DynamicDrawUsage))
  geo.setAttribute('tint', new T.BufferAttribute(color, 3).setUsage(T.DynamicDrawUsage))
  // Bake the lamp PSF once, including anamorphic streak and the soft knee.
  const size = 128,
    pixels = new Uint8Array(size * size * 4)
  for (let j = 0; j < size * size; j++) {
    const x = ((j % size) + 0.5) / size - 0.5,
      y = (Math.floor(j / size) + 0.5) / size - 0.5
    const r = Math.hypot(x, y) * 0.94
    const core = 1 - smooth((r - 0.083) / 0.085)
    const halo =
      (Math.exp(-8.5 * r) * 0.72 +
        Math.exp(-4.95 * r) * 0.14 +
        0.09 * Math.exp(-Math.abs(y) * 62 - Math.abs(x) * 4.4)) *
      (1 - smooth((r - 0.32) / 0.15))
    pixels[4 * j] = Math.round(127 * (halo + core * 0.91))
    pixels[4 * j + 1] = Math.round(255 * core)
  }
  const profile = new T.DataTexture(pixels, size, size)
  profile.magFilter = profile.minFilter = T.LinearFilter
  profile.needsUpdate = true
  const mat = new T.ShaderMaterial({
    uniforms: {
      profile: { value: profile },
      gain: { value: 1 },
      ratio: { value: 1 },
      size: { value: 1 },
    },
    vertexShader: `
  uniform float ratio,size;
  attribute vec3 tint;
  ${fire ? 'uniform vec4 origin[10],shade[10];uniform float clock;' : ''}
  varying vec3 col;
  void main(){
   ${
     fire
       ? `
    int i=gl_VertexID/2484;
    vec4 base=origin[i];
    vec4 light=shade[i];
    if (light.a<.001){ gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;col=vec3(0.);return; }
    float l=tint.z;
    float v=base.z*(1.-l*(.022+.013*tint.y));
    float d=base.w*(1.-exp(-v*1.78));
    vec3 point=vec3(base.xy,-18.-6.*tint.y)+position*d;
    point.y-=2.36*v*v;
    float flash=sin(34.*clock+l*4.+tint.x*158.);
    float bright=(.45+tint.x*.86)*light.a*(1.-l/18.)*(.36+.64*flash*flash)*(l==0.?2.15:.87);
    col=light.rgb*bright;
    vec4 p=modelViewMatrix*vec4(point,1.);
   `
       : `
    vec4 p=modelViewMatrix*vec4(position,1.);
    col=tint;
   `
   }
   gl_Position=projectionMatrix*p;
   float depth=max(.05,-p.z);
   gl_PointSize=clamp(size/depth,5.,ratio*${fire ? '20.' : '66.'});
   ${fire ? '' : 'col*=.28+.72*smoothstep(2.,27.,depth); if(depth<2.)gl_PointSize*=.66;'}
   // Trim almost-transparent outer pixels. Lens scatter continues in the bloom pass.
   gl_PointSize*=.47;
   vec2 ndc=gl_Position.xy/max(.001,gl_Position.w);
   col*=max(.46,1.-.175*dot(ndc,ndc));
   gl_Position.z-=.00055;
  }`,
    fragmentShader: `
   varying vec3 col;
   uniform sampler2D profile;uniform float gain;
   void main(){
    vec2 a=texture2D(profile,gl_PointCoord).rg;
    vec3 c=col*(a.r*2.)+col*col*a.g*.30;
    vec3 k=max(c-.62,0.);
    gl_FragColor=vec4((min(c,vec3(.62))+k/(1.+k*2.6))*gain,0.);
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
    if (!fire) geo.attributes.position.needsUpdate = geo.attributes.tint.needsUpdate = true
  }
  return group
}
// Individual ballistic trails. Every spark is evaluated from show time, including after a seek.
function fireworks() {
  const r = random(425)
  // One static trajectory per ray. Only launch parameters cross the bus each frame.
  const pos = new Float32Array(10 * 138 * 18 * 3),
    params = new Float32Array(pos.length)
  const origin = new Float32Array(40),
    shade = new Float32Array(40)
  let j = 0
  const shades = [
    [1, 0.56, 0.15],
    [0.33, 0.68, 1],
    [1, 0.23, 0.52],
    [0.31, 1, 0.93],
    [1, 0.77, 0.39],
    [0.67, 0.44, 1],
  ]
  for (let i = 0; i < 10; i++) {
    for (let k = 0; k < 138; k++) {
      let a = r() * 6.283,
        v = 0.13 + r() ** 0.68
      const dz = r() * 2 - 1,
        plane = Math.sqrt(1 - dz * dz)
      const dx = Math.cos(a) * v * plane,
        dy = Math.sin(a) * v * plane,
        p = r(),
        q = r()
      for (let l = 0; l < 18; l++) {
        pos[j] = dx
        params[j++] = p
        pos[j] = dy
        params[j++] = q
        pos[j] = dz * v
        params[j++] = l
      }
    }
  }
  const fx = lights(pos, params, true)
  const u = fx.material.uniforms
  u.origin = { value: origin }
  u.shade = { value: shade }
  u.clock = { value: 0 }
  fx.userData.animate = (t, aspect, poster) => {
    u.clock.value = t
    shade.fill(0)
    let last = 0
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
      const n = i * 4
      origin[n] = x
      origin[n + 1] = y
      origin[n + 2] = k
      origin[n + 3] = size
      shade.set(col, n)
      shade[n + 3] = alpha
      last = i + 1
    }
    fx.visible = last > 0
    fx.geometry.setDrawRange(0, last * 138 * 18)
  }
  return fx
}

export async function createShow(canvas) {
  const res = await fetch(dataUrl)
  if (!res.ok) throw Error('Could not load the flight data')
  const data = flight(new Float32Array(await res.arrayBuffer()))
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: false,
    powerPreference: 'high-performance',
  })
  renderer.outputColorSpace = T.LinearSRGBColorSpace
  renderer.autoClear = false
  renderer.setClearColor(0, 0)
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(45, 1, 0.014, 1500)
  const bg = night(renderer),
    swarm = lights(data.pos, data.color),
    fx = fireworks()
  const updateFleet = fleet(scene, data)
  const key = new T.DirectionalLight(0xffecde, 3.3),
    rim = new T.DirectionalLight(0x559dff, 5)
  key.position.set(4, 7, 3)
  rim.position.set(-3, 1, -2)
  scene.add(swarm, key, rim, new T.HemisphereLight(0xb9dbff, 0x435c99, 1.8), fx)
  let width, height, ratio
  const gl = renderer.getContext()
  const limit = Math.min(
    renderer.capabilities.maxTextureSize,
    gl.getParameter(gl.MAX_RENDERBUFFER_SIZE),
  )
  let ultra =
    limit >= 3840 &&
    (Math.max(innerWidth, innerHeight) >= 1024 ||
      (navigator.maxTouchPoints > 1 && Math.min(innerWidth, innerHeight) >= 600) ||
      window.devicePixelRatio * innerWidth >= 3200)
  function resize() {
    width = Math.max(1, canvas.clientWidth)
    height = Math.max(1, canvas.clientHeight)
    const long = ultra ? 3840 : 1920
    ratio = Math.min(
      limit / Math.max(width, height),
      long / Math.max(width, height),
      Math.sqrt((long * long * 9) / 16 / (width * height)),
    )
    const w = Math.round(width * ratio),
      h = Math.round(height * ratio)
    if (canvas.width !== w || canvas.height !== h) renderer.setSize(w, h, false)
    camera.userData.height = h
    bg.resize(w, h)
    camera.aspect = width / height
    camera.updateProjectionMatrix()
    return { w, h, ultra }
  }
  function quality() {
    ultra = !ultra && limit >= 3840
    return resize()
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
  function draw(
    t,
    mode = 0,
    yaw = 0,
    pitch = 0,
    zoom = 1,
    poster = false,
    focus = -1,
    hover = 0,
    load = 0,
  ) {
    const a = camera.aspect,
      wide = Math.max(1, 1.42 / a),
      small = Math.max(1, 1.18 / a)
    let az = hover,
      el = 0,
      dist = 137 * wide,
      look = -8.5 * wide,
      bank = 0
    const shot = !mode && !poster ? cinema(t, a, hover) : null
    if (shot) {
      ;({ az, el, dist, look, bank } = shot)
      focus = shot.lock > 0 ? data.lead : -1
      camera.position.set(shot.x, shot.y, shot.z)
    } else {
      if (mode === 2) {
        az = yaw
        el = pitch
        dist = zoom
      }
      if (poster) {
        dist = 124 * wide
        az = 0.015 + hover
        el = 0.006
        look = -8 * wide
        focus = -1
      }
      if (a < 0.85) look -= 4 * wide * smooth((dist - 35) / 60)
      camera.position.set(
        dist * Math.sin(az) * Math.cos(el),
        dist * Math.sin(el) + look,
        dist * Math.cos(az) * Math.cos(el),
      )
    }
    data.frame(t, camera.position)
    if (shot) {
      if (shot.lock) camera.position.addScaledVector(follow(0), shot.lock)
      camera.rotation.set(-el, az, bank, 'YXZ')
    } else {
      target.set(0, look, 0)
      if (mode === 2 && focus >= 0) {
        const strength = 1 - smooth((dist - 1.5 * small) / (120 * wide))
        target.lerp(follow(focus), strength)
        camera.position.add(target)
        camera.position.y -= look
      }
      camera.lookAt(target)
    }
    camera.fov = shot?.fov ?? 45
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    Object.assign(view, { az, el, dist, look, focus })
    const close = 1 - smooth((dist - 1) / 8)
    camera.userData.load = load
    updateFleet(camera, t, focus)
    const scale = Math.min(1.29, Math.sqrt(wide))
    const opticalScale = Math.max(0.8, canvas.height / 850)
    swarm.userData.refresh(canvas.height, opticalScale, 3.19 * scale * (45 / camera.fov) ** 0.77)
    fx.visible = dist > 54 || poster
    if (fx.visible) {
      fx.userData.animate(t, a, poster)
      fx.userData.refresh(canvas.height, opticalScale, 2.06 * scale)
    }
    bg(camera, az, mode === 2 ? el : el * 0.32, t, poster, close, swarm, fx)
    renderer.render(scene, camera)
  }
  return {
    draw,
    resize,
    quality,
    pick,
    view,
    lead: data.lead,
    pixels: () => gl.drawingBufferWidth + ' × ' + gl.drawingBufferHeight,
  }
}
