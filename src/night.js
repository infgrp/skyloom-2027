import * as T from 'three'
export function random(seed) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
}
// A panoramic plate, generated at launch so stars, windows and reflection samples repeat exactly.
export function night() {
  const r = random(82),
    w = 3600,
    h = 1600,
    horizon = 1160
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d')
  const rect = (x, y, w, h, col) => {
    g.fillStyle = col
    g.fillRect(x, y, w, h)
  }
  const glow = (x, y, a, b, color, alpha = 1) => {
    g.save()
    g.translate(x, y)
    g.scale(a, b)
    let grad = g.createRadialGradient(0, 0, 0, 0, 0, 1)
    grad.addColorStop(0, color)
    grad.addColorStop(1, 'transparent')
    g.globalAlpha = alpha
    g.fillStyle = grad
    g.fillRect(-1, -1, 2, 2)
    g.restore()
  }
  const grad = g.createLinearGradient(0, 0, 0, horizon)
  ;['#01051a', '#06112e', '#0b2350', '#244786', '#ab7089'].forEach((s, i) =>
    grad.addColorStop([0, 0.43, 0.75, 0.92, 1][i], s),
  )
  rect(0, 0, w, h, grad)
  g.globalCompositeOperation = 'lighter'
  glow(1750, 720, 1300, 470, '#112750', 0.5)
  for (let i = 0; i < 1800; i++) {
    let x = r() * w,
      y = 1060 + r() * 85
    glow(x, y - r() ** 4 * 230, 20 + r() * 190, 1 + r() * 13, '#c98098', 0.014)
  }
  for (let i = 0; i < 7400; i++) {
    let x = r() * w,
      y = r() * 1100,
      s = 0.35 + Math.pow(r(), 6) * 1.95
    g.globalAlpha = (0.25 + r() * 0.75) * Math.min(1, (1100 - y) / 300)
    rect(x, y, s, s, r() < 0.7 ? '#b6dfff' : '#ffd4bb')
    g.globalAlpha = 1
    if (s > 1.8) glow(x, y, s * 3, s * 3, '#67baff', 0.24)
  }
  g.globalCompositeOperation = 'source-over'
  for (let j = 0; j < 3; j++) {
    for (let x = 0; x < w; x++) {
      let y =
        1087 +
        j * 21 +
        (26 - j * 6) * Math.sin(x * 0.006 + j * 2) +
        16 * Math.sin(x * 0.014 + j) +
        7 * Math.cos(x * 0.033) +
        r() * 4
      rect(x, y, 1, horizon - y, ['#293861', '#182c52', '#0c1931'][j])
    }
  }
  const lights = ['#ffc67d', '#ffefc2', '#aadbff', '#6787cd', '#fff0cc']
  const lamp = (x, y, col, s = 1) => {
    g.globalCompositeOperation = 'lighter'
    glow(x, y, 12 * s, 10 * s, col, 0.32)
    glow(x, y, 4 * s, 4 * s, col, 0.8)
    rect(x - s, y - s, s * 2, 2 * s, '#fff8de')
    g.globalCompositeOperation = 'source-over'
  }
  for (let layer = 0; layer < 3; layer++) {
    for (let x = -10; x < w;) {
      let a = 7 + r() * (13 + layer * 12),
        height =
          10 +
          r() ** 2 *
            (40 + layer * 36) *
            (1 + 0.55 * Math.cos(x * 0.008)) *
            (1 - 0.38 * Math.cos((x - 1800) * 0.006))
      let y = horizon - height - 16 + layer * 5
      rect(x, y, a, horizon - y, ['#162545', '#0e1930', '#070f22'][layer])
      rect(x, y, a * 0.25, height, '#24325666')
      if (r() < 0.45) rect(x + a * 0.2, y - 4, a * 0.55, 5, '#0a132d')
      let col = lights[Math.floor(r() * lights.length)]
      for (let yy = y + 4; yy < horizon; yy += 4 + layer) {
        g.globalAlpha = 0.17 + r() * 0.76
        for (let xx = x + 2; xx < x + a - 1; xx += 3.7) {
          if (r() < 0.4)
            rect(
              xx,
              yy,
              1 + r() * 1.6,
              1 + layer * 0.35,
              r() > 0.8 ? lights[Math.floor(r() * 5)] : col,
            )
        }
      }
      g.globalAlpha = 1
      if (height > 68) {
        if (r() < 0.48) rect(x + 1, y, a - 2, 1.8, col)
        lamp(x + a * 0.5, y - 4, '#ff3434', 0.8)
      }
      x += a + r() * 10
    }
  }
  function tower(x, y, size) {
    g.save()
    g.translate(x, y)
    g.scale(size, size)
    for (let j = 0; j < 268; j++) {
      let a = 4 + Math.pow(j / 268, 0.7) * 24
      rect(-a, j, a * 2, 1.5, '#091736')
      if (j % 4 === 0) rect(-a, j, a * 2, 1, j < 38 ? '#fdf7ff' : '#648ac8')
      rect(-a, j, 2, 1, '#dffaff')
      rect(a - 2, j, 2, 1, '#aabfff')
      if (j % 5 === 0)
        for (let i = -a + 3; i < a - 3; i += 4) if (r() < 0.7) rect(i, j, 2, 2, '#fbd6a2')
      rect(-2, j, 4, 1, '#19274c')
    }
    lamp(-4, -2, '#ff3023')
    lamp(4, -2, '#ff3023')
    g.restore()
  }
  tower(2780, 895, 0.97)
  // Distant hill and observation deck.
  let tx = 910
  for (let i = 0; i < 210; i++) {
    let y = 1055 - i * 0.8
    rect(tx - 3, y, 6, 0.95, '#1c2844')
    if (i % 4 === 0) rect(tx - 2, y, 3, 1, '#ff9c68')
  }
  rect(tx - 15, 910, 30, 16, '#101731')
  rect(tx - 14, 912, 28, 4, '#ffc885')
  rect(tx - 12, 922, 24, 2, '#fc6659')
  rect(tx - 1, 850, 2, 61, '#ef9970')
  lamp(tx, 850, '#ff1616', 1.2)
  lamp(tx, 913, '#ffb881', 1.5)
  for (let i = 0; i < 1050; i++)
    lamp(r() * w, 1142 + r() * 18, lights[Math.floor(r() * 5)], 0.35 + r() * 1.05)
  rect(0, 1160, w, 8, '#061023')
  for (let x = 0; x < w; x += 76) {
    rect(x, 1158, 9, 12, '#040817')
    lamp(x, 1159, '#ffb145', 1.6)
  }
  rect(0, 1163, w, 2, '#ffb440')
  rect(0, 1166, w, 1, '#ffe98b')
  // Sample the upside-down waterfront in short wind-blown horizontal streaks.
  rect(0, 1169, w, 431, '#040e25')
  for (let y = 1169; y < h; y++) {
    let k = (y - 1169) / 431
    g.globalAlpha = 0.68 - k * 0.49
    g.drawImage(c, 0, 1167 - (y - 1169) * 0.7, w, 1, (r() - 0.5) * (5 + k * 55), y, w, 1)
  }
  g.globalAlpha = 1
  g.globalCompositeOperation = 'lighter'
  for (let i = 0; i < 37000; i++) {
    let x = r() * w,
      k = r(),
      y = 1169 + 431 * k
    let q = 1 - Math.abs((x % 76) / 38 - 1)
    g.globalAlpha = r() * (1 - 0.85 * k)
    rect(
      x,
      y,
      2 + r() * (9 + 32 * k),
      0.5 + r(),
      q < 0.17 && r() < 0.55 ? '#ff963698' : '#335ba064',
    )
  }
  g.globalAlpha = 1
  const texture = new T.CanvasTexture(c)
  texture.minFilter = T.LinearFilter
  const material = new T.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      art: { value: texture },
      t: { value: 0 },
      aspect: { value: 1 },
      pan: { value: 0 },
      tilt: { value: 0 },
      hue: { value: new T.Vector3(1, 0.5, 0.1) },
    },
    vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `
 varying vec2 v; uniform sampler2D art; uniform float t,aspect,pan,tilt;uniform vec3 hue;
 void main(){
 vec2 uv=vec2(.5+(v.x-.5)*min(.94,aspect/2.25)+pan,v.y+tilt);
 float d=max(0.,.27-uv.y);
 float wave=sin(uv.y*850.+t*2.+sin(uv.x*39.+t))*sin(uv.y*2231.-t*1.2);
 uv.x+=d*.024*wave;
 vec3 rgb=texture2D(art,uv).rgb;
 float u=(v.x-.5)*aspect;
 rgb+=hue*exp(-u*u*7.)*(.085*exp(-pow(abs(v.y-.55)*4.,2.))+step(.001,d)*(.09+.085*wave));
 rgb*=1.-.24*dot(v-.5,v-.5);
 gl_FragColor=vec4(rgb,1.);
 }`,
  })
  const mesh = new T.Mesh(new T.PlaneGeometry(2, 2), material)
  mesh.frustumCulled = false
  mesh.renderOrder = -100
  return mesh
}
