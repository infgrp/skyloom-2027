import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { COUNT } from './choreography.js'
import { drone } from './drone.js'
export const span = 0.196
// An instanced airframe for each light. Local propeller pivots survive the merge so
// each motor can rotate independently in a single draw call for the whole fleet.
function airframes(near = false, distant = false) {
  const positions = [],
    normals = [],
    parts = [],
    pivot = []
  function part(geo, id, x, y, z, angle = 0, motor = 0) {
    geo.rotateY(angle)
    geo.translate(x, y, z)
    const raw = geo.index ? geo.toNonIndexed() : geo
    const p = raw.attributes.position,
      n = raw.attributes.normal
    for (let i = 0; i < p.count; i++) {
      positions.push(p.getX(i), p.getY(i), p.getZ(i))
      normals.push(n.getX(i), n.getY(i), n.getZ(i))
      parts.push(id)
      pivot.push(x, z, motor)
    }
    geo.dispose()
    raw.dispose()
  }
  const box = (...d) => new T.BoxGeometry(...d)
  // At long range the arms and propellers are narrower than a few pixels.
  // Retain their 3D spans and motor pivots using thin, two-sided surfaces.
  if (distant) {
    part(new T.OctahedronGeometry(0.32).scale(1, 0.62, 1.16), 1, 0, 0.27, 0)
    part(new T.OctahedronGeometry(0.216), 2, 0, 0.018, 0)
    const strip = (w, h) => new T.PlaneGeometry(w, h)
    for (const i of [-1, 1]) {
      part(strip(1.62, 0.098), 1, 0, 0.25, 0, i * 0.745)
      part(strip(1.62, 0.105).rotateX(Math.PI * 0.5), 1, 0, 0.25, 0, i * 0.745)
      for (const k of [-1, 1]) {
        const x = i * 0.585,
          z = k * 0.54
        part(strip(0.17, 0.15), 0, x, 0.255, z)
        part(strip(0.166, 0.046), k > 0 ? 3 : 4, x, 0.18, z)
        part(strip(0.87, 0.069).rotateX(Math.PI * 0.46), 0, x, 0.366, z, 0, i * k)
      }
    }
  } else if (near) {
    const round = (x, y, z, r) => new RoundedBoxGeometry(x, y, z, 1, r)
    const cyl = (r, h) => new T.CylinderGeometry(r, r, h, 12)
    part(round(0.57, 0.19, 0.71, 0.09), 0, 0, 0.24, 0)
    part(round(0.578, 0.121, 0.7, 0.05), 1, 0, 0.335, -0.016)
    part(box(0.375, 0.029, 0.48), 5, 0, 0.398, -0.04)
    part(box(0.3, 0.025, 0.022), 3, 0, 0.274, 0.354)
    part(cyl(0.221, 0.06), 5, 0, 0.147, 0)
    part(cyl(0.209, 0.018), 3, 0, 0.116, 0)
    part(new T.SphereGeometry(0.21, 14, 9).scale(1, 0.82, 1), 2, 0, 0.024, 0)
    for (let i of [-1, 1])
      for (let k of [-1, 1]) {
        const x = i * 0.585,
          z = k * 0.54,
          tilt = -Math.atan2(z, x)
        part(box(0.68, 0.083, 0.112), 0, x * 0.59, 0.24, z * 0.59, tilt)
        part(box(0.68, 0.029, 0.091), 1, x * 0.59, 0.277, z * 0.59, tilt)
        part(box(0.68, 0.018, 0.054), k > 0 ? 3 : 4, x * 0.59, 0.201, z * 0.59, tilt)
        part(cyl(0.092, 0.126), 0, x, 0.243, z)
        part(cyl(0.094, 0.026), k > 0 ? 3 : 4, x, 0.2, z)
        part(cyl(0.073, 0.051), 5, x, 0.315, z)
        part(cyl(0.062, 0.023), 0, x, 0.353, z)
        part(cyl(0.034, 0.049), 1, x, 0.384, z)
        part(box(0.86, 0.014, 0.064), 0, x, 0.373, z, 0, i * k)
        part(box(0.033, 0.44, 0.042).rotateZ(i * 0.41), 0, i * 0.29, 0.024, k * 0.22)
        part(box(0.047, 0.031, 0.14), 5, i * 0.372, -0.179, k * 0.22)
      }
  } else {
    part(box(0.53, 0.2, 0.68), 0, 0, 0.23, 0)
    part(box(0.57, 0.09, 0.69), 1, 0, 0.36, 0)
    part(new T.OctahedronGeometry(0.228, 0), 2, 0, 0.014, 0)
    for (let i of [-1, 1]) {
      part(box(1.6, 0.098, 0.096), 1, 0, 0.25, 0, i * 0.745)
      part(box(0.043, 0.37, 0.06), 0, i * 0.31, 0.024, 0)
      part(box(0.052, 0.042, 0.45), 0, i * 0.31, -0.154, 0)
      for (let k of [-1, 1]) {
        const x = i * 0.585,
          z = k * 0.54
        part(box(0.163, 0.142, 0.163), 0, x, 0.259, z)
        part(box(0.172, 0.038, 0.172), k > 0 ? 3 : 4, x, 0.186, z)
        part(box(0.87, 0.023, 0.065), 0, x, 0.366, z, 0, i * k)
      }
    }
  }
  const geo = new T.InstancedBufferGeometry()
  for (let [name, values, stride] of [
    ['position', positions, 3],
    ['normal', normals, 3],
    ['part', parts, 1],
    ['pivot', pivot, 3],
  ]) {
    geo.setAttribute(name, new T.Float32BufferAttribute(values, stride))
  }
  for (let [name, n] of [
    ['offset', 3],
    ['lamp', 3],
    ['bank', 3],
  ]) {
    geo.setAttribute(
      name,
      new T.InstancedBufferAttribute(new Float32Array(COUNT * n), n).setUsage(T.DynamicDrawUsage),
    )
  }
  const mat = new T.ShaderMaterial({
    side: distant ? T.DoubleSide : T.FrontSide,
    uniforms: { t: { value: 0 } },
    vertexShader: `
   attribute vec3 offset,lamp,bank,pivot;attribute float part;
   uniform float t;varying vec3 tint;
   mat2 rot(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
   void main(){
    vec3 p=position;vec3 n=normal;
    if(pivot.z!=0.){
     mat2 spin=rot(pivot.z*(t*(49.+2.*sin(bank.z))+bank.z));
     p.xz=pivot.xy+spin*(p.xz-pivot.xy);n.xz=spin*n.xz;
    }
    p.xy=rot(bank.x)*p.xy;p.zy=rot(bank.y)*p.zy;
    p.xz=rot(bank.z)*p.xz;
    n.xz=rot(bank.z)*n.xz;
    float light=.54+.47*dot(n,normalize(vec3(.44,.81,.6)));
    tint=part<.5?vec3(.055,.09,.16)*light:part<1.5?vec3(.54,.72,.91)*light:part<2.5?lamp*2.2+.07:part<3.5?lamp*1.7:part<4.5?vec3(1.,.04,.06):vec3(.21,.3,.42)*light;
    #if !defined(DISTANT)
    if(part<1.5||part>4.5){
      vec3 eye=normalize(cameraPosition-offset);
      tint+=.26*lamp*max(0.,-n.y)+vec3(.28,.46,.72)*pow(1.-abs(dot(n,eye)),4.)*.5;
      tint+=.64*pow(max(0.,dot(normalize(vec3(.5,1.,.7)+eye),n)),14.);
    }
    #endif
    gl_Position=projectionMatrix*modelViewMatrix*vec4(offset+p*${span},1.);
   }`,
    fragmentShader: 'varying vec3 tint; void main(){gl_FragColor=vec4(tint,1.);}',
  })
  if (distant) mat.defines.DISTANT = 1
  const mesh = new T.Mesh(geo, mat)
  mesh.frustumCulled = false
  return mesh
}
export function fleet(scene, data) {
  const bodies = airframes(),
    near = airframes(true),
    distant = airframes(false, true),
    detail = drone()
  detail.scale.setScalar(span)
  const batches = [distant, bodies, near]
  scene.add(...batches, detail)
  const old = new Float32Array(data.pos.length)
  const clip = new T.Matrix4(),
    bounds = new T.Frustum(),
    envelope = new T.Sphere(new T.Vector3(), 0.27)
  let previous = -1
  return (camera, t, focus) => {
    let nearest = focus,
      min = focus < 0 ? Infinity : 0
    const { pos, color } = data,
      dt = t - previous
    for (let j = 0; j < pos.length && min > 0; j += 3) {
      const d =
        (camera.position.x - pos[j]) ** 2 +
        (camera.position.y - pos[j + 1]) ** 2 +
        (camera.position.z - pos[j + 2]) ** 2
      if (d < min) {
        min = d
        nearest = j / 3
      }
    }
    const idx = nearest * 3
    detail.position.fromArray(pos, idx)
    detail.visible = detail.position.distanceTo(camera.position) < 8
    bodies.material.uniforms.t.value = t
    near.material.uniforms.t.value = t
    distant.material.uniforms.t.value = t
    clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    bounds.setFromProjectionMatrix(clip)
    let distantCount = 0,
      farCount = 0,
      nearCount = 0
    // At a projected diameter below 14 px the LED covers the airframe.
    // Keep a full 3D track for picking, and instantiate rigid parts as they resolve.
    const cutoff = Math.min(
      64 - 9 * camera.userData.load,
      (0.48 * camera.projectionMatrix.elements[5] * camera.userData.height) / 28,
    )
    const midLimit = (22 - 2 * camera.userData.load) ** 2
    for (let i = 0; i < COUNT; i++) {
      const j = i * 3,
        seed = i * 2.399963
      envelope.center.fromArray(pos, j)
      const d2 = envelope.center.distanceToSquared(camera.position)
      if (d2 > cutoff * cutoff || !bounds.intersectsSphere(envelope)) continue
      const f = dt > 0 && dt < 0.15 ? 1 / dt : 0
      let ax = 0.036 * Math.cos(seed + t * 2.3) - 0.21 * Math.tanh((pos[j] - old[j]) * f * 0.04)
      let az =
        0.046 * Math.sin(seed + t * 2.1) - 0.21 * Math.tanh((pos[j + 2] - old[j + 2]) * f * 0.04)
      if (i === nearest && detail.visible) {
        detail.userData.update(t, color[j], color[j + 1], color[j + 2])
        detail.rotation.x += az
        detail.rotation.z += ax
        continue
      }
      const high = d2 < 38
      const far = d2 > midLimit
      const attr = (high ? near : far ? distant : bodies).geometry.attributes,
        n = high ? nearCount++ : far ? distantCount++ : farCount++
      attr.offset.setXYZ(n, pos[j], pos[j + 1], pos[j + 2])
      attr.lamp.setXYZ(n, color[j], color[j + 1], color[j + 2])
      attr.bank.setXYZ(n, ax, az, 0.34 * Math.sin(seed) + 0.17 * Math.cos(t * 0.8 + seed))
    }
    old.set(pos)
    previous = t
    bodies.geometry.instanceCount = farCount
    near.geometry.instanceCount = nearCount
    distant.geometry.instanceCount = distantCount
    for (let batch of batches)
      if (batch.geometry.instanceCount)
        for (let k of ['offset', 'lamp', 'bank']) {
          const attr = batch.geometry.attributes[k]
          attr.clearUpdateRanges()
          attr.addUpdateRange(0, batch.geometry.instanceCount * 3)
          attr.needsUpdate = true
        }
  }
}
