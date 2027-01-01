import { frameBudget } from './timing.js'
import './style.css'
import { recording } from './measure.js'
import { reportPanel } from './report.js'
import { soundtrack } from './soundtrack.js'
import { createShow } from './scene.js'
import { chapters } from './choreography.js'

const $ = (id) => document.getElementById(id)
const paths = {
  share:
    '<circle cx="6" cy="12" r="2.6"/><circle cx="18" cy="5" r="2.6"/><circle cx="18" cy="19" r="2.6"/><path d="M8.3 10.7 15.6 6.4M8.3 13.3l7.3 4.3"/>',
  play: '<path fill="currentColor" stroke-linejoin="round" d="M7 4.8v14.4L19 12Z"/>',
  pause: '<path stroke-width="4" d="M8 5v14m8-14v14"/>',
  prev: '<path fill="currentColor" d="M19 5 8 12l11 7z"/><path stroke-width="2.5" d="M5 5v14"/>',
  next: '<path fill="currentColor" d="M5 5l11 7-11 7z"/><path stroke-width="2.5" d="M19 5v14"/>',
  mute: '<path d="M3 9h4l5-4v14l-5-4H3zM16 10l5 5m-5 0 5-5"/>',
  sound: '<path d="M3 9h4l5-4v14l-5-4H3zM16 9q3 3 0 6m3-9q6 6 0 12"/>',
  full: '<path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/>',
  exit: '<path d="M9 4v5H4m11-5v5h5m-5 11v-5h5M9 20v-5H4"/>',
  cinema: '<rect x="2" y="6" width="13" height="12" rx="2.3"/><path d="m15 10 6-3v10l-6-3"/>',
  wide: '<path d="M2 5q10 4 20 0v14q-10-4-20 0Z"/>',
  orbit:
    '<circle cx="12" cy="12" r="6"/><ellipse cx="12" cy="12" rx="11" ry="4" transform="rotate(-30 12 12)"/>',
  arrow: '<path d="m6 9 6 6 6-6"/>',
}
const svg = (name) =>
  '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' +
  paths[name] +
  '</svg>'
function icon(id, key, label) {
  const el = $(id)
  el.innerHTML = svg(key)
  if (label) el.setAttribute('aria-label', label)
  if (el.ariaLabel) el.title = el.ariaLabel
}
for (let id of ['prev', 'play', 'next', 'full', 'share']) icon(id, id)
icon('sound', 'sound', '소리 끄기')
icon('camIcon', 'cinema')
icon('chevron', 'arrow')
$('share').onclick = async () => {
  const url = new URL('./', location.href).href
  try {
    if (navigator.share && matchMedia('(pointer:coarse)').matches)
      await navigator.share({ title: document.title, url })
    else {
      await navigator.clipboard.writeText(url)
      toast('공연 링크를 복사했습니다.')
    }
  } catch (e) {
    if (e.name !== 'AbortError') window.prompt('공연 링크를 복사하세요.', url)
  }
}
const music = soundtrack(() => {
  if (playing && audible) {
    play()
    toast('음악이 중단됐습니다. 재생을 눌러 이어 보세요.')
  }
})
const names = ['시네마틱', '전체 보기', '자유 시점'],
  keys = ['cinema', 'wide', 'orbit']
const canvas = $('sky'),
  stage = $('stage'),
  input = $('seek')
let playing = false,
  audible = true,
  preparing = false,
  poster = true,
  time = 0,
  mode = 0,
  yaw = 0,
  pitch = 0,
  zoom = 1,
  drag = null,
  dirty = true,
  show,
  last = 0
let timer,
  idle,
  focus = -1,
  travel = 130,
  bearing = 0,
  hover = 0,
  shift = 0,
  lastDraw = 0
const normal = () => 124 * Math.max(1, (1.42 * innerHeight) / innerWidth)
const close = () => 0.57 * Math.max(1, (1.14 * innerHeight) / innerWidth)
function panel() {
  $('orbitTools').hidden = mode !== 2
  $('camera').title = '카메라 선택'
  $('explore').setAttribute('aria-pressed', String(mode === 2))
  $('track').textContent =
    focus >= 0 && travel < 7 ? '#' + String(focus + 1).padStart(4, '0') + ' 추적 중' : '기체 확대'
  $('rear').textContent = Math.cos(bearing) < 0 ? '앞면 보기' : '뒷면 보기'
  for (let [i, b] of [...$('menu').children].entries())
    b.setAttribute('aria-pressed', String(i === mode))
  icon('camIcon', keys[mode])
  $('mode').textContent = names[mode]
}
function manual() {
  if (!show || mode === 2) return
  const v = show.view
  if (poster) {
    time = 12
    update()
  }
  mode = 2
  poster = false
  bearing = yaw = v.az
  pitch = v.el
  travel = zoom = v.dist
  focus = v.focus
  if (focus < 0 && zoom < 55) focus = show.pick(innerWidth / 2, innerHeight / 2)
  hover = shift = 0
  dirty = true
  panel()
}
function inspect(x, y) {
  if (!show) return
  manual()
  focus = show.pick(x, y)
  travel = close()
  if (Math.abs(pitch) < 0.08) pitch = 0.21
  dirty = true
  panel()
  wake()
}
$('explore').onclick = () => {
  $('menu').children[mode === 2 ? 0 : 2].click()
}
$('track').onclick = () => inspect(innerWidth * 0.5, innerHeight * 0.5)
$('rear').onclick = () => {
  const facing = Math.cos(yaw) < 0 ? 0 : Math.PI
  bearing = yaw + Math.atan2(Math.sin(facing - yaw), Math.cos(facing - yaw))
  pitch = 0
  panel()
  dirty = true
  wake()
}
$('resetView').onclick = () => {
  travel = normal()
  bearing = yaw + Math.atan2(-Math.sin(yaw), Math.cos(yaw))
  pitch = 0.025
  dirty = true
  panel()
  wake()
}

function toast(text) {
  $('notice').textContent = text
  clearTimeout(timer)
  timer = setTimeout(() => ($('notice').textContent = ''), 2800)
}
function wake() {
  stage.classList.remove('idle')
  clearTimeout(idle)
  if (playing && !preparing && $('menu').hidden)
    idle = setTimeout(() => stage.classList.add('idle'), 3100)
}
const capture = recording()
const statsMode = new URLSearchParams(location.search).get('stats')
const tablet =
  /iPad/.test(navigator.userAgent) ||
  (navigator.maxTouchPoints > 1 &&
    (navigator.platform === 'MacIntel' || Math.min(screen.width, screen.height) >= 600))
const autoReport = statsMode === '1' || (statsMode !== '0' && tablet)
const results = reportPanel({
  pause: () => {
    if (playing) play()
  },
  replay: () => {
    seek(0)
    play()
  },
})
let resolution = ''
let audioGeneration = 0,
  loadingNotice
function setPreparing(value) {
  preparing = value
  $('play').setAttribute('aria-busy', String(value))
  clearTimeout(loadingNotice)
  const message = '음악과 공연을 준비하고 있습니다…'
  if (value) {
    loadingNotice = setTimeout(() => {
      clearTimeout(timer)
      $('notice').textContent = message
    }, 350)
  } else if ($('notice').textContent === message) $('notice').textContent = ''
}
async function sync() {
  capture.suspend()
  const token = ++audioGeneration
  music.stop()
  setPreparing(playing && audible)
  if (!preparing) return
  const cue = time
  try {
    // Unlock audio synchronously, then wait for both the scene and decoded
    // track. A pause, seek or mute invalidates this particular play request.
    const [buffer] = await Promise.all([music.ready(cue), visualReady])
    if (token !== audioGeneration) return
    music.start(cue, buffer)
    setPreparing(false)
    wake()
  } catch {
    if (token !== audioGeneration) return
    play()
    toast('음악을 시작하지 못했습니다. 재생을 다시 누르거나 소리를 꺼 주세요.')
  }
}
const stamp = (t) => '0' + Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0')
let lastUI = -1
function update(force = true) {
  if (!force && time >= lastUI && time - lastUI < 0.095) return
  lastUI = time
  $('elapsed').textContent = stamp(time)
  input.value = time
  $('rail').style.setProperty('--progress', (time / 60) * 100 + '%')
  input.setAttribute('aria-valuetext', stamp(time))
}
function seek(t) {
  time = Math.max(0, Math.min(60, t))
  capture.reset(time === 60 ? 0 : time)
  poster = false
  dirty = true
  update()
  sync()
  wake()
}
function play() {
  playing = !playing
  if (playing) {
    poster = false
    if (time >= 60) time = 0
  }
  icon('play', playing ? 'pause' : 'play', playing ? '일시정지' : '재생')
  last = performance.now()
  sync()
  wake()
  dirty = true
}
$('play').onclick = play
$('sound').onclick = () => {
  audible = !audible
  icon('sound', audible ? 'sound' : 'mute', audible ? '소리 끄기' : '소리 켜기')
  if (!playing) toast(audible ? '음악과 함께 재생합니다.' : '소리 없이 재생합니다.')
  last = performance.now()
  sync()
  wake()
}
$('prev').onclick = () => seek(chapters.findLast(([t]) => time > t + 1)?.[0] ?? 0)
$('next').onclick = () => seek(chapters.find(([t]) => time < t - 0.05)?.[0] ?? 0)
$('full').onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else if (stage.requestFullscreen) await stage.requestFullscreen()
    else {
      stage.classList.toggle('idle')
      toast('화면을 터치하면 조작 버튼이 나타납니다.')
    }
  } catch {
    toast('이 브라우저에서는 전체 화면을 사용할 수 없습니다.')
  }
}
document.onfullscreenchange = () =>
  icon(
    'full',
    document.fullscreenElement ? 'exit' : 'full',
    document.fullscreenElement ? '전체 화면 종료' : '전체 화면',
  )
function menu(open) {
  $('menu').hidden = !open
  $('camera').setAttribute('aria-expanded', String(open))
  wake()
}
$('camera').onclick = () => menu($('menu').hidden)
names.forEach((name, i) => {
  const btn = document.createElement('button')
  btn.innerHTML = svg(keys[i]) + name
  btn.setAttribute('aria-pressed', String(i === mode))
  btn.onclick = () => {
    if (i === 2) {
      manual()
      menu(false)
      toast('드래그로 회전 · 드론 더블클릭으로 추적')
      return
    }
    mode = i
    focus = -1
    panel()
    zoom = travel = normal()
    yaw = pitch = bearing = 0
    dirty = true
    if (poster && mode !== 0) {
      poster = false
      time = 12
      update()
    }
    for (let b of $('menu').children) b.setAttribute('aria-pressed', String(b === btn))
    icon('camIcon', keys[i])
    $('mode').textContent = name
    menu(false)
  }
  $('menu').append(btn)
})
for (let [s] of chapters.slice(1))
  $('ticks').innerHTML += '<i style="left:' + (100 * s) / 60 + '%"></i>'
input.oninput = () => seek(+input.value)
input.onpointermove = (e) => {
  const b = input.getBoundingClientRect(),
    x = Math.min(b.width, Math.max(0, e.clientX - b.left)),
    t = (60 * x) / b.width
  const tip = $('tip')
  tip.hidden = false
  tip.style.left = Math.max(26, Math.min(b.width - 26, x)) + 'px'
  tip.textContent = stamp(t) + '  ' + chapters.findLast(([s]) => s <= t)[1]
}
input.onpointerleave = () => {
  $('tip').hidden = true
}
document.addEventListener('pointerdown', (e) => {
  if (!e.target.closest('.views') && !$('menu').hidden) menu(false)
  wake()
})
document.addEventListener('pointermove', wake)
document.addEventListener('keydown', (e) => {
  wake()
  if (results.dialog.open) return
  if (e.key === 'Escape') {
    menu(false)
    if (mode === 2) $('menu').firstElementChild.click()
  }
  if (e.target === input && e.key.startsWith('Arrow')) return
  if (e.code === 'Space' && e.target.tagName !== 'BUTTON') {
    e.preventDefault()
    play()
  }
  if (e.key === 'ArrowRight') seek(time + 5)
  if (e.key === 'ArrowLeft') seek(time - 5)
  if (e.code === 'KeyM') $('sound').click()
  if (e.code === 'KeyF') $('full').click()
})
const fingers = new Map()
const span = () => {
  let [a, b] = fingers.values()
  return Math.hypot(a.x - b.x, a.y - b.y)
}
const clamp = (d) => Math.max(close() * 0.72, Math.min(normal() * 1.95, d))
let tap = 0,
  tapTimer
canvas.onpointerdown = (e) => {
  if (!show) return
  canvas.setPointerCapture(e.pointerId)
  fingers.set(e.pointerId, e)
  const v = show.view
  drag = {
    x: e.x,
    y: e.y,
    yaw: v.az,
    pitch: v.el,
    zoom: v.dist,
    span: fingers.size === 2 ? span() : 0,
    moved: false,
  }
  if (fingers.size === 2) {
    manual()
    drag.moved = true
    focus = show.pick(
      (e.x + [...fingers.values()][0].x) / 2,
      (e.y + [...fingers.values()][0].y) / 2,
    )
  }
}
canvas.onpointermove = (e) => {
  if (!drag || !fingers.has(e.pointerId)) {
    if (e.pointerType === 'mouse' && mode !== 2) shift = (e.x / innerWidth - 0.5) * 0.25
    return
  }
  fingers.set(e.pointerId, e)
  if (Math.hypot(e.x - drag.x, e.y - drag.y) < 4 && !drag.moved) return
  manual()
  drag.moved = true
  clearTimeout(tapTimer)
  if (fingers.size === 2) {
    travel = clamp((drag.zoom * drag.span) / span())
  } else {
    bearing = yaw = drag.yaw - ((e.x - drag.x) * Math.PI * 2) / Math.min(innerWidth * 1.08, 1250)
    pitch = Math.min(1.36, Math.max(-1.36, drag.pitch + (e.y - drag.y) * 0.005))
  }
  dirty = true
  panel()
}
canvas.onpointerleave = () => (shift = 0)
canvas.onpointerup = canvas.onpointercancel = (e) => {
  fingers.delete(e.pointerId)
  if (drag && !drag.moved && e.type === 'pointerup' && Math.hypot(e.x - drag.x, e.y - drag.y) < 5) {
    if (performance.now() - tap < 360 && tap > 0) {
      clearTimeout(tapTimer)
      inspect(e.x, e.y)
      tap = 0
    } else {
      tap = performance.now()
      if (e.pointerType === 'mouse') tapTimer = setTimeout(play, 365)
    }
  }
  drag = null
}
canvas.onwheel = (e) => {
  if (!show) return
  e.preventDefault()
  manual()
  if ((focus < 0 || travel >= normal() * 0.91) && e.deltaY < 0) focus = show.pick(e.x, e.y)
  travel = clamp(
    travel * Math.exp(Math.max(-1.1, Math.min(1.1, e.deltaY * (e.deltaMode ? 0.09 : 0.0033)))),
  )
  dirty = true
  panel()
  wake()
}
const budget = frameBudget()
const stats =
  new URLSearchParams(location.search).get('stats') === '1'
    ? document.createElement('output')
    : null
if (stats) {
  stats.id = 'stats'
  stats.setAttribute('aria-live', 'off')
  stage.append(stats)
}
function render(now) {
  let dt = Math.max(0, Math.min(0.12, (now - lastDraw) * 0.001))
  lastDraw = now
  if (playing && !preparing) {
    const sample = budget.sample(now)
    if (stats && sample)
      stats.textContent = show.pixels() + '  ·  ' + sample.fps.toFixed(1) + ' fps'
    const next = audible ? music.position(now) : (time + Math.max(0, now - last) * 0.001) % 60
    if (next == null) capture.suspend()
    else {
      const result = capture.sample(now, next, budget.level, mode, audible, resolution)
      time = next
      if (result) {
        if (autoReport) time = 60
        results.complete(result, autoReport)
      }
    }
    update(time === 60)
    dirty = true
  } else budget.reset()
  last = now
  const amt = 1 - Math.exp(-dt * 8.3)
  if (mode === 2) {
    if (Math.abs(zoom - travel) > 0.0001 || Math.abs(yaw - bearing) > 0.0001) {
      zoom *= Math.pow(travel / zoom, amt)
      yaw += (bearing - yaw) * amt
      dirty = true
    }
    if (zoom >= normal() * 0.985 && travel >= normal() && focus >= 0) {
      focus = -1
      panel()
    }
  } else if (Math.abs(hover - shift) > 0.0001) {
    hover += (shift - hover) * amt
    dirty = true
  }
  if (dirty || (poster && now - lastPoster > 45)) {
    lastPoster = now
    show.draw(
      poster ? 12 + Math.sin(now * 0.0006) * 0.33 : time,
      mode,
      yaw,
      pitch,
      zoom,
      poster,
      focus,
      hover,
      budget.level,
    )
    dirty = false
  }
  requestAnimationFrame(render)
}
let lastPoster = 0
async function init() {
  await document.fonts.load('740 142px "Pretendard Variable"', '새해 복 많이 받으세요')
  show = await createShow(canvas)
  const quality = $('quality')
  const report = ({ w, h, ultra }) => {
    resolution = show.pixels()
    if (stats) stats.textContent = resolution
    quality.disabled = false
    quality.textContent = ultra ? '4K' : 'HD'
    quality.ariaLabel = quality.title =
      '렌더링 해상도 ' + w + ' × ' + h + ' · ' + (ultra ? 'HD' : '4K') + '로 변경'
    dirty = true
  }
  report(show.resize())
  quality.onclick = () => {
    const info = show.quality()
    report(info)
    toast('렌더링 해상도 ' + info.w + ' × ' + info.h)
    wake()
  }
  // Safari's moving toolbars can emit many resizes for a single gesture.
  let resizeTimer
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer)
    resizeTimer = setTimeout(() => report(show.resize()), 120)
  })
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && playing) play()
  })
  if (import.meta.env.DEV && location.search.includes('capture')) {
    window.captureFrame = (t, m = 0) => {
      show.draw(t, m)
      return canvas.toDataURL('image/jpeg', 0.955)
    }
    show.draw(0)
    return
  }
  // Warm the close-up shaders before the first audible frame.
  show.draw(0)
  requestAnimationFrame(render)
}
const visualReady = init()
visualReady.catch((error) => {
  playing = false
  sync()
  console.error(error)
  stage.innerHTML =
    '<div class="fallback"><h1>2027 새해 드론쇼</h1><p>3D 재생에는 WebGL 2와 그래픽 가속이 필요합니다.</p><a href="https://github.com/infgrp/skyloom-2027/releases/download/v1.0.0/Skyloom-2027.mp4">이전 공연 영상 다운로드 (MP4)</a></div>'
})
