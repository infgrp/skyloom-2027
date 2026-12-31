import './style.css'
import { createShow } from './scene.js'
import { chapters } from './choreography.js'

const $ = (id) => document.getElementById(id)
const paths = {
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
for (let id of ['prev', 'play', 'next', 'full']) icon(id, id)
icon('sound', 'mute')
icon('camIcon', 'cinema')
icon('chevron', 'arrow')
const music = new Audio(import.meta.env.BASE_URL + 'skyloom.mp3')
music.preload = 'none'
music.loop = true
const names = ['시네마틱', '전체 보기', '자유 시점'],
  keys = ['cinema', 'wide', 'orbit']
const canvas = $('sky'),
  stage = $('stage'),
  input = $('seek')
let playing = false,
  audible = false,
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
let timer, idle
function toast(text) {
  $('notice').textContent = text
  clearTimeout(timer)
  timer = setTimeout(() => ($('notice').textContent = ''), 2800)
}
function wake() {
  stage.classList.remove('idle')
  clearTimeout(idle)
  if (playing && $('menu').hidden) idle = setTimeout(() => stage.classList.add('idle'), 3100)
}
function sync() {
  if (!audible || !playing) {
    music.pause()
    return
  }
  music.currentTime = time
  music.play().catch((e) => {
    if (e.name === 'AbortError') return
    audible = false
    icon('sound', 'mute', '소리 켜기')
    toast('음원을 재생할 수 없습니다.')
  })
}
const stamp = (t) => '0' + Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0')
function update() {
  $('elapsed').textContent = stamp(time)
  input.value = time
  $('rail').style.setProperty('--progress', (time / 60) * 100 + '%')
  input.setAttribute('aria-valuetext', stamp(time))
}
function seek(t) {
  time = Math.max(0, Math.min(60, t))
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
  if (audible && !playing) {
    music.load()
    toast('재생할 때 음악이 함께 나옵니다.')
  }
  sync()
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
    mode = i
    zoom = 1
    yaw = pitch = 0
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
    if (i === 2) toast('드래그로 회전 · 휠 또는 두 손가락으로 확대')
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
  if (e.key === 'Escape') menu(false)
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
canvas.onpointerdown = (e) => {
  canvas.setPointerCapture(e.pointerId)
  fingers.set(e.pointerId, e)
  drag = { x: e.x, y: e.y, yaw, pitch, zoom, span: fingers.size === 2 ? span() : 0 }
}
canvas.onpointermove = (e) => {
  if (!drag || mode !== 2 || !fingers.has(e.pointerId)) return
  fingers.set(e.pointerId, e)
  if (fingers.size === 2) zoom = Math.min(2.2, Math.max(0.23, (drag.zoom * drag.span) / span()))
  else {
    yaw = drag.yaw - (e.x - drag.x) * 0.007
    pitch = Math.min(1.2, Math.max(-1.2, drag.pitch + (e.y - drag.y) * 0.006))
  }
  dirty = true
}
canvas.onpointerup = canvas.onpointercancel = (e) => {
  fingers.delete(e.pointerId)
  if (
    drag &&
    e.type === 'pointerup' &&
    mode !== 2 &&
    Math.hypot(e.x - drag.x, e.y - drag.y) < 6 &&
    e.pointerType === 'mouse'
  )
    play()
  drag = null
}
canvas.onwheel = (e) => {
  if (mode === 2) {
    zoom = Math.min(2.2, Math.max(0.23, zoom * Math.exp(e.deltaY * 0.001)))
    dirty = true
  }
}
let lastPoster = 0
function render(now) {
  if (playing) {
    time = (time + (now - last) * 0.001) % 60
    if (audible && !music.paused && Math.abs(music.currentTime - time) > 0.18)
      music.currentTime = time
    update()
    dirty = true
  }
  last = now
  if (dirty || (poster && now - lastPoster > 40)) {
    lastPoster = now
    show.draw(poster ? 12 + Math.sin(now * 0.0006) * 0.33 : time, mode, yaw, pitch, zoom, poster)
    dirty = false
  }
  requestAnimationFrame(render)
}
async function init() {
  await document.fonts.load('740 142px "Pretendard Variable"', '새해 복 많이 받으세요')
  show = createShow(canvas)
  window.addEventListener('resize', () => {
    show.resize()
    dirty = true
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
  requestAnimationFrame(render)
}
init().catch((error) => {
  console.error(error)
  stage.innerHTML =
    '<div class="fallback"><h1>2027 새해 드론쇼</h1><p>3D 재생에는 WebGL 2와 그래픽 가속이 필요합니다.</p><a href="https://github.com/infgrp/skyloom-2027/releases/download/v1.0.0/Skyloom-2027.mp4">영상 다운로드 (MP4)</a></div>'
})
