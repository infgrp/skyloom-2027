import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
export function random(seed) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
}

const screen = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}'
const noise = `
 float hash(vec2 p){
  vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
 }
 float N(vec2 p){
  vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
 }
 float fbm(vec2 p){
  float a=.5,c=0.;
  for(int i=0;i<6;i++){ c+=a*N(p);p=p*2.13+17.;a*=.51; }
  return c;
 }
`
function plane(fragmentShader, uniforms = {}) {
  const m = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms,
      depthWrite: false,
      depthTest: false,
      vertexShader: screen,
      fragmentShader: 'varying vec2 v;' + fragmentShader,
    }),
  )
  m.frustumCulled = false
  return m
}
// Bake a full celestial panorama once. The Milky Way, ridge lines and clouds have
// different noise scales. Camera yaw then samples a continuous 360 degree sky.
function sky(renderer, lights) {
  const tex = new T.WebGLRenderTarget(4096, 1024, { wrapS: T.RepeatWrapping, depthBuffer: false })
  const bake = plane(
    noise +
      `
 void main(){
  vec2 p=vec2(v.x*6.2831853,v.y-.22);
  float y=p.y;
  float mist=fbm(p*vec2(4.,22.));
  float band=fbm(p*vec2(9.,5.)+mist);
  float dust=exp(-abs(y-.51-.25*sin(2.9*p.x)-.12*mist)*14.)*band;
  vec3 sky=vec3(.005,.013,.048)+vec3(.017,.067,.175)*exp(-4.3*abs(y-.09));
  sky+=vec3(.16,.16,.29)*dust*mist;
  sky+=vec3(.072,.059,.156)*pow(band,2.)*exp(-1.8*abs(y));
  float h=exp(-abs(y+.054)*21.);
  sky+=mix(vec3(.06,.16,.36),vec3(.61,.245,.21),mist)*h;
  sky+=vec3(.24,.07,.13)*pow(max(0.,mist-.47)*2.,2.)*h*1.84;
  for(int i=0;i<3;i++){
   float j=float(i);
   float ridge=.016+.027*j+fbm(vec2(p.x*9.,51.+j*11.))*.123;
   if(y<ridge-.068)sky=mix(sky,vec3(.018,.035,.095)+.048*j,.38-.052*j);
  }
  gl_FragColor=vec4(sky*.84,1.);
 }`,
  )
  renderer.setRenderTarget(tex)
  renderer.render(bake, new T.Camera())
  renderer.setRenderTarget(null)
  bake.material.dispose()
  bake.geometry.dispose()
  const dome = plane(
    `
 uniform sampler2D starMap,reflected,glow,ripples;
 uniform float line,macro;
 uniform float angle,tilt,aspect,t,beams,lens;
 void main(){
  float f=line-v.y;
  vec3 haze=texture2D(glow,v).rgb;
  float vig=1.-.74*dot(v-.5,v-.5);
  if(f>0.){
    vec2 p=vec2(v.x*37.,f*640.);
    float r=texture2D(ripples,(p+t*vec2(.9,-2.1))/256.).r-.5;
    float w=texture2D(ripples,(p*vec2(.38,.34)-t*vec2(.39,.93))/256.).r-.5;
    float s=texture2D(ripples,(p*vec2(2.,2.4)+t*vec2(.45,-4.9))/256.).r-.5;
    float c=(.06+.74*f)*(r+w+.56*s);
    vec2 q=vec2(v.x+.073*c,line+.002+abs(f*1.68+c*1.67));
    vec3 light=texture2D(reflected,q).rgb*.91+texture2D(glow,q).rgb;
    vec3 water=vec3(.006,.026,.062)+light*(1.-smoothstep(.86,1.,q.y))*max(.1,.75-f*1.48)*(.76+.6*s+.4*w);
    water+=vec3(.03,.065,.117)*max(0.,s+r+w)*.64;
    gl_FragColor=vec4((water+.38*haze)*vig,1.);
    return;
  }
  vec2 q=(v-.5)*vec2(aspect,1.)*lens;
  vec2 polar=vec2((atan(q.x)-angle)*.15915494+.5,q.y+tilt+.22);
  vec3 skyColor=texture2D(starMap,polar).rgb;
  gl_FragColor=vec4((skyColor+haze*mix(.95,.35,macro))*vig,1.);
 }`,
    {
      ...lights,
      starMap: { value: tex.texture },
      angle: { value: 0 },
      tilt: { value: 0 },
      aspect: { value: 1 },
      t: { value: 0 },
      beams: { value: 0 },
      lens: { value: 0.828427 },
    },
  )
  dome.renderOrder = -500
  return dome
}
function buildings() {
  const rand = random(119),
    geo = new T.BoxGeometry(),
    matrix = new T.Matrix4(),
    obj = new T.Object3D()
  const instances = new T.InstancedMesh(
    geo,
    new T.ShaderMaterial({
      vertexShader: `
 varying vec3 coord;varying vec3 dim;varying float id;varying float shade;
 void main(){
  dim=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
  coord=position;shade=.34+.63*abs(normal.z);
  id=float(gl_InstanceID)+2.;
  gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
 }`,
      fragmentShader:
        noise +
        `
 varying vec3 coord;varying vec3 dim;varying float id;varying float shade;
 void main(){
  float style=hash(vec2(id,313.));
  vec2 uv=vec2(coord.x+coord.z,coord.y+.5);
  vec2 walls=vec2(uv.x*dim.x,uv.y*dim.y);
  vec2 grid=walls*vec2(.7+style*.72,.66);
  vec2 cell=floor(grid);
  vec2 d=abs(fract(grid)-.5);
  float block=hash(vec2(floor(grid.y/3.),id));
  float lit=hash(cell+vec2(id,7.));
  float room=step(.44+.28*block,lit);
  float edge=1.-smoothstep(.13,.44,d.y);
  edge*=mix(1.-smoothstep(.2,.43,d.x),1.,step(.74,style));
  vec3 windows=mix(vec3(.48,.72,1.),vec3(1.,.72,.43),smoothstep(.3,.8,hash(vec2(id,cell.y*.042))));
  vec3 c=vec3(.025,.047,.098)*(.7+style);
  c+=windows*room*edge*(.1+.81*lit*lit);
  vec3 trim=mix(vec3(.15,.56,1.),vec3(1.,.48,.23),step(.52,style));
  if(style>.67&&abs(coord.y-.48)<.014)c+=trim*.82;
  if(style<.18&&abs(uv.x)<.024)c+=trim*.65;
  if(dim.y>43.&&coord.y>.43)c+=trim*.32;
  gl_FragColor=vec4(c*shade+vec3(.012,.023,.05),1.);
 }`,
    }),
    2000,
  )
  let n = 0
  for (let layer = 0; layer < 3; layer++) {
    for (let i = 0; i < 580; i++) {
      let b = (i * 2 * Math.PI) / 580,
        r = 660 + layer * 75 + rand() * 64
      const width = 4 + rand() * 8,
        hot = 0.5 + 0.5 * Math.sin(16 * b + layer * 0.93)
      let height =
        5 +
        Math.pow(rand(), 2.4) *
          (15 + layer * 12 + hot * 54) *
          (0.45 + 0.55 * Math.min(1, Math.abs(Math.sin(b)) * 2.2))
      if (layer === 2 && (i === 47 || i === 527 || i === 152)) height = 127
      obj.rotation.y = -b + rand() * 0.65
      obj.position.set(r * Math.sin(b), -56 + height * 0.5, -r * Math.cos(b))
      obj.scale.set(width, height, width)
      obj.updateMatrix()
      matrix.copy(obj.matrix)
      instances.setMatrixAt(n++, matrix)
    }
  }
  instances.count = n
  return instances
}
function bridge() {
  const group = new T.Group(),
    pts = [],
    colors = []
  const point = (x, y, z, col) => {
    pts.push(x, y, z)
    colors.push(...col)
  }
  const rod = (x, y, z, xx, yy, zz, r, mat) => {
    const d = new T.Vector3(xx - x, yy - y, zz - z)
    const o = new T.Mesh(new T.CylinderGeometry(r, r, d.length(), 6), mat)
    o.position.set((x + xx) * 0.5, (y + yy) * 0.5, (z + zz) * 0.5)
    o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize())
    group.add(o)
  }
  const metal = new T.MeshBasicMaterial({ color: 0x373d5e })
  const lamp = new T.MeshBasicMaterial({ color: 0xffce82 })
  const cables = new T.MeshBasicMaterial({ color: 0x485479 })
  for (const side of [-1, 1]) {
    const x = side * 269
    for (const s of [-1, 1]) {
      rod(x + 10 * s, -61, -459, x, -5, -459, 1.65, metal)
      rod(x + 10 * s, -61, -457, x, -5, -457, 0.62, lamp)
      for (let i = 1; i <= 16; i++) {
        let end = x + s * (9 + 5 * i)
        rod(x, -4 - i * 0.88, -459, end, -48, -459, 0.225, cables)
        for (let j = 0; j < 19; j++)
          point(
            x + ((end - x) * j) / 19,
            (-4 - i * 0.88) * (1 - j / 19) - (48 * j) / 19,
            -456,
            [0.28, 0.44, 0.64],
          )
      }
    }
    point(x, -3, -458, [1, 0.08, 0.025])
  }
  for (let i = -14; i <= 14; i++) rod(36 * i, -62, -460, 36 * i, -48, -460, 1.5, metal)
  rod(-540, -50, -460, 540, -50, -460, 1.65, metal)
  for (let k = 0; k < 3; k++) rod(-540, -48 + k * 0.48, -458, 540, -48 + k * 0.48, -458, 0.26, lamp)
  const rand = random(122)
  for (let i = -900; i < 900; i++) {
    point(i * 0.6, -46.8, -457, rand() < 0.55 ? [1, 0.56, 0.24] : [0.94, 0.85, 0.71])
    if (i % 7 === 0) point(i * 0.6, -45.6, -457, [1, 0.7, 0.43])
  }
  for (const mat of [metal, lamp, cables]) {
    const batch = group.children.filter((c) => c.material === mat)
    const combined = mergeGeometries(
      batch.map((o) => {
        o.updateMatrix()
        return o.geometry.applyMatrix4(o.matrix)
      }),
    )
    group.remove(...batch)
    group.add(new T.Mesh(combined, mat))
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pts, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  group.add(
    new T.Points(
      geo,
      new T.PointsMaterial({
        vertexColors: true,
        size: 0.96,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    ),
  )
  return group
}
export function night(renderer) {
  const background = new T.Scene(),
    cam = new T.PerspectiveCamera(45, 1, 0.5, 2100)
  const target = () => new T.WebGLRenderTarget(1, 1, { depthBuffer: false })
  const reflection = target(),
    glow = target(),
    half = target()
  const noiseData = new Uint8Array(256 * 256)
  const rng = random(42)
  for (let i = 0; i < noiseData.length; i++) noiseData[i] = rng() * 256
  const ripples = new T.DataTexture(noiseData, 256, 256, T.RedFormat)
  ripples.magFilter = ripples.minFilter = T.LinearFilter
  ripples.wrapS = ripples.wrapT = T.RepeatWrapping
  ripples.needsUpdate = true
  const dome = sky(renderer, {
      reflected: { value: reflection.texture },
      glow: { value: glow.texture },
      ripples: { value: ripples },
      line: { value: 0 },
      macro: { value: 0 },
    }),
    rand = random(19),
    stars = [],
    colors = []
  for (let i = 0; i < 37000; i++) {
    let a = rand() * 6.283,
      r = 1430,
      y = rand() * 820 + 51
    stars.push(r * Math.sin(a), y, -r * Math.cos(a))
    let l = rand() ** 6 * 0.58 + 0.04
    colors.push(l * 0.85, l * 0.88, l)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(stars, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  let star = new T.Points(
    geo,
    new T.PointsMaterial({
      vertexColors: true,
      size: 4,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  const eye = new T.Camera(),
    city = new T.Scene()
  city.add(buildings(), bridge())
  background.add(dome, star)
  const blur = plane(
    `
   uniform sampler2D src;uniform vec2 d;
   void main(){
    vec3 c=texture2D(src,v).rgb*4.;
    c+=texture2D(src,v+d).rgb+texture2D(src,v-d).rgb;
    c+=texture2D(src,v+vec2(d.x,-d.y)).rgb+texture2D(src,v+vec2(-d.x,d.y)).rgb;
    gl_FragColor=vec4(c*.125,1.);
   }`,
    { src: { value: null }, d: { value: new T.Vector2() } },
  )
  // Evaluate the soft searchlights on the bloom surface instead of running
  // six exponentials per pixel across the full 4K sky.
  const uLight = dome.material.uniforms
  const scatter = plane(
    `
   uniform sampler2D src;uniform vec2 d;
   uniform float angle,tilt,aspect,t,beams,lens;
   void main(){
     vec3 c=texture2D(src,v).rgb*.23;
     for(int i=0;i<3;i++){
       float k=float(i);
       vec2 a=d*(1.1+3.4*k*k), b=a*vec2(1.,-1.);
       c+=(texture2D(src,v+a).rgb+texture2D(src,v-a).rgb+texture2D(src,v+b).rgb+texture2D(src,v-b).rgb)*(.104-.022*k);
     }
     vec2 q=(v-.5)*vec2(aspect,1.)*lens;
       float height=q.y+tilt+.06;
  if(beams>0.&&height>.01){
    float yaw=atan(q.x)-angle;
    for(int i=0;i<2;i++){
     float s=float(i)*2.-1.;
     float a=atan(sin(yaw)-s*.49,height);
     float axis=.26*sin(t*.81+s*.85)-s*.4;
     float beam=exp(-55.*abs(a-axis))+.62*exp(-66.*abs(a-axis-.135*s))+.34*exp(-74.*abs(a-axis-.27*s));
     c+=mix(vec3(.06,.41,.91),vec3(.7,.13,.42),float(i))*beam*beams*max(0.,cos(yaw))*exp(-height*6.)*.55;
    }
  }

     gl_FragColor=vec4(c,1.);
   }`,
    {
      angle: uLight.angle,
      tilt: uLight.tilt,
      aspect: uLight.aspect,
      t: uLight.t,
      beams: uLight.beams,
      lens: uLight.lens,
      src: { value: half.texture },
      d: { value: new T.Vector2() },
    },
  )
  let width,
    height,
    prevT = -1,
    prevAz = 0,
    prevEl = 0,
    prevLens = 0
  function render(camera, az, el, t, poster, macro, swarm, fx) {
    cam.aspect = camera.aspect
    cam.fov = camera.fov
    cam.updateProjectionMatrix()
    const pitch = 0.081 - el * 0.66
    cam.rotation.set(pitch, az, 0, 'YXZ')
    cam.position.set(camera.position.x * 0.23, 1, camera.position.z * 0.07)
    const u = dome.material.uniforms
    u.angle.value = az
    u.tilt.value = pitch
    u.aspect.value = cam.aspect
    const lens = 2 * Math.tan((cam.fov * Math.PI) / 360)
    u.lens.value = lens
    u.t.value = t
    u.beams.value = poster
      ? 0.5
      : Math.max(0, Math.min(1, (t - 7) / 2, (15 - t) / 1.6)) +
        Math.max(0, Math.min(1, (t - 50) / 4))

    const line = Math.max(0.001, Math.min(1.12, 0.5 - Math.tan(pitch + 0.118) / lens))
    u.line.value = line
    u.macro.value = macro
    // Only indirect light is integrated at lower resolution. Draw the actual
    // sky, water, city, airframes and emitters directly into the full canvas.
    // Under sustained load only, reuse indirect light for one frame when
    // the camera barely moves. The river, skyline, drones and sparks stay live.
    const age = t - prevT
    const reuse =
      camera.userData.load === 2 &&
      !poster &&
      age > 0 &&
      age < 0.025 &&
      Math.abs(az - prevAz) + Math.abs(el - prevEl) + Math.abs(lens - prevLens) < 0.004
    if (!reuse) {
      prevT = t
      prevAz = az
      prevEl = el
      prevLens = lens
      renderer.setRenderTarget(reflection)
      renderer.clear(true, false, false)
      renderer.render(city, cam)
      const scale = reflection.height / height
      for (const lamp of [swarm, fx]) {
        if (!lamp.visible) continue
        const p = lamp.material.uniforms
        const size = p.size.value,
          ratio = p.ratio.value
        p.size.value *= scale
        p.ratio.value *= scale
        p.gain.value = 1.16
        renderer.render(lamp, camera)
        p.size.value = size
        p.ratio.value = ratio
        p.gain.value = 1
      }
      renderer.setRenderTarget(half)
      renderer.render(blur, eye)
      renderer.setRenderTarget(glow)
      renderer.render(scatter, eye)
      renderer.setRenderTarget(null)
    }
    renderer.clear(false, true, false)
    renderer.render(background, cam)
    if (line < 1) {
      const h = Math.floor(height * line)
      renderer.setScissor(0, h, width, height - h)
      renderer.setScissorTest(true)
      renderer.render(city, cam)
      renderer.setScissorTest(false)
    }
    renderer.clearDepth()
  }
  render.resize = (w, h) => {
    prevT = -1
    width = w
    height = h
    const k = Math.min(1, 960 / Math.max(w, h))
    const x = Math.max(2, Math.round(w * k)),
      y = Math.max(2, Math.round(h * k))
    reflection.setSize(x, y)
    half.setSize(x >> 1, y >> 1)
    glow.setSize(x >> 1, y >> 1)
    blur.material.uniforms.src.value = reflection.texture
    blur.material.uniforms.d.value.set(0.93 / x, 0.93 / y)
    scatter.material.uniforms.d.value.set(1 / x, 1 / y)
  }
  return render
}
